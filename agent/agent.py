import argparse
from concurrent.futures import ThreadPoolExecutor
from collectors.docker import snapshot
import logging
import os
import signal
import time
from datetime import datetime, timezone
from pathlib import Path
from threading import Event

from collectors.cpu import cpu_usage
import psutil
from collectors.memory import memory_usage
from collectors.network import network_usage
from collectors.system import system_info
from config import AgentConfig, ConfigError, load_config
from services.api_client import DeliveryError, DeliveryInterrupted, MetricClient

version_file = Path(__file__).with_name("VERSION")
VERSION = version_file.read_text().strip() if version_file.is_file() else None

logger = logging.getLogger("cloudpulse-agent")


def collect(config: AgentConfig) -> dict:
    cpu = cpu_usage()
    disk = psutil.disk_usage(config.disk_path)
    sent, received = network_usage()
    return {
        "serverId": config.server_id,
        "cpuUsage": cpu,
        "memoryUsage": memory_usage(),
        "diskUsage": disk.percent, "diskTotal": disk.total, "diskFree": disk.free,
        "networkBytesSent": sent,
        "networkBytesReceived": received,
        **system_info(),
        **({"agentVersion": VERSION} if VERSION else {}),
        "timestamp": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
    }


def run(config: AgentConfig, stop: Event, *, once: bool = False) -> int:
    client = MetricClient(config)
    pool = ThreadPoolExecutor(max_workers=1) if not once else None
    pending = None
    next_docker = 0

    last_state = None

    def report_docker():
        nonlocal last_state
        try:
            data = snapshot()
            if data["state"] == last_state == "disabled":
                return
            MetricClient(config).send({"serverId": config.server_id, **data}, wait=stop.wait, endpoint="docker/samples")
            last_state = data["state"]
        except (DeliveryError, DeliveryInterrupted, ValueError, OSError):
            pass

    while not stop.is_set():
        started = time.monotonic()
        try:
            sample = collect(config)
        except (OSError, ValueError) as error:
            logger.error("Could not collect system metrics (%s). Check DISK_PATH and host permissions.", type(error).__name__)
            return 2

        if stop.is_set():
            break
        try:
            client.send(sample, wait=stop.wait)
        except DeliveryInterrupted:
            break
        except DeliveryError as error:
            logger.warning("%s", error)
            if not error.retryable:
                return 3
            if once:
                return 1
        else:
            if not once and os.environ.get("RUNTIME_DIRECTORY") == "/run/cloudpulse-agent":
                marker = Path("/run/cloudpulse-agent/delivered")
                if not marker.exists():
                    marker.touch()
            if once:
                logger.info("Metric delivered.")
                return 0

        if pool and started >= next_docker and (pending is None or pending.done()):
            pending = pool.submit(report_docker)
            next_docker = started + 60
        stop.wait(max(0, config.collection_interval - (time.monotonic() - started)))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Collect and send CloudPulse server metrics.")
    parser.add_argument("--once", action="store_true", help="Send one reading and exit.")
    parser.add_argument("--env-file", type=Path, help="Read agent configuration from this file.")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    try:
        config = load_config(args.env_file)
    except ConfigError as error:
        logger.error("%s", error)
        return 2

    stop = Event()

    def stop_agent(_signal, _frame):
        stop.set()

    signal.signal(signal.SIGINT, stop_agent)
    signal.signal(signal.SIGTERM, stop_agent)
    if not args.once:
        logger.info("Collecting metrics every %s seconds.", config.collection_interval)
    return run(config, stop, once=args.once)


if __name__ == "__main__":
    raise SystemExit(main())
