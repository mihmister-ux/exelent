import { describe, expect, it } from "vitest";

import { supplierDeleteToast, supplierSaveToast } from "./supplier-toasts";

/*
  Тексты тостов — часть интерфейса: по ним человек понимает, что произошло.
  Раньше они собирались тернарниками прямо в обработчиках страницы; здесь
  зафиксированы дословно, чтобы вынос из страницы не поменял формулировки.
*/

describe("supplierSaveToast", () => {
  it("новая запись", () => {
    expect(supplierSaveToast(null, "Лотос")).toBe("«Лотос» добавлен");
  });

  it("сохранение без переименования", () => {
    expect(supplierSaveToast("Лотос", "Лотос")).toBe("«Лотос» сохранён");
  });

  it("переименование показывает оба написания", () => {
    expect(supplierSaveToast("Лотос", "Лотос ООО")).toBe("«Лотос» переименован в «Лотос ООО»");
  });
});

describe("supplierDeleteToast", () => {
  it("без переноса товаров", () => {
    expect(supplierDeleteToast("Лотос", { targetName: null, moved: 0 })).toBe("«Лотос» удалён");
  });

  it("с переносом одного товара — единственное число", () => {
    expect(supplierDeleteToast("Лотос", { targetName: "Алфит", moved: 1 })).toBe(
      "«Лотос» удалён, 1 товар у «Алфит»",
    );
  });

  it("с переносом трёх товаров — форма «товара»", () => {
    expect(supplierDeleteToast("Лотос", { targetName: "Алфит", moved: 3 })).toBe(
      "«Лотос» удалён, 3 товара у «Алфит»",
    );
  });

  it("с переносом пяти товаров — форма «товаров»", () => {
    expect(supplierDeleteToast("Лотос", { targetName: "Алфит", moved: 5 })).toBe(
      "«Лотос» удалён, 5 товаров у «Алфит»",
    );
  });
});
