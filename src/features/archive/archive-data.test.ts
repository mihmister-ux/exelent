import { describe, expect, it } from "vitest";

import { seedItems } from "@/data/seedItems";
import { isWrittenOff, type ShelfItem, type ShelfStatus } from "@/db/types";
import { archiveSummary, byStatus, dayOf, writtenOffNewestFirst } from "@/features/archive/archive-data";

/**
 * Снято с ArchivePage до разбиения: архив — это «Выбыл» отдельным экраном.
 * Порядок строк, счётчики плиток и фильтр по статусу проверяются здесь,
 * потому что раньше они были зашиты в разметку.
 */

function item(patch: Partial<ShelfItem> & { id: string }): ShelfItem {
  return {
    name: `Позиция ${patch.id}`,
    supplier: "ООО Ромашка",
    marked: false,
    status: "sold" as ShelfStatus,
    ...patch,
  };
}

const seed = seedItems();
const written = seed.filter(isWrittenOff);

describe("writtenOffNewestFirst", () => {
  it("в журнале 16 выбывших, и все они — проданные из Excel", () => {
    expect(written).toHaveLength(16);
    expect(writtenOffNewestFirst(seed)).toHaveLength(16);
  });

  it("даты продажи идут по убыванию", () => {
    const dates = writtenOffNewestFirst(seed).map((row) => row.soldAt ?? row.writtenOffAt ?? "");
    const sorted = [...dates].sort((a, b) => b.localeCompare(a));
    expect(dates).toEqual(sorted);
  });

  it("свежая продажа сверху, без даты — в конце", () => {
    const rows = [
      item({ id: "a", soldAt: "2026-01-10" }),
      item({ id: "b", soldAt: "2026-03-05" }),
      item({ id: "c", soldAt: null }),
    ];
    expect(writtenOffNewestFirst(rows).map((row) => row.id)).toEqual(["b", "a", "c"]);
  });

  it("для списанных берётся дата акта, если даты продажи нет", () => {
    const rows = [
      item({ id: "s", status: "written_off", soldAt: null, writtenOffAt: "2026-02-02" }),
      item({ id: "p", soldAt: "2026-02-01" }),
    ];
    expect(writtenOffNewestFirst(rows).map((row) => row.id)).toEqual(["s", "p"]);
  });

  it("позиции в наличии в архив не попадают", () => {
    const rows = [item({ id: "in", status: "in_stock", soldAt: null }), item({ id: "out", soldAt: "2026-01-01" })];
    expect(writtenOffNewestFirst(rows).map((row) => row.id)).toEqual(["out"]);
  });
});

describe("archiveSummary", () => {
  it("считает проданные и списанные раздельно", () => {
    const rows = [
      item({ id: "1", status: "sold" }),
      item({ id: "2", status: "sold" }),
      item({ id: "3", status: "written_off" }),
    ];
    expect(archiveSummary(rows)).toEqual({ sold: 2, writtenOff: 1 });
  });

  it("на реальных данных: 16 проданных, списанных нет", () => {
    expect(archiveSummary(written)).toEqual({ sold: 16, writtenOff: 0 });
  });
});

describe("byStatus", () => {
  const rows = [
    item({ id: "1", status: "sold" }),
    item({ id: "2", status: "written_off" }),
  ];

  it("без выбранной плитки показываем всё", () => {
    expect(byStatus(rows, null)).toHaveLength(2);
  });

  it("плитка «Продано» оставляет только проданные", () => {
    expect(byStatus(rows, "sold").map((row) => row.id)).toEqual(["1"]);
  });

  it("плитка «Списано» оставляет только списанные", () => {
    expect(byStatus(rows, "written_off").map((row) => row.id)).toEqual(["2"]);
  });
});

describe("dayOf", () => {
  it("календарный день остаётся собой", () => {
    expect(dayOf("2026-11-20")).toBe("2026-11-20");
  });

  it("старый полный ISO-таймштамп обрезается до дня", () => {
    expect(dayOf("2026-11-20T18:30:00.000Z")).toBe("2026-11-20");
  });

  it("пустая строка остаётся пустой", () => {
    expect(dayOf("")).toBe("");
  });
});