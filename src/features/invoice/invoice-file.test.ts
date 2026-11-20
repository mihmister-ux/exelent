import { describe, expect, it } from "vitest";

import { UNREADABLE_FILE, type SheetGrid } from "@/lib/xlsx";

import { fileKind, classifySheets, foundMessage, INVOICE_ACCEPT } from "./invoice-file";

const grid = (rows: unknown[][], name = "Лист1"): SheetGrid => ({ name, rows });

/** Порядок колонок как в настоящих накладных; строка 1 — заголовок, строка 2 — товар. */
const header = ["№", "Наименование", "Кол-во", "Ед.", "Цена", "Сумма"];
const row = ["1", "Гречка 800 г", "5", "шт", "365,00", "1825,00"];

describe("fileKind", () => {
  it("PDF узнаёт по расширению в любом регистре", () => {
    expect(fileKind("Счёт.PDF")).toBe("pdf");
    expect(fileKind("scan.pdf")).toBe("pdf");
  });

  it("Excel — xlsx, xls и xlsm", () => {
    expect(fileKind("накладная.xlsx")).toBe("excel");
    expect(fileKind("старая.XLS")).toBe("excel");
    expect(fileKind("макрос.xlsm")).toBe("excel");
  });

  it("чужое расширение — null", () => {
    expect(fileKind("фото.jpg")).toBeNull();
    expect(fileKind("накладная")).toBeNull();
    expect(fileKind("pdf.txt")).toBeNull();
  });
});

describe("INVOICE_ACCEPT", () => {
  it("пропускает ровно те форматы, что читает", () => {
    expect(INVOICE_ACCEPT).toBe(
      ".xlsx,.xls,.xlsm,.pdf,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  });
});

describe("classifySheets", () => {
  it("таблицу нашёл — отдаёт разбор с строками", () => {
    const picked = classifySheets([grid([header, row])], "excel");

    expect(picked.type).toBe("parsed");
    if (picked.type !== "parsed") return;
    expect(picked.result.rows).toHaveLength(1);
    expect(picked.result.rows[0].name).toBe("Гречка 800 г");
    expect(picked.result.rows[0].sourceRow).toBe(2);
  });

  it("PDF без текстового слоя — скан, отдельный вердикт", () => {
    const scanned = { ...grid([[]]), looksScanned: true };
    expect(classifySheets([scanned], "pdf")).toEqual({ type: "scanned" });
  });

  it("тот же лист, пришедший из Excel, сканом не считается", () => {
    const picked = classifySheets([grid([[null]])], "excel");
    expect(picked.type).toBe("no-table");
  });

  it("книга без единого значения — «не удалось прочитать»", () => {
    const picked = classifySheets([grid([[null, "  "], [null, null]])], "excel");
    expect(picked).toEqual({ type: "no-table", text: UNREADABLE_FILE });
  });

  it("значения есть, но таблицы не видно — подсказка про колонки", () => {
    const picked = classifySheets([grid([["ООО Ромашка", "ИНН 7700000000"]])], "excel");

    expect(picked).toEqual({
      type: "no-table",
      text: "Не нашёл таблицу товаров: проверьте, есть ли колонки «Наименование» и «Кол-во»",
    });
  });

  it("пустой результат разбора — тот же вердикт, что и нет строк", () => {
    const picked = classifySheets([grid([["ООО Ромашка"]])], "excel");
    expect(picked.type).toBe("no-table");
  });
});

describe("foundMessage", () => {
  const result = (parts: { sheet: string; rowCount: number }[], total: number) =>
    ({
      sheets: parts.map((p) => ({ ...p, headerRow: 1, skipped: 0, continuation: false })),
      sheet: parts[0]?.sheet ?? "",
      rows: Array.from({ length: total }, () => ({})),
    }) as never;

  it("один лист — называет лист", () => {
    expect(foundMessage(result([{ sheet: "Лист1", rowCount: 3 }], 3))).toBe(
      "Нашёл 3 строк на листе «Лист1»",
    );
  });

  it("несколько листов — называет их число, но не имена", () => {
    expect(foundMessage(result([{ sheet: "А", rowCount: 2 }, { sheet: "Б", rowCount: 1 }], 3))).toBe(
      "Нашёл 3 строк на 2 листах",
    );
  });
});