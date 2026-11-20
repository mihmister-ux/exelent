import { describe, expect, it } from "vitest";

import { seedItems } from "@/data/seedItems";
import { expiryKind } from "@/domain/expiry";
import { activeItems, groupItems, summarize } from "@/domain/groups";
import { byStatFilter, groupsWithFilter } from "@/features/shelf/shelf-view";

/**
 * Снято с ShelfPage до разбиения: вторая ступень фильтра — нажатая плитка-итог.
 * Считается по позициям в наличии, а показывается только выбранная группа.
 */

const ON = new Date(2026, 10, 12);
const active = activeItems(seedItems());
const groups = groupItems(active, ON);

describe("byStatFilter", () => {
  it("без выбранной плитки список не меняется", () => {
    expect(byStatFilter(active, null, ON)).toEqual(active);
  });

  it("«Просрочено» оставляет только просроченные", () => {
    const expired = byStatFilter(active, "expired", ON);
    expect(expired.every((item) => expiryKind(item.expiresAt, ON) === "expired")).toBe(true);
    expect(expired).toHaveLength(summarize(active, ON).expired);
  });

  it("«Истекает ≤30 дней» оставляет только ближний срок", () => {
    const soon = byStatFilter(active, "soon", ON);
    expect(soon.every((item) => expiryKind(item.expiresAt, ON) === "soon")).toBe(true);
    expect(soon).toHaveLength(summarize(active, ON).soon);
  });

  it("«Без срока» оставляет позиции без даты", () => {
    const noDate = byStatFilter(active, "no_date", ON);
    expect(noDate).toHaveLength(summarize(active, ON).noDate);
  });
});

describe("groupsWithFilter", () => {
  it("без плитки — все группы", () => {
    expect(groupsWithFilter(groups, null)).toEqual(groups);
  });

  it("с плиткой — ровно одна группа, даже если она пустая", () => {
    const only = groupsWithFilter(groups, "warning");
    expect(only).toHaveLength(1);
    expect(only[0].meta.id).toBe("warning");
  });

  it("выбранная группа сохраняет свои позиции", () => {
    const only = groupsWithFilter(groups, "soon");
    const original = groups.find((group) => group.meta.id === "soon");
    expect(only[0].entries).toEqual(original?.entries);
  });
});