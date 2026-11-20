import type { ExpiryInfo, ExpiryStyle } from "@/domain/expiry";
import { describePreview } from "@/features/add/new-item-draft";
import { cn } from "@/lib/utils";

export interface StatusPreviewProps {
  expiresAt: string;
  preview: ExpiryInfo;
  style: ExpiryStyle;
}

/**
 * Статус сразу после добавления — тот же язык, что в списке: цвет статуса
 * полосой и плашкой.
 */
export function StatusPreview({ expiresAt, preview, style }: StatusPreviewProps) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <span aria-hidden className="w-1.5 shrink-0" style={{ backgroundColor: style.stripe }} />
      <div className={cn("flex-1 px-3 py-2.5 text-sm", style.tint)}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Статус сразу после добавления</p>
          <span
            className={cn(
              "shrink-0 rounded px-2 py-1 text-[11px] font-semibold leading-none",
              style.chip,
            )}
          >
            {preview.headline}
          </span>
        </div>
        <p className="mt-1.5">{describePreview(expiresAt, style.title)}</p>
      </div>
    </div>
  );
}