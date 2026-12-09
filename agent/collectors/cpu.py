import psutil


def cpu_usage() -> float:
    return psutil.cpu_percent(interval=0.2)
