import type { ShelfItemDraft, Supplier } from "@/db/types";
import type { InvoiceRow } from "@/domain/invoice";

/** Значение ячейки строкой без пробелов: пусто приходит и как null, и как "". */
export function cellText(value: string | number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value).trim();
}

/**
 * Количество, единица и цена одной читаемой строкой — «5 шт · 365,00 ₽».
 * Полей quantity/unit в ShelfItem нет, поэтому в журнале они живут в примечании:
 * кладовщику важно видеть, сколько пришло по накладной.
 */
export function measurementLine(row: InvoiceRow): string | null {
  const parts: string[] = [];
  const quantity = cellText(row.quantity);
  // Одна единица без количества («шт») смысла не несёт — идёт только парой.
  if (quantity) parts.push([quantity, cellText(row.unit)].filter(Boolean).join(" "));
  const price = cellText(row.price);
  if (price) parts.push(`${price} ₽`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Часть примечания вида «подпись значение»: пустые ячейки просто выпадают. */
export function notePart(label: string, value: string | number | null | undefined): string | null {
  const text = cellText(value);
  return text ? `${label} ${text}` : null;
}

/**
 * Черновики позиций журнала по строкам накладной.
 *
 * И поставщик, и дата поступления — одни на всю накладную: это одна приёмка.
 * `supplierId` пишем явно, чтобы связь с справочником не зависела от написания
 * имени; `supplier` — чтобы позиция читалась в журнале и фильтрах до накатки.
 */
export function buildDrafts(
  rows: InvoiceRow[],
  file: { name: string },
  supplier: Supplier,
  receivedAt: string,
): ShelfItemDraft[] {
  return rows.map((row) => ({
    name: row.name,
    supplier: supplier.name,
    supplierId: supplier.id,
    receivedAt,
    expiresAt: row.expiresAt,
    marked: false,
    status: "in_stock",
    source: "invoice",
    // Полей quantity/unit в ShelfItem нет, поэтому количество и единицу (вместе
    // с ценой) дописываем в примечание читаемой строкой — «5 шт · 365,00 ₽».
    // Прежние части примечания не затираем: только добавляем через тот же разделитель.
    note: [
      measurementLine(row),
      `накладная: ${file.name}`,
      `${row.sheet}, строка ${row.sourceRow}`,
      notePart("код", row.code),
      notePart("сумма", row.amount),
      notePart("срок в накладной:", row.rawExpires),
    ]
      .filter(Boolean)
      .join(" · "),
    rawExpires: row.rawExpires,
  }));
}

/** Сообщение после записи: без дублей — коротко, с дублями — списком первых пяти. */
export interface AddToast {
  text: string;
  tone: "success";
  duration?: number;
}

export function addToast(
  ids: string[],
  skippedDuplicates: number,
  skipped: ReadonlyArray<{ name: string }>,
): AddToast {
  if (skippedDuplicates > 0) {
    const list = skipped
      .slice(0, 5)
      .map((item) => item.name)
      .join(", ");
    const rest = skippedDuplicates > 5 ? ` и ещё ${skippedDuplicates - 5}` : "";
    return {
      text: `Добавлено ${ids.length} позиций · пропущено ${skippedDuplicates} (уже в наличии): ${list}${rest}`,
      tone: "success",
      duration: 8000,
    };
  }
  return { text: `Добавлено ${ids.length} позиций из накладной`, tone: "success" };
}