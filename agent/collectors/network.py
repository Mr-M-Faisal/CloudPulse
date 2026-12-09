import psutil


def network_usage() -> tuple[int, int]:
    counters = psutil.net_io_counters()
    if counters is None:
        return 0, 0
    return counters.bytes_sent, counters.bytes_recv
