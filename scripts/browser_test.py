"""Start an ephemeral loopback server for the project's integration suite."""
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = "http://127.0.0.1:" + str(port)
server = subprocess.Popen([sys.executable, "-m", "uvicorn", "backend.app:app",
                           "--host", "127.0.0.1", "--port", str(port), "--no-access-log"], cwd=root)
try:
    for _ in range(50):
        if server.poll() is not None:
            raise RuntimeError("Local API failed to start")
        try:
            with urlopen(url + "/api/health", timeout=.4) as response:
                if response.status == 200:
                    break
        except OSError:
            time.sleep(.2)
    else:
        raise RuntimeError("API did not become ready")
    subprocess.run(["node", "verify.mjs"], cwd=root/"frontend", check=True,
                   env=dict(os.environ, WAVELAB_URL=url))
finally:
    server.terminate()
    server.wait(timeout=10)
