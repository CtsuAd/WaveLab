"""Build the public artifact from the committed tree and a separate local copy."""
import argparse
from hashlib import sha256
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/"deliveries"
PREFIX = "WaveLab/"
BLOCKED = {".git", ".venv", ".work", "node_modules", "__pycache__", ".pytest_cache",
           "deliveries", ".env", "private_materials", "PROJECT_BRIEF.md"}
LOCAL = ["PROJECT_BRIEF.md", *["private_materials/"+file for file in
          ["README.md", "application.md", "interview.md", "practice.md"]]]


def verify(path: Path, private: bool) -> None:
    with ZipFile(path) as z:
        assert z.testzip() is None
        names = z.namelist()
        assert len(set(names)) == len(names)
        assert all(PREFIX+item in names for item in ("Start_WaveLab.cmd", "frontend/dist/index.html",
                   "docs/WaveLab_Report.pdf", "docs/WaveLab_Guide.docx", "results/data/e6.csv"))
        for name in names:
            assert name.startswith(PREFIX)
            rel = name[len(PREFIX):]
            assert ".." not in Path(rel).parts
            if private and rel in LOCAL:
                continue
            assert not (set(Path(rel).parts) & BLOCKED), rel
            if rel.endswith((".py", ".md", ".tsx", ".ts", ".json", ".txt", ".csv", ".cmd", ".js")):
                body = z.read(name)
                assert bytes(str(ROOT), "utf8") not in body
                assert bytes(str(Path.home()), "utf8") not in body
        assert all((PREFIX+item in names) == private for item in LOCAL)
        print(path.name, len(names), "entries, CRC and file checks passed")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--include-local", action="store_true", help="Also create a private local archive")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    public = OUT/"WaveLab-source.zip"
    subprocess.run(["git", "archive", "--format=zip", "--prefix="+PREFIX,
                    "-o", str(public), "HEAD"], cwd=ROOT, check=True)
    verify(public, False)
    files = [public]
    if args.include_local:
        local = OUT/"WaveLab-local-PRIVATE.zip"
        with ZipFile(public) as src, ZipFile(local, "w", ZIP_DEFLATED) as dest:
            for item in src.infolist():
                dest.writestr(item, src.read(item))
            for rel in LOCAL:
                dest.write(ROOT/rel, PREFIX+rel)
        verify(local, True)
        files.append(local)
    (OUT/"SHA256SUMS.txt").write_text(
        "".join(sha256(p.read_bytes()).hexdigest()+"  "+p.name+"\n" for p in files), encoding="ascii")


if __name__ == "__main__":
    main()
