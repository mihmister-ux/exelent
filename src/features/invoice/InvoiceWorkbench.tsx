import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import type { Supplier } from "@/db/types";
import { NewSupplierDialog } from "@/features/suppliers/NewSupplierDialog";

import type { PickedFile } from "./invoice-file";
import type { ParsedState } from "./invoice-state";
import { InvoiceDropZone } from "./InvoiceDropZone";
import { InvoiceFileCard } from "./InvoiceFileCard";
import { InvoiceHints } from "./InvoiceHints";
import { InvoiceReview } from "./InvoiceReview";
import { InvoiceRowsTable } from "./InvoiceRowsTable";
import { InvoiceStickyBar } from "./InvoiceStickyBar";

/**
 * Экран накладной целиком: загрузка, сводка разбора, таблица строк и панель
 * записи. Только показывает и передаёт нажатия наверх — состоянием владеет
 * страница, поэтому всё сюда приходит пропсами.
 */
export function InvoiceWorkbench({
  file,
  busy,
  parsed,
  includedCount,
  warnings,
  supplierNamesForPicker,
  chosenSupplierId,
  chosenSupplier,
  fileDate,
  supplierRaw,
  supplierPretty,
  suggested,
  newSupplierOpen,
  onPick,
  onClear,
  onSupplier,
  onReceived,
  onToggleRow,
  onAdd,
  onNewSupplier,
  onCloseNewSupplier,
  onNewSupplierCreated,
}: {
  file: PickedFile | null;
  busy: boolean;
  parsed: ParsedState | null;
  includedCount: number;
  warnings: number;
  supplierNamesForPicker: Supplier[];
  chosenSupplierId: string;
  chosenSupplier: Supplier | null;
  fileDate: string | null;
  supplierRaw: string;
  supplierPretty: string;
  suggested: Supplier | null;
  newSupplierOpen: boolean;
  onPick: (picked: File | null | undefined) => void;
  onClear: () => void;
  onSupplier: (id: string) => void;
  onReceived: (date: string) => void;
  onToggleRow: (key: string) => void;
  onAdd: () => void;
  onNewSupplier: () => void;
  onCloseNewSupplier: () => void;
  onNewSupplierCreated: (supplier: Supplier) => void;
}) {
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Накладная поставщика"
        title="Загрузка накладной"
        action={
          <div className="flex gap-1.5">
            <Badge variant="outline">Excel</Badge>
            <Badge variant="outline">PDF</Badge>
          </div>
        }
      />

      <InvoiceDropZone
        file={file}
        busy={busy}
        hasParsed={parsed !== null}
        onPick={onPick}
        onClear={onClear}
      />

      {file ? <InvoiceFileCard file={file} busy={busy} onRemove={onClear} /> : null}

      {parsed ? (
        <>
          <InvoiceReview
            result={parsed.result}
            receivedAt={parsed.receivedAt}
            chosenSupplierId={chosenSupplierId}
            supplierNamesForPicker={supplierNamesForPicker}
            fileDate={fileDate}
            supplierRaw={supplierRaw}
            supplierPretty={supplierPretty}
            suggested={suggested}
            warnings={warnings}
            onSupplier={onSupplier}
            onReceived={onReceived}
            onNewSupplier={onNewSupplier}
          />

          <InvoiceRowsTable
            result={parsed.result}
            excluded={parsed.excluded}
            includedCount={includedCount}
            onToggle={onToggleRow}
          />

          <InvoiceStickyBar
            includedCount={includedCount}
            chosenSupplier={chosenSupplier}
            receivedAt={parsed.receivedAt}
            busy={busy}
            onAdd={onAdd}
            onCancel={onClear}
          />
        </>
      ) : (
        <InvoiceHints file={file} busy={busy} hasParsed={false} />
      )}

      {/* Нового поставщика заводит только человек и только отсюда: по строке из
          файла запись справочника больше не создаётся. */}
      <NewSupplierDialog
        open={newSupplierOpen}
        onClose={onCloseNewSupplier}
        initialName={supplierPretty}
        onCreated={onNewSupplierCreated}
      />
    </div>
  );
}