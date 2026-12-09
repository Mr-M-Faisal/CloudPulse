import psutil


def disk_usage(path: str) -> float:
    return psutil.disk_usage(path).percent
