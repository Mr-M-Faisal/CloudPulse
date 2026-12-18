"""Produce a deterministic, allowlisted backend artifact. Publishing is a separate review."""
import hashlib
import io
import json
from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parent
TARGET = ROOT.parent / "backend/src/release"
FILES = ("agent.py", "config.py", "enroll.py", "linux.lock", "cloudpulse-agent.service",
         "collectors/__init__.py", "collectors/cpu.py", "collectors/disk.py", "collectors/memory.py",
         "collectors/network.py", "collectors/system.py", "services/__init__.py", "services/api_client.py",
         "collectors/docker.py", "docker-monitor.sh", "uninstall.sh", "VERSION")


def build():
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as archive:
        for name in FILES:
            info = zipfile.ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, (ROOT / name).read_text(encoding="utf8").encode())
    return data.getvalue()


if __name__ == "__main__":
    package = build()
    manifest = json.dumps({
        "version": (ROOT / "VERSION").read_text().strip(),
        "scriptHash": hashlib.sha256((TARGET / "install.sh").read_bytes()).hexdigest(),
        "packageHash": hashlib.sha256(package).hexdigest(),
    }, indent=2).encode() + b"\n"
    for name, content in (("agent.zip", package), ("manifest.json", manifest)):
        if sys.argv[1:] == ["--check"]:
            if (TARGET / name).read_bytes() != content:
                sys.exit(f"{name} does not match the reviewed release. Rebuild before shipping.")
        elif sys.argv[1:] == ["--build"]:
            (TARGET / name).write_bytes(content)
        else:
            sys.exit("Choose --check or --build")
    print(manifest.decode())
