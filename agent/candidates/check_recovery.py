"""Exercise only an isolated, patched candidate checkout."""
import sys
from pathlib import Path
from threading import Event
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
import agent

assert agent.VERSION == "1.1.1"
config = SimpleNamespace(collection_interval=30)
stop = Event()
with patch.object(agent, "MetricClient") as client, patch.object(agent, "collect") as collect:
    collect.side_effect = [OSError(), ValueError(), {"cpuUsage": 0}]
    assert agent.run(config, stop, once=True) == 2
    client.return_value.send.side_effect = lambda *a, **kw: stop.set()
    with patch.object(stop, "wait", return_value=False) as wait:
        assert agent.run(config, stop) == 0
        wait.assert_any_call(30)
    client.return_value.send.assert_called_once()
from services.api_client import MetricClient, DeliveryError

config.api_url = "https://example.test"
config.agent_token = "fixture"
client = MetricClient(config)
delays = []
with patch.object(client, "_send", side_effect=[DeliveryError("wait", retryable=True, retry_after=5),
                                                DeliveryError("wait", retryable=True), None]) as send:
    client.send({}, wait=delays.append)
    assert send.call_count == 3
    assert 5 <= delays[0] <= 6 and 2 <= delays[1] <= 2.5
with patch.object(agent, "MetricClient") as client, patch.object(agent, "collect", return_value={}):
    client.return_value.send.side_effect = DeliveryError("revoked")
    assert agent.run(config, Event()) == 3
    client.return_value.send.assert_called_once()
# Make the optional worker deterministic. Even a failed snapshot must allow
# the next core sample through on the normal cadence.
stop = Event()
with patch.object(agent, "ThreadPoolExecutor") as pool, patch.object(agent, "MetricClient") as client, \
        patch.object(agent, "snapshot", side_effect=OSError()) as docker, \
        patch.object(agent, "collect", return_value={"cpuUsage": 0}), patch.object(stop, "wait"):
    pool.return_value.submit.side_effect = lambda operation: operation()
    def delivered(*args, **kwargs):
        if client.return_value.send.call_count == 2:
            stop.set()
    client.return_value.send.side_effect = delivered
    assert agent.run(config, stop) == 0
    docker.assert_called_once()
    assert client.return_value.send.call_count == 2
unit = Path(sys.argv[1], "cloudpulse-agent.service").read_text()
assert "StartLimitBurst=5" in unit and "RestartPreventExitStatus=2 3" in unit
print("Candidate recovered after one interval. Jitter, service limits and credential stop verified.")
