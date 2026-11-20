/**
 * Тексты окна «Новый поставщик».
 *
 * Запись в справочнике заводится только отсюда — по явному действию человека,
 * поэтому все сообщения объясняют, что произойдёт и почему чего-то нельзя.
 */
export const NEW_SUPPLIER_TEXT = {
  title: "Новый поставщик",
  description: "Запись появится во вкладках и фильтрах журнала. Цвет назначится автоматически.",
  nameLabel: "Название",
  nameHint: "«ООО», ИНН и адрес уберутся сами — в журнал уйдёт короткое имя.",
  placeholder: "Например: Ромашка",
  cancel: "Отмена",
  create: "Создать",
  busy: "Создаём…",
} as const;

/** Кусок абзаца: текст и признак «выделить жирным». */
export interface NewSupplierTextPart {
  text: string;
  strong?: boolean;
}

/**
 * Почему создать не получится; `null` — можно.
 *
 * Это тост по нажатию, а не подпись под полем: человек мог нажать Enter,
 * не глядя на подсказки, и должен увидеть причину там же, где нажимал.
 */
export function blockedMessage(typed: string, taken: boolean, cleaned: string): string | null {
  if (typed === "") return "Впишите название поставщика";
  if (taken) return `«${cleaned}» уже есть в справочнике — выберите его в списке`;
  return null;
}

/** Пояснение «что именно уйдёт в справочник», если чистка изменила имя. */
export function cleanNoteParts(cleaned: string): NewSupplierTextPart[] {
  return [
    { text: "В справочник уйдёт «" },
    { text: cleaned, strong: true },
    { text: "», исходное написание сохранится как вариант для поиска." },
  ];
}

/** Тост после успешного создания. */
export function createdToast(name: string): string {
  return `Поставщик «${name}» создан`;
}

/** Тост, если запись не сохранилась: причину показываем как есть. */
export function createFailureToast(cause: unknown): string {
  return `Не удалось создать поставщика: ${String(cause)}`;
}
