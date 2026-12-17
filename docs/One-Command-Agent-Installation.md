# Connect a Linux server

This feature is a release candidate. Check [deployment and verification](Agent-Deployment.md) before using it on a live machine. If you only want availability or response times, open **Monitors** and add an authorized URL. A website address cannot provide machine CPU or memory.

## Before you start

Use a test machine you administer. The installer targets Ubuntu 22.04 and 24.04, Debian 12 and Amazon Linux 2023 on x86_64 and ARM64. These combinations still need real host verification. Use a normal Bash terminal with sudo, curl, systemd, flock, standard Linux utilities and working CA certificates. Outbound HTTPS must reach CloudPulse, the package repositories and PyPI. No public IP, inbound monitoring port, Git, AWS credentials or database password is needed.

## Three steps

1. In CloudPulse, open **Servers → Add Server**. Enter a label such as Smart Safar Production. Provider and hostname are optional. Select **Continue to Installation**.
2. Choose **Copy Installation Command** and paste once into the target machine's Bash terminal. Press Enter and authorize sudo if asked. The installer selects Python, creates a virtual environment, verifies downloads, configures the service and waits for delivery. A cold start or package update can take several minutes. Leave the terminal open.
3. Wait for **Connected successfully** and a recent **Last seen**. The same page shows CPU, memory, disk, uptime and history. Readings normally arrive every 30 seconds. Network rates need two consecutive chart buckets. A Live socket alone does not confirm an agent.

The command contains a ten-minute single-use secret by default. Keep it out of tickets, screenshots, logs and shared terminals. The leading space can help with Bash history when ignorespace is enabled. It cannot guarantee privacy. Clipboard managers, shell history, terminal recording and sudo input auditing may retain it. Use a private session, avoid shell tracing and clear the clipboard. Generate a new command if lost or exposed. Revoke access if someone may have already used it.

## Open the terminal

- **AWS EC2** — Open AWS Console in the instance region. Go to EC2 → Instances, select the test machine, click Connect and choose EC2 Instance Connect or Session Manager if configured. Connect to the operating system, then paste the command. CloudShell measures a different computer.
- **Elastic Beanstalk** — Find the environment's EC2 instance and connect as above. Automatic replacement loses the local install. Plan a deployment hook with a separately managed identity per concurrent instance. Never bake a one-time command into an image.
- **Azure** — Virtual machines → your VM → Connect → SSH or Bastion.
- **Google Cloud** — Compute Engine → VM instances → SSH.
- **DigitalOcean** — Droplets → your Droplet → Console.
- **VPS or local Linux** — Use your provider's console, normal SSH, or Terminal on the machine.

## EC2 acceptance test

Use a disposable instance first. Confirm the server name and detected hostname, then run `sudo systemctl is-enabled cloudpulse-agent` and `sudo systemctl is-active cloudpulse-agent`. Check two readings and refresh the dashboard. Stop only this test agent with `sudo systemctl stop cloudpulse-agent`. Wait longer than the configured offline window (default 120 seconds plus a job interval). Check Offline and Incidents. Run `sudo systemctl start cloudpulse-agent` and verify Online, incident recovery and preserved history. Test a reboot on this disposable machine. Follow [cleanup instructions](Agent-Troubleshooting.md) after testing.
