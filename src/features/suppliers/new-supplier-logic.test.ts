import { describe, expect, it } from "vitest";

import type { Supplier } from "@/db/types";

import { cleanedSupplierName, newSupplierNameState, newSupplierRecord } from "./new-supplier-logic";

/*
  Характеризация того, что происходит с введённым именем на пути в справочник.
  Раньше эту работу делал код внутри формы, и проверить её можно было только
  руками через окно.
*/

const supplier = (id: string, name: string, over: Partial<Supplier> = {}): Supplier => ({
  id,
  name,
  color: "#1d4ed8",
  aliases: [],
  hidden: false,
  order: 10,
  ...over,
});

const lotos = supplier("s-lotos", "Лотос", { color: "#b91c1c", order: 10 });
const romashka = supplier("s-romashka", "Ромашка", { color: "#15803d", order: 20 });
const directory = [lotos, romashka];

describe("cleanedSupplierName — что попадёт в справочник", () => {
  it("короткое имя остаётся как есть", () => {
    expect(cleanedSupplierName("Лотос")).toBe("Лотос");
  });

  it("реквизиты из накладной отрезаются", () => {
    expect(cleanedSupplierName('ООО "ПКФ ДВЕ ЛИНИИ", ИНН 7701234567')).toBe("Две Линии");
  });

  it("одни реквизиты — оставляем ввод как есть, иначе имени не будет вовсе", () => {
    expect(cleanedSupplierName("ИНН 7701234567")).toBe("ИНН 7701234567");
  });

  it("пустая строка — пустая и остаётся", () => {
    expect(cleanedSupplierName("")).toBe("");
    expect(cleanedSupplierName("   ")).toBe("");
  });
});

describe("newSupplierNameState — можно ли создавать", () => {
  it("пустое поле: ошибку не показываем, но и создавать нечего", () => {
    const state = newSupplierNameState("", directory);
    expect(state).toEqual({ cleaned: "", taken: false, error: "" });
  });

  it("свободное имя — без ошибки", () => {
    const state = newSupplierNameState("Алфит", directory);
    expect(state.taken).toBe(false);
    expect(state.error).toBe("");
  });

  it("занятое имя — ошибка под полем и запрет на создание", () => {
    const state = newSupplierNameState("Ромашка", directory);
    expect(state.taken).toBe(true);
    expect(state.error).toBe("Такая запись уже есть в справочнике.");
  });

  it("регистр не спасает: «лотос» — тот же поставщик", () => {
    expect(newSupplierNameState("лотос", directory).taken).toBe(true);
  });

  it("грязное имя проверяется уже после чистки", () => {
    const state = newSupplierNameState("ООО «Ромашка»", directory);
    expect(state.cleaned).toBe("Ромашка");
    expect(state.taken).toBe(true);
  });
});

describe("newSupplierRecord — поля новой записи", () => {
  it("свободный цвет и место в конце списка", () => {
    const record = newSupplierRecord("Алфит", "Алфит", directory);
    expect(record.color).not.toBe(lotos.color);
    expect(record.color).not.toBe(romashka.color);
    expect(record.order).toBe(30);
    expect(record.hidden).toBe(false);
  });

  it("имя не чистили — синонимов нет", () => {
    expect(newSupplierRecord("Алфит", "Алфит", directory).aliases).toEqual([]);
  });

  it("имя чистили — исходное написание остаётся вариантом поиска", () => {
    const typed = "ООО «Ромашка»";
    const record = newSupplierRecord(cleanedSupplierName(typed), typed, directory);
    expect(record.name).toBe("Ромашка");
    expect(record.aliases).toEqual([typed]);
  });

  it("палитра кончилась — цвет всё равно есть", () => {
    const record = newSupplierRecord("Алфит", "Алфит", []);
    expect(record.color).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
