import { Check, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Supplier } from "@/db/types";
import { formatRu } from "@/lib/dates";

import { rowsWord } from "./invoice-words";

/**
 * Панель записи: сводка «что запишется» и кнопка. Сводка стоит здесь же, потому
 * что поставщик и дата поступления одни на всю накладную — видеть их надо в
 * момент нажатия.
 *
 * На телефоне панель держим НАД нижним доком (его высота — 6.5rem, см.
 * DockSpacer), иначе «Добавить в журнал» уезжает под док; на десктопе дока нет,
 * и панель остаётся внизу у края.
 */
export function InvoiceStickyBar({
  includedCount,
  chosenSupplier,
  receivedAt,
  busy,
  onAdd,
  onCancel,
}: {
  includedCount: number;
  chosenSupplier: Supplier | null;
  receivedAt: string;
  busy: boolean;
  onAdd: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="sticky bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-10 space-y-1.5 md:bottom-3">
      <p className="rounded-lg border border-border bg-card/95 px-3 py-1.5 text-[11px] text-muted-foreground shadow-sm backdrop-blur">
        Запишется: {includedCount} {rowsWord(includedCount)} · поставщик{" "}
        <strong className={chosenSupplier ? "text-foreground" : "text-destructive"}>
          {chosenSupplier?.name ?? "не выбран"}
        </strong>{" "}
        · поступление{" "}
        <strong className={receivedAt ? "text-foreground" : "text-destructive"}>
          {receivedAt ? formatRu(receivedAt) : "не указано"}
        </strong>
      </p>
      <div className="flex gap-2">
        <Button className="flex-1" size="lg" onClick={onAdd} disabled={busy || includedCount === 0}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          {busy ? "Записываем…" : `Добавить в журнал (${includedCount})`}
        </Button>
        <Button variant="outline" size="lg" onClick={onCancel} disabled={busy}>
          Отмена
        </Button>
      </div>
    </div>
  );
}