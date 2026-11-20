import type { ShelfItemDraft } from "@/db/types";
import { formatRu } from "@/lib/dates";

/**
 * Правила формы «Добавить товар»: что считается заполненным, как выглядит
 * черновик для записи и что человек увидит в блоке статуса. Решения отдельно
 * от разметки — их можно проверить без рендера.
 */

export interface NewItemInput {
  name: string;
  supplier: string;
  expiresAt: string;
  receivedAt: string;
  marked: boolean;
  markCode: string;
}

export type NewItemResult =
  | { ok: true; draft: ShelfItemDraft }
  | { ok: false; message: string };

/** Порядок проверок — часть поведения: сначала наименование, потом поставщик. */
export function readNewItemDraft(input: NewItemInput): NewItemResult {
  const name = input.name.trim();
  if (!name) return { ok: false, message: "Впишите наименование товара" };
  const supplier = input.supplier.trim();
  if (!supplier) return { ok: false, message: "Выберите поставщика" };

  return {
    ok: true,
    draft: {
      name,
      supplier,
      expiresAt: input.expiresAt || null,
      receivedAt: input.receivedAt || null,
      marked: input.marked,
      note: input.markCode ? `ЧЗ: ${input.markCode}` : null,
      status: "in_stock",
      source: "manual",
    },
  };
}

/** Тост после сохранения: длинное имя не растягивает плашку. */
export function addedToast(name: string): string {
  return `«${name.trim().slice(0, 30)}» добавлен`;
}

/** Предложение в блоке статуса: с датой — день и группа, без даты — просьба уточнить. */
export function describePreview(expiresAt: string, groupTitle: string): string {
  if (!expiresAt) {
    return "Без даты позиция попадёт в группу «Без срока» — её нужно будет уточнить.";
  }
  return `Годен до ${formatRu(expiresAt)} · группа «${groupTitle}»`;
}