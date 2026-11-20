import { describe, expect, it } from "vitest";

import type { Supplier } from "@/db/types";
import type { SupplierRow } from "@/domain/suppliers";

import { canMergePair, supplierById, targetAfterOldChange } from "./merge-dialog-logic";

/*
  Характеризация логики диалога объединения до выноса из компонента: кто из
  справочника выбран, можно ли нажимать «Да, объединить» и что происходит с
  выбранным «Новым», когда меняют «Старого».
*/

const supplier = (id: string, name: string, over: Partial<Supplier> = {}): Supplier => ({
  id,
  name,
  color: "#1d4ed8",
  aliases: [],
  hidden: false,
  order: 10,
  ...over,
});

/*
  Порог похожести живёт в domain/suppliers.ts: «Две Линии» и «Две Линии ООО» —
  один ключ после чистки (дубль), «Две Линии» и «Две Линии Опт» — похожие
  (один ключ вложен в другой), «Алфит» не похож ни на кого.
*/
const dveLinii = supplier("s-dve", "Две Линии");
const dveLiniiOoo = supplier("s-dve-ooo", "Две Линии ООО");
const dveLiniiOpt = supplier("s-dve-opt", "Две Линии Опт");
const alfit = supplier("s-alfit", "Алфит");
const directory = [dveLinii, dveLiniiOoo, dveLiniiOpt, alfit];

const row = (item: Supplier): SupplierRow => ({ supplier: item, inStock: 1, total: 3 });
const active = directory.map(row);

describe("supplierById — кто выбран в выпадашке", () => {
  it("находит запись по id", () => {
    expect(supplierById(active, "s-alfit")).toBe(alfit);
  });

  it("пустой или неизвестный id — никого", () => {
    expect(supplierById(active, "")).toBeNull();
    expect(supplierById(active, "s-нет-такого")).toBeNull();
  });
});

describe("canMergePair — можно ли нажимать «Да, объединить»", () => {
  it("двое разных выбраны", () => {
    expect(canMergePair(dveLinii, alfit)).toBe(true);
  });

  it("один и тот же поставщик с двух сторон — нельзя", () => {
    expect(canMergePair(dveLinii, dveLinii)).toBe(false);
  });

  it("выбран только один — нельзя", () => {
    expect(canMergePair(dveLinii, null)).toBe(false);
    expect(canMergePair(null, alfit)).toBe(false);
    expect(canMergePair(null, null)).toBe(false);
  });
});

describe("targetAfterOldChange — прежний «Новый» после смены «Старого»", () => {
  it("точный дубль остаётся в списке — выбор сохраняется", () => {
    expect(targetAfterOldChange(directory, dveLiniiOoo.id, dveLinii.id)).toBe(dveLinii.id);
  });

  it("похожее название остаётся — выбор сохраняется", () => {
    expect(targetAfterOldChange(directory, dveLiniiOpt.id, dveLinii.id)).toBe(dveLinii.id);
  });

  it("посторонний поставщик из отфильтрованного списка выпадает — выбор сбрасывается", () => {
    expect(targetAfterOldChange(directory, alfit.id, dveLinii.id)).toBe("");
  });

  it("«Старого» ещё не выбрали — «Новый» не трогаем", () => {
    expect(targetAfterOldChange(directory, "", dveLinii.id)).toBe(dveLinii.id);
  });

  it("«Нового» ещё не выбрали — и сбрасывать нечего", () => {
    expect(targetAfterOldChange(directory, alfit.id, "")).toBe("");
  });

  it("выбрали того же, кем был «Новый» — оставляем, дальше кнопка запретит", () => {
    expect(targetAfterOldChange(directory, dveLinii.id, dveLinii.id)).toBe(dveLinii.id);
  });
});