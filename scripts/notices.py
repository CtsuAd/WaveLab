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
# Attribution for the numeric conventions implemented in simulation/random.ts.
import numpy as np
from importlib.metadata import distribution

np_license = next(x for x in distribution("numpy").files if str(x).endswith("dist-info/licenses/LICENSE.txt"))
chunks.extend([
    "\nBrowser random number generation · NumPy conventions, PCG64 and SeedSequence\n",
    np_license.read_text(encoding="utf8").split("----")[0],
    "\n".join(line.rstrip() for line in (Path(np.__file__).parent/"random/LICENSE.md").read_text(encoding="utf8").splitlines()),
    "PCG and seeding algorithms\nCopyright 2014 Melissa O'Neill <oneill@pcg-random.org>\n"
    "Copyright 2015 Robert Kern <robert.kern@gmail.com>\n"
    "Copyright (c) 2015 Melissa E. O'Neill\nCopyright (c) 2019 NumPy Developers",
    "MIT License\n\nPermission is hereby granted" +
    (root/"node_modules/react/LICENSE").read_text(encoding="utf8").split("Permission is hereby granted",1)[1]
])
(root/"THIRD_PARTY_NOTICES.txt").write_text("\n".join(chunks), encoding="utf-8")
