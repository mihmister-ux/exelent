import { RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STATUS_LABEL, type ShelfItem } from "@/db/types";
import { receivedShort } from "@/domain/received";
import { dayOf } from "@/features/archive/archive-data";
import { formatRu } from "@/lib/dates";

export interface ArchiveRowProps {
  item: ShelfItem;
  busy: boolean;
  onRestore: (item: ShelfItem) => void;
}

/** Одна строка архива: что за позиция, почему выбыла и кнопка возврата. */
export function ArchiveRow({ item, busy, onRestore }: ArchiveRowProps) {
  return (
    <li className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug">{item.name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {item.supplier} · годен до {formatRu(item.expiresAt)} · {receivedShort(item.receivedAt)}
          {item.status === "sold" && item.soldAt
            ? ` · продан ${formatRu(dayOf(item.soldAt))}`
            : ""}
          {item.status === "written_off" && item.writtenOffAt
            ? ` · списан ${formatRu(dayOf(item.writtenOffAt))}`
            : ""}
        </p>
      </div>

      <Badge variant={item.status === "sold" ? "secondary" : "outline"}>
        {STATUS_LABEL[item.status]}
      </Badge>

      <Button
        variant="ghost"
        size="sm"
        className="h-11 shrink-0"
        disabled={busy}
        aria-label={`Вернуть в наличие: ${item.name}`}
        onClick={() => onRestore(item)}
      >
        <RotateCcw className="size-3.5" />
        Вернуть
      </Button>
    </li>
  );
}