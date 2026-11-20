import { describe, expect, it } from "vitest";

import type { ShelfItem } from "@/db/types";

import {
  EMPTY_ITEM_DRAFT,
  draftFromItem,
  draftProblem,
  markCodeFromNote,
  patchFromDraft,
  supplierChoices,
  type EditItemDraft,
} from "./edit-item-form";

/*
  Характеризация формы «Изменить позицию» до выноса из компонента.
  Здесь зафиксировано то, что сейчас делает `handleSave`: очистка полей,
  правило «пустая дата → null», судьба `rawExpires` и — намеренно, как есть —
  то, что стёртый код ЧЗ оставляет старую заметку `ЧЗ: …` нетронутой.
*/

const baseItem: ShelfItem = {
  id: "item-1",
  name: "Пульмотаб",
  supplier: "Алфит",
  receivedAt: "2026-09-18",
  expiresAt: "2026-09-29",
  marked: false,
  status: "in_stock",
  note: null,
  excelSheet: "Алфит",
  excelRow: 12,
  rawExpires: null,
};

const draft = (over: Partial<EditItemDraft> = {}): EditItemDraft => ({
  ...EMPTY_ITEM_DRAFT,
  name: "Пульмотаб",
  supplier: "Алфит",
  ...over,
});

describe("markCodeFromNote — код ЧЗ живёт в заметке с префиксом", () => {
  it("код достаётся из `ЧЗ: …`", () => {
    expect(markCodeFromNote("ЧЗ: 0104600000000000")).toBe("0104600000000000");
  });

  it("заметка без префикса — не код", () => {
    expect(markCodeFromNote("из накладной")).toBe("");
    expect(markCodeFromNote(null)).toBe("");
    expect(markCodeFromNote(undefined)).toBe("");
  });
});

describe("draftFromItem — стартовое состояние полей", () => {
  it("пустые даты приходят пустыми строками, а не null", () => {
    expect(draftFromItem({ ...baseItem, receivedAt: null, expiresAt: null })).toEqual(
      draft({ receivedAt: "", expiresAt: "" }),
    );
  });

  it("код ЧЗ отделяется от заметки", () => {
    expect(draftFromItem({ ...baseItem, note: "ЧЗ: 01046", marked: true })).toEqual(
      draft({
        receivedAt: "2026-09-18",
        expiresAt: "2026-09-29",
        marked: true,
        markCode: "01046",
      }),
    );
  });
});

describe("supplierChoices — список поставщиков в выпадашке", () => {
  it("поставщик вне справочника добавляется в конец, чтобы не потеряться", () => {
    expect(supplierChoices("Старый Поставщик", ["Лотос", "Алфит"])).toEqual([
      "Лотос",
      "Алфит",
      "Старый Поставщик",
    ]);
  });

  it("известный поставщик список не удлиняет", () => {
    expect(supplierChoices("Лотос", ["Лотос", "Алфит"])).toEqual(["Лотос", "Алфит"]);
  });

  it("без поставщика список остаётся как есть", () => {
    expect(supplierChoices("", ["Лотос"])).toEqual(["Лотос"]);
  });

  it("намеренно как было: значение из пробелов тоже добавляется в конец", () => {
    expect(supplierChoices("  ", ["Лотос"])).toEqual(["Лотос", "  "]);
  });
});

describe("draftProblem — что мешает сохранить", () => {
  it("пустое название — про название", () => {
    expect(draftProblem(draft({ name: "   " }))).toBe("Нельзя оставить товар без названия");
  });

  it("пустой поставщик — про поставщика", () => {
    expect(draftProblem(draft({ supplier: " " }))).toBe("Укажите поставщика");
  });

  it("заполненная форма сохраняется", () => {
    expect(draftProblem(draft())).toBeNull();
  });
});

describe("patchFromDraft — что уходит в updateItem", () => {
  it("поля обрезаются по краям, пустые даты становятся null", () => {
    expect(patchFromDraft(baseItem, draft({ name: "  Пульмотаб  ", receivedAt: "", expiresAt: "" })))
      .toEqual({
        name: "Пульмотаб",
        supplier: "Алфит",
        receivedAt: null,
        expiresAt: null,
        marked: false,
        note: null,
        rawExpires: null,
      });
  });

  it("вписанная дата убирает исходный текст из журнала", () => {
    const item = { ...baseItem, rawExpires: "18.09..29" };
    expect(patchFromDraft(item, draft({ expiresAt: "2026-10-01" })).rawExpires).toBeNull();
  });

  it("стёртая дата оставляет исходный текст нетронутым", () => {
    const item = { ...baseItem, rawExpires: "18.09..29" };
    expect(patchFromDraft(item, draft({ expiresAt: "" })).rawExpires).toBe("18.09..29");
  });

  it("код ЧЗ становится заметкой `ЧЗ: …`", () => {
    expect(patchFromDraft(baseItem, draft({ markCode: "01046" })).note).toBe("ЧЗ: 01046");
  });

  it("намеренно: стёртый код НЕ трогает прежнюю заметку", () => {
    const item = { ...baseItem, note: "ЧЗ: 01046" };
    expect(patchFromDraft(item, draft({ markCode: "" })).note).toBe("ЧЗ: 01046");
  });

  it("галочка маркировки уходит как есть", () => {
    expect(patchFromDraft(baseItem, draft({ marked: true })).marked).toBe(true);
  });
});