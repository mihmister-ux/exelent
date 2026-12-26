import { describe, expect, it } from "vitest";

import {
  isEmptyCell,
  isNumericText,
  medianGap,
  mergeWrappedRows,
  valueColumns,
  type PdfRowEntry,
} from "./pdf-merge";

/** Строка позиции: наименование, цена, сумма. */
function item(name: string, price: string, sum: string, y: number): PdfRowEntry {
  return { row: [name, price, sum], y };
}

describe("mergeWrappedRows — склейка переносов", () => {
  it("один ряд не трогает", () => {
    const rows = [["Товар", "100,00", "1 000,00"]];
    expect(mergeWrappedRows([{ row: rows[0], y: 10 }])).toEqual(rows);
  });

  it("пустой список даёт пустой результат", () => {
    expect(mergeWrappedRows([])).toEqual([]);
  });

  it("склеивает продолжение названия с его позицией", () => {
    const entries = [
      item('Конфеты шоколадные "Кедровое пралине в', "430,00", "8 600,00", 10),
      { row: ['шоколаде" 140г', "", ""], y: 20 },
      item("Печенье овсяное", "120,00", "1 200,00", 30),
      item("Мармелад", "99,00", "990,00", 40),
    ];
    expect(mergeWrappedRows(entries)).toEqual([
      ['Конфеты шоколадные "Кедровое пралине в шоколаде" 140г', "430,00", "8 600,00"],
      ["Печенье овсяное", "120,00", "1 200,00"],
      ["Мармелад", "99,00", "990,00"],
    ]);
  });

  it("склеивает название из трёх и более визуальных строк", () => {
    const entries = [
      item("иммуноадаптивный биоконцентрат", "600,00", "6 000,00", 10),
      { row: ["Медвежья желчь (7 флаконов по 25 мл.)", "", ""], y: 18.5 },
      { row: ['пр-ль ООО "Лотос"', "", ""], y: 27 },
      item("Прополис-спрей", "115,00", "575,00", 40),
    ];
    expect(mergeWrappedRows(entries)).toEqual([
      [
        'иммуноадаптивный биоконцентрат Медвежья желчь (7 флаконов по 25 мл.) пр-ль ООО "Лотос"',
        "600,00",
        "6 000,00",
      ],
      ["Прополис-спрей", "115,00", "575,00"],
    ]);
  });

  it("не склеивает строку, далеко отстоящую по вертикали", () => {
    const entries = [
      item("Товар А", "100,00", "1 000,00", 10),
      item("Товар Б", "110,00", "1 100,00", 20),
      item("Товар В", "120,00", "1 200,00", 30),
      item("Товар Г", "130,00", "1 300,00", 40),
      { row: ["Заголовок без чисел", "", ""], y: 200 },
    ];
    const result = mergeWrappedRows(entries);
    expect(result).toHaveLength(5);
    expect(result[4]).toEqual(["Заголовок без чисел", "", ""]);
  });

  it("не склеивает строку из одних чисел — это нумерация", () => {
    const entries = [
      item("Товар А", "100,00", "1 000,00", 10),
      { row: ["1", "", ""], y: 20 },
      item("Товар Б", "110,00", "1 100,00", 30),
    ];
    expect(mergeWrappedRows(entries)).toHaveLength(3);
  });

  it("не склеивает строку, у которой заполнены колонки значений", () => {
    const entries = [
      item("Товар А", "100,00", "1 000,00", 10),
      item("Товар Б", "110,00", "1 100,00", 20),
      item("Товар В", "120,00", "1 200,00", 30),
      { row: ["Своя цена", "50,00", ""], y: 40 },
    ];
    const result = mergeWrappedRows(entries);
    expect(result).toHaveLength(4);
    expect(result[3]).toEqual(["Своя цена", "50,00", ""]);
  });

  it("без колонок со значениями не склеивает ничего", () => {
    const entries: PdfRowEntry[] = [
      { row: ["Альфа", "Бета"], y: 10 },
      { row: ["Гамма", "Дельта"], y: 20 },
    ];
    expect(mergeWrappedRows(entries)).toEqual([
      ["Альфа", "Бета"],
      ["Гамма", "Дельта"],
    ]);
  });

  it("не мутирует входные строки", () => {
    const entries = [
      item('Конфеты "Кедровое в', "430,00", "8 600,00", 10),
      { row: ['шоколаде" 140г', "", ""], y: 20 },
      item("Печенье", "120,00", "1 200,00", 30),
    ];
    const before = JSON.parse(JSON.stringify(entries));
    mergeWrappedRows(entries);
    expect(entries).toEqual(before);
  });
});

describe("medianGap — типичный шаг между строками", () => {
  it("берёт медиану, а не среднее", () => {
    expect(medianGap([{ y: 0 }, { y: 10 }, { y: 20 }, { y: 30 }])).toBe(10);
  });

  it("игнорирует шаги меньше полупикселя", () => {
    // 0.2 отброшен, остаётся единственный шаг 9.8 — он же и медиана.
    expect(medianGap([{ y: 0 }, { y: 0.2 }, { y: 10 }])).toBe(9.8);
  });

  it("возвращает null, когда шагов нет", () => {
    expect(medianGap([{ y: 5 }])).toBeNull();
    expect(medianGap([])).toBeNull();
  });
});

describe("valueColumns — где лежат деньги и количества", () => {
  it("находит колонку с ценой и не берёт нумерацию", () => {
    const rows = [
      ["а", "430,00", "5"],
      ["б", "120,00", "7"],
    ];
    expect(valueColumns(rows)).toEqual([1]);
  });

  it("пропускает колонку, заполненную не везде", () => {
    const rows = [
      ["а", "430,00"],
      ["б", ""],
      ["в", ""],
    ];
    expect(valueColumns(rows)).toEqual([]);
  });

  it("считает тысячи с пробелом значением", () => {
    const rows = [
      ["а", "1 200"],
      ["б", "2 400"],
    ];
    expect(valueColumns(rows)).toEqual([1]);
  });
});

describe("мелкие предикаты", () => {
  it("isEmptyCell понимает null, undefined и пробелы", () => {
    expect(isEmptyCell(null)).toBe(true);
    expect(isEmptyCell(undefined)).toBe(true);
    expect(isEmptyCell("   ")).toBe(true);
    expect(isEmptyCell("")).toBe(true);
    expect(isEmptyCell(0)).toBe(false);
    expect(isEmptyCell("0")).toBe(false);
  });

  it("isNumericText отличает нумерацию от названий", () => {
    expect(isNumericText("1 2 3")).toBe(true);
    expect(isNumericText("430,00")).toBe(true);
    expect(isNumericText("Конфеты")).toBe(false);
    expect(isNumericText("1 шт")).toBe(false);
  });
});
