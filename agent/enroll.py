"""Installer-only HTTPS exchange. No secrets in argv, stdout or exception messages."""
import json
import re
import sys
import time
from urllib.error import HTTPError
from urllib.request import Request, build_opener

from services.api_client import _NoRedirect


def send(api, server, token, failed=False):
    path = "installation-status" if failed else "enroll"
    body = {"serverId": server}
    if failed:
        body["state"] = "failed"
    request = Request(f"{api}/agent/{path}", data=json.dumps(body).encode(),
                      headers={"Content-Type": "application/json", "Authorization": "Bearer " + token})
    opener = build_opener(_NoRedirect())
    for attempt in range(3):
        try:
            with opener.open(request, timeout=10 if failed else 90) as response:
                if failed:
                    return
                result = json.loads(response.read(1024))
                key = result.get("agentToken")
                if response.status != 201 or not isinstance(key, str) or not re.fullmatch(r"[\w-]{43}", key, re.ASCII):
                    raise ValueError()
                return key
        except HTTPError as error:
            error.close()
            if error.code in (401, 403):
                sys.exit("Setup expired, invalid or used. Generate a new command.")
            if error.code not in (408, 429, 500, 502, 503, 504):
                raise
        except OSError:
            pass
        if failed or attempt == 2:
            sys.exit("Could not reach CloudPulse. Check HTTPS and generate a new command.")
        print("CloudPulse is taking longer than expected. Retrying…", file=sys.stderr)
        time.sleep(2 ** (attempt + 1))


if __name__ == "__main__":
    try:
        api, server, destination, mode = sys.argv[1:]
        if mode == "failed":
            from config import read_env_file
            from pathlib import Path
            send(api, server, read_env_file(Path(destination))["AGENT_TOKEN"], True)
        else:
            token = send(api, server, sys.stdin.readline().strip())
            with open(destination, "x", encoding="ascii") as stream:
                stream.write(f"CLOUDPULSE_API_URL={api}\nSERVER_ID={server}\nAGENT_TOKEN={token}\nHTTP_TIMEOUT_SECONDS=45\n")
    except Exception:
        sys.exit("Setup could not finish. Check the API and generate a new command.")
