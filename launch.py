"""Local launcher. Open the default browser only after a successful HTTP probe."""
import argparse
import os
from pathlib import Path
import socket
from threading import Thread
import time
from urllib.request import urlopen
import webbrowser
import uvicorn
from backend.app import app

ROOT = Path(__file__).resolve().parent


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Probe UI and health, then exit")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    os.chdir(ROOT)
    if not (ROOT/"frontend/dist/index.html").is_file():
        raise SystemExit("Missing frontend build. Run npm ci and npm run build in frontend.")
    with socket.socket() as listener:
        try:
            listener.bind(("127.0.0.1", 8765))
        except OSError:
            listener.bind(("127.0.0.1", 0))
        url = f"http://127.0.0.1:{listener.getsockname()[1]}"
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning", access_log=False))
        ok = []

        def probe() -> None:
            for _ in range(120):
                if server.started:
                    break
                time.sleep(.05)
            try:
                with urlopen(url+"/api/health", timeout=4) as response:
                    assert b"ready" in response.read()
                with urlopen(url, timeout=4) as response:
                    assert b"WaveLab" in response.read()
                ok.append(True)
                print("WaveLab ready at", url, flush=True)
                if not args.check and not args.no_browser:
                    webbrowser.open(url)
            finally:
                if args.check:
                    server.should_exit = True

        thread = Thread(target=probe, daemon=True)
        thread.start()
        print("Press Ctrl+C in this window to stop WaveLab.")
        try:
            server.run(sockets=[listener])
        except KeyboardInterrupt:
            pass
        if args.check and not ok:
            raise SystemExit("Probe failed")


if __name__ == "__main__":
    main()
