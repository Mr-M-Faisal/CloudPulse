import psutil


def memory_usage() -> float:
    return psutil.virtual_memory().percent
