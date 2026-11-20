import { ScanLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { describeChestnyZnak, parseChestnyZnak } from "@/domain/chestny-znak";

import { EDIT_ITEM_TEXT } from "./edit-item-text";

export interface MarkPanelProps {
  marked: boolean;
  onMarked: (marked: boolean) => void;
  /** Код, как он пришёл из сканера или из заметки позиции. */
  markCode: string;
  onScan: () => void;
  onClear: () => void;
}

/**
 * Блок «Честный знак» в диалоге правки.
 *
 * Код показываем и расшифрованным, и «как есть»: расшифровка читаема, а
 * исходная строка нужна, чтобы сверить её с системой ЧЗ. «Очистить код»
 * снимает и галочку — решает это вызывающий, здесь только кнопка.
 */
export function MarkPanel({ marked, onMarked, markCode, onScan, onClear }: MarkPanelProps) {
  const parsed = markCode ? parseChestnyZnak(markCode) : null;

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-3 rounded-xl border border-input bg-card px-3 py-3">
        <input
          type="checkbox"
          className="size-5 accent-[#1a1714]"
          checked={marked}
          onChange={(event) => onMarked(event.target.checked)}
        />
        <span className="text-sm font-medium">{EDIT_ITEM_TEXT.markedLabel}</span>
      </label>

      <Button type="button" variant="outline" className="w-full" onClick={onScan}>
        <ScanLine className="size-4" /> {EDIT_ITEM_TEXT.scanLabel}
      </Button>

      {markCode ? (
        <div className="rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs">
          <p className="font-medium">
            {parsed ? describeChestnyZnak(parsed) : EDIT_ITEM_TEXT.codeFallback}
          </p>
          <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">{markCode}</p>
          <button type="button" className="mt-1 text-destructive underline" onClick={onClear}>
            {EDIT_ITEM_TEXT.clearCode}
          </button>
        </div>
      ) : null}
    </div>
  );
}