import { describe, expect, it } from "vitest";

import {
  findDocumentDate,
  parseInvoice,
  parseInvoiceDate,
  parseInvoiceSheet,
  parseNumber,
} from "./invoice";
import type { SheetGrid } from "@/lib/xlsx";

/**
 * Тесты на «сырой» сетке: та же сетку даёт lib/xlsx.ts из любого .xlsx.
 * Здесь проверяется именно логика разбора, без браузера и без Excel-библиотеки.
 */

function sheet(name: string, rows: unknown[][]): SheetGrid {
  return { name, rows };
}

describe("parseNumber", () => {
  it("читает числа с пробелами и запятой", () => {
    expect(parseNumber("1 200,50")).toBe(1200.5);
    expect(parseNumber("12")).toBe(12);
    expect(parseNumber("2,5 кг")).toBe(2.5);
    expect(parseNumber("—")).toBeNull();
  });

  it("не склеивает число из нескольких групп и сохраняет знак", () => {
    // Прежний разбор вырезал «x» и получал 32 — числа, которого нет в счёте.
    expect(parseNumber("3x2")).toBeNull();
    expect(parseNumber("365 за 2 шт")).toBeNull();
    // Скобки — бухгалтерская запись минуса, знак не теряем.
    expect(parseNumber("(3)")).toBe(-3);
    expect(parseNumber("-2")).toBe(-2);
  });

  it("пункт 10: нечитаемое и неположительное количество не становится позицией", () => {
    const book = sheet("Numbers", [
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Товар A", "3x2", 10, 60],
      ["Товар B", "(3)", 10, -30],
      ["Товар C", 0, 10, 0],
      ["Товар D", 2, 10, 20],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((row) => row.name)).toEqual(["Товар D"]);
    expect(result?.skipped).toEqual([2, 3, 4]);
  });
});

describe("parseInvoiceDate", () => {
  it("читает дату Excel и строки", () => {
    expect(parseInvoiceDate(new Date(2027, 1, 1)).iso).toBe("2027-02-01");
    expect(parseInvoiceDate("01.02.2027").iso).toBe("2027-02-01");
    expect(parseInvoiceDate("01.02.27").iso).toBe("2027-02-01");
    // Из XLSX (raw:false) даты приходят ISO — день и год не меняем местами.
    expect(parseInvoiceDate("2026-09-18").iso).toBe("2026-09-18");
  });

  it("сохраняет битую дату как raw", () => {
    expect(parseInvoiceDate("18.09..29")).toEqual({ iso: null, raw: "18.09..29" });
  });

  it("порядок дня и месяца определяет по значениям, а не по разделителю", () => {
    // 17 месяцем быть не может: обе записи — 17 ноября, хотя разделители разные.
    expect(parseInvoiceDate("11/17/27")).toEqual({ iso: "2027-11-17", raw: null });
    expect(parseInvoiceDate("17/11/27")).toEqual({ iso: "2027-11-17", raw: null });
  });

  it("помечает неоднозначную запись со слэшем, но не с точками", () => {
    // Обе группы ≤ 12: читаем по-русски (2 января), но «/» выдаёт чужой
    // порядок — сомнение видно в поле ambiguous.
    expect(parseInvoiceDate("01/02/27")).toEqual({ iso: "2027-02-01", raw: null, ambiguous: true });
    // Точки — русская запись, сомнений нет.
    expect(parseInvoiceDate("01.02.2027")).toEqual({ iso: "2027-02-01", raw: null });
  });

  it("отсекает несуществующие дни", () => {
    expect(parseInvoiceDate("31.02.2027").iso).toBeNull();
  });

  // Characterization: pin the branches before extracting helpers. These tests
  // describe CURRENT behavior so the refactor can prove it did not change.
  it("читает дату-сериал Excel (эпоха 1899-12-30)", () => {
    expect(parseInvoiceDate(45658).iso).toBe("2025-01-01");
    // 20000 не проходит фильтр `> 20000` и падает в строковую ветку → raw.
    expect(parseInvoiceDate(20000).raw).toBe("20000");
  });

  it("читает написанную дату 1С и не принимает несуществующий месяц", () => {
    expect(parseInvoiceDate("13 июля 2026 г.").iso).toBe("2026-07-13");
    expect(parseInvoiceDate("31 февраля 2026").raw).toBe("31 февраля 2026");
  });

  it("двузначный год: >=70 — прошлое, <70 — текущий век", () => {
    expect(parseInvoiceDate("01.02.70").iso).toBe("1970-02-01");
    expect(parseInvoiceDate("01.02.69").iso).toBe("2069-02-01");
  });

  it("пустые значения и битый Date возвращают пустой результат", () => {
    expect(parseInvoiceDate(null)).toEqual({ iso: null, raw: null });
    expect(parseInvoiceDate(undefined)).toEqual({ iso: null, raw: null });
    expect(parseInvoiceDate("")).toEqual({ iso: null, raw: null });
    expect(parseInvoiceDate(new Date("bad")).raw).toBe("Invalid Date");
  });

  it("разные разделители в одной записи — мусор", () => {
    expect(parseInvoiceDate("01/02-27")).toEqual({ iso: null, raw: "01/02-27" });
  });
});

describe("parseInvoiceSheet", () => {
  it("находит таблицу ниже шапки с реквизитами и пропускает итоги", () => {
    const book = sheet("Товары", [
      ["ООО «Лотос»"],
      ["ИНН 7726123456", "КПП 772601001", "123456, Москва, ул. Тверская, 1"],
      ["Поставщик: ООО Лотос"],
      ["Накладная № 451 от 12.11.2026"],
      ["№", "Наименование", "Код", "Кол-во", "Ед.", "Цена", "Сумма"],
      [1, "Конфеты шоколадные", "1001", 24, "шт", 100, 2400],
      [2, "Чабрец, 50 г", "1002", 10, "шт", 50, 500],
      ["Итого", "", "", 34, "", "", 2900],
      ["Сдал __________", "Принял __________"],
    ]);

    const result = parseInvoiceSheet(book);
    expect(result).not.toBeNull();
    expect(result?.headerRow).toBe(5);
    expect(result?.supplier).toBe("ООО Лотос");
    expect(result?.rows).toHaveLength(2);
    expect(result?.rows[0]).toMatchObject({
      sourceRow: 6,
      name: "Конфеты шоколадные",
      quantity: "24",
      unit: "шт",
      amount: "2400",
    });
  });

  it("понимает колонку «Годен до» и помечает битую дату", () => {
    const book = sheet("Накладная", [
      ["Поставщик: Алфит"],
      ["Наименование", "Кол-во", "Годен до", "Цена", "Сумма"],
      ["Мёд алтайский", 5, "18.09..29", 200, 1000],
      ["Ромашка, 100 г", 2, new Date(2027, 2, 5), 150, 300],
    ]);

    const result = parseInvoiceSheet(book);
    expect(result?.rows[0]).toMatchObject({
      expiresAt: null,
      rawExpires: "18.09..29",
      warning: "не удалось распознать дату срока",
    });
    expect(result?.rows[1].expiresAt).toBe("2027-03-05");
  });

  it("пункт 9: «Позиция» — заголовок названия, а «Номенклатура» не забирает колонку в код", () => {
    const book = sheet("Aliases", [
      ["Позиция", "Количество", "Цена", "Сумма"],
      ["Услуга", 1, 10, 10],
      ["Номенклатура", 1, 10, 10],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.headerRow).toBe(1);
    expect(result?.rows.map((row) => row.name)).toEqual(["Услуга", "Номенклатура"]);
  });

  it("пункт 12: мусорное имя «---» уходит в skipped", () => {
    const book = sheet("Aliases", [
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["---", 2, 10, 20],
      ["Крем для рук", 1, 10, 10],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((row) => row.name)).toEqual(["Крем для рук"]);
    expect(result?.skipped).toContain(2);
  });

  it("пункт 14: скидка суммой и процентом убирает ложное предупреждение «цена × кол-во»", () => {
    const book = sheet("Discount", [
      ["Наименование", "Кол-во", "Цена", "Скидка", "Сумма"],
      ["Со скидкой суммой", 10, 100, "50", 950],
      ["Со скидкой процентом", 10, 100, "5%", 950],
      ["Без скидки", 10, 100, "", 1000],
      ["Расхождение", 10, 100, "", 900],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.slice(0, 3).map((row) => row.warning)).toEqual([null, null, null]);
    expect(result?.rows[3].warning).toMatch(/цена × кол-во/);
  });

  it("не принимает реквизиты за товары", () => {
    const book = sheet("Лист1", [
      ["ИНН 7726123456", "КПП 772601001"],
      ["Наименование организации: ООО Ромашка"],
      ["Адрес: Москва, ул. Тверская, 1"],
    ]);
    expect(parseInvoiceSheet(book)).toBeNull();
  });

  it("не принимает за товар строку с номерами колонок под заголовком", () => {
    const book = sheet("Лист_1", [
      ["№", null, "Товар (Услуга)", ...Array(21).fill(null), "Код", ...Array(13).fill(null), "Кол-во", ...Array(4).fill(null), "Ед.", ...Array(2).fill(null), "Цена", ...Array(4).fill(null), "Сумма", ...Array(5).fill(null)],
      ["1", null, "2", ...Array(21).fill(null), "3", ...Array(13).fill(null), "4", ...Array(4).fill(null), "5", ...Array(2).fill(null), "6", ...Array(4).fill(null), "7", ...Array(4).fill(null), "8", ...Array(5).fill(null)],
      ["1", null, "Панталфит-5 Премиум", ...Array(21).fill(null), "4660000647252", ...Array(13).fill(null), 5, ...Array(4).fill(null), "шт", ...Array(2).fill(null), 365, ...Array(4).fill(null), "54,75", ...Array(4).fill(null), 1770.25, ...Array(5).fill(null)],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows).toHaveLength(1);
    expect(result?.rows[0].name).toBe("Панталфит-5 Премиум");
    expect(result?.skipped).toContain(2);
  });

  it("берёт название из соседней колонки, если в «Наименовании» только номер", () => {
    const book = sheet("Лист1", [
      ["№", "Наименование", "Кол-во", "Цена", "Сумма"],
      [1, "2", "Конфеты шоколадные", 24, 2400],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows[0]).toMatchObject({
      number: "1",
      name: "Конфеты шоколадные",
    });
  });

  it("берёт первого поставщика из списка листов с таблицей", () => {
    const empty = sheet("Лист1", [["ИНН 1234567890"]]);
    const goods = sheet("Гринфито", [
      ["Наименование", "Кол-во"],
      ["Трава", 3],
    ]);

    const result = parseInvoice([empty, goods]);
    expect(result?.sheet).toBe("Гринфито");
    expect(result?.supplier).toBe("Гринфито");
    expect(result?.rows).toHaveLength(1);
  });

  // Ниже — то, что приходит из PDF (lib/pdf.ts): шапка с реквизитами занимает
  // те же X, что и колонки товаров, а наименование может быть английским.
  it("разбирает английскую шапку счёта", () => {
    const book = sheet("Страница 1", [
      ["Supplier: Farm Zavod Galen LLC INN 2224031168 KPP 222101001 656011, Barnaul", null],
      ["Invoice No 2804 dated 26.10.2026", null],
      ["No", "Code", "Name", "Qty", "Unit", "Price", "Amount", "Good until"],
      ["1", "4660000647252", "Pantalfit-5 Premium, 30 bricks x 2g", "5", "pcs", "365.00", "1825.00", "18.09.2027"],
    ]);

    const result = parseInvoiceSheet(book);
    expect(result?.supplier).toBe("Farm Zavod Galen LLC");
    expect(result?.rows[0]).toMatchObject({
      code: "4660000647252",
      name: "Pantalfit-5 Premium, 30 bricks x 2g",
      quantity: "5",
      price: "365",
      amount: "1825",
      expiresAt: "2027-09-18",
    });
  });

  it("отрезает от поставщика реквизиты и адрес", () => {
    const book = sheet("Страница 1", [
      ['Поставщик Общество с ограниченной ответственностью "РИФ И КО", ИНН 0400001746, КПП 040001001, Алтай респ'],
      ["Товар (Услуга)", "Кол-во", "Цена", "Сумма"],
      ["Конфеты шоколадные", 20, 430, 8600],
    ]);
    expect(parseInvoiceSheet(book)?.supplier).toBe(
      'Общество с ограниченной ответственностью "РИФ И КО"',
    );
  });

  it("не берёт дату договора вместо даты документа", () => {
    const book = sheet("Страница 1", [
      ["Основание: Договор на поставку конфет №2023/50 от 09.11.2023г."],
      ["Счет на оплату № 640 от 13 июля 2026 г."],
      ["Товар (Услуга)", "Кол-во", "Цена", "Сумма"],
      ["Конфеты шоколадные", 20, 430, 8600],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.headerRow).toBe(3);
    expect(findDocumentDate(book, 2)).toBe("2026-07-13");
  });

  /**
   * Настоящая раскладка счёта 1С из «Счет-на-оплату-реальный.pdf»: банк,
   * получатель, поставщик, покупатель, «Основание» — и только потом товары.
   * Заголовок документа стоит ВЫШЕ строки «Основание», а договор — НИЖЕ, и
   * прежний проход снизу вверх брал договор, записывая 2023 год в журнал.
   */
  it("берёт дату из заголовка «Счет на оплату», а не из договора ниже", () => {
    const book = sheet("Страница 1", [
      ["ОМСКОЕ ОТДЕЛЕНИЕ N 8634 ПАО СБЕРБАНК г. Омск"],
      ["БИК", "045209673"],
      ['Общество с ограниченной ответственностью "РИФ И КО"'],
      ["Получатель"],
      ["Счет на оплату № 640 от 13 июля 2026 г."],
      ["Поставщик", 'Общество с ограниченной ответственностью "РИФ И КО", ИНН 0400001746'],
      ["Покупатель", 'ООО "САНАТОРИЙ "РУСЬ", ИНН 2305025525'],
      ["Основание:"],
      ["Договор на поставку конфет ручной работы №2023/50 от 09.11.2023г."],
      ["№", "Товар (Услуга)", "Кол-во", "Цена", "Сумма"],
      [1, "Конфеты шоколадные", 20, 430, 8600],
    ]);
    expect(findDocumentDate(book, 9)).toBe("2026-07-13");
    expect(parseInvoiceSheet(book)?.documentDate).toBe("2026-07-13");
  });

  it("понимает дату в заголовке накладной цифрами через точку", () => {
    const book = sheet("Страница 1", [
      ["Накладная № 1058ЮЛ0224 от 16.02.2024"],
      ["Основание: Договор №2023/50 от 09.11.2023г."],
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Конфеты", 20, 430, 8600],
    ]);
    expect(findDocumentDate(book, 2)).toBe("2024-02-16");
  });

  it("запасной вариант: без заголовка дата берётся из «Основание»", () => {
    // Шапки документа нет вовсе — иначе дата осталась бы пустой, и журнал
    // не знал бы, когда пришёл товар.
    const book = sheet("Страница 1", [
      ["Основание: Договор на поставку №2023/50 от 09.11.2023г."],
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Конфеты", 20, 430, 8600],
    ]);
    expect(findDocumentDate(book, 1)).toBe("2023-11-09");
  });

  it("не принимает за дату документа «от» до названия документа", () => {
    // «Договор от 09.11.2023 на оплату» содержит и дату, и слово «оплату»,
    // но дата стоит ДО названия документа — это дата договора.
    const book = sheet("Страница 1", [
      ["Договор от 09.11.2023 на оплату поставки"],
      ["Счет на оплату № 640 от 13 июля 2026 г."],
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Конфеты", 20, 430, 8600],
    ]);
    expect(findDocumentDate(book, 2)).toBe("2026-07-13");
  });

  it("не ищет дату документа ниже заголовка таблицы товаров", () => {
    // Дата из строки товара не должна становиться датой документа.
    const book = sheet("Страница 1", [
      ["Наименование", "Кол-во", "Срок годности"],
      ["Конфеты", 20, "18.09.2029"],
    ]);
    expect(findDocumentDate(book, 0)).toBeNull();
  });

  // Characterization: фиксируем текущее поведение findDocumentDate ДО
  // разбиения функции. Ожидания выведены из кода, а не из «как надо бы».
  describe("findDocumentDate (characterization)", () => {
    // Наблюдаемое поведение: Date превращается в ISO при склейке строки,
    // но дата должна стоять ПОСЛЕ «от» после названия документа — иначе
    // она считается датой другого документа (договора, акта) и отбрасывается.
    it("Date-ячейка после «от» читается через ISO-склейку", () => {
      const book = sheet("Страница 1", [
        ["Счет на оплату № 640 от", new Date(2026, 6, 13)],
        ["Наименование"],
      ]);
      expect(findDocumentDate(book, 1)).toBe("2026-07-13");
    });

    it("Date-ячейка до названия документа не принимается за дату документа", () => {
      const book = sheet("Страница 1", [
        [new Date(2026, 6, 13), "Счет на оплату № 640 от"],
        ["Наименование"],
      ]);
      expect(findDocumentDate(book, 1)).toBeNull();
    });

    it("читает ISO-дату прямо в заголовке", () => {
      const book = sheet("Страница 1", [
        ["Накладная № 5 от 2026-07-13"],
        ["Наименование"],
      ]);
      expect(findDocumentDate(book, 1)).toBe("2026-07-13");
    });

    it("понимает двузначный год в заголовке", () => {
      const book = sheet("Страница 1", [
        ["Счет на оплату № 640 от 16.02.24"],
        ["Наименование"],
      ]);
      expect(findDocumentDate(book, 1)).toBe("2024-02-16");
    });

    it("пропускает null/undefined ячейки при склейке строки", () => {
      const book = sheet("Страница 1", [
        [null, undefined, "Счет на оплату № 640 от 13.07.2026"],
        ["Наименование"],
      ]);
      expect(findDocumentDate(book, 1)).toBe("2026-07-13");
    });

    it("ищет заголовок только в окне 30 строк над таблицей", () => {
      const rows: unknown[][] = [["Счет на оплату № 640 от 13.07.2026"]];
      for (let i = 0; i < 33; i += 1) rows.push([`Реквизит ${i}`]);
      rows.push(["Наименование"]);
      const book = sheet("Страница 1", rows);
      // Заголовок на 34 строки выше таблицы — вне окна, дата не найдена.
      expect(findDocumentDate(book, 34)).toBeNull();
    });

    it("не берёт дату без «от» после названия документа", () => {
      const book = sheet("Страница 1", [
        ["Счет на оплату № 640 13 июля 2026 г."],
        ["Наименование"],
      ]);
      expect(findDocumentDate(book, 1)).toBeNull();
    });

    it("берёт дату из заголовка, даже если выше есть другая дата", () => {
      const book = sheet("Страница 1", [
        ["Акт от 17.11.27"],
        ["Счет на оплату № 640 от 13.07.2026"],
        ["Наименование"],
      ]);
      expect(findDocumentDate(book, 2)).toBe("2026-07-13");
    });

    // headerIndex = 0 означает «таблица с первой строки»: строк выше нет,
    // поэтому окно кандидатов пустое и дата не ищется вовсе.
    it("при headerIndex = 0 искать негде — null", () => {
      const book = sheet("Страница 1", [["Счет на оплату № 640 от 13.07.2026"]]);
      expect(findDocumentDate(book, 0)).toBeNull();
    });

    it("при headerIndex = 1 дата берётся из единственной строки выше", () => {
      const book = sheet("Страница 1", [
        ["Счет на оплату № 640 от 13.07.2026"],
        ["Наименование"],
      ]);
      expect(findDocumentDate(book, 1)).toBe("2026-07-13");
    });

    it("возвращает null на пустой сетке", () => {
      expect(findDocumentDate(sheet("Пусто", []), 0)).toBeNull();
    });
  });

  it("не принимает строку итогов без подписи за товар", () => {
    const book = sheet("Товары", [
      ["№", "Товар (Услуга)", "Код", "Кол-во", "Ед.", "Цена", "Сумма"],
      ["1", "Конфеты шоколадные", "3956", 20, "шт", "430,00", "8 600,00"],
      [null, "43 720", null, "159", null, null, "43 720"],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows).toHaveLength(1);
    expect(result?.rows[0].name).toBe("Конфеты шоколадные");
  });

  it("не обрывает накладную на маркере внутри названия товара", () => {
    // «итог», «рс», «банк», «всего» здесь — часть названия, а не итог/реквизиты.
    const book = sheet("Товары", [
      ["№", "Наименование", "Кол-во", "Цена", "Сумма"],
      [1, "Фитогель охлаждающий", 2, 100, 200],
      [2, "Персик консервированный", 5, 80, 400],
      [3, "Банка консервная", 1, 90, 90],
      [4, "Морской язык", 3, 120, 360],
      ["Итого", "", 11, "", 1050],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((r) => r.name)).toEqual([
      "Фитогель охлаждающий",
      "Персик консервированный",
      "Банка консервная",
      "Морской язык",
    ]);
  });

  it("по-прежнему заканчивает разбор на настоящем «Итого»", () => {
    const book = sheet("Товары", [
      ["№", "Наименование", "Кол-во", "Цена", "Сумма"],
      [1, "Конфеты", 2, 50, 100],
      ["Итого", "", 2, "", 100],
      ["Сдал __________", "Принял __________"],
    ]);
    expect(parseInvoiceSheet(book)?.rows.map((r) => r.name)).toEqual(["Конфеты"]);
  });

  it("понимает английский Subtotal как конец таблицы", () => {
    const book = sheet("Items", [
      ["No", "Item", "Qty", "Price", "Total"],
      [1, "Candies", 2, 50, 100],
      ["Subtotal", "", 2, "", 100],
    ]);
    expect(parseInvoiceSheet(book)?.rows.map((r) => r.name)).toEqual(["Candies"]);
  });

  it("собирает таблицы со всех листов книги", () => {
    const first = sheet("Лист1", [
      ["№", "Наименование", "Кол-во", "Цена", "Сумма"],
      [1, "Конфеты", 2, 50, 100],
    ]);
    const second = sheet("Лист2", [
      ["№", "Наименование", "Кол-во", "Цена", "Сумма"],
      [1, "Печенье", 3, 30, 90],
    ]);
    const result = parseInvoice([first, second]);
    expect(result?.rows.map((r) => `${r.sheet}:${r.name}`)).toEqual([
      "Лист1:Конфеты",
      "Лист2:Печенье",
    ]);
    expect(result?.sheets).toHaveLength(2);
  });

  it("продолжает таблицу на листе без заголовка", () => {
    const first = sheet("Страница 1", [
      ["№", "Наименование", "Кол-во", "Цена", "Сумма"],
      [1, "Конфеты", 2, 50, 100],
    ]);
    // Вторая страница PDF: заголовка нет, строки идут теми же колонками.
    const second = sheet("Страница 2", [
      [3, "Печенье", 4, 30, 120],
    ]);
    const result = parseInvoice([first, second]);
    expect(result?.rows.map((r) => r.name)).toEqual(["Конфеты", "Печенье"]);
    expect(result?.sheets[1].continuation).toBe(true);
  });

  it("не принимает служебный лист без заголовка за продолжение таблицы", () => {
    const first = sheet("Лист1", [
      ["№", "Наименование", "Кол-во", "Цена", "Сумма"],
      [1, "Конфеты", 2, 50, 100],
    ]);
    const junk = sheet("Справочники", [
      ["Склад", "Аптека №7"],
      ["Телефон", "+7 495 000-00-00"],
    ]);
    const result = parseInvoice([first, junk]);
    expect(result?.rows.map((r) => r.name)).toEqual(["Конфеты"]);
    expect(result?.sheets).toHaveLength(1);
  });
});

/**
 * Characterization перед разбиением parseInvoiceSheet (cplx 50, 142 строки).
 * Каждый тест фиксирует ФАКТИЧЕСКОЕ поведение текущего кода — включая места,
 * где комментарий в коде обещает не то, что делает реализация. Тесты должны
 * быть зелёными ДО правки: после рефакторинга они доказывают, что поведение
 * не изменилось.
 */
describe("parseInvoiceSheet (characterization перед разбиением)", () => {
  it("сдвиг колонок: имя товара из «Кол-во» попадает и в quantity (текущее поведение)", () => {
    // Комментарий в коде обещает «не пишем имя в количество», но строка
    // row.quantity берёт сырую ячейку. Фиксируем как есть; исправление —
    // отдельной задачей, здесь поведение не меняем.
    const book = sheet("Лист1", [
      ["№", "Наименование", "Кол-во", "Цена", "Сумма"],
      [1, "2", "Конфеты шоколадные", 24, 2400],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows[0]).toMatchObject({
      sourceRow: 2,
      number: "1",
      name: "Конфеты шоколадные",
      quantity: "Конфеты шоколадные",
      price: "24",
      amount: "2400",
    });
  });

  it("пустая строка внутри таблицы не обрывает разбор, если ниже есть товар", () => {
    const book = sheet("Т", [
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Товар A", 1, 10, 10],
      ["", "", "", ""],
      ["Товар B", 2, 20, 40],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((row) => `${row.sourceRow}:${row.name}`)).toEqual([
      "2:Товар A",
      "4:Товар B",
    ]);
    expect(result?.skipped).toEqual([3]);
    expect(result?.confidence).toBeCloseTo(0.73, 10);
    expect(result?.sheets[0]).toMatchObject({ rowCount: 2, skipped: 1 });
  });

  it("четыре пустые строки подряд обрывают разбор: товар ниже пробела не ищется", () => {
    // MAX_BLANK_GAP = 3: goodsAhead смотрит только три строки вперёд.
    const book = sheet("Т", [
      ["Наименование", "Кол-во"],
      ["Товар A", 1],
      [null, null],
      [null, null],
      [null, null],
      [null, null],
      ["Товар B", 2],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((row) => row.name)).toEqual(["Товар A"]);
    // Строка, на которой разбор оборван, в skipped не попадает.
    expect(result?.skipped).toEqual([]);
  });

  it("пустая строка до первой позиции попадает в skipped, но разбор не обрывает", () => {
    const book = sheet("Т", [
      ["Наименование", "Кол-во"],
      [null, null],
      ["Товар A", 1],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((row) => `${row.sourceRow}:${row.name}`)).toEqual(["3:Товар A"]);
    expect(result?.skipped).toEqual([2]);
    expect(result?.confidence).toBeCloseTo(0.59, 10);
  });

  it("итог до первой позиции пропускается, разбор продолжается", () => {
    const book = sheet("Т", [
      ["Наименование", "Кол-во"],
      ["Итого", 2],
      ["Товар A", 1],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((row) => row.name)).toEqual(["Товар A"]);
    expect(result?.skipped).toEqual([2]);
  });

  it("лист без заголовка продолжает таблицу с унаследованными колонками и поставщиком", () => {
    const second = sheet("Лист2", [
      [3, "Печенье", 4, 30, 120],
    ]);
    const result = parseInvoiceSheet(second, {
      columns: { number: 0, name: 1, quantity: 2, price: 3, amount: 4 },
      supplier: "ООО Ромашка",
    });
    expect(result?.headerRow).toBe(0);
    expect(result?.continuation).toBe(true);
    expect(result?.supplier).toBe("ООО Ромашка");
    expect(result?.documentDate).toBeNull();
    expect(result?.rows[0]).toMatchObject({
      sourceRow: 1,
      number: "3",
      name: "Печенье",
      quantity: "4",
      supplier: "ООО Ромашка",
    });
    expect(result?.confidence).toBeCloseTo(0.77, 10);
  });

  it("заголовок есть, но поставщика нет — берётся унаследованный", () => {
    // «Лист2» — служебное имя, supplierFromSheet его игнорирует.
    const book = sheet("Лист2", [
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Товар A", 1, 10, 10],
    ]);
    const result = parseInvoiceSheet(book, {
      columns: { number: 0, name: 1, quantity: 2, price: 3, amount: 4 },
      supplier: "ООО Ромашка",
    });
    expect(result?.continuation).toBe(false);
    expect(result?.headerRow).toBe(1);
    expect(result?.supplier).toBe("ООО Ромашка");
  });

  it("пустая ячейка «Годен до» не даёт предупреждения", () => {
    const book = sheet("Т", [
      ["Наименование", "Годен до", "Кол-во"],
      ["Товар A", "", 1],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows[0]).toMatchObject({
      expiresAt: null,
      rawExpires: null,
      warning: null,
    });
  });

  it("колонки срока нет — предупреждения нет", () => {
    const book = sheet("Т", [
      ["Наименование", "Кол-во"],
      ["Товар A", 1],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows[0]).toMatchObject({ expiresAt: null, rawExpires: null, warning: null });
  });

  it("скидка 0 и отрицательная не участвуют в проверке суммы", () => {
    const book = sheet("Т", [
      ["Наименование", "Кол-во", "Цена", "Скидка", "Сумма"],
      ["Товар A", 10, 100, "0", 950],
      ["Товар B", 10, 100, "-5", 950],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((row) => row.warning)).toEqual([
      "цена × кол-во = 1000, в таблице 950",
      "цена × кол-во = 1000, в таблице 950",
    ]);
  });

  it("нулевая цена выключает проверку суммы", () => {
    const book = sheet("Т", [
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Товар A", 3, 0, 999],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows[0].warning).toBeNull();
  });

  it("допуск проверки суммы — 0,5 % от базы, но не меньше 1", () => {
    const book = sheet("Т", [
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Товар A", 3, 100, 301.4],
      ["Товар B", 3, 100, 302.6],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((row) => row.warning)).toEqual([
      null,
      "цена × кол-во = 300, в таблице 302.6",
    ]);
  });

  it("строка нумерации колонок уходит в skipped до разбора имени", () => {
    const book = sheet("Т", [
      ["№", "Наименование", "Кол-во", "Цена"],
      [1, 2, 3, 4],
      [1, "Товар A", 1, 10],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.skipped).toEqual([2]);
    expect(result?.rows.map((row) => `${row.sourceRow}:${row.name}`)).toEqual(["3:Товар A"]);
  });

  it("пустое количество и нулевая сумма — позиция остаётся с сырыми строками", () => {
    const book = sheet("Т", [
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Товар A", "", 10, 0],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows[0]).toMatchObject({
      name: "Товар A",
      quantity: "",
      price: "10",
      amount: "0",
      warning: null,
    });
  });

  it("строка с наименованием и битым количеством считается «видели данные»", () => {
    // Дифференциальный прогон показал: «видели данные» — это про найденное
    // имя, а не про добавленную позицию. Строка ниже уходит в skipped, но
    // защита от обрыва на ложном маркере («Итого») уже включена — иначе
    // остаток накладной после битой строки молча терялся бы.
    const book = sheet("Т", [
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Товар A", "3x2", 10, 60],
      ["Итого", "", "", ""],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows).toEqual([]);
    // Строка обрыва в skipped не попадает, битая — попадает.
    expect(result?.skipped).toEqual([2]);
  });

  it("строка без наименования, обрывающая разбор, попадает в skipped", () => {
    // В отличие от пустой строки/итога: их номер в skipped не пишется.
    const book = sheet("Т", [
      ["Наименование", "Кол-во", "Цена", "Сумма"],
      ["Товар A", 1, 10, 10],
      [0, 0, 0, 0],
    ]);
    const result = parseInvoiceSheet(book);
    expect(result?.rows.map((row) => row.name)).toEqual(["Товар A"]);
    expect(result?.skipped).toEqual([3]);
  });

  it("без заголовка и без наследования — null", () => {
    expect(parseInvoiceSheet(sheet("Т", [["ИНН 123"]]))).toBeNull();
  });
});
