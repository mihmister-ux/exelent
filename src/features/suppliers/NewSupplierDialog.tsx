import { Dialog } from "@/components/ui/dialog";
import type { Supplier } from "@/db/types";

import { NewSupplierForm } from "./NewSupplierForm";
import { NEW_SUPPLIER_TEXT } from "./new-supplier-text";

export interface NewSupplierDialogProps {
  open: boolean;
  onClose: () => void;
  /** Что подставить в поле: поставщик из накладной, которого нет в справочнике. */
  initialName?: string;
  /** Готовая запись справочника — вызывающий может сразу её выбрать. */
  onCreated: (supplier: Supplier) => void;
}

/**
 * Окно «Новый поставщик».
 *
 * Отсюда только рамка и заголовок: вся работа с именем и записью — в
 * `NewSupplierForm`, чтобы окно можно было открыть и закрыть, ничего не создав.
 */
export function NewSupplierDialog({
  open,
  onClose,
  initialName = "",
  onCreated,
}: NewSupplierDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={NEW_SUPPLIER_TEXT.title}
      description={NEW_SUPPLIER_TEXT.description}
    >
      {/* Форма монтируется заново на каждое открытие: поля не помнят прошлый ввод. */}
      {open ? (
        <NewSupplierForm initialName={initialName} onClose={onClose} onCreated={onCreated} />
      ) : null}
    </Dialog>
  );
}
