import { PackageSearch } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { ShelfItem } from "@/db/types";
import type { ShelfFilter } from "@/domain/filter";
import { ArchiveRow } from "@/features/archive/ArchiveRow";
import { FilterBar } from "@/features/shelf/FilterBar";

export interface ArchiveListProps {
  filter: ShelfFilter;
  onFilterChange: (filter: ShelfFilter) => void;
  suppliers: string[];
  resultCount: number;
  totalCount: number;
  visible: ShelfItem[];
  busyId: string | null;
  onRestore: (item: ShelfItem) => void;
  onReset: () => void;
}

/**
 * Список архива под фильтром: в архиве сотни строк, и «Вернуть» искали
 * перебором глазами — поэтому поиск и поставщик идут тем же `FilterBar`,
 * что на «Сроках» и «Товарах».
 */
export function ArchiveList({
  filter,
  onFilterChange,
  suppliers,
  resultCount,
  totalCount,
  visible,
  busyId,
  onRestore,
  onReset,
}: ArchiveListProps) {
  return (
    <>
      <FilterBar
        filter={filter}
        onChange={onFilterChange}
        suppliers={suppliers}
        resultCount={resultCount}
        totalCount={totalCount}
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title="Ничего не нашлось"
          description="Попробуйте изменить запрос или выбрать другого поставщика."
          action={
            <Button variant="outline" onClick={onReset}>
              Сбросить фильтр
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2">
          {visible.map((item) => (
            <ArchiveRow
              key={item.id}
              item={item}
              busy={busyId === item.id}
              onRestore={onRestore}
            />
          ))}
        </ul>
      )}
    </>
  );
}