import { useMemo, useState } from "react";

import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { mergeSuppliers } from "@/db/suppliers";
import type { Supplier } from "@/db/types";
import { mergeTargetOptions, type SupplierRow } from "@/domain/suppliers";
import { errorText } from "@/lib/utils";

import { canMergePair, supplierById, targetAfterOldChange } from "./merge-dialog-logic";
import { MERGE_TEXT, mergeDoneToast, mergeOptionLabel } from "./merge-dialog-text";
import { MergeActions } from "./MergeActions";
import { MergeConfirmNote } from "./MergeConfirmNote";
import { MergeTargetPicker } from "./MergeTargetPicker";

export interface SupplierMergeDialogProps {
  open: boolean;
  onClose: () => void;
  /** Активные строки справочника — из них собираются оба выпадающих списка. */
  active: readonly SupplierRow[];
  /** Весь справочник: по нему решается, кто дубль, а кто просто похож. */
  directory: readonly Supplier[];
  /** Выбранный «Старый» поставщик (id или пустая строка). */
  oldId: string;
  /** Выбранный «Новый» поставщик (id или пустая строка). */
  targetId: string;
  onOldId: (id: string) => void;
  onTargetId: (id: string) => void;
}

/**
 * Диалог объединения двух записей справочника.
 *
 * Выбранные id держит страница: строку «Объединить» можно нажать у разных
 * записей, и прежний выбор «Нового» переезжает в следующее открытие окна.
 * Это поведение существовало до выноса — сохранено намеренно.
 *
 * Своё состояние («Показать всех», занятость) живёт здесь и сбрасывается
 * перемонтированием: страница меняет `key` при открытии окна.
 *
 * Правила (кто выбран, что делать с прежним «Новым», можно ли объединять) —
 * в `merge-dialog-logic.ts`, тексты — в `merge-dialog-text.ts`, поле «Новый
 * поставщик» — в `MergeTargetPicker.tsx`.
 */
export function SupplierMergeDialog({
  open,
  onClose,
  active,
  directory,
  oldId,
  targetId,
  onOldId,
  onTargetId,
}: SupplierMergeDialogProps) {
  const [showAllTargets, setShowAllTargets] = useState(false);
  const [busy, setBusy] = useState(false);

  const oldSupplier = supplierById(active, oldId);
  const targetSupplier = supplierById(active, targetId);
  const canMerge = canMergePair(oldSupplier, targetSupplier);

  const targetOptions = useMemo(
    () => mergeTargetOptions(directory, active, oldId, showAllTargets),
    [active, directory, oldId, showAllTargets],
  );

  // Сменили «Старого» — прежний «Новый» мог выпасть из отфильтрованного списка.
  function changeOld(id: string) {
    onOldId(id);
    setShowAllTargets(false);
    const nextTarget = targetAfterOldChange(directory, id, targetId);
    if (nextTarget !== targetId) onTargetId(nextTarget);
  }

  async function confirmMerge() {
    if (!oldSupplier || !targetSupplier) return;
    setBusy(true);
    try {
      await mergeSuppliers(oldSupplier.id, targetSupplier.id);
      toast(mergeDoneToast(oldSupplier.name, targetSupplier.name), "success");
      onClose();
      onOldId("");
      onTargetId("");
    } catch (cause) {
      toast(errorText(cause), "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => (busy ? undefined : onClose())}
      title={MERGE_TEXT.title}
      description={MERGE_TEXT.description}
    >
      <div className="space-y-3">
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">{MERGE_TEXT.oldLabel}</span>
          <Select
            value={oldId}
            onChange={(event) => changeOld(event.target.value)}
            aria-label={MERGE_TEXT.oldLabel}
          >
            <option value="">{MERGE_TEXT.placeholder}</option>
            {active
              .filter((row) => row.supplier.id !== targetId)
              .map((row) => (
                <option key={row.supplier.id} value={row.supplier.id}>
                  {mergeOptionLabel(row.supplier.name, row.total, "")}
                </option>
              ))}
          </Select>
        </label>

        <MergeTargetPicker
          targetId={targetId}
          onTargetId={onTargetId}
          oldId={oldId}
          showAll={showAllTargets}
          onShowAll={() => setShowAllTargets(true)}
          options={targetOptions}
        />

        <MergeConfirmNote oldSupplier={oldSupplier} targetSupplier={targetSupplier} />

        <MergeActions
          canMerge={canMerge}
          busy={busy}
          onClose={onClose}
          onConfirm={() => void confirmMerge()}
        />
      </div>
    </Dialog>
  );
}