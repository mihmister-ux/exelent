import type { InvoiceParseResult } from "@/domain/invoice";
import { readPdf } from "@/lib/pdf";
import { UNREADABLE_FILE, readWorkbook, type SheetGrid } from "@/lib/xlsx";

import { SCANNED_PDF_TEXT, classifySheets, type InvoiceKind } from "./invoice-file";

/** Вердикт чтения: файл прочитан и разобран, или известная причина отказа. */
export type ReadOutcome =
  | { type: "scanned" }
  | { type: "no-table"; text: string }
  | { type: "parsed"; result: InvoiceParseResult }
  | { type: "unreadable"; error: unknown };

/**
 * Читает файл и классифицирует листы. Ошибку чтения не пробрасывает, а отдаёт
 * вердиктом: вызывающему нужен показ, а не стектрейс. Неожиданную причину
 * пишем в консоль здесь же — человеку всё равно покажем один и тот же текст.
 */
export async function readInvoice(file: File, kind: InvoiceKind): Promise<ReadOutcome> {
  try {
    // PDF даёт ту же сетку, что Excel, поэтому дальше путь общий:
    // разбор таблицы, предпросмотр и запись не знают, откуда пришли строки.
    const sheets: SheetGrid[] = kind === "pdf" ? await readPdf(file) : await readWorkbook(file);
    return classifySheets(sheets, kind);
  } catch (error) {
    // readWorkbook уже отдаёт готовую фразу для человека; всё остальное
    // (PDF не разобрался, файл не дал байтов) — повод для консоли.
    if (!(error instanceof Error && error.message === UNREADABLE_FILE)) {
      console.error("не удалось прочитать файл", file.name, error);
    }
    return { type: "unreadable", error };
  }
}

/** Что сказать человеку, если разбор не готов: скан, нет таблицы или нечитаемый файл. */
export function failMessage(outcome: Exclude<ReadOutcome, { type: "parsed" }>): string {
  if (outcome.type === "scanned") return SCANNED_PDF_TEXT;
  if (outcome.type === "no-table") return outcome.text;
  return UNREADABLE_FILE;
}