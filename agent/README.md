# CloudPulse monitoring agent

The Python agent collects CPU, memory, disk, network, and uptime metrics with psutil. It sends readings to CloudPulse about every 30 seconds. Use Python 3.10 or newer.

Use the [one-command installer](../docs/One-Command-Agent-Installation.md) for new registrations. The [release guide](../docs/Agent-Deployment.md) explains packaging and verification.

## Run from a checkout with existing credentials

These legacy instructions require an existing private configuration. From the repository root on Linux, create the virtual environment and copy the configuration template.

```sh
cd agent
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
if [ ! -e .env ]; then cp .env.example .env; fi
chmod 600 .env
```

Edit `.env` and supply the server ID and token. Point `CLOUDPULSE_API_URL` to the API base URL ending in `/api/v1`. Use HTTPS for remote API connections. HTTP is permitted for loopback development. Set `DISK_PATH` to the mount you want to track. Shell environment variables override `.env`.

Send one reading to verify the credentials, then run continuously.

```sh
.venv/bin/python agent.py --once
.venv/bin/python agent.py
```

The server's details page shows its last telemetry receipt time after the first reading. Keep the agent token in the local configuration file. New registration responses never contain permanent keys.

## Install on Linux with systemd

For new servers use the dashboard command from any directory. The manual steps below are for legacy credentials only. The installer can use Python 3.11 alongside the system Python on Amazon Linux 2023. For replacement instances see the [Beanstalk installation hook](../docs/AWS-Deployment.md#7-verify-live-monitoring-and-recovery).

From the repository root, run the installer with an account that has sudo access. On Debian or Ubuntu, install the distribution's Python 3 and venv packages if they are missing.

```sh
sudo bash agent/install.sh
sudoedit /etc/cloudpulse-agent/agent.env
sudo systemctl enable --now cloudpulse-agent
sudo journalctl -u cloudpulse-agent -n 30
```

The installer keeps an existing agent configuration. Restart the service with `sudo systemctl restart cloudpulse-agent` after changing that configuration.

The agent attempts delivery up to three times per reading for transient connection or server failures. The same payload is used on each retry. When all attempts fail, the continuous agent logs the failure and moves on to the next reading. The agent keeps readings in memory. A configuration or credential failure exits the process so it can be corrected.
