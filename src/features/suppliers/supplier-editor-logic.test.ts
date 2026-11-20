import { describe, expect, it } from "vitest";

import type { Supplier } from "@/db/types";

import { isRenamed, nameProblem } from "./supplier-editor-logic";

/*
  Характеризация правил окна «Поставщик» до выноса из компонента.
  Ничего не меняем — фиксируем то, как окно вело себя раньше.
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

const lotos = supplier("s-lotos", "Лотос");
const romashka = supplier("s-romashka", "Ромашка", { aliases: ["ООО Ромашка"] });
const directory = [lotos, romashka];

describe("nameProblem — что мешает сохранить", () => {
  it("пустое имя не пропускаем", () => {
    expect(nameProblem(directory, "")).toBe("Введите название поставщика");
  });

  it("свободное имя проходит", () => {
    expect(nameProblem(directory, "Алфит")).toBeNull();
  });

  it("чужое имя занято — говорим об этом", () => {
    expect(nameProblem(directory, "Ромашка")).toBe("Такой поставщик уже есть в справочнике");
  });

  it("регистр не спасает: «лотос» — тот же поставщик", () => {
    expect(nameProblem(directory, "лотос")).toBe("Такой поставщик уже есть в справочнике");
  });

  it("своё имя при правке не считается занятым", () => {
    expect(nameProblem(directory, "Лотос", lotos.id)).toBeNull();
  });

  it("чужое имя при правке по-прежнему занято", () => {
    expect(nameProblem(directory, "Ромашка", lotos.id)).toBe(
      "Такой поставщик уже есть в справочнике",
    );
  });

  it("вариант написания из алиасов тоже занят", () => {
    // «ООО Ромашка» лежит в алиасах — иначе вкладки задвоятся.
    expect(nameProblem(directory, "ООО Ромашка")).toBe(
      "Такой поставщик уже есть в справочнике",
    );
  });

  it("пустой справочник — любое имя свободно", () => {
    expect(nameProblem([], "Лотос")).toBeNull();
  });
});

describe("isRenamed — показывать ли предупреждение о переносе связей", () => {
  it("новый поставщик — переименовывать нечего", () => {
    expect(isRenamed(null, "Лотос")).toBe(false);
    expect(isRenamed(undefined, "Лотос")).toBe(false);
  });

  it("имя не меняли — молчим", () => {
    expect(isRenamed(lotos, "Лотос")).toBe(false);
  });

  it("смена регистра — не переименование", () => {
    expect(isRenamed(lotos, "лотос")).toBe(false);
    expect(isRenamed(lotos, "ЛОТОС")).toBe(false);
  });

  it("имя изменилось по существу — предупреждаем", () => {
    expect(isRenamed(lotos, "Лотос Опт")).toBe(true);
  });

  it("стёртое имя не считаем переименованием: сохранить всё равно не даст", () => {
    expect(isRenamed(lotos, "")).toBe(false);
  });
});
