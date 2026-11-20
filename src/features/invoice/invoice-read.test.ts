import { describe, expect, it } from "vitest";

import { UNREADABLE_FILE } from "@/lib/xlsx";

import { readInvoice } from "./invoice-read";

/** Настоящее содержимое не нужно: проверяем контракт «ошибка → вердикт». */
const excelBytes = () => {
  const bytes = new ArrayBuffer(2);
  new Uint8Array(bytes).set([0x50, 0x4b]); // PK — сигнатура zip, дальше мусор
  return bytes;
};

const file = (name: string, bytes: BlobPart = excelBytes()) =>
  new File([bytes], name, { type: "application/octet-stream" });

describe("readInvoice", () => {
  it("битый Excel не бросает: причина возвращается вердиктом unreadable", async () => {
    const outcome = await readInvoice(file("накладная.xlsx"), "excel");

    expect(outcome.type).toBe("unreadable");
    if (outcome.type !== "unreadable") return;
    expect(outcome.error).toBeInstanceOf(Error);
    expect((outcome.error as Error).message).toBe(UNREADABLE_FILE);
  });

  it("файл без единого байта — та же причина, а не выброшенное исключение", async () => {
    const outcome = await readInvoice(file("пусто.xls", new ArrayBuffer(0)), "excel");
    expect(outcome.type).toBe("unreadable");
  });
});