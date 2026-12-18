"""Privileged side reads only fixed local Engine routes. Never relay its JSON."""
import concurrent.futures
import datetime
import http.client
import json
import os
from pathlib import Path
import re
import socket
import stat
import time

SNAPSHOT = Path("/run/cloudpulse-stats/containers.json")
SOCKET = "/run/docker.sock"


class Engine(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(1.5)
        self.sock.connect(SOCKET)


def get(path):
    client = Engine("localhost")
    try:
        client.request("GET", "/v1.44/containers/" + path)
        reply = client.getresponse()
        if reply.status != 200:
            raise OSError("Engine not ready")
        return json.loads(reply.read(2097152))
    finally:
        client.close()


def counters(data):
    current = data.get("cpu_stats", {})
    memory = data.get("memory_stats", {})
    networks = list((data.get("networks") or {}).values())
    block = data.get("blkio_stats", {}).get("io_service_bytes_recursive") or []
    result = {"memory": memory.get("usage"), "processes": data.get("pids_stats", {}).get("current")}
    for field, key in [("rx", "rx_bytes"), ("tx", "tx_bytes")]:
        if networks and all(key in item for item in networks):
            result[field] = sum(item[key] for item in networks)
    for op in ["read", "write"]:
        values = [item["value"] for item in block if item.get("op", "").lower() == op]
        if values:
            result[op] = sum(values)
    # One-shot stats lack precpu_stats on some engines. Keep cumulative counters instead.
    result["cpuTotal"] = current.get("cpu_usage", {}).get("total_usage")
    result["systemTotal"] = current.get("system_cpu_usage")
    result["cores"] = current.get("online_cpus") or len(current.get("cpu_usage", {}).get("percpu_usage") or []) or None
    return result


def container(row):
    cid = row["Id"]
    if not re.fullmatch("[a-f0-9]{64}", cid):
        raise ValueError()
    # Project immediately. Do not persist raw inspect data, environment, mounts or arguments.
    raw = get(cid + "/json")
    state = raw["State"]
    limit = raw.get("HostConfig", {}).get("Memory") or None
    item = {"id": cid, "name": raw["Name"].lstrip("/")[:128], "image": row["Image"][:256],
            "state": state["Status"], "health": (state.get("Health") or {}).get("Status"),
            "created": row["Created"], "restarts": raw["RestartCount"], "limit": limit}
    started = state.get("StartedAt", "")
    if started and not started.startswith("0001"):
        item["started"] = int(datetime.datetime.fromisoformat(started[:19] + "+00:00").timestamp())
    if state["Status"] == "running":
        try:
            item.update(counters(get(cid + "/stats?stream=false&one-shot=true")))
        except (OSError, ValueError, KeyError, TypeError, http.client.HTTPException):
            pass
    return {k: v for k, v in item.items() if v is not None}


def inventory():
    try:
        rows = get("json?all=true&limit=101")
        items = []
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            jobs = [pool.submit(container, row) for row in rows[:100]]
            done, pending = concurrent.futures.wait(jobs, timeout=12)
            for job in pending:
                job.cancel()
            for job in done:
                if not job.exception():
                    items.append(job.result())
        return ("ok" if len(items) == len(rows) else "partial"), items
    except FileNotFoundError:
        return "missing", []
    except PermissionError:
        return "denied", []
    except (OSError, ValueError, TypeError, http.client.HTTPException):
        return "unavailable", []


def snapshot():
    try:
        info = SNAPSHOT.lstat()
        if info.st_uid or info.st_mode & 0o022 or not stat.S_ISREG(info.st_mode) or info.st_size > 131072:
            return {"state": "denied", "items": []}
        if time.time() - info.st_mtime > 180:
            raise ValueError()
        return json.loads(SNAPSHOT.read_bytes())
    except FileNotFoundError:
        return {"state": "disabled", "items": []}
    except PermissionError:
        return {"state": "denied", "items": []}
    except (OSError, ValueError):
        return {"state": "unavailable", "items": []}


if __name__ == "__main__":
    status, items = inventory()
    temp = SNAPSHOT.with_suffix(".tmp")
    temp.write_text(json.dumps({"state": status, "items": items, "collected": int(time.time())}))
    os.chmod(temp, 0o640)
    temp.replace(SNAPSHOT)
