"""Lightweight tracked-file guard. Report paths only, never matched text."""
from pathlib import Path
import re
import subprocess

patterns = re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|AKIA[A-Z0-9]{16}|gh[pousr]_[A-Za-z0-9]{36,}|mongodb(?:\+srv)?://(?!<[-\w]+>:<[-\w]+>@)[^/\s:@]+:[^/\s@]+@")
paths = subprocess.check_output(["git", "ls-files", "-z"]).decode().split("\0")
failed = []
for name in filter(None, paths):
    path = Path(name)
    if not path.is_file() or path.is_symlink():
        continue
    if path.name == ".env" or (path.name.startswith(".env.") and path.name != ".env.example"):
        failed.append(name)
    elif path.stat().st_size <= 2_000_000 and patterns.search(path.read_bytes()):
        failed.append(name)
if failed:
    raise SystemExit("Review sensitive file candidates: " + ", ".join(failed))
print("Tracked-file guard passed.")
