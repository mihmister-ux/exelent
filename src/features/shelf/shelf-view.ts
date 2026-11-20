import type { ShelfItem } from "@/db/types";
import { expiryKind, type ExpiryKind } from "@/domain/expiry";
import type { Group } from "@/domain/groups";

/**
 * Вторая ступень фильтра экрана «Сроки» — нажатая плитка-итог.
 * Считается по позициям в наличии, а показывается только выбранная группа.
 */
export function byStatFilter(
  items: ShelfItem[],
  statFilter: ExpiryKind | null,
  on: Date,
): ShelfItem[] {
  return statFilter ? items.filter((item) => expiryKind(item.expiresAt, on) === statFilter) : items;
}

/** Без выбранной плитки — все группы; с плиткой — ровно одна, даже если пустая. */
export function groupsWithFilter(groups: Group[], statFilter: ExpiryKind | null): Group[] {
  return statFilter ? groups.filter((group) => group.meta.id === statFilter) : groups;
}
