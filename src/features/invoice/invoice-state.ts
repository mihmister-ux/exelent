import type { InvoiceParseResult } from "@/domain/invoice";

import type { PickedFile } from "./invoice-file";

/** Состояние одной накладной: файл, разбор, приёмка и исключённые строки. */
export interface ParsedState {
  file: PickedFile;
  result: InvoiceParseResult;
  /** Дата поступления партии (ISO, YYYY-MM-DD) — одна на всю накладную. Обязательна. */
  receivedAt: string;
  /**
   * Выбранный поставщик — это `Supplier.id` из справочника.
   * `null` — человек ещё не трогал список, действует предвыбор из файла;
   * `""` — сознательно очистил, и подсказка не должна возвращаться.
   */
  supplierId: string | null;
  /** Строки, которые человек убрал из предпросмотра перед записью. */
  excluded: Set<string>;
}

/** Меняет поля разбора, не заводя накладную из пустоты. */
export function updateParsed(
  current: ParsedState | null,
  patch: Partial<ParsedState>,
): ParsedState | null {
  return current ? { ...current, ...patch } : current;
}

/** Галочка строки: повторное нажатие возвращает её в запись. */
export function toggleExcluded(excluded: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(excluded);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}