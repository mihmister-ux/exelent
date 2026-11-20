import { describe, expect, it } from "vitest";

import { describeChestnyZnak, parseChestnyZnak } from "./chestny-znak";

const GS = "\u001d";

describe("parseChestnyZnak", () => {
  it("разбирает код с разделителями GS (как отдаёт сканер)", () => {
    const code = parseChestnyZnak(`01${"04601234567890"}21ABC123${GS}91EE5A${GS}92XYZ`);

    expect(code.gtin).toBe("04601234567890");
    expect(code.serial).toBe("ABC123");
    expect(code.verifyKey).toBe("EE5A");
    expect(code.crypto).toBe("XYZ");
    expect(code.looksLikeMarking).toBe(true);
  });

  it("разбирает код с FNC1 (\\u00e9) вместо GS", () => {
    const code = parseChestnyZnak(`01${"04601234567890"}21SER999${"\u00e9"}91AB12${"\u00e9"}92TAIL`);

    expect(code.gtin).toBe("04601234567890");
    expect(code.serial).toBe("SER999");
    expect(code.verifyKey).toBe("AB12");
  });

  it("разбирает «склеенную» строку без разделителей", () => {
    const code = parseChestnyZnak("010460123456789021SERIAL000191EE5A92CRYPTO");

    expect(code.gtin).toBe("04601234567890");
    expect(code.serial).toBe("SERIAL0001");
    expect(code.verifyKey).toBe("EE5A");
    expect(code.crypto).toBe("CRYPTO");
  });

  it("код без серийника не считается маркировкой, но GTIN достаёт", () => {
    const code = parseChestnyZnak("0104601234567890");

    expect(code.gtin).toBe("04601234567890");
    expect(code.serial).toBeNull();
    expect(code.looksLikeMarking).toBe(false);
  });

  it("не падает на мусоре", () => {
    const code = parseChestnyZnak("какой-то текст");

    expect(code.gtin).toBeNull();
    expect(code.serial).toBeNull();
    expect(code.looksLikeMarking).toBe(false);
    expect(code.raw).toBe("какой-то текст");
  });

  it("не падает на пустой строке", () => {
    const code = parseChestnyZnak("");

    expect(code.gtin).toBeNull();
    expect(code.looksLikeMarking).toBe(false);
  });

  it("убирает переводы строк, которые подмешивает сканер", () => {
    const code = parseChestnyZnak("010460123456789021SER1\r\n");

    expect(code.gtin).toBe("04601234567890");
    expect(code.serial).toBe("SER1");
  });
});

// Characterization: поведение разбора «по группам» (код с разделителями),
// зафиксировано на текущей реализации перед разбиением функции.
describe("parseChestnyZnak — группы AI с разделителями", () => {
  const GTIN = "04601234567890";

  it("GTIN и серийник в разных группах", () => {
    const code = parseChestnyZnak(`01${GTIN}${GS}21SER123`);

    expect(code.gtin).toBe(GTIN);
    expect(code.serial).toBe("SER123");
    expect(code.looksLikeMarking).toBe(true);
  });

  it("неизвестный AI обрывает группу, но следующие группы разбираются", () => {
    const code = parseChestnyZnak(`01${GTIN}99ZZZ${GS}21SER7`);

    expect(code.gtin).toBe(GTIN);
    expect(code.serial).toBe("SER7");
    expect(code.verifyKey).toBeNull();
    expect(code.crypto).toBeNull();
  });

  it("серийник внутри группы режется по ближайшему 91", () => {
    const code = parseChestnyZnak(`01${GTIN}21SER42` + `91AB12${GS}92CRYPTO`);

    expect(code.serial).toBe("SER42");
    expect(code.verifyKey).toBe("AB12");
    expect(code.crypto).toBe("CRYPTO");
  });

  it("ключ проверки короче 4 символов берётся как есть", () => {
    const code = parseChestnyZnak(`01${GTIN}${GS}91AB`);

    expect(code.verifyKey).toBe("AB");
  });

  it("92 жадно забирает остаток группы, даже если в нём есть «91»", () => {
    const code = parseChestnyZnak(`01${GTIN}${GS}92CRYPTO91XX`);

    expect(code.crypto).toBe("CRYPTO91XX");
    expect(code.verifyKey).toBeNull();
  });

  it("пустые группы и ведущие GS пропускаются", () => {
    const code = parseChestnyZnak(`${GS}${GS}01${GTIN}${GS}${GS}21SER9${GS}`);

    expect(code.gtin).toBe(GTIN);
    expect(code.serial).toBe("SER9");
  });

  it("«01» с числом цифр меньше 14 не считается GTIN", () => {
    const code = parseChestnyZnak(`01${"0460123456789"}${GS}21SER5`);

    expect(code.gtin).toBeNull();
    expect(code.serial).toBe("SER5");
    expect(code.looksLikeMarking).toBe(false);
  });

  it("пустой серийник (сразу 91) не записывается", () => {
    const code = parseChestnyZnak(`01${GTIN}${GS}2191AB12`);

    expect(code.serial).toBeNull();
    expect(code.verifyKey).toBe("AB12");
  });
});

describe("describeChestnyZnak", () => {
  it("показывает GTIN и серийник", () => {
    const code = parseChestnyZnak(`01${"04601234567890"}21ABC${GS}`);
    expect(describeChestnyZnak(code)).toContain("GTIN 04601234567890");
    expect(describeChestnyZnak(code)).toContain("сер. ABC");
  });

  it("сообщает, если код не распознан", () => {
    expect(describeChestnyZnak(parseChestnyZnak("abc"))).toBe("Код не распознан");
  });
});
