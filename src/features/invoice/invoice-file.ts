import { parseInvoice, type InvoiceParseResult } from "@/domain/invoice";
import { UNREADABLE_FILE, isExcelName, type SheetGrid } from "@/lib/xlsx";

/** Чем читаем файл — от этого зависит и текст подсказок. */
export type InvoiceKind = "excel" | "pdf";

/** Выбранный файл: имя и размер показываем, `kind` решает, как читать. */
export interface PickedFile {
  name: string;
  size: number;
  kind: InvoiceKind;
}

/** Форматы, которые принимает загрузка: ровно те, что умеет читать. */
export const INVOICE_ACCEPT =
  ".xlsx,.xls,.xlsm,.pdf,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Что ждём от человека, если файл не подошёл по расширению. */
export const WRONG_KIND_TEXT = "Принимаем Excel (.xlsx, .xls, .xlsm) и PDF";

/** PDF без текстового слоя: разбирать нечего, нужен другой файл. */
export const SCANNED_PDF_TEXT = "В PDF нет текстового слоя — это скан. Нужен текстовый PDF или Excel";

/** Колонок товаров не нашли, хотя значения в книге есть. */
export const NO_TABLE_TEXT = "Не нашёл таблицу товаров: проверьте, есть ли колонки «Наименование» и «Кол-во»";

/**
 * Тип файла по имени. PDF проверяем первым: `.pdf` не входит в список Excel,
 * но порядок оставляем явным, чтобы правило читалось без знания isExcelName.
 */
export function fileKind(name: string): InvoiceKind | null {
  if (/\.pdf$/i.test(name)) return "pdf";
  if (isExcelName(name)) return "excel";
  return null;
}

/** Вердикт по прочитанным листам: скан / таблицы нет / разбор готов. */
export type InvoicePick =
  | { type: "scanned" }
  | { type: "no-table"; text: string }
  | { type: "parsed"; result: InvoiceParseResult };

/**
 * Решает, что показывать человеку, и не знает ничего о React и о DOM.
 *
 * - PDF-скан: все листы без текстового слоя — сразу вердикт, разбор не нужен;
 * - пустой разбор: отличаем «книга пустая» от «структура не та» — в первой нет
 *   ни одного непустого значения, это обычно пересохранённый с нуля или битый файл;
 * - иначе — готовый разбор.
 */
export function classifySheets(sheets: SheetGrid[], kind: InvoiceKind): InvoicePick {
  // PDF даёт ту же сетку, что Excel, поэтому дальше путь общий.
  if (kind === "pdf" && sheets.every((sheet) => "looksScanned" in sheet && sheet.looksScanned)) {
    return { type: "scanned" };
  }

  const result = parseInvoice(sheets);

  if (!result || result.rows.length === 0) {
    const hasAnyValue = sheets.some((sheet) =>
      sheet.rows.some((row) => row.some((cell) => cell !== null && String(cell).trim() !== "")),
    );
    return { type: "no-table", text: hasAnyValue ? NO_TABLE_TEXT : UNREADABLE_FILE };
  }

  return { type: "parsed", result };
}

/** «Нашёл 3 строк на листе «Лист1»» / «… на 2 листах» — одна фраза на все случаи. */
export function foundMessage(result: InvoiceParseResult): string {
  const where =
    result.sheets.length > 1 ? `на ${result.sheets.length} листах` : `на листе «${result.sheet}»`;
  return `Нашёл ${result.rows.length} строк ${where}`;
}