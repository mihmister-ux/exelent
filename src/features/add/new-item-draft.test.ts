import { describe, expect, it } from "vitest";

import {
  addedToast,
  describePreview,
  readNewItemDraft,
  type NewItemInput,
} from "@/features/add/new-item-draft";

/**
 * Снято с AddItemPage до разбиения: порядок проверок, тексты тостов и
 * предложение в блоке статуса. Разметка живёт в компонентах, здесь — решения.
 */

const input = (patch: Partial<NewItemInput> = {}): NewItemInput => ({
  name: "Хлеб бородинский",
  supplier: "ООО Ромашка",
  expiresAt: "2026-02-01",
  receivedAt: "2026-11-20",
  marked: false,
  markCode: "",
  ...patch,
});

describe("readNewItemDraft", () => {
  it("пустое наименование — просим вписать, до поставщика дело не доходит", () => {
    expect(readNewItemDraft(input({ name: "", supplier: "" }))).toEqual({
      ok: false,
      message: "Впишите наименование товара",
    });
  });

  it("одни пробелы в наименовании — тоже пустое", () => {
    expect(readNewItemDraft(input({ name: "   " }))).toEqual({
      ok: false,
      message: "Впишите наименование товара",
    });
  });

  it("наименование есть, поставщика нет — просим выбрать", () => {
    expect(readNewItemDraft(input({ supplier: "  " }))).toEqual({
      ok: false,
      message: "Выберите поставщика",
    });
  });

  it("пробелы по краям отрезаются в обоих текстовых полях", () => {
    const result = readNewItemDraft(input({ name: "  Хлеб  ", supplier: "  ООО Ромашка  " }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.name).toBe("Хлеб");
    expect(result.draft.supplier).toBe("ООО Ромашка");
  });

  it("пустые даты сохраняются как null, заполненные — как есть", () => {
    const empty = readNewItemDraft(input({ expiresAt: "", receivedAt: "" }));
    expect(empty.ok).toBe(true);
    if (!empty.ok) return;
    expect(empty.draft.expiresAt).toBeNull();
    expect(empty.draft.receivedAt).toBeNull();

    const filled = readNewItemDraft(input());
    if (!filled.ok) return;
    expect(filled.draft.expiresAt).toBe("2026-02-01");
    expect(filled.draft.receivedAt).toBe("2026-11-20");
  });

  it("код маркировки превращается в примечание «ЧЗ: …»", () => {
    const result = readNewItemDraft(input({ markCode: "010460123456789021SER999", marked: true }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.note).toBe("ЧЗ: 010460123456789021SER999");
    expect(result.draft.marked).toBe(true);
  });

  it("без кода примечания нет", () => {
    const result = readNewItemDraft(input({ markCode: "" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.note).toBeNull();
  });

  it("статус и источник всегда «в наличии» и «руками»", () => {
    const result = readNewItemDraft(input());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.status).toBe("in_stock");
    expect(result.draft.source).toBe("manual");
  });
});

describe("addedToast", () => {
  it("короткое имя попадает в тост целиком", () => {
    expect(addedToast("Хлеб бородинский")).toBe("«Хлеб бородинский» добавлен");
  });

  it("длинное имя режется до 30 символов", () => {
    const long = "Очень длинное наименование товара с упаковкой";
    const message = addedToast(long);
    expect(message).toBe(`«${long.slice(0, 30)}» добавлен`);
  });

  it("пробелы по краям не считаются частью имени", () => {
    expect(addedToast("  Хлеб  ")).toBe("«Хлеб» добавлен");
  });
});

describe("describePreview", () => {
  it("с датой — день в формате склада и название группы", () => {
    expect(describePreview("2026-02-01", "Просрочено")).toBe(
      "Годен до 01.02.2026 · группа «Просрочено»",
    );
  });

  it("без даты — предупреждение про группу «Без срока»", () => {
    expect(describePreview("", "Без срока")).toBe(
      "Без даты позиция попадёт в группу «Без срока» — её нужно будет уточнить.",
    );
  });
});