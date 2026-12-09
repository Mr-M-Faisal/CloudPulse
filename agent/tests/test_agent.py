import io
import os
import tempfile
import unittest
from datetime import datetime
from email.message import Message
from pathlib import Path
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError, URLError

from agent import collect
from config import AgentConfig, ConfigError, load_config
from services.api_client import DeliveryError, DeliveryInterrupted, MetricClient


SERVER_ID = "1" * 24
AGENT_TOKEN = "a" * 43


def http_error(code, retry_after=None):
    headers = Message()
    if retry_after:
        headers["Retry-After"] = retry_after
    return HTTPError("http://localhost:5000/api/v1/metrics", code, "test", headers, io.BytesIO())


class ConfigTests(unittest.TestCase):
    def test_remote_http_is_rejected_and_environment_overrides_file(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "agent.env"
            path.write_text(
                f"CLOUDPULSE_API_URL=http://example.test/api/v1\n"
                f"SERVER_ID={SERVER_ID}\nAGENT_TOKEN={AGENT_TOKEN}\n",
                encoding="utf-8",
            )
            with patch.dict(os.environ, {}, clear=True):
                with self.assertRaises(ConfigError):
                    load_config(path)
            with patch.dict(os.environ, {
                "CLOUDPULSE_API_URL": "https://example.test/api/v1/",
                "COLLECTION_INTERVAL": "45",
            }, clear=True):
                config = load_config(path)
                self.assertEqual(config.api_url, "https://example.test/api/v1")
                self.assertEqual(config.collection_interval, 45)
                self.assertNotIn(AGENT_TOKEN, repr(config))

    def test_collects_valid_readings_on_this_host(self):
        config = AgentConfig("http://127.0.0.1:5000/api/v1", SERVER_ID, AGENT_TOKEN, disk_path=str(Path.cwd().anchor))
        result = collect(config)
        self.assertEqual(result["serverId"], SERVER_ID)
        self.assertTrue(result["timestamp"].endswith("Z"))
        datetime.fromisoformat(result["timestamp"].replace("Z", "+00:00"))
        for field in ("cpuUsage", "memoryUsage", "diskUsage"):
            self.assertTrue(0 <= result[field] <= 100)
        for field in ("networkBytesSent", "networkBytesReceived", "uptimeSeconds"):
            self.assertGreaterEqual(result[field], 0)
        self.assertTrue(result["hostname"])
        self.assertTrue(result["os"])


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        self.client = MetricClient(AgentConfig("http://127.0.0.1:5000/api/v1", SERVER_ID, AGENT_TOKEN))
        self.sample = {"serverId": SERVER_ID, "timestamp": "2026-12-09T12:00:00.000Z"}

    def test_retries_send_the_same_payload_and_honor_retry_after(self):
        response = MagicMock()
        response.__enter__.return_value.status = 201
        delays = []
        with patch.object(self.client._opener, "open", side_effect=[
            URLError("test timeout"), http_error(429, "5"), response,
        ]) as send:
            self.client.send(self.sample, wait=delays.append)

        self.assertEqual(delays, [1, 5])
        requests = [call.args[0] for call in send.call_args_list]
        self.assertEqual(len(requests), 3)
        self.assertTrue(all(request.data == requests[0].data for request in requests))
        self.assertEqual(requests[0].get_header("Authorization"), f"Bearer {AGENT_TOKEN}")

    def test_credentials_and_redirect_responses_do_not_retry(self):
        for status in (401, 307):
            with self.subTest(status=status), patch.object(self.client._opener, "open", side_effect=http_error(status)) as send:
                with self.assertRaises(DeliveryError) as raised:
                    self.client.send(self.sample)
                self.assertFalse(raised.exception.retryable)
                send.assert_called_once()

    def test_shutdown_interrupts_retry_wait(self):
        with patch.object(self.client._opener, "open", side_effect=URLError("test timeout")) as send:
            with self.assertRaises(DeliveryInterrupted):
                self.client.send(self.sample, wait=lambda _seconds: True)
            send.assert_called_once()
