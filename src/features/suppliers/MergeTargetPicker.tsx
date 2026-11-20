import { Select } from "@/components/ui/input";
import type { MergeTargetOption } from "@/domain/suppliers";

import { MERGE_TEXT, mergeOptionLabel } from "./merge-dialog-text";

export interface MergeTargetPickerProps {
  targetId: string;
  onTargetId: (id: string) => void;
  oldId: string;
  /** «Показать всех» уже нажали — список больше не фильтруем. */
  showAll: boolean;
  onShowAll: () => void;
  options: readonly MergeTargetOption[];
}

/**
 * Поле «Новый поставщик».
 *
 * По умолчанию показывает не весь справочник, а только дубли и похожие
 * названия: полный список из трёх десятков имён человек не читает, он берёт
 * первое попавшееся. Если похожих нет — говорим это прямо и оставляем выход
 * «Показать всех», иначе пустой список выглядит как поломка.
 */
export function MergeTargetPicker({
  targetId,
  onTargetId,
  oldId,
  showAll,
  onShowAll,
  options,
}: MergeTargetPickerProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor="merge-target" className="block text-sm font-medium">
          {MERGE_TEXT.targetLabel}
        </label>
        {showAll || !oldId ? null : (
          <button
            type="button"
            onClick={onShowAll}
            className="text-xs font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {MERGE_TEXT.showAll}
          </button>
        )}
      </div>

      {options.length > 0 ? (
        <Select
          id="merge-target"
          value={targetId}
          onChange={(event) => onTargetId(event.target.value)}
          aria-label={MERGE_TEXT.targetLabel}
        >
          <option value="">{MERGE_TEXT.placeholder}</option>
          {options.map(({ row, note }) => (
            <option key={row.supplier.id} value={row.supplier.id}>
              {mergeOptionLabel(row.supplier.name, row.total, note)}
            </option>
          ))}
        </Select>
      ) : (
        <div
          role="status"
          className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900"
        >
          <p>{MERGE_TEXT.noSimilar}</p>
          <button
            type="button"
            onClick={onShowAll}
            className="text-xs font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {MERGE_TEXT.showAll}
          </button>
        </div>
      )}
    </div>
  );
}