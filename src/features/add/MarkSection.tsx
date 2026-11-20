import { ScanLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { describeChestnyZnak, parseChestnyZnak } from "@/domain/chestny-znak";

export interface MarkSectionProps {
  marked: boolean;
  onMarkedChange: (marked: boolean) => void;
  onScan: () => void;
  markCode: string;
  onClearCode: () => void;
}

/** Маркировка: галочка, кнопка камеры и карточка прочитанного кода. */
export function MarkSection({ marked, onMarkedChange, onScan, markCode, onClearCode }: MarkSectionProps) {
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-3 rounded-xl border border-input bg-background/60 px-3 py-3">
        <input
          type="checkbox"
          className="size-5 accent-[#1a1714]"
          checked={marked}
          onChange={(event) => onMarkedChange(event.target.checked)}
        />
        <span className="text-sm font-medium">Честный знак (маркировка)</span>
      </label>

      <Button type="button" variant="outline" className="w-full" onClick={onScan}>
        <ScanLine className="size-4" /> Сканировать марку камерой
      </Button>

      {markCode ? (
        <div className="rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs">
          <p className="font-medium">{describeChestnyZnak(parseChestnyZnak(markCode))}</p>
          <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">{markCode}</p>
          <button type="button" className="mt-1 text-destructive underline" onClick={onClearCode}>
            Очистить код
          </button>
        </div>
      ) : null}
    </div>
  );
}