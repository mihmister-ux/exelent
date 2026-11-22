# -*- coding: utf-8 -*-
"""Подбор порядка карточек внутри раздела: минимум страниц, максимум заполнения.

Читает высоты блоков из _manifest-прогона (реальный замер Chrome), перебирает
варианты порядка и печатает лучшие. Порядок «по номеру» остаётся красивым,
поэтому варианты сравниваются и по внешнему виду.
"""
import json
import re

BOOK = r"C:\Users\user\Desktop\Excel\book"
GAP = 4.0
PAGE = 267.0

layout = json.load(open(BOOK + r"\_layout.json", encoding="utf-8"))
heights = {}
for s in layout:
    for it in s["items"]:
        if it["kind"] == "card":
            heights[it["num"]] = it["mm"]
heads = 0.0
for s in layout:
    for it in s["items"]:
        if it["kind"] == "head":
            break

cats = json.load(open(BOOK + r"\_build.json", encoding="utf-8"))["categories"]
print("категорий:", len(cats), "карточек:", len(heights))


def pack(nums, order):
    """Пакер: по порядку, карточка целиком, не больше PAGE."""
    pages, cur, used = [], [], 0.0
    for n in order:
        need = heights[n] + (GAP if cur else 0)
        if used + need > PAGE and cur:
            pages.append((cur, used))
            cur, used = [], 0.0
            need = heights[n]
        cur.append(n)
        used += need
    if cur:
        pages.append((cur, used))
    return pages


def score(pages):
    n = len(pages)
    fills = [u for _, u in pages]
    return (n, -(sum(fills) / n), -min(fills))


def best_fit_decreasing(nums):
    """По убыванию высоты — классика для минимума страниц."""
    return sorted(nums, key=lambda x: -heights[x])


def by_number(nums):
    return sorted(nums)


def snake(nums):
    """Чередование больших и маленьких — ровно заполняет широкие листы."""
    s = sorted(nums, key=lambda x: -heights[x])
    out = []
    while s:
        out.append(s.pop(0))
        if s:
            out.append(s.pop())
    return out


for name, fn in (("по номеру", by_number), ("крупные вперёд", best_fit_decreasing), ("змейка", snake)):
    total = 0
    fills = []
    per = []
    for c in cats:
        pass
    # категории восстановим из recall: раздел начинается на листе с шапкой
    order_nums = []
    sections = []
    cur = []
    for s in layout:
        has_head = any(it["kind"] == "head" for it in s["items"])
        if has_head and cur:
            sections.append(cur)
            cur = []
        cur.extend(it["num"] for it in s["items"] if it["kind"] == "card")
    if cur:
        sections.append(cur)
    for sec in sections:
        pg = pack(sec, fn(sec))
        total += len(pg)
        fills += [u for _, u in pg]
        per += [len(p) for p, _ in pg]
    print("%-14s страниц %2d  среднее заполнение %5.1f%%  мин %5.1f%%  карточек/лист %.2f"
          % (name, total, sum(fills) / len(fills) / PAGE * 100,
             min(fills) / PAGE * 100, sum(per) / len(per)))
