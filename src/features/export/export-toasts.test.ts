import { describe, expect, it } from "vitest";

import {
  backupFailed,
  backupSaved,
  downloadFailed,
  downloadSaved,
  reseedDone,
  reseedFailed,
  restoreDone,
  restoreFailed,
} from "./export-toasts";

/**
 * Тексты экрана выгрузки заморожены: это единственное, что человек видит
 * после нажатия кнопок. Строки сняты с рабочей версии страницы до разбиения.
 */
describe("сообщения экрана выгрузки", () => {
  it("успешное сохранение .xlsx", () => {
    expect(downloadSaved(3, 17)).toBe("Файл сохранён: 3 листов, 17 строк");
  });

  it("ошибка сборки .xlsx", () => {
    expect(downloadFailed(new Error("boom"))).toBe("Не удалось собрать .xlsx: Error: boom");
    expect(downloadFailed("строка")).toBe("Не удалось собрать .xlsx: строка");
  });

  it("сохранение резервной копии", () => {
    expect(backupSaved(146, 4)).toBe("Копия сохранена: 146 позиций, 4 поставщиков");
    expect(backupFailed(new Error("disk"))).toBe(
      "Не удалось сохранить копию: Error: disk",
    );
  });

  it("восстановление из копии", () => {
    expect(restoreDone(146, 4)).toBe("Восстановлено: 146 позиций, 4 поставщиков");
    expect(restoreFailed(new Error("json"))).toBe(
      "Не удалось восстановить: Error: json",
    );
  });

  it("перечитывание демо-журнала", () => {
    expect(reseedDone(146)).toBe(
      "Копия сохранена · перечитано 146 строк из data/shelf-data.json",
    );
    expect(reseedFailed(new Error("нет"))).toBe("Не удалось: Error: нет");
  });
});