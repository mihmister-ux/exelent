import { TriangleAlert } from "lucide-react";

import { Select } from "@/components/ui/input";
import type { Supplier } from "@/db/types";

import { DELETE_TEXT, orphanArchiveHint, orphanWarningParts, transferHint } from "./delete-dialog-text";

/**
 * Кусочки окна удаления поставщика.
 *
 * Вынесены не ради счётчика строк, а потому что у каждого свой повод
 * существовать: предупреждение о потере связей, выбор получателя и галочка
 * подтверждения показываются в разных сочетаниях и не должны мешать друг другу.
 */

/** Товары есть, а отдавать некому: честно говорим, что именно потеряется. */
export function OrphanWarning({ count }: { count: number }) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900"
    >
      <p className="flex items-start gap-2">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        <span>
          {orphanWarningParts(count).map((part, index) =>
            part.strong ? (
              <strong key={index}>{part.text}</strong>
            ) : (
              <span key={index}>{part.text}</span>
            ),
          )}
        </span>
      </p>
      <p className="pl-6 text-xs">{orphanArchiveHint()}</p>
    </div>
  );
}

/** Кому отдать товары удаляемого поставщика. */
export function TransferPicker({
  count,
  targets,
  targetId,
  onChange,
}: {
  count: number;
  targets: readonly Supplier[];
  targetId: string;
  onChange: (targetId: string) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium">{DELETE_TEXT.targetLabel}</span>
      <Select
        value={targetId}
        onChange={(event) => onChange(event.target.value)}
        aria-label={DELETE_TEXT.targetLabel}
      >
        {targets.map((target) => (
          <option key={target.id} value={target.id}>
            {target.name}
          </option>
        ))}
      </Select>
      <span className="block text-xs text-muted-foreground">{transferHint(count)}</span>
    </label>
  );
}

/**
 * Галочка «товары станут БЕЗ ПОСТАВЩИКА».
 *
 * Без неё удаление в этом режиме недоступно — см. `canDelete`.
 */
export function OrphanConfirm({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 shrink-0"
      />
      <span>{DELETE_TEXT.confirmEmpty}</span>
    </label>
  );
}
