import { describe, expect, it } from "vitest";

import {
  NEW_SUPPLIER_TEXT,
  blockedMessage,
  cleanNoteParts,
  createFailureToast,
  createdToast,
} from "./new-supplier-text";

/*
  Характеризация текстов окна «Новый поставщик». Проверяем дословно: именно
  эти фразы объясняют, почему имя уйдёт в справочник не таким, как введено,
  и почему занятое имя не пропускают.
*/

describe("что мешает созданию", () => {
  it("пустое имя — просим вписать", () => {
    expect(blockedMessage("", false, "")).toBe("Впишите название поставщика");
  });

  it("занятое имя — называем его и предлагаем выбрать в списке", () => {
    expect(blockedMessage("ромашка", true, "Ромашка")).toBe(
      "«Ромашка» уже есть в справочнике — выберите его в списке",
    );
  });

  it("всё в порядке — сообщения нет", () => {
    expect(blockedMessage("Алфит", false, "Алфит")).toBeNull();
  });
});

describe("пояснение про чистку имени", () => {
  it("показывает итоговое имя и обещает сохранить исходное написание", () => {
    const text = cleanNoteParts("Ромашка")
      .map((part) => part.text)
      .join("");
    expect(text).toBe(
      "В справочник уйдёт «Ромашка», исходное написание сохранится как вариант для поиска.",
    );
  });

  it("итоговое имя выделено жирным", () => {
    expect(cleanNoteParts("Ромашка").filter((part) => part.strong)).toEqual([
      { text: "Ромашка", strong: true },
    ]);
  });
});

describe("тосты", () => {
  it("успех называет созданного поставщика", () => {
    expect(createdToast("Лотос")).toBe("Поставщик «Лотос» создан");
  });

  it("ошибка не прячет причину", () => {
    expect(createFailureToast(new Error("QuotaExceededError"))).toBe(
      "Не удалось создать поставщика: Error: QuotaExceededError",
    );
  });

  it("заголовок и подсказка на месте", () => {
    expect(NEW_SUPPLIER_TEXT.title).toBe("Новый поставщик");
    expect(NEW_SUPPLIER_TEXT.nameHint).toContain("уберутся сами");
  });
});
