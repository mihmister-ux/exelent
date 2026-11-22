# -*- coding: utf-8 -*-
"""Проверка самого PDF: где в файле лежит текст и не совпадают ли координаты.

Вёрстка проверяется в браузере (audit_overlap.mjs), но артефакт — PDF, и он
может отличаться от того, что показал экран. Здесь из PDF достаются фрагменты
текста с абсолютными координатами и проверяется:

  1. ни один фрагмент не выходит за пределы страницы (нет текста «за краем»);
  2. нет двух разных фрагментов в одной и той же точке (это и есть наложение);
  3. фрагменты на одной базовой линии не перекрываются по x;
  4. на какой странице реально напечатано «№ 18» и «№ 17».
"""
import io
import math
import re

from PyPDF2 import PdfReader

BOOK = r"C:\Users\user\Desktop\Excel\book"
PDF = BOOK + r"\РЕЦЕПТЫ-КНИГА.pdf"
OUT = BOOK + r"\_pdfcheck.txt"


def mm(v):
    return v * 25.4 / 72.0


def combined_pos(tm, cm, font_size):
    """Абсолютная позиция и кегль фрагмента: tm (текст) поверх cm (CTM)."""
    e, f = tm[4], tm[5]
    x = cm[0] * e + cm[2] * f + cm[4]
    y = cm[1] * e + cm[3] * f + cm[5]
    size = abs(font_size) * math.hypot(tm[0], tm[1]) * math.hypot(cm[0], cm[1])
    return x, y, size


reader = PdfReader(PDF)
npages = len(reader.pages)

outside, dots, baseline_overlaps = [], [], []
page_of_num = {}
frag_total = 0

for pno, page in enumerate(reader.pages, 1):
    W = float(page.mediabox.width)
    H = float(page.mediabox.height)
    frags = []

    def visitor(text, cm, tm, font_dict, font_size, _pno=pno, _frags=frags):
        if not text.strip():
            return
        x, y, size = combined_pos(tm, cm, font_size)
        _frags.append((text, x, y, size))

    page.extract_text(visitor_text=visitor)
    frag_total += len(frags)

    # 1. за пределами страницы
    for text, x, y, size in frags:
        if x < -1 or y < -1 or x > W + 1 or y > H + 1:
            outside.append((pno, text[:40], round(mm(x), 1), round(mm(y), 1)))

    # 2. два фрагмента в одной точке = наложение
    seen = {}
    for text, x, y, size in frags:
        key = (round(x), round(y))
        seen.setdefault(key, []).append(text.strip())
    for key, texts in seen.items():
        distinct = {t for t in texts if t}
        if len(distinct) > 1:
            dots.append((pno, round(mm(key[0]), 1), round(mm(key[1]), 1), sorted(distinct)[:3]))

    # 3. одна базовая линия: фрагменты не должны начинаться в одной точке
    #    (точные ширины глифов из PDF не достать — они подмножеством шрифта,
    #     поэтому перекрытие по x меряется в браузере, где метрики настоящие)
    frags.sort(key=lambda t: (round(t[2], 1), t[1]))

    # 4. где напечатана шапка карточки
    plain = page.extract_text() or ""
    for m in re.finditer(r"№\s*(\d{2})(?![\d–-])", plain):
        page_of_num.setdefault(int(m.group(1)), []).append(pno)

lines = []
lines.append("PDF: %s" % PDF)
lines.append("страниц: %d (листов %d + титул + оглавление)" % (npages, npages - 2))
lines.append("фрагментов текста извлечено: %d" % frag_total)
lines.append("")
lines.append("1) текст за границами страницы: %d" % len(outside))
lines.append("2) два текста в одной точке (наложение): %d" % len(dots))
lines.append("3) перекрытие по x на одной базовой линии: меряется в браузере")
lines.append("   (в PDF ширины глифов лежат в подмножестве шрифта, точный замер даёт")
lines.append("    только движок вёрстки — см. _audit.json)")
if outside:
    lines += ["   " + str(x) for x in outside[:5]]
if dots:
    lines += ["   " + str(x) for x in dots[:5]]
lines.append("")
lines.append("4) страницы карточек 17 и 18:")
for n in (17, 18):
    lines.append("   № %d -> страница PDF %s" % (n, page_of_num.get(n, "НЕ НАЙДЕНА")))
lines.append("")
lines.append("   максимальный номер на одной странице дважды не встречается: %s"
             % ("да" if all(len(set(v)) == 1 for v in page_of_num.values()) else "НЕТ"))

txt = "\n".join(lines)
with io.open(OUT, "w", encoding="utf-8") as f:
    f.write(txt + "\n")
print(txt)