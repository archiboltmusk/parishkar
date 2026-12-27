#!/usr/bin/env python3
"""Check modified JS files with node --check and auto-bump sw.js VERSION."""
import re
import subprocess
import sys
from pathlib import Path

NODE = "/opt/homebrew/bin/node"
ROOT = Path(__file__).resolve().parent.parent
SW = ROOT / "sw.js"

def main():
    dry_run = "--dry-run" in sys.argv
    st = subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT, text=True)
    js_files = []
    for line in st.splitlines():
        if len(line) > 3:
            p = line[3:].strip()
            if p.endswith(".js") and (ROOT / p).exists():
                js_files.append(p)
    for jf in js_files:
        res = subprocess.run([NODE, "--check", jf], cwd=ROOT, capture_output=True, text=True)
        if res.returncode != 0:
            print(f"SYNTAX ERROR in {jf}:\n{res.stderr}", file=sys.stderr)
            sys.exit(1)
    print(f"Checked {len(js_files)} modified JS file(s): OK")

    sw_text = SW.read_text(encoding="utf-8")
    m = re.search(r"const VERSION = 'kasa-v2-(\d+)';", sw_text)
    if not m:
        print("Could not find kasa-v2-NNN in sw.js", file=sys.stderr)
        sys.exit(1)
    cur = int(m.group(1))
    nxt = cur + 1
    if dry_run:
        print(f"[dry-run] Would bump sw.js: kasa-v2-{cur} -> kasa-v2-{nxt}")
        return
    SW.write_text(sw_text.replace(f"kasa-v2-{cur}", f"kasa-v2-{nxt}", 1), encoding="utf-8")
    print(f"Bumped sw.js: kasa-v2-{cur} -> kasa-v2-{nxt}")
    print("Next: git add <files> sw.js && git commit -m '...' && git pull --rebase origin main && git push origin main")

if __name__ == "__main__":
    main()
