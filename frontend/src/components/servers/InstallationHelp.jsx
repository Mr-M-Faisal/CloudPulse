import Link from "next/link";

export default function InstallationHelp() {
  return (
    <div className="grid gap-3 text-sm leading-6 text-muted">
      <details>
        <summary className="cursor-pointer font-semibold text-ink">How do I open my server terminal?</summary>
        <ul className="mt-3 grid list-disc gap-2 pl-5">
          <li>AWS EC2 — Open AWS Console → EC2 → Instances. Select the instance, click Connect and use EC2 Instance Connect or Session Manager if available.</li>
          <li>Elastic Beanstalk — Find the environment’s underlying EC2 instance and connect as above. Replacement instances need deployment integration with their own credentials.</li>
          <li>Azure — Open Virtual machines, choose your VM and use Connect → SSH or Bastion.</li>
          <li>Google Cloud — Open Compute Engine → VM instances and choose SSH.</li>
          <li>DigitalOcean — Select the Droplet and open its console.</li>
          <li>Linux VPS — Use the provider console or your usual SSH connection.</li>
          <li>Local Linux — Open Terminal on the computer you want to monitor.</li>
        </ul>
        <p className="mt-2">Paste and run the command there. Never run it on a different computer.</p>
      </details>
      <details>
        <summary className="cursor-pointer font-semibold text-ink">Troubleshoot installation</summary>
        <p>Check sudo access, curl, systemd, the server clock and outbound HTTPS to CloudPulse, PyPI and package mirrors. A sleeping backend may take a minute. Wait for retries to finish.</p>
        <p>Check <code>sudo systemctl status cloudpulse-agent</code> and <code>sudo journalctl -u cloudpulse-agent -n 30</code>. If setup failed, generate a new command for this registration. Never share the command or configuration.</p>
      </details>
      <details>
        <summary className="cursor-pointer font-semibold text-ink">Uninstall the managed agent</summary>
        <p>On that host, run <code className="break-all">sudo bash /opt/cloudpulse-agent/current/uninstall.sh --confirm</code>. Revoke access here separately. Both actions keep history. Removing a server removes dashboard access to its history.</p>
      </details>
      <Link className="text-brand" href="/monitors">Only checking a website or API? Create a URL monitor instead.</Link>
    </div>
  );
}
