import { describe, expect, it } from "vitest";

import type { Supplier } from "@/db/types";

import type { ParsedState } from "./invoice-state";
import { suggestSupplier, supplierIdOf } from "./invoice-supplier";

const supplier: Supplier = {
  id: "sup-1",
  name: "Ромашка",
  color: "#1a1714",
  aliases: ["ООО Ромашка"],
  hidden: false,
  order: 0,
};

const parsed = (supplierId: string | null) =>
  ({ supplierId, file: { name: "f.xlsx", size: 1, kind: "excel" } }) as unknown as ParsedState;

describe("suggestSupplier", () => {
  it("пустое написание из файла — подсказки нет", () => {
    expect(suggestSupplier([supplier], "")).toBeNull();
    expect(suggestSupplier([supplier], "   ")).toBeNull();
  });

  it("написание из файла находит запись справочника", () => {
    expect(suggestSupplier([supplier], "ООО Ромашка")).toBe(supplier);
  });

  it("чужое имя — подсказки нет", () => {
    expect(suggestSupplier([supplier], "Гринфито")).toBeNull();
  });
});

describe("supplierIdOf", () => {
  it("накладной нет — пустой выбор", () => {
    expect(supplierIdOf(null, supplier)).toBe("");
  });

  it("человек ещё не трогал список — подсказка", () => {
    expect(supplierIdOf(parsed(null), supplier)).toBe("sup-1");
  });

  it("человек очистил выбор — подсказка не возвращается", () => {
    expect(supplierIdOf(parsed(""), supplier)).toBe("");
  });

  it("выбор человека важнее подсказки", () => {
    expect(supplierIdOf(parsed("sup-2"), supplier)).toBe("sup-2");
  });
});