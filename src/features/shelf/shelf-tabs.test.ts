import { describe, expect, it } from "vitest";

import { seedItems } from "@/data/seedItems";
import { expiryKind } from "@/domain/expiry";
import { ALL_SUPPLIERS } from "@/domain/filter";
import { activeItems, summarize } from "@/domain/groups";
import { activeSuppliers, defaultSuppliers, supplierShortFrom } from "@/domain/suppliers";
import { buildSupplierTabs } from "@/features/shelf/shelf-tabs";

/**
 * Снято с ShelfPage до разбиения: вкладки поставщиков считались прямо в
 * useMemo — счётчик «в наличии» и красный счётчик просроченного.
 * Здесь проверяем те же числа и порядок, но без разметки.
 */

const ON = new Date(2026, 10, 12);
const seed = seedItems();
const active = activeItems(seed);
const directory = defaultSuppliers();
const directorySuppliers = activeSuppliers(directory);
const expiredTotal = summarize(active, ON).expired;

const tabs = buildSupplierTabs({ active, on: ON, directory, directorySuppliers, expiredTotal });

describe("buildSupplierTabs", () => {
  it("первая вкладка — «Все»: все позиции в наличии и общий счётчик просроченного", () => {
    expect(tabs[0]).toEqual({
      value: ALL_SUPPLIERS,
      label: "Все",
      count: active.length,
      expired: expiredTotal,
    });
  });

  it("дальше по вкладке на каждого поставщика из справочника", () => {
    expect(tabs).toHaveLength(directorySuppliers.length + 1);
    expect(tabs.slice(1).map((tab) => tab.value)).toEqual(directorySuppliers.map((supplier) => supplier.name));
  });

  it("подпись вкладки — короткое имя из справочника", () => {
    for (const tab of tabs.slice(1)) {
      expect(tab.label).toBe(supplierShortFrom(directory, tab.value));
    }
  });

  it("счётчик вкладки = позиции в наличии этого поставщика", () => {
    for (const tab of tabs.slice(1)) {
      const expected = active.filter((item) => item.supplier === tab.value).length;
      expect(tab.count).toBe(expected);
    }
  });

  it("красный счётчик = просроченные позиции этого поставщика", () => {
    for (const tab of tabs.slice(1)) {
      const expected = active.filter(
        (item) => item.supplier === tab.value && expiryKind(item.expiresAt, ON) === "expired",
      ).length;
      expect(tab.expired).toBe(expected);
    }
  });

  it("общий красный счётчик равен сумме по поставщикам", () => {
    const sum = tabs.slice(1).reduce((total, tab) => total + tab.expired, 0);
    expect(tabs[0].expired).toBe(sum);
  });

  it("«Все» берёт просроченное из переданного итога, а не пересчитывает", () => {
    const withStub = buildSupplierTabs({
      active,
      on: ON,
      directory,
      directorySuppliers,
      expiredTotal: 99,
    });
    expect(withStub[0].expired).toBe(99);
  });

  it("поставщик из позиций, которого нет в справочнике, вкладки не получает", () => {
    const stranger = { ...active[0], id: "stranger", supplier: "ООО Неизвестный" };
    const withStranger = buildSupplierTabs({
      active: [...active, stranger],
      on: ON,
      directory,
      directorySuppliers,
      expiredTotal,
    });
    expect(withStranger.some((tab) => tab.value === "ООО Неизвестный")).toBe(false);
  });

  it("поставщик без позиций остаётся вкладкой с нулями", () => {
    const empty = buildSupplierTabs({
      active: [],
      on: ON,
      directory,
      directorySuppliers,
      expiredTotal: 0,
    });
    expect(empty[0].count).toBe(0);
    expect(empty.slice(1).every((tab) => tab.count === 0 && tab.expired === 0)).toBe(true);
  });
});