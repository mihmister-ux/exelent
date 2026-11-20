import type { ShelfItem } from "@/db/types";

/**
 * Тексты диалога «Изменить позицию».
 *
 * Вынесены из JSX дословно: при разбиении компонента формулировки не должны
 * поменяться незаметно. Подписи полей, плашка про «Без срока» и тосты — часть
 * интерфейса, поэтому живут в одном месте и проверяются тестом.
 */
export const EDIT_ITEM_TEXT = {
  title: "Изменить позицию",
  plainDescription: "Правки сохраняются в приложении; файл Excel не меняется.",
  /** Позиция вернулась в «Без срока», потому что дату стёрли. */
  noDateYet: "Пока дата не указана, позиция остаётся в группе «Без срока».",
  nameLabel: "Наименование товара",
  receivedLabel: "Поступление",
  receivedHint: "Дата приёмки партии — по ней различаются две поставки одного товара.",
  expiresLabel: "Годен до",
  expiresHint: "Пустое поле — позиция вернётся в группу «Без срока».",
  markedLabel: "Честный знак (маркировка)",
  scanLabel: "Сканировать марку камерой",
  /** Расшифровка ЧЗ не удалась — показываем нейтральное «Код». */
  codeFallback: "Код",
  clearCode: "Очистить код",
  needName: "Нельзя оставить товар без названия",
  needSupplier: "Укажите поставщика",
  saved: "Изменения сохранены",
  save: "Сохранить",
  saving: "Сохраняем…",
  cancel: "Отмена",
} as const;

/**
 * Подзаголовок диалога.
 *
 * Если в колонке D журнала стоял не распознанный срок («18.09..29»), говорим
 * об этом прямо: человек пришёл вписать настоящую дату, и ему полезно видеть,
 * что именно было в Excel.
 */
export function editItemDescription(rawExpires: string | null | undefined): string {
  return rawExpires
    ? `В журнале Excel здесь стояло «${rawExpires}» — впишите настоящую дату.`
    : EDIT_ITEM_TEXT.plainDescription;
}

/** Строка «Из журнала: лист …, строка …»; без номера строки — ничего. */
export function editItemSourceLine(
  item: Pick<ShelfItem, "excelSheet" | "excelRow">,
): string | null {
  if (!item.excelRow) return null;
  return `Из журнала: лист «${item.excelSheet ?? ""}», строка ${item.excelRow}`;
}

/** Тост ошибки сохранения: текст ошибки доходит до человека целиком. */
export function saveFailureText(error: unknown): string {
  return `Не удалось сохранить: ${String(error)}`;
}