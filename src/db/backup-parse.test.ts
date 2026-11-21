import { describe, expect, it } from "vitest";

import { parseBackup } from "./backup-parse";

/** Минимальная валидная копия: одна позиция. */
function validBackup(extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ version: 1, exportedAt: "2026-11-21T00:00:00.000Z", items: [{ id: "a" }], settings: [], suppliers: [], ...extra });
}

describe("parseBackup — вход чужих данных", () => {
  it("раскладывает копию по таблицам", () => {
    const result = parseBackup(validBackup({ suppliers: [{ id: "s1" }] }));
    expect(result.items).toHaveLength(1);
    expect(result.suppliers).toHaveLength(1);
    expect(result.settings).toEqual([]);
  });

  it("отказывается от битого JSON с понятным текстом", () => {
    expect(() => parseBackup("{ это не json")).toThrow(/Не удалось разобрать JSON/);
  });

  it("отказывается от не-объекта", () => {
    expect(() => parseBackup("42")).toThrow(/Не удалось разобрать JSON/);
    expect(() => parseBackup("null")).toThrow(/Не удалось разобрать JSON/);
  });

  it("отказывается от чужой версии и называет полученную", () => {
    expect(() => parseBackup(validBackup({ version: 2 }))).toThrow(/версия 1, получена 2/);
  });

  it("называет прочерк, если версии нет вовсе", () => {
    expect(() => parseBackup(JSON.stringify({ items: [{ id: "a" }] }))).toThrow(/получена —/);
  });

  it("отказывается от пустой копии — иначе она молча сотрёт журнал", () => {
    expect(() => parseBackup(JSON.stringify({ version: 1, items: [], suppliers: [] }))).toThrow(
      /Копия пуста/,
    );
  });

  it("копия только с поставщиками считается непустой", () => {
    const result = parseBackup(JSON.stringify({ version: 1, suppliers: [{ id: "s" }] }));
    expect(result.items).toEqual([]);
    expect(result.suppliers).toHaveLength(1);
  });

  it("не-массивы в таблицах превращает в пустые списки", () => {
    const result = parseBackup(JSON.stringify({ version: 1, items: [{ id: "a" }], settings: "мусор", suppliers: null }));
    expect(result.settings).toEqual([]);
    expect(result.suppliers).toEqual([]);
  });
});
