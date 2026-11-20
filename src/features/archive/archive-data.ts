import { isWrittenOff, type ShelfItem, type ShelfStatus } from "@/db/types";

/**
 * Данные экрана «Архив / выбывшие»: какие строки считать выбывшими, в каком
 * порядке показывать, сколько их по статусам и как обрезать дату акта.
 *
 * Логика из разметки вынесена, чтобы порядок «свежие сверху» и счётчики
 * плиток проверялись тестом, а не глазами по экрану.
 */

/** Дата, по которой строка считается «свежей»: продажа, иначе акт списания. */
function writtenAt(item: ShelfItem): string {
  return item.soldAt ?? item.writtenOffAt ?? "";
}

/** Выбывшие: проданные и списанные. Свежие сверху, без даты — в конце. */
export function writtenOffNewestFirst(items: ShelfItem[]): ShelfItem[] {
  return items.filter(isWrittenOff).sort((a, b) => writtenAt(b).localeCompare(writtenAt(a)));
}

export interface ArchiveSummary {
  sold: number;
  writtenOff: number;
}

export function archiveSummary(written: ShelfItem[]): ArchiveSummary {
  return {
    sold: written.filter((item) => item.status === "sold").length,
    writtenOff: written.filter((item) => item.status === "written_off").length,
  };
}

/** Плитка-фильтр: без выбранного статуса — все выбывшие. */
export function byStatus(items: ShelfItem[], status: ShelfStatus | null): ShelfItem[] {
  return status ? items.filter((item) => item.status === status) : items;
}

/**
 * Новые записи хранят дату продажи календарным днём (YYYY-MM-DD), но у строк,
 * отмеченных до этой правки, там полный ISO-таймштамп — и `formatRu` его не
 * разберёт. Для показа в обоих случаях достаточно первых десяти знаков.
 */
export function dayOf(value: string): string {
  return value.slice(0, 10);
}