#!/usr/bin/env python3
"""Publish docs/ to the GitHub Wiki (read-only mirror).

Source of truth stays in the repo (docs/, README.md). The wiki is regenerated from it:
every page is overwritten, so never edit pages in the wiki UI — edit the repo via PR.

    python3 scripts/sync-wiki.py --out /tmp/wiki      # build pages into a folder (preview)
    python3 scripts/sync-wiki.py --push               # clone <repo>.wiki.git, rebuild, commit, push

The wiki git repo only exists after someone creates the first wiki page on github.com once.
"""
import argparse
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = "eakkaphop-242/harvest-syndicate"
BLOB = f"https://github.com/{REPO}/blob/main/"
TREE = f"https://github.com/{REPO}/tree/main/"
RAW = f"https://raw.githubusercontent.com/{REPO}/main/"
MEDIA = f"https://media.githubusercontent.com/media/{REPO}/main/"  # Git LFS files (raw.* only serves the pointer)
LFS_EXT = {".png", ".jpg", ".jpeg", ".webp"}  # see .gitattributes
NO_LFS_DIR = "docs/assets/"  # plain git (see .gitattributes)
ROOT = Path(__file__).resolve().parent.parent
IMG_EXT = {".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp"}

GROUPS = [
    ("📌 เริ่มที่นี่", ["README.md", "CONTRIBUTING.md"]),
    ("🧭 ภาพรวม & การตัดสินใจ", "docs/core"),
    ("🎮 สเปกระบบเกม", "docs/game-design"),
    ("📊 เทียบเกมอ้างอิง", "docs/benchmarks"),
    ("🛠️ เทคนิค", "docs/tech"),
    ("📎 ไฟล์อ้างอิง", "docs/references"),
    ("🎨 งานภาพ (ทีม UX)", ["docs/05-art-controls-ui-spec.md"]),
]
SPECIAL_NAMES = {"README.md": "Project-Overview", "CONTRIBUTING.md": "Contributing", "docs/README.md": "Home"}


def page_name(rel: str) -> str:
    if rel in SPECIAL_NAMES:
        return SPECIAL_NAMES[rel]
    stem = Path(rel).stem
    return "-".join(w if w.isdigit() else w.capitalize() for w in stem.split("-"))


def collect():
    pages = {"docs/README.md": page_name("docs/README.md")}
    groups = []
    for title, src in GROUPS:
        files = src if isinstance(src, list) else sorted(
            str(p.relative_to(ROOT)) for p in (ROOT / src).glob("*.md"))
        for f in files:
            pages[f] = page_name(f)
        groups.append((title, files))
    return pages, groups


def title_of(rel: str) -> str:
    for line in (ROOT / rel).read_text(encoding="utf-8").splitlines():
        if line.startswith("# "):
            return line[2:].strip().replace("`", "")
    return page_name(rel)


LINK_RE = re.compile(r"(\]\()([^)\s]+)(\))")
SRC_RE = re.compile(r'((?:src|href)=")([^"]+)(")')


def rewrite(text: str, rel: str, pages: dict) -> str:
    base = (ROOT / rel).parent

    def fix(target: str) -> str:
        if re.match(r"^[a-z][a-z0-9+.-]*:", target, re.I) or target.startswith("#"):
            return target
        path, _, anchor = target.partition("#")
        resolved = (base / path).resolve()
        try:
            rp = str(resolved.relative_to(ROOT))
        except ValueError:
            return target
        if rp in pages:
            return pages[rp] + (f"#{anchor}" if anchor else "")
        if resolved.suffix.lower() in IMG_EXT:
            return (MEDIA if resolved.suffix.lower() in LFS_EXT and not rp.startswith(NO_LFS_DIR) else RAW) + rp
        if resolved.is_dir():
            return TREE + rp
        return BLOB + rp + (f"#{anchor}" if anchor else "")

    text = LINK_RE.sub(lambda m: m.group(1) + fix(m.group(2)) + m.group(3), text)
    return SRC_RE.sub(lambda m: m.group(1) + fix(m.group(2)) + m.group(3), text)


def build(out: Path):
    pages, groups = collect()
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.md"):
        old.unlink()
    for rel, name in pages.items():
        body = rewrite((ROOT / rel).read_text(encoding="utf-8"), rel, pages)
        if name == "Home":
            body = (f'<p align="center"><img src="{RAW}docs/assets/keyart-ai-concept.jpg" '
                    f'alt="Harvest Syndicate AI concept key art" width="720"></p>\n'
                    f'<p align="center"><sub>🤖 Key Art จาก AI (concept เท่านั้น ไม่ใช่หน้าตาในเกม) · '
                    f'หน้าตาในเกมจะใกล้ภาพ pixel 32px ใน <a href="Project-Overview">Project Overview</a></sub></p>\n\n'
                    f"> 📖 Wiki นี้เป็นสำเนาอ่านอย่างเดียวของโฟลเดอร์ `docs/` — ภาพรวมโปรเจกต์ดูที่ "
                    f"[Project Overview](Project-Overview)\n\n" + body)
        (out / f"{name}.md").write_text(body, encoding="utf-8")
    side = ["**[🏠 Home](Home)**", ""]
    for title, files in groups:
        side.append(f"**{title}**")
        side += [f"- [{title_of(f)}]({pages[f]})" for f in files]
        side.append("")
    side.append(f"- [🎨 Art Direction Board]({BLOB}docs/art-direction/index.html)")
    (out / "_Sidebar.md").write_text("\n".join(side) + "\n", encoding="utf-8")
    (out / "_Footer.md").write_text(
        f"⚠️ หน้านี้สร้างอัตโนมัติจาก [`docs/`]({TREE}docs) — **อย่าแก้ใน Wiki** (จะถูกเขียนทับ) "
        f"ให้แก้ใน repo ผ่าน PR แล้วรัน `python3 scripts/sync-wiki.py --push`\n", encoding="utf-8")
    return len(pages)


def git(*args, cwd):
    subprocess.run(["git", *args], cwd=cwd, check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path)
    ap.add_argument("--push", action="store_true")
    a = ap.parse_args()
    if a.out:
        n = build(a.out)
        print(f"built {n} pages into {a.out}")
    if a.push:
        tmp = Path(tempfile.mkdtemp(prefix="wiki-"))
        try:
            git("clone", "-q", f"https://github.com/{REPO}.wiki.git", str(tmp), cwd=ROOT)
        except subprocess.CalledProcessError:
            sys.exit("wiki repo not found — create the first wiki page on github.com once, then rerun")
        n = build(tmp)
        git("add", "-A", cwd=tmp)
        if subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=tmp).returncode == 0:
            print("wiki already up to date")
        else:
            sha = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
            git("commit", "-q", "-m", f"sync wiki from docs/ @ {sha}", cwd=tmp)
            git("push", "-q", cwd=tmp)
            print(f"pushed {n} pages to the wiki")
        shutil.rmtree(tmp, ignore_errors=True)
    if not (a.out or a.push):
        ap.print_help()


if __name__ == "__main__":
    main()
