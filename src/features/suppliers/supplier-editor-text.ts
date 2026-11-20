/**
 * Тексты окна «Поставщик».
 *
 * Один диалог на «добавить» и «редактировать»: поля те же, отличается только
 * заголовок, подзаголовок и надпись на кнопке. Держим их рядом, чтобы
 * разница была видна в одном месте, а не в трёх ветках разметки.
 */
export const EDITOR_TEXT = {
  addTitle: "Новый поставщик",
  editTitle: "Поставщик",
  addDescription: "Появится в списке поставщиков и в фильтрах.",
  editDescription: "Название и цвет. Связи с товарами сохранятся.",
  nameLabel: "Название",
  namePlaceholder: "Например, Лотос",
  colorLabel: "Цвет",
  cancel: "Отмена",
  save: "Сохранить",
  create: "Добавить",
  busy: "Сохраняем…",
} as const;

export function editorTitle(editing: boolean): string {
  return editing ? EDITOR_TEXT.editTitle : EDITOR_TEXT.addTitle;
}

export function editorDescription(editing: boolean): string {
  return editing ? EDITOR_TEXT.editDescription : EDITOR_TEXT.addDescription;
}

/** Надпись на главной кнопке; во время сохранения — «Сохраняем…». */
export function saveLabel(busy: boolean, editing: boolean): string {
  if (busy) return EDITOR_TEXT.busy;
  return editing ? EDITOR_TEXT.save : EDITOR_TEXT.create;
}

/**
 * Предупреждение о переименовании.
 *
 * Говорим две вещи, и обе важны: связи переедут на новое имя, а старое
 * написание останется синонимом — старые накладные продолжат находить
 * поставщика, и это не потеря.
 */
export function renameNote(oldName: string, newName: string): string {
  return `Все товары, привязанные к «${oldName}», станут «${newName}». Прежнее название останется в синонимах — старые накладные продолжат его находить.`;
}

/** Подпись цветного кружка для тех, кто не видит цвет. */
export function colorSwatchLabel(color: string): string {
  return `Цвет ${color}`;
}
