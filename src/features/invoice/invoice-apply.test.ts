import { describe, expect, it, vi } from "vitest";

import type { ShelfItemDraft, Supplier } from "@/db/types";
import type { InvoiceRow } from "@/domain/invoice";

import { applyInvoice, checkApply } from "./invoice-apply";

const supplier: Supplier = {
  id: "sup-1",
  name: "Ромашка",
  color: "#1a1714",
  aliases: [],
  hidden: false,
  order: 0,
};
const file = { name: "накладная.xlsx" };

const row: InvoiceRow = {
  sourceRow: 12,
  sheet: "Лист1",
  number: "1",
  name: "Гречка 800 г",
  code: "",
  quantity: "5",
  unit: "шт",
  price: "365,00",
  amount: "",
  expiresAt: null,
  rawExpires: null,
  supplier: "",
  warning: null,
};

const ok = { included: [row], file, supplier, receivedAt: "2026-11-20" };

describe("checkApply", () => {
  it("нет строк — первый отказ, даже если поставщик не выбран", () => {
    expect(checkApply([], null, "2026-11-20")).toEqual({
      ok: false,
      text: "Не осталось строк для записи",
    });
  });

  it("не выбран поставщик — свой текст", () => {
    expect(checkApply([row], null, "2026-11-20")).toEqual({
      ok: false,
      text: "Выберите поставщика из справочника",
    });
  });

  it("нет даты поступления — свой текст", () => {
    expect(checkApply([row], supplier, "")).toEqual({
      ok: false,
      text: "Укажите дату поступления партии — без неё партии не различить",
    });
  });

  it("всё на месте — отдаёт поставщика для записи", () => {
    expect(checkApply([row], supplier, "2026-11-20")).toEqual({ ok: true, supplier });
  });
});

describe("applyInvoice", () => {
  it("отказ не трогает базу", async () => {
    const addItems = vi.fn();
    const outcome = await applyInvoice({ ...ok, supplier: null }, addItems);

    expect(outcome).toEqual({ type: "refused", text: "Выберите поставщика из справочника" });
    expect(addItems).not.toHaveBeenCalled();
  });

  it("успех: пишет одну пачку и отдаёт текст тоста", async () => {
    const addItems = vi.fn(async (drafts: ShelfItemDraft[]) => ({
      ids: drafts.map((_, index) => String(index)),
      skippedDuplicates: 0,
      skipped: [],
    }));

    const outcome = await applyInvoice(ok, addItems);

    expect(addItems).toHaveBeenCalledTimes(1);
    expect((addItems.mock.calls[0][0] as ShelfItemDraft[])[0]).toMatchObject({
      name: "Гречка 800 г",
      supplierId: "sup-1",
      receivedAt: "2026-11-20",
    });
    expect(outcome).toEqual({
      type: "added",
      toast: { text: "Добавлено 1 позиций из накладной", tone: "success", duration: undefined },
    });
  });

  it("общая пачка не прошла — ошибка текстом, без исключения наружу", async () => {
    const addItems = vi.fn(async () => {
      throw new Error("нет связи с базой");
    });

    const outcome = await applyInvoice(ok, addItems);
    expect(outcome).toEqual({ type: "failed", text: "Не удалось записать: Error: нет связи с базой" });
  });
});