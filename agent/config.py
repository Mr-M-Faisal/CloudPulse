import ipaddress
import os
import re
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit


class ConfigError(ValueError):
    """The agent cannot start with its current configuration."""


@dataclass(frozen=True)
class AgentConfig:
    api_url: str
    server_id: str
    agent_token: str = field(repr=False)
    collection_interval: int = 30
    disk_path: str = "/"
    http_timeout: int = 10


def read_env_file(path: Path) -> dict[str, str]:
    try:
        lines = path.read_text(encoding="utf-8-sig").splitlines()
    except (OSError, UnicodeError) as error:
        raise ConfigError("Could not read the agent environment file.") from error

    settings = {}
    for number, line in enumerate(lines, start=1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, equals, value = line.partition("=")
        key, value = key.strip(), value.strip()
        if not equals or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", key):
            raise ConfigError(f"Expected KEY=value on environment file line {number}.")
        if len(value) >= 2 and value[0] in ("'", '"') and value[0] == value[-1]:
            value = value[1:-1]
        settings[key] = value
    return settings


def _loopback(hostname: str) -> bool:
    if hostname == "localhost":
        return True
    try:
        return ipaddress.ip_address(hostname).is_loopback
    except ValueError:
        return False


def _api_url(value: str) -> str:
    error = ConfigError("Set CLOUDPULSE_API_URL to an HTTPS API URL ending in /api/v1.")
    if any(character.isspace() for character in value):
        raise error
    try:
        parsed = urlsplit(value.rstrip("/"))
        port = parsed.port
    except ValueError:
        raise error from None
    if (
        not parsed.hostname
        or port == 0
        or parsed.username is not None
        or parsed.password is not None
        or "?" in value
        or "#" in value
        or not parsed.path.endswith("/api/v1")
    ):
        raise error
    if parsed.scheme != "https" and not (parsed.scheme == "http" and _loopback(parsed.hostname)):
        raise error
    return parsed.geturl()


def _bounded_int(settings: dict[str, str], key: str, default: int, minimum: int, maximum: int) -> int:
    try:
        value = int(settings.get(key, str(default)))
    except ValueError:
        value = 0
    if not minimum <= value <= maximum:
        raise ConfigError(f"{key} must be an integer between {minimum} and {maximum}.")
    return value


def load_config(env_file: Path | None = None) -> AgentConfig:
    path = env_file if env_file is not None else Path(__file__).with_name(".env")
    file_settings = read_env_file(path) if env_file is not None or path.exists() else {}
    settings = {**file_settings, **os.environ}

    api_url = _api_url(settings.get("CLOUDPULSE_API_URL", ""))
    server_id = settings.get("SERVER_ID", "")
    agent_token = settings.get("AGENT_TOKEN", "")
    if not re.fullmatch(r"[A-Fa-f0-9]{24}", server_id):
        raise ConfigError("Set SERVER_ID to the ID shown in CloudPulse.")
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", agent_token):
        raise ConfigError("Invalid AGENT_TOKEN. Check the agent configuration or enroll again.")

    disk_path = settings.get("DISK_PATH", "/")
    if not Path(disk_path).is_absolute() and not (os.name == "nt" and disk_path == "/"):
        raise ConfigError("Set DISK_PATH to an absolute file system path.")

    return AgentConfig(
        api_url=api_url,
        server_id=server_id,
        agent_token=agent_token,
        collection_interval=_bounded_int(settings, "COLLECTION_INTERVAL", 30, 5, 86_400),
        disk_path=disk_path,
        http_timeout=_bounded_int(settings, "HTTP_TIMEOUT_SECONDS", 10, 1, 60),
    )
