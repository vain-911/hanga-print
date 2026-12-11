"""Rebuild public/fonts/material-symbols-outlined.woff2 with only the icons used in src/.

Usage:
  npm pack material-symbols && tar xzf material-symbols-*.tgz
  pip install fonttools brotli
  python3 scripts/subset-icons.py package/material-symbols-outlined.woff2
"""
import glob, re, subprocess, sys
from fontTools.ttLib import TTFont

src = sys.argv[1]
names = set(TTFont(src).getGlyphOrder())
words = set()
for p in glob.glob("src/**/*.ts*", recursive=True):
    words |= set(re.findall(r'["\'`]([a-z][a-z0-9_]{1,40})["\'`]', open(p).read()))
used = sorted(w for w in words if w in names)
print(f"{len(used)} icons")
subprocess.run([
    "pyftsubset", src, "--glyphs=" + ",".join(used),
    "--text=abcdefghijklmnopqrstuvwxyz0123456789_", "--layout-features=*",
    "--no-layout-closure", "--flavor=woff2",
    "--output-file=public/fonts/material-symbols-outlined.woff2",
], check=True)
