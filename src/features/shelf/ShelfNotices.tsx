import { Info, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { GROUP_META } from "@/domain/groups";
import type { ExpiryKind } from "@/domain/expiry";

export interface StatFilterBannerProps {
  /** Выбранная плитка-итог; null — фильтра нет, баннер не показывается. */
  active: ExpiryKind | null;
  shown: number;
  onClear: () => void;
}

/** Плашка «показано только „Группа“» с выходом обратно ко всем позициям. */
export function StatFilterBanner({ active, shown, onClear }: StatFilterBannerProps) {
  if (!active) return null;
  return (
    <p className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs">
      <span>
        Показано только «{GROUP_META[active].title}» — {shown} поз.
      </span>
      <Button variant="ghost" size="sm" className="ml-auto" onClick={onClear}>
        Показать все
      </Button>
    </p>
  );
}

export interface ExpiredNoticeProps {
  /** Сколько просрочено в наличии; ноль — плашки нет. */
  count: number;
  onPrint: () => void;
}

/**
 * Напоминание, что просроченное остаётся в списке до решения человека,
 * и кнопка печати списка просроченного.
 */
export function ExpiredNotice({ count, onPrint }: ExpiredNoticeProps) {
  if (count === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="flex min-w-[15rem] flex-1 items-start gap-2 rounded-lg border border-expired/20 bg-expired/5 px-3 py-2.5 text-xs text-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-expired" />
        <span>
          Просроченные остаются в списке, пока их не спишут или не продадут — как строка
          журнала в Excel. «Списать» переводит позицию в «Архив / выбывшие».
        </span>
      </p>
      <Button variant="outline" size="sm" onClick={onPrint}>
        <Printer className="size-4" />
        Печать просроченного
      </Button>
    </div>
  );
}