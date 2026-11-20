import { plural } from "@/lib/utils";

/*
  Тексты тостов страницы «Поставщики» — отдельно от разметки, чтобы их можно
  было проверить тестом: формулировка здесь и есть обратная связь человеку
  («переименован в…», «1 товар / 3 товара / 5 товаров»).
*/

/**
 * Итог сохранения из диалога правки.
 *
 * `existingName === null` — запись только что создана; иначе это правка, и
 * важно различать «сохранён» и «переименован»: во втором случае меняется
 * написание у связанных товаров.
 */
export function supplierSaveToast(existingName: string | null, draftName: string): string {
  if (existingName === null) return `«${draftName}» добавлен`;
  if (existingName === draftName) return `«${draftName}» сохранён`;
  return `«${existingName}» переименован в «${draftName}»`;
}

/** Итог удаления: с переносом товаров к другому поставщику или без него. */
export function supplierDeleteToast(
  name: string,
  result: { targetName: string | null; moved: number },
): string {
  if (!result.targetName) return `«${name}» удалён`;
  const moved = `${result.moved} ${plural(result.moved, "товар", "товара", "товаров")}`;
  return `«${name}» удалён, ${moved} у «${result.targetName}»`;
}
