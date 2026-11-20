import { plural } from "@/lib/utils";

import type { DeleteMode } from "./delete-dialog-logic";

/**
 * Тексты диалога «Удалить поставщика».
 *
 * Вынесены из JSX дословно: при разбиении компонента формулировки не должны
 * поменяться незаметно. Предупреждение про «без поставщика» собирается из
 * частей, чтобы числа и ключевая фраза остались выделенными жирным, а
 * проверять можно было одну склеенную строку.
 */

export const DELETE_TEXT = {
  cancel: "Отмена",
  archiveInstead: "Архивировать вместо",
  confirm: "Удалить",
  busy: "Удаляем…",
  targetLabel: "Кому перенести товары",
  /** Галочка-подтверждение: без неё удаление в режиме «некуда переносить» закрыто. */
  confirmEmpty: "Да, удалить: товары станут БЕЗ ПОСТАВЩИКА",
} as const;

/** Кусок абзаца: текст и признак «выделить жирным». */
export interface WarningPart {
  text: string;
  strong?: boolean;
}

/** «Удалить поставщика «Лотос»?» */
export function deleteTitle(name: string): string {
  return `Удалить поставщика «${name}»?`;
}

/** Подзаголовок окна: сразу говорим, есть ли за поставщиком товары. */
export function deleteDescription(count: number): string {
  if (count === 0) return "Товаров у него нет — удаление ничего не затронет.";
  return `У него ${count} ${plural(count, "товар", "товара", "товаров")}. Их нужно куда-то деть.`;
}

/**
 * «Переносить товары некуда — других поставщиков в справочнике нет…»
 *
 * Число товаров и оборот «без поставщика» подсвечены: это то, что человек
 * должен прочитать, прежде чем ставить галочку.
 */
export function orphanWarningParts(count: number): WarningPart[] {
  return [
    { text: "Переносить товары некуда — других поставщиков в справочнике нет. Если удалить, все " },
    { text: String(count), strong: true },
    { text: ` ${plural(count, "позиция", "позиции", "позиций")} останутся ` },
    { text: "без поставщика", strong: true },
    { text: ": пропадут из вкладок и фильтров по поставщику, хотя история сохранится." },
  ];
}

/** Подсказка под предупреждением: есть выход без потерь. */
export function orphanArchiveHint(): string {
  return "Без потерь — «Архивировать»: запись просто уйдёт из списков, связи останутся.";
}

/** Пояснение под выбором получателя. */
export function transferHint(count: number): string {
  const positions = plural(count, "позиция", "позиции", "позиций");
  return `Переедут все ${count} ${positions} — включая проданные и списанные, чтобы отчёты не потеряли историю.`;
}

/** Надпись на второй кнопке: в режиме «некуда переносить» это архивация. */
export function secondaryLabel(mode: DeleteMode): string {
  return mode === "orphan" ? DELETE_TEXT.archiveInstead : DELETE_TEXT.cancel;
}

/**
 * Оформление главной кнопки.
 *
 * Красная — только когда удаление уносит связи с собой. Там, где товары
 * переезжают к другому поставщику, действие обратимо, и пугать цветом не за что.
 */
export function primaryVariant(mode: DeleteMode): "danger" | "default" {
  return mode === "orphan" ? "danger" : "default";
}

/** Надпись на главной кнопке. */
export function primaryLabel(busy: boolean): string {
  return busy ? DELETE_TEXT.busy : DELETE_TEXT.confirm;
}
