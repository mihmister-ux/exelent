import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { Badge } from "@/components/ui/badge";
import { TrustLine } from "@/components/ui/TrustLine";
import { PageHeader } from "@/components/layout/PageHeader";
import type { ShelfItem } from "@/db/types";
import { db } from "@/db/db";
import { activeSuppliers } from "@/domain/suppliers";
import { ALL_SUPPLIERS, EMPTY_FILTER, filterItems, supplierOptions, type ShelfFilter } from "@/domain/filter";
import { activeItems, groupItems, summarize } from "@/domain/groups";
import { type ExpiryKind } from "@/domain/expiry";
import { formatRuLong } from "@/lib/dates";
import { EditItemDialog } from "@/features/shelf/EditItemDialog";
import { FilterBar } from "@/features/shelf/FilterBar";
import { JournalEmpty, NothingFound } from "@/features/shelf/ShelfEmpty";
import { ShelfGroups } from "@/features/shelf/ShelfGroups";
import { ExpiredNotice, StatFilterBanner } from "@/features/shelf/ShelfNotices";
import { StatsStrip } from "@/features/shelf/StatsStrip";
import { SupplierTabs } from "@/features/shelf/SupplierTabs";
import { buildSupplierTabs } from "@/features/shelf/shelf-tabs";
import { byStatFilter, groupsWithFilter } from "@/features/shelf/shelf-view";
import { useShelfItems, useToday } from "@/features/shelf/useShelf";
import { WeekDigest } from "@/features/shelf/WeekDigest";
import { notifyWeekExpiry } from "@/features/shelf/reminder";
import { printExpiredList } from "@/features/print/print";

/**
 * Главный экран. Группы по опасности (ТЗ, п. 1):
 * Просрочено → Истекает ≤30 дней → 31–60 дней → Всё остальное → Без срока.
 *
 * Просроченные остаются на месте, как строки журнала в Excel: они не
 * «переезжают» сами, пока человек не нажмёт «Списать» или «Продано».
 *
 * Счётчики вкладок — в shelf-tabs, группы, плашки и пустые состояния —
 * в соседних компонентах.
 */
export default function ShelfPage() {
  const items = useShelfItems();
  const on = useToday();
  const [filter, setFilter] = useState<ShelfFilter>(EMPTY_FILTER);
  const [statFilter, setStatFilter] = useState<ExpiryKind | null>(null);
  const [editing, setEditing] = useState<ShelfItem | null>(null);

  const all = items ?? [];
  const directory = useLiveQuery(() => db.suppliers.toArray(), [], []);
  const active = activeItems(all);
  const filtered = filterItems(active, filter, directory);

  /**
   * Вторая ступень фильтра — нажатая плитка-итог. Итоги для плиток считаем по
   * позициям в наличии: «Просрочено 1» по всему журналу включало выбывшую
   * строку, под плиткой не было ни одной строки, и нажатие давало пустой экран.
   */
  const visible = byStatFilter(filtered, statFilter, on);
  // Показываем только выбранную группу: остальные после фильтра пустые.
  const visibleGroups = groupsWithFilter(groupItems(visible, on), statFilter);
  const summary = summarize(all, on);
  const onScreen = summarize(active, on);

  // Утренняя сводка в уведомление — один раз в день, если человек разрешил.
  // Плашка ниже показывается всегда, поэтому напоминание не обязательно.
  useEffect(() => {
    if (items === undefined) return;
    notifyWeekExpiry(items, on);
  }, [items, on]);
  const suppliers = supplierOptions(all, directory);
  const directorySuppliers = activeSuppliers(directory);

  const tabs = useMemo(
    () =>
      buildSupplierTabs({
        active,
        on,
        directory,
        directorySuppliers,
        expiredTotal: onScreen.expired,
      }),
    [active, directory, directorySuppliers, on, onScreen.expired],
  );

  const resetFilters = () => {
    setFilter({ query: "", supplier: ALL_SUPPLIERS });
    setStatFilter(null);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={`Сегодня · ${formatRuLong(on)}`}
        title="Сроки"
        action={<Badge variant="secondary">{summary.total} позиций</Badge>}
      />

      <TrustLine count={summary.total} />

      <WeekDigest items={active} on={on} />

      {items === undefined ? (
        <div className="space-y-2" aria-busy>
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-28 animate-pulse rounded-lg bg-secondary/70" />
          ))}
        </div>
      ) : all.length === 0 ? (
        <JournalEmpty />
      ) : (
        <>
          <StatsStrip
            tiles={[
              { id: "expired", label: "Просрочено", value: onScreen.expired, tone: "expired", hint: "снять с полки" },
              { id: "soon", label: "Истекает ≤30 дней", value: onScreen.soon, tone: "soon", hint: "успеть продать" },
              { id: "warning", label: "31–60 дней", value: onScreen.warning, tone: "warning", hint: "под контролем" },
              { id: "no_date", label: "Без срока", value: onScreen.noDate, tone: "no_date", hint: "нужна дата" },
            ]}
            active={statFilter}
            onSelect={(id) => setStatFilter((current) => (current === id ? null : (id as ExpiryKind)))}
          />

          <SupplierTabs
            tabs={tabs}
            active={filter.supplier}
            onChange={(supplier) => setFilter((current) => ({ ...current, supplier }))}
          />

          <FilterBar
            filter={filter}
            onChange={setFilter}
            suppliers={suppliers}
            resultCount={visible.length}
            totalCount={active.length}
          />

          <StatFilterBanner active={statFilter} shown={visible.length} onClear={() => setStatFilter(null)} />

          <ExpiredNotice count={onScreen.expired} onPrint={() => printExpiredList(all, on)} />

          {visible.length === 0 ? (
            <NothingFound statFilter={statFilter} onReset={resetFilters} />
          ) : (
            <ShelfGroups groups={visibleGroups} onEdit={setEditing} writtenOff={summary.writtenOff} />
          )}
        </>
      )}

      <EditItemDialog item={editing} suppliers={suppliers} onClose={() => setEditing(null)} />
    </div>
  );
}