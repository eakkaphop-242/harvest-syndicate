#!/usr/bin/env python3
"""Verify docs consistency.

- docs/core/00-feature-map.md: every feature row has a valid status (source of truth for features)
- docs/core/28-project-status-and-decision-log.md: summary counts match the Feature Map
- README.md: stays a short overview — must link the key entry docs (so humans and AI can find everything)
- every relative Markdown link in the repo resolves
"""

from collections import Counter
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[4]
FEATURE_MAP = ROOT / "docs" / "core" / "00-feature-map.md"
README = ROOT / "README.md"
STATUS = ROOT / "docs" / "core" / "28-project-status-and-decision-log.md"
# README ต้องลิงก์ไปเอกสารหลักเหล่านี้ (ทางเข้าเดียวของคน/AI)
README_REQUIRED_LINKS = [
    "AGENTS.md",
    "docs/README.md",
    "docs/core/28-project-status-and-decision-log.md",
    "docs/core/14-time-and-core-decisions.md",
    "docs/core/00-feature-map.md",
    "docs/core/01-open-questions.md",
    "docs/proposals/README.md",
]
README_MAX_BYTES = 20_000  # README เป็นหน้าภาพรวม + ลิงก์ ห้ามกลับไปใส่เนื้อหางานทั้งหมด

VALID_STATUSES = {
    "ชัดระดับแนวคิด",
    "ต้องทำสูตร",
    "เสนอเพิ่ม",
    "ยังไม่กลม",
    "ยังไม่จบ",
}


LINK_RE = re.compile(r"\]\(([^)\s]+)\)")
SKIP_DIRS = {"node_modules", ".git", "dist"}


def check_links() -> list[tuple[str, str]]:
    broken = []
    for md in ROOT.rglob("*.md"):
        if SKIP_DIRS & set(md.relative_to(ROOT).parts):
            continue
        for link in LINK_RE.findall(md.read_text(encoding="utf-8")):
            if re.match(r"^[a-z][a-z0-9+.-]*:", link, re.I) or link.startswith("#"):
                continue  # http(s)://, mailto:, file://, anchors
            target = link.split("#", 1)[0]
            if target and not (md.parent / target).exists():
                broken.append((str(md.relative_to(ROOT)), link))
    return broken


def main() -> int:
    fm_text = FEATURE_MAP.read_text(encoding="utf-8")
    st_text = STATUS.read_text(encoding="utf-8")
    rm_text = README.read_text(encoding="utf-8")

    fm_rows = re.findall(r"^\| ([A-Z]\d+) \| .*? \| `([^`]+)` \|", fm_text, re.M)
    if not fm_rows:
        print("ERROR: No feature rows found in docs/core/00-feature-map.md", file=sys.stderr)
        return 1

    bad_fm = [(fid, st) for fid, st in fm_rows if st not in VALID_STATUSES]
    if bad_fm:
        print(f"ERROR: Invalid statuses in feature map: {bad_fm}", file=sys.stderr)
        return 1

    ids = [fid for fid, _ in fm_rows]
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        print(f"ERROR: Duplicate feature IDs in feature map: {dup}", file=sys.stderr)
        return 1

    counts = Counter(st for _, st in fm_rows)
    total = len(fm_rows)

    total_match = re.search(r"ทั้งหมด\s+\*\*(\d+)\s+ระบบย่อย\*\*", st_text)
    if not total_match or int(total_match.group(1)) != total:
        found = total_match.group(1) if total_match else "missing"
        print(f"ERROR: docs/core/28 total count is {found}, expected {total}", file=sys.stderr)
        return 1

    for status in VALID_STATUSES:
        m = re.search(rf"\|\s*[^|]*`{re.escape(status)}`\s*\|\s*\*\*(\d+)\*\*\s*\|", st_text)
        if not m or int(m.group(1)) != counts[status]:
            found = m.group(1) if m else "missing"
            print(f"ERROR: docs/core/28 summary for '{status}' is {found}, expected {counts[status]}", file=sys.stderr)
            return 1

    missing = [p for p in README_REQUIRED_LINKS if f"]({p}" not in rm_text]
    if missing:
        print(f"ERROR: README.md must link the key docs: {missing}", file=sys.stderr)
        return 1
    size = len(rm_text.encode("utf-8"))
    if size > README_MAX_BYTES:
        print(f"ERROR: README.md is {size} bytes (max {README_MAX_BYTES}) — move details to docs/core/28 or a doc and link it", file=sys.stderr)
        return 1

    # Verify every relative link in every Markdown file resolves (กันลิงก์เสียตอนย้าย/เปลี่ยนชื่อไฟล์)
    broken = check_links()
    if broken:
        for src, link in broken:
            print(f"ERROR: Broken link in {src}: {link}", file=sys.stderr)
        return 1

    print(f"OK: {total} features verified (Feature Map ↔ docs/core/28 counts, README links) ({dict(counts)})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
