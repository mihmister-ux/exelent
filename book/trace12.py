# -*- coding: utf-8 -*-
import json
import re
from PyPDF2 import PdfReader

B = r"C:\Users\user\Desktop\Excel\book"
c = {x["num"]: x for x in json.load(open(B + r"\recipes_clean.json", encoding="utf-8"))["recipes"]}[12]
print("JSON step4:", repr(c["steps"][3]))
print("JSON warning:", repr(c.get("warning")))

html = open(B + r"\recipe-book.html", encoding="utf-8").read()
i = html.find("Отправить в духовку")
print("HTML slice:", repr(html[i - 20:i + 160]))

r = PdfReader(B + r"\РЕЦЕПТЫ-КНИГА.pdf")
for pi, p in enumerate(r.pages, 1):
    t = re.sub(r"\s+", " ", p.extract_text())
    if "до готовности" in t:
        j = t.find("до готовности")
        print("page", pi, ":", repr(t[max(0, j - 90):j + 30]))
