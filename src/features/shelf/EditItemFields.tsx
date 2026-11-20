import { Field, Input } from "@/components/ui/input";

import type { EditItemDraft } from "./edit-item-form";
import { EDIT_ITEM_TEXT } from "./edit-item-text";
import { SupplierField } from "./SupplierField";

export interface EditItemFieldsProps {
  draft: EditItemDraft;
  update: (patch: Partial<EditItemDraft>) => void;
  /** Известные поставщики плюс текущее написание позиции. */
  supplierOptions: string[];
}

/**
 * Поля диалога правки: наименование, поставщик, две даты.
 *
 * Вынесены отдельным файлом, чтобы сам диалог читался как сценарий
 * («плашка → поля → маркировка → откуда строка → кнопки»), а не как простыня
 * разметки.
 */
export function EditItemFields({ draft, update, supplierOptions }: EditItemFieldsProps) {
  return (
    <>
      <Field label={EDIT_ITEM_TEXT.nameLabel}>
        <Input value={draft.name} onChange={(event) => update({ name: event.target.value })} />
      </Field>

      <SupplierField
        value={draft.supplier}
        onChange={(supplier) => update({ supplier })}
        options={supplierOptions}
      />

      {/*
        Дата поступления правится руками: в журнале Excel её заполняли не
        везде, а именно она отличает две приёмки одного товара с одним сроком
        друг от друга. Пустое поле — «партия без даты», это допустимо.
      */}
      <Field label={EDIT_ITEM_TEXT.receivedLabel} hint={EDIT_ITEM_TEXT.receivedHint}>
        <Input
          type="date"
          value={draft.receivedAt}
          onChange={(event) => update({ receivedAt: event.target.value })}
        />
      </Field>

      <Field label={EDIT_ITEM_TEXT.expiresLabel} hint={EDIT_ITEM_TEXT.expiresHint}>
        <Input
          type="date"
          value={draft.expiresAt}
          onChange={(event) => update({ expiresAt: event.target.value })}
        />
      </Field>
    </>
  );
}