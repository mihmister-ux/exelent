# -*- coding: utf-8 -*-
"""Dump recipes 1-8 from the parsed JSON (source: РЕЦЕПТ 1.docx) for inspection."""
import json
import io

d = json.load(open(r"C:\Users\user\Desktop\Excel\book\recipes_clean.json", encoding="utf-8"))
out = io.open(r"C:\Users\user\Desktop\Excel\book\_r1_8.txt", "w", encoding="utf-8")
for r in d["recipes"]:
    if r["num"] <= 8:
        out.write("=== %02d %s\n" % (r["num"], r["title"]))
        out.write("  raw: %s\n" % r.get("raw_title"))
        out.write("  time=%r servings=%r\n" % (r.get("time"), r.get("servings")))
        for g in r["groups"]:
            out.write("  [%s]\n" % (g[0] or "-"))
            for it in g[1]:
                out.write("    - %s\n" % it)
        for i, s in enumerate(r["steps"], 1):
            out.write("  %d. %s\n" % (i, s))
        if r.get("notes"):
            out.write("  notes: %r\n" % r["notes"])
        if r.get("warning"):
            out.write("  WARN: %s\n" % r["warning"])
        out.write("\n")
out.close()
print("ok")
