import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch, MagicMock
from urllib.error import HTTPError, URLError
import zipfile

from enroll import send
from package_release import build, TARGET


class ReleaseTest(unittest.TestCase):
    def test_manifest_and_allowlist(self):
        manifest = json.loads((TARGET / "manifest.json").read_bytes())
        archive = build()
        self.assertEqual(archive, (TARGET / "agent.zip").read_bytes())
        self.assertEqual(hashlib.sha256(archive).hexdigest(), manifest["packageHash"])
        self.assertEqual(hashlib.sha256((TARGET / "install.sh").read_bytes()).hexdigest(), manifest["scriptHash"])
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            self.assertTrue(all(".env" not in n and ".." not in n and not n.startswith("/") for n in z.namelist()))
            self.assertEqual(z.read("VERSION").decode().strip(), manifest["version"])

    def test_installer_archive_checks(self):
        # Execute the exact Python block embedded in the bootstrap, never its root operations.
        script = (TARGET / "install.sh").read_text()
        extractor = script.split("<<'PY'\n")[1].split("\nPY\n")[0]
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "input.zip"
            dest = Path(tmp) / "output"
            def extract():
                return subprocess.run([sys.executable, "-I", "-", source, dest, Path("VERSION").read_text().strip()],
                                      input=extractor, capture_output=True, text=True).returncode
            source.write_bytes(build()[:80])
            self.assertNotEqual(extract(), 0)
            source.write_bytes(build())
            with zipfile.ZipFile(source, "a") as z:
                z.writestr("../escape", "test")
            self.assertNotEqual(extract(), 0)
            self.assertFalse(dest.exists())
            source.write_bytes(build())
            self.assertEqual(extract(), 0)
            self.assertTrue((dest / "agent.py").exists())

    @patch("enroll.time.sleep")
    @patch("enroll.build_opener")
    def test_cold_start_and_retry_bound(self, factory, sleep):
        api = "https://example.test/api/v1"
        opener = factory.return_value
        response = MagicMock()
        response.__enter__.return_value.status = 201
        response.__enter__.return_value.read.return_value = json.dumps({"agentToken": "x" * 43})
        opener.open.side_effect = [URLError("test"), URLError("test"), response]
        self.assertEqual(send(api, "1" * 24, "y" * 43), "x" * 43)
        self.assertEqual([call.args[0] for call in sleep.call_args_list], [2, 4])
        self.assertNotIn("y" * 43, opener.open.call_args.args[0].full_url)
        opener.open.side_effect = HTTPError(api, 401, "test", {}, None)
        with self.assertRaisesRegex(SystemExit, "expired"):
            send(api, "1" * 24, "y" * 43)
        opener.open.side_effect = URLError("test")
        with self.assertRaisesRegex(SystemExit, "Could not reach"):
            send(api, "1" * 24, "y" * 43)
        self.assertEqual(opener.open.call_count, 7)

    def test_shell_syntax_and_rejection(self):
        bash = os.environ.get("TEST_BASH", "bash")
        for path in [TARGET / "install.sh", Path("install.sh"), Path("uninstall.sh")]:
            result = subprocess.run([bash, "-n"], input=path.read_bytes(), capture_output=True)
            self.assertEqual(result.returncode, 0)
        result = subprocess.run([bash], input=(TARGET / "install.sh").read_bytes(), capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertRegex(result.stderr.decode(), "Administrator permission|Copy the entire")
