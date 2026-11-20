import type { ShelfItemDraft, Supplier } from "@/db/types";
import { addItems as addItemsDefault, type AddItemsResult } from "@/db/repo";
import type { InvoiceRow } from "@/domain/invoice";

import { addToast, buildDrafts, type AddToast } from "./invoice-drafts";

/** Проверки перед записью: их текст показываем человеку как есть. */
export type ApplyCheck = { ok: true; supplier: Supplier } | { ok: false; text: string };

/** Что мешает записать накладную; `null`-подобный успех отдаёт выбранного поставщика. */
export function checkApply(
  included: InvoiceRow[],
  supplier: Supplier | null,
  receivedAt: string,
): ApplyCheck {
  if (included.length === 0) return { ok: false, text: "Не осталось строк для записи" };
  // Поставщика выбирает человек: раньше он подставлялся из файла, и позиция
  // могла уехать к «поставщику», которого в справочнике нет.
  if (!supplier) return { ok: false, text: "Выберите поставщика из справочника" };
  if (!receivedAt) {
    return { ok: false, text: "Укажите дату поступления партии — без неё партии не различить" };
  }
  return { ok: true, supplier };
}

/** Вердикт записи: отказ с текстом, ошибка с текстом или готовое сообщение тоста. */
export type ApplyOutcome =
  | { type: "refused"; text: string }
  | { type: "failed"; text: string }
  | { type: "added"; toast: AddToast };

/**
 * Собирает черновики и пишет их одной пачкой. `addItems` принимаем аргументом,
 * чтобы проверять обе ветки без настоящей базы.
 */
export async function applyInvoice(
  {
    included,
    file,
    supplier,
    receivedAt,
  }: {
    included: InvoiceRow[];
    file: { name: string };
    supplier: Supplier | null;
    receivedAt: string;
  },
  addItems: (drafts: ShelfItemDraft[]) => Promise<AddItemsResult> = addItemsDefault,
): Promise<ApplyOutcome> {
  const check = checkApply(included, supplier, receivedAt);
  if (!check.ok) return { type: "refused", text: check.text };

  try {
    const { ids, skippedDuplicates, skipped } = await addItems(
      buildDrafts(included, file, check.supplier, receivedAt),
    );
    return { type: "added", toast: addToast(ids, skippedDuplicates, skipped) };
  } catch (error) {
    return { type: "failed", text: `Не удалось записать: ${String(error)}` };
  }
}