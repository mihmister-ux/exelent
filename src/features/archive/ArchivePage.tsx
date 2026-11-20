import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { RotateCcw, Printer } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toast";
import { db } from "@/db/db";
import { returnToStock } from "@/db/repo";
import type { ShelfItem, ShelfStatus } from "@/db/types";
import { ALL_SUPPLIERS, EMPTY_FILTER, filterItems, supplierOptions, type ShelfFilter } from "@/domain/filter";
import { summarize } from "@/domain/groups";
import { errorText } from "@/lib/utils";
import { ArchiveList } from "@/features/archive/ArchiveList";
import { ArchiveTiles } from "@/features/archive/ArchiveTiles";
import { archiveSummary, byStatus, writtenOffNewestFirst } from "@/features/archive/archive-data";
import { useShelfItems, useToday } from "@/features/shelf/useShelf";
import { printWriteOffAct } from "@/features/print/print";

/**
 * «Архив / выбывшие» — это колонка G «Выбыл» из журнала, только отдельным
 * экраном. В Excel строка со значением «продан» оставалась в таблице и
 * попадала в итоги `ОбновитьЖурнал`; здесь она уходит из «Сроков», но
 * никуда не удаляется: позицию можно вернуть в наличие.
 *
 * Данные экрана (порядок «свежие сверху», счётчики статусов) — в archive-data,
 * плитки и строки — в соседних компонентах.
 */
export default function ArchivePage() {
  const items = useShelfItems();
  const on = useToday();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [status, setStatus] = useState<ShelfStatus | null>(null);
  const [filter, setFilter] = useState<ShelfFilter>(EMPTY_FILTER);

  const all = items ?? [];
  const directory = useLiveQuery(() => db.suppliers.toArray(), [], []);
  const summary = summarize(all, on);

  const written = useMemo(() => writtenOffNewestFirst(all), [all]);
  const { sold, writtenOff } = archiveSummary(written);

  const statusRows = byStatus(written, status);
  const visible = filterItems(statusRows, filter, directory);
  const suppliers = supplierOptions(written, directory);

  const toggleStatus = (next: "sold" | "written_off") =>
    setStatus((current) => (current === next ? null : next));

  const resetFilter = () => {
    setFilter({ query: "", supplier: ALL_SUPPLIERS });
    setStatus(null);
  };

  const handleRestore = async (item: ShelfItem) => {
    setBusyId(item.id);
    try {
      await returnToStock(item.id);
      toast(`«${item.name.slice(0, 30)}» снова в наличии`, "success");
    } catch (error) {
      // Раньше отказ записи тонул в консоли: позиция просто оставалась в архиве,
      // и кнопку «Вернуть» нажимали ещё раз.
      toast(`Не удалось вернуть «${item.name.slice(0, 30)}»: ${errorText(error)}`, "danger");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Проданные и списанные"
        title="Архив / выбывшие"
        action={<Badge variant="secondary">{summary.writtenOff}</Badge>}
      />

      <ArchiveTiles
        total={summary.total}
        inStock={summary.total - summary.writtenOff}
        sold={sold}
        writtenOff={writtenOff}
        status={status}
        onToggle={toggleStatus}
      />

      <p className="rounded-lg border border-border bg-card px-3 py-2.5 text-xs text-muted-foreground">
        Итоги пересчитываются сразу — это работа макроса «ОбновитьЖурнал», который в Excel надо
        было запускать кнопкой.
      </p>

      {writtenOff > 0 ? (
        <Button variant="outline" className="w-full" onClick={() => printWriteOffAct(written)}>
          <Printer className="size-4" />
          Акт списания ({writtenOff})
        </Button>
      ) : null}

      {items === undefined ? (
        <div className="space-y-2" aria-busy>
          {[0, 1].map((row) => (
            <div key={row} className="h-20 animate-pulse rounded-lg bg-secondary/70" />
          ))}
        </div>
      ) : written.length === 0 ? (
        <EmptyState
          icon={RotateCcw}
          title="Выбывших пока нет"
          description="Сюда попадут позиции после кнопки «Продано» или «Списать». Из Excel уже перенесено 16 проданных строк."
        />
      ) : (
        <ArchiveList
          filter={filter}
          onFilterChange={setFilter}
          suppliers={suppliers}
          resultCount={visible.length}
          totalCount={statusRows.length}
          visible={visible}
          busyId={busyId}
          onRestore={handleRestore}
          onReset={resetFilter}
        />
      )}
    </div>
  );
}