import type { ShelfItem, Supplier } from "@/db/types";
import { ALL_SUPPLIERS } from "@/domain/filter";
import { groupItems, type ItemWithExpiry } from "@/domain/groups";
import { supplierShortFrom } from "@/domain/suppliers";
import type { SupplierTab } from "@/features/shelf/SupplierTabs";

/**
 * Вкладки поставщиков над списком: «Все» плюс по одной на справочник.
 * Счётчик — позиции в наличии, красный счётчик — сколько из них просрочено
 * (ТЗ, п. 3). Раньше это считалось прямо в useMemo внутри страницы.
 */

export interface TabsInput {
  /** Позиции в наличии: выбывшие в счётчики не входят. */
  active: ShelfItem[];
  on: Date;
  directory: readonly Supplier[];
  /** Видимые поставщики в порядке вкладок (без скрытых). */
  directorySuppliers: readonly Supplier[];
  /** Просрочено всего — для вкладки «Все». */
  expiredTotal: number;
}

function countBySupplier(items: ShelfItem[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item.supplier, (counts.get(item.supplier) ?? 0) + 1);
  return counts;
}

function expiredEntries(active: ShelfItem[], on: Date): ItemWithExpiry[] {
  return groupItems(active, on).find((group) => group.meta.id === "expired")?.entries ?? [];
}

export function buildSupplierTabs({ active, on, directory, directorySuppliers, expiredTotal }: TabsInput): SupplierTab[] {
  const counts = countBySupplier(active);
  const expired = countBySupplier(expiredEntries(active, on).map((entry) => entry.item));

  return [
    { value: ALL_SUPPLIERS, label: "Все", count: active.length, expired: expiredTotal },
    ...directorySuppliers.map((supplier) => ({
      value: supplier.name,
      label: supplierShortFrom(directory, supplier.name),
      count: counts.get(supplier.name) ?? 0,
      expired: expired.get(supplier.name) ?? 0,
    })),
  ];
}