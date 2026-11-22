# -*- coding: utf-8 -*-
"""Compare md recipe headings with the previously parsed JSON."""
import io
import json
import re

md = io.open(r"C:\Users\user\Desktop\Excel\book\recepty.md", encoding="utf-8").read()
heads = re.findall(r"^РЕЦЕПТ\s+(\d+)\.\s*(.+)$", md, re.M)
print("md headings:", len(heads), "first", heads[0][0], "last", heads[-1][0])
nums = [int(n) for n, _ in heads]
print("contiguous 9..73:", nums == list(range(9, 74)))

d = json.load(open(r"C:\Users\user\Desktop\Excel\book\recipes_clean.json", encoding="utf-8"))
by = {r["num"]: r for r in d["recipes"]}
out = io.open(r"C:\Users\user\Desktop\Excel\book\_titles.txt", "w", encoding="utf-8")
missing = []
for n, raw in heads:
    n = int(n)
    j = by.get(n)
    if not j:
        missing.append(n)
        continue
    out.write("%02d | md=%-90s | json=%-55s | warn=%s\n" % (
        n, raw.strip()[:90], j["title"], (j.get("warning") or "")[:40]))
out.write("\nmissing in json: %r\n" % missing)
# recipes 1..8 present in json?
out.write("json nums 1..8: %r\n" % sorted([r["num"] for r in d["recipes"] if r["num"] <= 8]))
out.write("total json: %d\n" % len(d["recipes"]))
out.close()
print("ok")
