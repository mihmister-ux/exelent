import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Supplier } from "@/db/types";

import { OrphanConfirm, OrphanWarning, TransferPicker } from "./DeleteDialogParts";
import { canDelete, deleteMode, transferTarget } from "./delete-dialog-logic";
import {
  deleteDescription,
  deleteTitle,
  primaryLabel,
  primaryVariant,
  secondaryLabel,
} from "./delete-dialog-text";

export interface SupplierDeleteDialogProps {
  open: boolean;
  onClose: () => void;
  /** Кого удаляем. */
  supplier: Supplier | null;
  /** Сколько товаров под ним (всех, а не только в наличии). */
  count: number;
  /**
   * Куда можно перенести — активные записи, кроме удаляемой.
   */
  targets: readonly Supplier[];
  /** Удалить с переносом (`targetId`) или без поставщика (`null`). */
  onConfirm: (targetId: string | null) => Promise<void>;
  /** Выход без потерь: запись уйдёт в архив, связи останутся. */
  onArchive: () => Promise<void>;
}

/**
 * Удаление поставщика с переносом товаров.
 *
 * Три разных случая, и текст обязан их различать — иначе человек либо
 * переносит товары туда, где их не ждут, либо теряет связь молча:
 *
 *   1) товаров нет — просто подтверждение;
 *   2) товары есть и есть куда переносить — выбор, кому их отдать;
 *   3) товары есть, но поставщик в справочнике один — переносить некуда.
 *      Честно предупреждаем, что позиции останутся без поставщика, и
 *      предлагаем вместо этого архивацию: она без потерь.
 *
 * Что из этого следует для `onConfirm` и для доступности кнопки, решают
 * `deleteMode` / `transferTarget` / `canDelete` — у них есть тесты, потому
 * что проверять это глазами в окне дорого: неверный выбор теряет связи
 * у всех товаров сразу.
 */
export function SupplierDeleteDialog({
  open,
  onClose,
  supplier,
  count,
  targets,
  onConfirm,
  onArchive,
}: SupplierDeleteDialogProps) {
  const [targetId, setTargetId] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmedEmpty, setConfirmedEmpty] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTargetId(targets[0]?.id ?? "");
    setBusy(false);
    setConfirmedEmpty(false);
  }, [open, targets]);

  if (!supplier) return null;

  const mode = deleteMode(count, targets.length);
  const allowed = canDelete(mode, confirmedEmpty, Boolean(targetId));

  /** Общий каркас для обеих кнопок: занятость, действие, закрытие окна. */
  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      onClose();
    } finally {
      setBusy(false);
    }
  }

  const submit = () => run(() => onConfirm(transferTarget(mode, targetId)));
  const archive = () => run(onArchive);

  return (
    <Dialog
      open={open}
      onClose={() => (busy ? undefined : onClose())}
      title={deleteTitle(supplier.name)}
      description={deleteDescription(count)}
    >
      <div className="space-y-3">
        {mode === "orphan" ? <OrphanWarning count={count} /> : null}

        {mode === "transfer" ? (
          <TransferPicker
            count={count}
            targets={targets}
            targetId={targetId}
            onChange={setTargetId}
          />
        ) : null}

        {mode === "orphan" ? (
          <OrphanConfirm checked={confirmedEmpty} onChange={setConfirmedEmpty} />
        ) : null}

        <div className="flex gap-2 pt-1">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => void (mode === "orphan" ? archive() : onClose())}
            disabled={busy}
          >
            {secondaryLabel(mode)}
          </Button>
          <Button
            variant={primaryVariant(mode)}
            className="flex-1"
            onClick={() => void submit()}
            disabled={!allowed || busy}
          >
            {primaryLabel(busy)}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
