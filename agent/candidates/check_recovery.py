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
print("Candidate recovered after one interval.")
