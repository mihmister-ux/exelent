import { Field, Input } from "@/components/ui/input";
import { SupplierField } from "@/features/shelf/SupplierField";

export interface AddItemFieldsProps {
  name: string;
  onNameChange: (value: string) => void;
  supplier: string;
  onSupplierChange: (value: string) => void;
  suppliers: string[];
  expiresAt: string;
  onExpiresAtChange: (value: string) => void;
  receivedAt: string;
  onReceivedAtChange: (value: string) => void;
}

/** Четыре поля вместо девяти колонок журнала: название, поставщик, две даты. */
export function AddItemFields({
  name,
  onNameChange,
  supplier,
  onSupplierChange,
  suppliers,
  expiresAt,
  onExpiresAtChange,
  receivedAt,
  onReceivedAtChange,
}: AddItemFieldsProps) {
  return (
    <>
      <Field label="Наименование товара" hint="Как написано на упаковке — по этому полю ищем потом.">
        <Input
          value={name}
          autoFocus
          placeholder="Например: Конфеты шоколадные, 140 г"
          onChange={(event) => onNameChange(event.target.value)}
        />
      </Field>

      <SupplierField value={supplier} onChange={onSupplierChange} options={suppliers} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Годен до" hint="Ключевое поле: из него считаются все статусы.">
          <Input type="date" value={expiresAt} onChange={(event) => onExpiresAtChange(event.target.value)} />
        </Field>

        <Field label="Дата поступления" hint="По умолчанию сегодня — можно поправить.">
          <Input type="date" value={receivedAt} onChange={(event) => onReceivedAtChange(event.target.value)} />
        </Field>
      </div>
    </>
  );
}