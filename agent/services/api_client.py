import json
import ssl
import time
from http.client import HTTPException
from collections.abc import Callable
from http import HTTPStatus
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

from config import AgentConfig

RETRYABLE_STATUS = {408, 429, 500, 502, 503, 504}
MAX_ATTEMPTS = 3


class DeliveryError(Exception):
    def __init__(self, message: str, *, retryable: bool = False, retry_after: int = 0):
        super().__init__(message)
        self.retryable = retryable
        self.retry_after = retry_after


class DeliveryInterrupted(Exception):
    """The agent stopped before the next delivery attempt."""


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class MetricClient:
    def __init__(self, config: AgentConfig):
        self._config = config
        self._opener = build_opener(_NoRedirect())

    def send(self, payload: dict, wait: Callable[[float], bool | None] = time.sleep, *, endpoint="metrics") -> None:
        request = Request(
            f"{self._config.api_url}/{endpoint}",
            data=json.dumps(payload, allow_nan=False).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {self._config.agent_token}",
                "Content-Type": "application/json",
                "User-Agent": "CloudPulse-Agent/" + payload.get("agentVersion", "0.1"),
            },
            method="POST",
        )
        for attempt in range(MAX_ATTEMPTS):
            try:
                self._send(request)
                return
            except DeliveryError as error:
                if not error.retryable or attempt == MAX_ATTEMPTS - 1:
                    raise
                if wait(max(2**attempt, error.retry_after)):
                    raise DeliveryInterrupted from None

    def _send(self, request: Request) -> None:
        try:
            with self._opener.open(request, timeout=self._config.http_timeout) as response:
                if response.status not in (HTTPStatus.OK, HTTPStatus.CREATED):
                    raise DeliveryError(f"Unexpected API response (HTTP {response.status}).")
        except HTTPError as error:
            with error:
                header = (error.headers.get("Retry-After") or "").strip()
                retry_after = 0
                if header.isascii() and header.isdecimal() and len(header) <= 5:
                    retry_after = min(int(header), 60)
                raise DeliveryError(
                    f"Metric delivery failed (HTTP {error.code}).",
                    retryable=error.code in RETRYABLE_STATUS,
                    retry_after=retry_after,
                ) from None
        except URLError as error:
            if isinstance(error.reason, ssl.SSLCertVerificationError):
                raise DeliveryError("TLS certificate verification failed.") from None
            raise DeliveryError("Could not connect to the CloudPulse API.", retryable=True) from None
        except (OSError, HTTPException):
            raise DeliveryError("The connection to the CloudPulse API ended unexpectedly.", retryable=True) from None
