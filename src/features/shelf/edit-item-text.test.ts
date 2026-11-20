import { describe, expect, it } from "vitest";

import {
  EDIT_ITEM_TEXT,
  editItemDescription,
  editItemSourceLine,
  saveFailureText,
} from "./edit-item-text";

/*
  Тексты диалога «Изменить позицию» зафиксированы дословно до выноса из
  компонента: заголовок, описание, плашка про «Без срока», подписи полей и
  тосты — часть интерфейса, а не внутренняя деталь. Тест ловит случайную
  правку формулировки при разбиении файла.
*/

describe("editItemDescription — подзаголовок диалога", () => {
  it("непонятный срок из журнала объясняет, зачем нужна правка", () => {
    expect(editItemDescription("18.09..29")).toBe(
      "В журнале Excel здесь стояло «18.09..29» — впишите настоящую дату.",
    );
  });

  it("обычная правка предупреждает, что файл Excel не меняется", () => {
    expect(editItemDescription(null)).toBe(
      "Правки сохраняются в приложении; файл Excel не меняется.",
    );
    expect(editItemDescription(undefined)).toBe(
      "Правки сохраняются в приложении; файл Excel не меняется.",
    );
  });

  it("пустая строка — не «непонятный срок»: показываем обычный текст", () => {
    expect(editItemDescription("")).toBe(
      "Правки сохраняются в приложении; файл Excel не меняется.",
    );
  });
});

describe("editItemSourceLine — откуда строка в журнале", () => {
  it("лист и строка названы дословно", () => {
    expect(editItemSourceLine({ excelSheet: "Гринфито", excelRow: 12 })).toBe(
      "Из журнала: лист «Гринфито», строка 12",
    );
  });

  it("без номера строки подписи нет", () => {
    expect(editItemSourceLine({ excelSheet: "Гринфито", excelRow: null })).toBeNull();
    expect(editItemSourceLine({ excelSheet: null, excelRow: 0 })).toBeNull();
    expect(editItemSourceLine({})).toBeNull();
  });
});

describe("saveFailureText — тост ошибки сохранения", () => {
  it("текст ошибки доходит до человека без обрезки", () => {
    expect(saveFailureText(new Error("нет связи"))).toBe(
      "Не удалось сохранить: Error: нет связи",
    );
    expect(saveFailureText("офлайн")).toBe("Не удалось сохранить: офлайн");
  });
});



describe("EDIT_ITEM_TEXT — дословные тексты формы", () => {
  it("заголовок и подписи полей", () => {
    expect(EDIT_ITEM_TEXT.title).toBe("Изменить позицию");
    expect(EDIT_ITEM_TEXT.nameLabel).toBe("Наименование товара");
    expect(EDIT_ITEM_TEXT.receivedLabel).toBe("Поступление");
    expect(EDIT_ITEM_TEXT.receivedHint).toBe(
      "Дата приёмки партии — по ней различаются две поставки одного товара.",
    );
    expect(EDIT_ITEM_TEXT.expiresLabel).toBe("Годен до");
    expect(EDIT_ITEM_TEXT.expiresHint).toBe(
      "Пустое поле — позиция вернётся в группу «Без срока».",
    );
  });

  it("блок «Честный знак»", () => {
    expect(EDIT_ITEM_TEXT.markedLabel).toBe("Честный знак (маркировка)");
    expect(EDIT_ITEM_TEXT.scanLabel).toBe("Сканировать марку камерой");
    expect(EDIT_ITEM_TEXT.codeFallback).toBe("Код");
    expect(EDIT_ITEM_TEXT.clearCode).toBe("Очистить код");
    expect(EDIT_ITEM_TEXT.noDateYet).toBe(
      "Пока дата не указана, позиция остаётся в группе «Без срока».",
    );
  });

  it("тосты и кнопки", () => {
    expect(EDIT_ITEM_TEXT.needName).toBe("Нельзя оставить товар без названия");
    expect(EDIT_ITEM_TEXT.needSupplier).toBe("Укажите поставщика");
    expect(EDIT_ITEM_TEXT.saved).toBe("Изменения сохранены");
    expect(EDIT_ITEM_TEXT.save).toBe("Сохранить");
    expect(EDIT_ITEM_TEXT.saving).toBe("Сохраняем…");
    expect(EDIT_ITEM_TEXT.cancel).toBe("Отмена");
  });
});