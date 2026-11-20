import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import type { ShelfItem } from "@/db/types";
import { EXPIRY_STYLE, type Group } from "@/domain/groups";
import { cn } from "@/lib/utils";
import { ItemCard } from "@/features/shelf/ItemCard";

export interface ShelfGroupsProps {
  groups: Group[];
  onEdit: (item: ShelfItem) => void;
  /** Сколько позиций лежит в архиве — ссылка «Открыть архив» показывается при ненулевом. */
  writtenOff: number;
}

/**
 * Группы по опасности: Просрочено → Истекает ≤30 дней → 31–60 дней →
 * Всё остальное → Без срока. Пустая группа честно пишет «нет позиций»:
 * она остаётся в списке, чтобы заголовки не прыгали.
 */
export function ShelfGroups({ groups, onEdit, writtenOff }: ShelfGroupsProps) {
  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.meta.id} aria-label={group.meta.title} className="space-y-2">
          <header className="sticky top-[3.9rem] z-20 flex items-center gap-2 rounded-xl border border-border/60 bg-background/90 px-3 py-2 backdrop-blur-xl md:top-[4.6rem]">
            <span
              aria-hidden
              className={cn("size-2.5 shrink-0 rounded-full", EXPIRY_STYLE[group.meta.id].dotClass)}
            />
            <h2 className="text-base font-semibold tracking-tight">{group.meta.title}</h2>
            <Badge variant="secondary">{group.entries.length}</Badge>
            <span className="ml-auto hidden text-xs text-muted-foreground sm:block">
              {group.meta.hint}
            </span>
          </header>

          {group.entries.length === 0 ? (
            <p className="px-1 text-xs text-muted-foreground">нет позиций</p>
          ) : (
            <div className="space-y-2">
              {group.entries.map(({ item, expiry }) => (
                <ItemCard key={item.id} item={item} expiry={expiry} onEdit={onEdit} />
              ))}
            </div>
          )}
        </section>
      ))}

      {writtenOff > 0 ? (
        <p className="px-1 text-xs text-muted-foreground">
          Ещё {writtenOff} позиций в архиве — проданные и списанные.{" "}
          <Link to="/archive" className="underline">
            Открыть архив
          </Link>
        </p>
      ) : null}
    </div>
  );
}