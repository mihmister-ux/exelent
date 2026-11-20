import type { ShelfItem } from "@/db/types";

import { EDIT_ITEM_TEXT } from "./edit-item-text";

/**
 * Форма «Изменить позицию» как данные.
 *
 * Кнопка «Изменить» нужна прежде всего для строк, где в Excel в колонке D
 * стоял не дата (например «18.09..29» у «Пульмотаба»): приложение такую строку
 * держит в группе «Без срока» и показывает исходный текст, пока человек не
 * впишет настоящую дату. Файл-источник при этом не трогаем.
 *
 * Всё, что здесь есть, — чистая функция: компонент остаётся разметкой, а
 * правила (что считать пустой датой, куда уезжает код ЧЗ, что делать с
 * `rawExpires`) проверяются без рендера.
 */

/** Префикс, которым код Честного знака хранится в заметке позиции. */
const MARK_NOTE_PREFIX = "ЧЗ: ";

/** Состояние полей диалога. Пустые даты — пустые строки, а не `null`. */
export interface EditItemDraft {
  name: string;
  supplier: string;
  receivedAt: string;
  expiresAt: string;
  marked: boolean;
  markCode: string;
}

export const EMPTY_ITEM_DRAFT: EditItemDraft = {
  name: "",
  supplier: "",
  receivedAt: "",
  expiresAt: "",
  marked: false,
  markCode: "",
};

/** Что именно уходит в базу при сохранении. */
export interface EditItemPatch {
  name: string;
  supplier: string;
  receivedAt: string | null;
  expiresAt: string | null;
  marked: boolean;
  note: string | null;
  rawExpires: string | null;
}

/**
 * Код Честного знака, если он записан в заметке.
 *
 * Заметка свободная, поэтому код узнаём только по префиксу: чужой текст
 * («из накладной») в поле кода не превращаем.
 */
export function markCodeFromNote(note: string | null | undefined): string {
  return note?.startsWith(MARK_NOTE_PREFIX) ? note.slice(MARK_NOTE_PREFIX.length) : "";
}

/** Стартовое состояние: позиция, открытая для правки. */
export function draftFromItem(item: ShelfItem): EditItemDraft {
  return {
    name: item.name,
    supplier: item.supplier,
    receivedAt: item.receivedAt ?? "",
    expiresAt: item.expiresAt ?? "",
    marked: item.marked,
    markCode: markCodeFromNote(item.note),
  };
}

/**
 * Список поставщиков для выпадашки.
 *
 * Если у позиции написано что-то, чего нет в справочнике, это написание
 * добавляем в конец: иначе выбор молча подменит поставщика на первого из
 * списка. Пустую строку не добавляем — это «ничего не выбрано».
 */
export function supplierChoices(supplier: string, suppliers: readonly string[]): string[] {
  if (!supplier || suppliers.includes(supplier)) return [...suppliers];
  return [...suppliers, supplier];
}

/** Причина, по которой сохранить нельзя; `null` — можно. */
export function draftProblem(draft: EditItemDraft): string | null {
  if (!draft.name.trim()) return EDIT_ITEM_TEXT.needName;
  if (!draft.supplier.trim()) return EDIT_ITEM_TEXT.needSupplier;
  return null;
}

/**
 * Патч для `updateItem`.
 *
 * `rawExpires` (то, что стояло в колонке D журнала) стирается только когда
 * человек вписал настоящую дату: до этого исходный текст — единственное
 * объяснение, почему позиция в «Без срока».
 *
 * Заметка с кодом ЧЗ перезаписывается, когда код есть. Если код стёрли,
 * заметка остаётся прежней — поведение сохранено из исходного компонента
 * намеренно (см. `edit-item-form.test.ts`), отдельная правка — в ROADMAP.
 */
export function patchFromDraft(item: ShelfItem, draft: EditItemDraft): EditItemPatch {
  return {
    name: draft.name.trim(),
    supplier: draft.supplier.trim(),
    receivedAt: draft.receivedAt || null,
    expiresAt: draft.expiresAt || null,
    marked: draft.marked,
    note: draft.markCode ? `${MARK_NOTE_PREFIX}${draft.markCode}` : item.note ?? null,
    rawExpires: draft.expiresAt ? null : item.rawExpires ?? null,
  };
}