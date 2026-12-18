import unittest
from unittest.mock import patch
from collectors import docker


class DockerTest(unittest.TestCase):
    def test_failures(self):
        for error, expected in [(FileNotFoundError, "missing"), (PermissionError, "denied"),
                                (TimeoutError, "unavailable"), (ConnectionRefusedError, "unavailable")]:
            with patch.object(docker, "get", side_effect=error):
                self.assertEqual(docker.inventory(), (expected, []))
        with patch.object(docker, "SNAPSHOT") as path:
            path.lstat.side_effect = FileNotFoundError
            self.assertEqual(docker.snapshot()["state"], "disabled")

    def test_stopped_and_missing_stats(self):
        row = {"Id": "b"*64, "Created": 1, "Image": "demo"}
        raw = {"Name": "/web", "RestartCount": 0, "State": {"Status": "exited"}}
        with patch.object(docker, "get", return_value=raw) as get:
            result = docker.container(row)
            self.assertNotIn("health", result)
            self.assertEqual(result["state"], "exited")
            get.assert_called_once()
        raw["State"]["Status"] = "running"
        with patch.object(docker, "get", side_effect=[raw, TimeoutError]):
            self.assertNotIn("memory", docker.container(row))

    def test_allowlist(self):
        row = {"Id": "a"*64, "Created":1, "Image": "demo:1"}
        raw = {"State": {"Status":"running","Health":{"Status":"unhealthy"}}, "Name":"/web",
               "RestartCount":2, "Config":{"Env":["SECRET"]}}
        with patch.object(docker, "get", side_effect=[[row],raw,{"memory_stats":{"usage":0}}]):
            status, items = docker.inventory()
            self.assertEqual(status, "ok")
            self.assertNotIn("SECRET", str(items))
            self.assertNotIn("limit", items[0])
            self.assertEqual(items[0]["memory"], 0)
        with patch.object(docker, "get", return_value=[{"Id":"invalid"}]*101):
            self.assertEqual(docker.inventory(), ("partial", []))
