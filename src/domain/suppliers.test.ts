import { describe, expect, it } from "vitest";

import type { ShelfItem, ShelfStatus, Supplier } from "@/db/types";

import { mergeTargetOptions, supplierNameFixes, supplierRows } from "./suppliers";

/*
  Characterization-тесты: фиксируют поведение, которое до этого жило внутри
  `useMemo` в SuppliersPage.tsx. Логика перенесена сюда без изменений, поэтому
  любое расхождение с этими ожиданиями — регресс, а не «улучшение».
*/

function supplier(id: string, name: string, extra: Partial<Supplier> = {}): Supplier {
  return { id, name, color: "#15803d", aliases: [], hidden: false, order: 0, ...extra };
}

let seq = 0;

function item(supplierName: string, status: ShelfStatus = "in_stock"): ShelfItem {
  seq += 1;
  return { id: `item-${seq}`, name: "Товар", supplier: supplierName, marked: false, status };
}

describe("supplierRows — счётчики позиций по справочнику", () => {
  it("складывает позиции по имени и по алиасам записи", () => {
    const directory = [supplier("s1", "Гринфито", { aliases: ["ГРИНФИТО ООО"] })];
    const items = [item("Гринфито"), item("ГРИНФИТО ООО"), item("ГРИНФИТО ООО", "sold")];

    expect(supplierRows(directory, items)).toEqual([
      { supplier: directory[0], inStock: 2, total: 3 },
    ]);
  });

  it("не приписывает чужие написания: неизвестный поставщик остаётся с нулями", () => {
    const directory = [supplier("s1", "Лотос")];
    const rows = supplierRows(directory, [item("Риф и Ко")]);

    expect(rows).toEqual([{ supplier: directory[0], inStock: 0, total: 0 }]);
  });

  it("в «в наличии» считает только in_stock, в «всего» — все статусы", () => {
    const directory = [supplier("s1", "Лотос")];
    const rows = supplierRows(directory, [item("Лотос", "sold"), item("Лотос", "written_off")]);

    expect(rows[0]).toMatchObject({ inStock: 0, total: 2 });
  });

  it("одинаковое написание в имени и алиасе считает один раз", () => {
    const directory = [supplier("s1", "Лотос", { aliases: ["Лотос"] })];

    expect(supplierRows(directory, [item("Лотос")])[0]).toMatchObject({ inStock: 1, total: 1 });
  });

  it("архивные записи идут в конце, остальные по алфавиту (ru)", () => {
    const directory = [
      supplier("s3", "Риф и Ко", { hidden: true }),
      supplier("s1", "Алфит"),
      supplier("s2", "Лотос"),
    ];

    expect(supplierRows(directory, []).map((row) => row.supplier.name)).toEqual([
      "Алфит",
      "Лотос",
      "Риф и Ко",
    ]);
  });

  it("не мутирует порядок исходного справочника", () => {
    const directory = [supplier("s1", "Лотос"), supplier("s2", "Алфит")];

    supplierRows(directory, []);

    expect(directory.map((entry) => entry.name)).toEqual(["Лотос", "Алфит"]);
  });
});

describe("mergeTargetOptions — что показывает «Новый поставщик»", () => {
  const directory = [
    supplier("g", "Гринфито"),
    supplier("g2", "ГРИНФИТО ООО"),
    supplier("d", "Две Линии"),
    supplier("d2", "Две Линии Трейд"),
    supplier("a", "Алфит"),
    supplier("hidden", "Лотос", { hidden: true }),
  ];

  const rows = supplierRows(directory, []);
  const active = rows.filter((row) => !row.supplier.hidden);

  it("без выбранного «Старого» показывает всех активных без пометок", () => {
    const options = mergeTargetOptions(directory, active, "", false);

    // Порядок — как в списке: по алфавиту (ru), архивные уже отфильтрованы.
    expect(options.map((option) => option.row.supplier.id)).toEqual(["a", "g", "g2", "d", "d2"]);
    expect(options.every((option) => option.note === "")).toBe(true);
  });

  it("«Показать всех» открывает полный список, исключая выбранного «Старого»", () => {
    const options = mergeTargetOptions(directory, active, "g", true);

    expect(options.map((option) => option.row.supplier.id)).toEqual(["a", "g2", "d", "d2"]);
    expect(options.every((option) => option.note === "")).toBe(true);
  });

  it("по умолчанию оставляет только дубли и похожие, с причиной в пометке", () => {
    const exact = mergeTargetOptions(directory, active, "g", false);
    expect(exact).toHaveLength(1);
    expect(exact[0].row.supplier.id).toBe("g2");
    expect(exact[0].note).toBe("тот же поставщик");

    const similar = mergeTargetOptions(directory, active, "d", false);
    expect(similar).toHaveLength(1);
    expect(similar[0].row.supplier.id).toBe("d2");
    expect(similar[0].note).toBe("похожее название");
  });

  it("посторонние и архивные записи в кандидаты не попадают", () => {
    const options = mergeTargetOptions(directory, active, "a", false);

    expect(options).toEqual([]);
  });
});

describe("supplierNameFixes — кого покажет баннер «лишнее в названии»", () => {
  const directory = [
    supplier("s1", "ООО «Лотос»"),
    supplier("s2", "Риф и Ко"),
    supplier("s3", "Лотос ИНН 7701234567"),
  ];

  it("берёт записи с мусором или с изменившимся написанием", () => {
    const fixes = supplierNameFixes(supplierRows(directory, []));

    // Порядок — из supplierRows: сначала «Лотос ИНН …», потом «ООО «Лотос»».
    expect(fixes.map((entry) => entry.row.supplier.id)).toEqual(["s3", "s1"]);
    expect(fixes.map((entry) => entry.clean)).toEqual(["Лотос", "Лотос"]);
    expect(fixes.every((entry) => entry.noise)).toBe(true);
  });

  it("чистое имя без мусора не попадает в список", () => {
    const fixes = supplierNameFixes(supplierRows([supplier("s1", "Риф и Ко")], []));

    expect(fixes).toEqual([]);
  });

  it("если чистка не оставила ничего, показывает исходное написание", () => {
    const fixes = supplierNameFixes(supplierRows([supplier("s1", "ООО")], []));

    expect(fixes).toHaveLength(1);
    expect(fixes[0].clean).toBe("ООО");
    expect(fixes[0].noise).toBe(true);
  });
});
