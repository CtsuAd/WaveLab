"""Collect licenses of shipped browser dependencies from the locked install."""
from pathlib import Path
import json
root = Path(__file__).resolve().parents[1] / "frontend"
chunks = ["WaveLab browser build. Third-party notices and licenses follow."]
for pkg, item in json.loads((root/"package-lock.json").read_text())["packages"].items():
    if not pkg or item.get("dev"):
        continue
    folder = root/pkg
    if not folder.is_dir():
        continue
    chunks.append("\n"+pkg.split("/")[-1]+" "+item["version"]+"\n")
    notices = [f for f in folder.iterdir() if f.name.upper().startswith(("LICENSE", "NOTICE")) and f.is_file()]
    if not notices:
        raise ValueError("Check license for "+pkg)
    chunks.extend(f.read_text(encoding="utf-8") for f in notices)
(root/"THIRD_PARTY_NOTICES.txt").write_text("\n".join(chunks), encoding="utf-8")
