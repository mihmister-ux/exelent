import { toast } from "@/components/ui/toast";
import { addSupplier, archiveSupplier, putSupplier } from "@/db/suppliers";
import type { Supplier } from "@/db/types";
import { nextSupplierOrder } from "@/domain/suppliers";
import { supplierSaveToast } from "./supplier-toasts";

/**
 * Архивировать поставщика и сказать об этом человеку.
 *
 * Одна и та же пара «вызов + тост» нужна в двух местах: кнопка в строке списка
 * и «вместо удаления — в архив» в диалоге удаления. Ошибку здесь не глотаем и
 * не показываем сами: вызывающий знает контекст (`errorText`) и решает, каким
 * тоном её сообщить.
 */
export async function archiveSupplierWithToast(id: string, name: string): Promise<void> {
  await archiveSupplier(id);
  toast(`«${name}» в архиве`, "success");
}

export interface SaveSupplierDraft {
  /**
   * Что правим: `"new"` — заводим новую запись, `null` — окно закрыли раньше,
   * чем сохранили (тогда писать нечего), иначе id изменяемой записи.
   */
  editorId: string | null;
  /** Справочник — нужен для поиска изменяемой записи и порядка новой. */
  directory: readonly Supplier[];
  draft: { name: string; color: string };
}

/**
 * Сохранить черновик из диалога правки и вернуть текст тоста.
 *
 * `null` — сохранять было нечего (окно закрылось само): тогда и говорить
 * человеку нечего. Новая запись получает цвет из палитры и порядок в конце
 * списка, поэтому не сливается с соседней по цвету.
 *
 * Решение «писать в базу или нет» — не дело разметки: страница только решает,
 * каким тоном показать результат (или ошибку).
 */
export async function saveSupplierDraft({
  editorId,
  directory,
  draft,
}: SaveSupplierDraft): Promise<string | null> {
  if (editorId === "new") {
    const created = await addSupplier({
      name: draft.name,
      color: draft.color,
      aliases: [],
      hidden: false,
      order: nextSupplierOrder(directory),
    });
    return supplierSaveToast(null, created.name);
  }

  const existing = directory.find((supplier) => supplier.id === editorId);
  if (!existing) return null;

  await putSupplier({ ...existing, name: draft.name, color: draft.color });
  return supplierSaveToast(existing.name, draft.name);
}