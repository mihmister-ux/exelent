import { describe, expect, it } from "vitest";

import type { ShelfItemDraft, Supplier } from "@/db/types";
import type { InvoiceRow } from "@/domain/invoice";

import { addToast, buildDrafts } from "./invoice-drafts";

const supplier: Supplier = {
  id: "sup-1",
  name: "Ромашка",
  color: "#1a1714",
  aliases: [],
  hidden: false,
  order: 0,
};
const file = { name: "накладная за ноябрь.xlsx" };
const receivedAt = "2026-11-20";

const row = (over: Partial<InvoiceRow>): InvoiceRow => ({
  sourceRow: 12,
  sheet: "Лист1",
  number: "1",
  name: "Гречка 800 г",
  code: "C1",
  quantity: "5",
  unit: "шт",
  price: "365,00",
  amount: "1825,00",
  expiresAt: null,
  rawExpires: null,
  supplier: "",
  warning: null,
  ...over,
});

const build = (over: Partial<InvoiceRow> = {}) =>
  buildDrafts([row(over)], file, supplier, receivedAt)[0];

describe("buildDrafts", () => {
  it("одна строка — одна позиция с поставщиком, датой и источником", () => {
    expect(build()).toMatchObject({
      name: "Гречка 800 г",
      supplier: "Ромашка",
      supplierId: "sup-1",
      receivedAt,
      expiresAt: null,
      marked: false,
      status: "in_stock",
      source: "invoice",
      rawExpires: null,
    });
  });

  it("примечание: количество, цена, файл, место в файле, реквизиты строки", () => {
    expect(build({ rawExpires: "18.09..29" }).note).toBe(
      "5 шт · 365,00 ₽ · накладная: накладная за ноябрь.xlsx · Лист1, строка 12 · код C1 · сумма 1825,00 · срок в накладной: 18.09..29",
    );
  });

  it("пустые части примечания выпадают, разделители не дублируются", () => {
    expect(build({ quantity: "", unit: "", price: "", code: "", amount: "" }).note).toBe(
      "накладная: накладная за ноябрь.xlsx · Лист1, строка 12",
    );
  });

  it("единица без количества не идёт одна: «шт» смысла не несёт", () => {
    expect(build({ quantity: "", unit: "шт" }).note).not.toContain("шт");
  });

  it("распознанная дата срока попадает в expiresAt, исходный текст — в rawExpires", () => {
    const draft = build({ expiresAt: "2027-09-18", rawExpires: "два года" });
    expect(draft.expiresAt).toBe("2027-09-18");
    expect(draft.rawExpires).toBe("два года");
    expect(draft.note).toContain("срок в накладной: два года");
  });

  it("поставщик берётся выбранный из справочника, а не из файла", () => {
    expect(build({ supplier: "ГРИНФИТО ООО" }).supplier).toBe("Ромашка");
  });

  it("несколько строк — позиции в том же порядке", () => {
    const drafts: ShelfItemDraft[] = buildDrafts(
      [row({ name: "А", sourceRow: 1 }), row({ name: "Б", sourceRow: 2 })],
      file,
      supplier,
      receivedAt,
    );
    expect(drafts.map((d) => d.name)).toEqual(["А", "Б"]);
  });
});

describe("addToast", () => {
  it("без дублей — короткое сообщение без времени", () => {
    expect(addToast(["a", "b"], 0, [])).toEqual({
      text: "Добавлено 2 позиций из накладной",
      tone: "success",
      duration: undefined,
    });
  });

  it("дубли — перечисляет первые 5 и добавляет остаток", () => {
    expect(
      addToast(["a"], 7, [
        { id: "1", name: "Гречка" },
        { id: "2", name: "Рис" },
        { id: "3", name: "Овсянка" },
        { id: "4", name: "Мука" },
        { id: "5", name: "Сахар" },
        { id: "6", name: "Соль" },
      ] as never),
    ).toEqual({
      text: "Добавлено 1 позиций · пропущено 7 (уже в наличии): Гречка, Рис, Овсянка, Мука, Сахар и ещё 2",
      tone: "success",
      duration: 8000,
    });
  });

  it("ровно 5 дублей — без «и ещё»", () => {
    expect(
      addToast([], 5, [
        { id: "1", name: "A" },
        { id: "2", name: "B" },
        { id: "3", name: "C" },
        { id: "4", name: "D" },
        { id: "5", name: "E" },
      ] as never).text,
    ).toBe("Добавлено 0 позиций · пропущено 5 (уже в наличии): A, B, C, D, E");
  });
});