import { describe, expect, it } from "vitest";

import {
  MERGE_TEXT,
  mergeConfirmParts,
  mergeDoneToast,
  mergeOptionLabel,
} from "./merge-dialog-text";

/*
  Тексты диалога объединения поставщиков дословно до выноса из компонента.
  Абзац подтверждения собирается из частей (имена — жирным), поэтому проверяем
  и склейку в одну строку, и то, какие куски выделены.
*/

describe("MERGE_TEXT — подписи диалога", () => {
  it("заголовок и описание", () => {
    expect(MERGE_TEXT.title).toBe("Объединение поставщиков");
    expect(MERGE_TEXT.description).toBe(
      "Товары переедут к новому поставщику, старая запись уйдёт в архив.",
    );
  });

  it("выпадающие списки", () => {
    expect(MERGE_TEXT.oldLabel).toBe("Старый поставщик");
    expect(MERGE_TEXT.targetLabel).toBe("Новый поставщик");
    expect(MERGE_TEXT.placeholder).toBe("Выберите…");
    expect(MERGE_TEXT.showAll).toBe("Показать всех");
  });

  it("пустой список похожих объясняет себя и даёт выход", () => {
    expect(MERGE_TEXT.noSimilar).toBe(
      "Похожих поставщиков не найдено. Вы уверены, что хотите объединить с другим?",
    );
  });

  it("подсказка, пока пара не выбрана", () => {
    expect(MERGE_TEXT.idleHint).toBe(
      "Выберите двух разных поставщиков, чтобы увидеть, что именно произойдёт.",
    );
  });

  it("кнопки", () => {
    expect(MERGE_TEXT.cancel).toBe("Нет");
    expect(MERGE_TEXT.confirm).toBe("Да, объединить");
    expect(MERGE_TEXT.busy).toBe("Объединяем…");
  });
});

describe("mergeOptionLabel — строка выпадающего списка", () => {
  it("имя и число товаров", () => {
    expect(mergeOptionLabel("Лотос", 12, "")).toBe("Лотос (12)");
  });

  it("пояснение приклеивается через тире", () => {
    expect(mergeOptionLabel("Лотос", 12, "тот же поставщик")).toBe(
      "Лотос (12) — тот же поставщик",
    );
  });
});

describe("mergeConfirmParts — абзац подтверждения", () => {
  it("склеивается в прежнюю фразу целиком", () => {
    expect(
      mergeConfirmParts("Лотос", "Лотос ООО")
        .map((part) => part.text)
        .join(""),
    ).toBe(
      "Вы объединяете Лотос и Лотос ООО. Все товары (включая проданные и просроченные) " +
        "будут перенесены к Лотос ООО. Старый поставщик будет архивирован. Вы уверены?",
    );
  });

  it("жирным выделены только имена поставщиков", () => {
    const strong = mergeConfirmParts("Лотос", "Алфит")
      .filter((part) => part.strong)
      .map((part) => part.text);

    expect(strong).toEqual(["Лотос", "Алфит", "Алфит"]);
  });
});

describe("mergeDoneToast — что сказали после объединения", () => {
  it("называет оба написания", () => {
    expect(mergeDoneToast("Лотос", "Лотос ООО")).toBe(
      "«Лотос» объединён с «Лотос ООО»",
    );
  });
});