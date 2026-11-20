import { UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import type { Supplier } from "@/db/types";
import { formatRu } from "@/lib/dates";

/**
 * Приёмка накладной: кого и когда привезли. Оба поля заполняет человек —
 * из файла берётся только подсказка, поэтому компонент ничего не знает о
 * разборе, а только о выбранных значениях.
 */
export function InvoiceAcceptanceFields({
  receivedAt,
  chosenSupplierId,
  supplierNamesForPicker,
  fileDate,
  onSupplier,
  onReceived,
  onNewSupplier,
}: {
  receivedAt: string;
  chosenSupplierId: string;
  supplierNamesForPicker: Supplier[];
  fileDate: string | null;
  onSupplier: (id: string) => void;
  onReceived: (date: string) => void;
  onNewSupplier: () => void;
}) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label htmlFor="invoice-supplier" className="block text-sm font-medium">
          Поставщик <span className="text-destructive">*</span>
        </label>
        <div className="flex gap-2">
          <Select
            id="invoice-supplier"
            className="min-w-0 flex-1"
            value={chosenSupplierId}
            onChange={(event) => onSupplier(event.target.value)}
          >
            <option value="">— выберите поставщика —</option>
            {supplierNamesForPicker.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </Select>
          <Button
            variant="outline"
            className="shrink-0"
            onClick={onNewSupplier}
            title="Завести нового поставщика в справочнике"
          >
            <UserPlus className="size-4" />
            Создать нового
          </Button>
        </div>
        <span className="block text-xs text-muted-foreground">
          Из справочника — попадёт во вкладки и фильтры журнала.
        </span>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="invoice-received" className="block text-sm font-medium">
          Дата поступления партии <span className="text-destructive">*</span>
        </label>
        <Input
          id="invoice-received"
          type="date"
          required
          aria-required="true"
          aria-invalid={receivedAt ? undefined : true}
          value={receivedAt}
          onChange={(event) => onReceived(event.target.value)}
        />
        <span className="block text-xs text-muted-foreground">
          {fileDate && fileDate !== receivedAt ? (
            <>
              В накладной дата {formatRu(fileDate)} —{" "}
              <button
                type="button"
                className="font-medium text-accent underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onReceived(fileDate)}
              >
                подставить её
              </button>
              . По умолчанию стоит сегодня.
            </>
          ) : (
            "Запишется в «Дату поступления» у всех строк накладной."
          )}
        </span>
      </div>
    </div>
  );
}