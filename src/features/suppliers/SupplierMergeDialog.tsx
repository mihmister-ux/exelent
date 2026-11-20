import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { mergeSuppliers } from "@/db/suppliers";
import type { Supplier } from "@/db/types";
import { mergeCandidates, mergeTargetOptions, type SupplierRow } from "@/domain/suppliers";
import { errorText } from "@/lib/utils";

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
 * «Новый» по умолчанию показывает не весь список, а только дубли и похожие
 * названия: полный список из трёх десятков имён человек не читает, он берёт
 * первое попавшееся. Если похожих нет — говорим это прямо и оставляем выход
 * «Показать всех», иначе пустой список выглядит как поломка.
 *
 * Выбранные id держит страница: строку «Объединить» можно нажать у разных
 * записей, и прежний выбор «Нового» переезжает в следующее открытие окна.
 * Это поведение существовало до выноса — сохранено намеренно.
 *
 * Своё состояние («Показать всех», занятость) живёт здесь и сбрасывается
 * перемонтированием: страница меняет `key` при открытии окна.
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

  const oldSupplier = active.find((row) => row.supplier.id === oldId)?.supplier;
  const targetSupplier = active.find((row) => row.supplier.id === targetId)?.supplier;
  const canMerge = Boolean(oldSupplier && targetSupplier && oldId !== targetId);

  const targetOptions = useMemo(
    () => mergeTargetOptions(directory, active, oldId, showAllTargets),
    [active, directory, oldId, showAllTargets],
  );

  // Сменили «Старого» — прежний «Новый» мог выпасть из отфильтрованного списка.
  function changeOld(id: string) {
    onOldId(id);
    setShowAllTargets(false);
    if (targetId && targetId !== id) {
      const candidates = mergeCandidates(directory, id);
      const stillFits =
        !id || candidates.exact.some((supplier) => supplier.id === targetId)
        || candidates.similar.some((supplier) => supplier.id === targetId);
      if (!stillFits) onTargetId("");
    }
  }

  async function confirmMerge() {
    if (!oldSupplier || !targetSupplier) return;
    setBusy(true);
    try {
      await mergeSuppliers(oldSupplier.id, targetSupplier.id);
      toast(`«${oldSupplier.name}» объединён с «${targetSupplier.name}»`, "success");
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
      title="Объединение поставщиков"
      description="Товары переедут к новому поставщику, старая запись уйдёт в архив."
    >
      <div className="space-y-3">
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">Старый поставщик</span>
          <Select
            value={oldId}
            onChange={(event) => changeOld(event.target.value)}
            aria-label="Старый поставщик"
          >
            <option value="">Выберите…</option>
            {active
              .filter((row) => row.supplier.id !== targetId)
              .map((row) => (
                <option key={row.supplier.id} value={row.supplier.id}>
                  {row.supplier.name} ({row.total})
                </option>
              ))}
          </Select>
        </label>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="merge-target" className="block text-sm font-medium">
              Новый поставщик
            </label>
            {showAllTargets || !oldId ? null : (
              <button
                type="button"
                onClick={() => setShowAllTargets(true)}
                className="text-xs font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Показать всех
              </button>
            )}
          </div>

          {targetOptions.length > 0 ? (
            <Select
              id="merge-target"
              value={targetId}
              onChange={(event) => onTargetId(event.target.value)}
              aria-label="Новый поставщик"
            >
              <option value="">Выберите…</option>
              {targetOptions.map(({ row, note }) => (
                <option key={row.supplier.id} value={row.supplier.id}>
                  {row.supplier.name} ({row.total}){note ? ` — ${note}` : ""}
                </option>
              ))}
            </Select>
          ) : (
            /*
              Похожих нет — честно говорим об этом и оставляем выход: «Показать
              всех». Пустой выпадающий список человек читал бы как ошибку.
            */
            <div
              role="status"
              className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900"
            >
              <p>Похожих поставщиков не найдено. Вы уверены, что хотите объединить с другим?</p>
              <button
                type="button"
                onClick={() => setShowAllTargets(true)}
                className="text-xs font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Показать всех
              </button>
            </div>
          )}
        </div>

        {canMerge ? (
          <div
            role="alert"
            className="rounded-lg border border-expired/30 bg-expired/5 px-3 py-2.5 text-sm"
          >
            Вы объединяете{" "}
            <strong>{oldSupplier?.name}</strong> и{" "}
            <strong>{targetSupplier?.name}</strong>. Все товары (включая проданные и
            просроченные) будут перенесены к{" "}
            <strong>{targetSupplier?.name}</strong>. Старый поставщик будет архивирован.
            Вы уверены?
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Выберите двух разных поставщиков, чтобы увидеть, что именно произойдёт.
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={busy}>
            Нет
          </Button>
          <Button className="flex-1" onClick={() => void confirmMerge()} disabled={!canMerge || busy}>
            {busy ? "Объединяем…" : "Да, объединить"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}