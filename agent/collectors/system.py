import platform
import time

import psutil


def system_info() -> dict[str, str | int]:
    return {
        "hostname": platform.node()[:253] or "unknown",
        "os": f"{platform.system()} {platform.release()}".strip()[:200],
        "uptimeSeconds": max(0, int(time.time() - psutil.boot_time())),
    }
