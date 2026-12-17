"""Exercise the bootstrap's actual checks inside Git Bash without any privileged operations."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

from package_release import TARGET


class BootstrapTest(unittest.TestCase):
    def probe(self, system="ubuntu:24.04", mode="ready"):
        # Cut off before system mutations. All fixture writes stay in TemporaryDirectory.
        script, _ = (TARGET / "install.sh").read_text().split("install -d -m 755")
        script = script.replace("read -r code", "read -r code <<< " + "x" * 43)
        script = script.replace("$EUID", "0").replace("/etc/os-release", "./os-release")
        script = script.replace("export PATH=/usr/sbin:/usr/bin:/sbin:/bin", "")
        script = script.replace("/run/systemd/system", ".").replace("/run/", "./")
        script = script.replace("/opt/", "./opt/").replace("/etc/", "./etc/").replace("/tmp/", "./")
        prelude = """
uname() { if [[ $1 == -s ]]; then echo Linux; else echo x86_64; fi; }
flock() { :; }
systemctl() { exit 99; }
apt-get() { echo apt-get; }
dnf() { echo dnf; }
python3() { [[ $fixture != missing || $* != *ensurepip* ]]; }
python3.11() { python3 "$@"; }
curl() {
    [[ $* == *installation-status* ]] && return 0
    [[ $fixture == network ]] && return 22
    [[ $fixture == interrupt ]] && { kill -INT $$; return 1; }
    if [[ $fixture == corrupt ]]; then echo wrong > "${!#}"; else : > "${!#}"; fi
}
"""
        with tempfile.TemporaryDirectory() as root:
            Path(root, "os-release").write_text("ID=" + system.replace(":", "\nVERSION_ID=") + "\n", newline="\n")
            if mode == "existing":
                Path(root, "etc/cloudpulse-agent").mkdir(parents=True)
                Path(root, "etc/cloudpulse-agent/agent.env").touch()
            Path(root, "probe.sh").write_text(prelude + "fixture=" + mode + "\n" + script, newline="\n")
            result = subprocess.run([os.environ.get("TEST_BASH", "bash"), "probe.sh",
                                     "https://test.invalid/api/v1", "a" * 24, "1.0.0",
                                     "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
                                     "fresh"], cwd=root, input="", text=True, capture_output=True)
            self.assertFalse(list(Path(root).glob("cloudpulse-agent.*")))
            self.assertNotIn("x" * 43, result.stdout + result.stderr)
            return result

    def test_package_selection(self):
        for distro in ["ubuntu:22.04", "ubuntu:24.04", "debian:12", "amzn:2023"]:
            with self.subTest(distro=distro):
                missing = self.probe(distro, "missing")
                self.assertEqual(missing.returncode, 0, missing.stderr)
                self.assertIn("dnf" if distro.startswith("amzn") else "apt-get", missing.stdout)
        ready = self.probe()
        self.assertEqual(ready.returncode, 0, ready.stderr)
        self.assertNotIn("apt-get", ready.stdout)

    def test_fail_closed(self):
        self.assertIn("Unsupported OS", self.probe("unsupported:1").stderr)
        self.assertIn("already installed", self.probe(mode="existing").stderr)
        self.assertIn("verification failed", self.probe(mode="corrupt").stderr)
        for mode in ("network", "interrupt"):
            self.assertNotEqual(self.probe(mode=mode).returncode, 0)
