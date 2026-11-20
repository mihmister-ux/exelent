import { describe, expect, it } from "vitest";

import type { DeleteMode } from "./delete-dialog-logic";
import {
  DELETE_TEXT,
  deleteDescription,
  deleteTitle,
  orphanArchiveHint,
  orphanWarningParts,
  primaryLabel,
  primaryVariant,
  secondaryLabel,
  transferHint,
} from "./delete-dialog-text";

/*
  Характеризация текстов окна удаления. Формулировки здесь — часть поведения:
  именно они решают, поймёт ли человек, что товары останутся без поставщика.
  Поэтому проверяем дословно, а не «содержит слово удалить».
*/

/** Склеенный текст абзаца — то, что человек прочитает на экране. */
const joined = (count: number): string => orphanWarningParts(count).map((part) => part.text).join("");

describe("заголовок и подзаголовок", () => {
  it("имя поставщика в кавычках-ёлочках и вопрос", () => {
    expect(deleteTitle("Лотос")).toBe("Удалить поставщика «Лотос»?");
  });

  it("товаров нет — говорим, что удаление ничего не затронет", () => {
    expect(deleteDescription(0)).toBe("Товаров у него нет — удаление ничего не затронет.");
  });

  it("товары есть — считаем их по-русски", () => {
    expect(deleteDescription(1)).toBe("У него 1 товар. Их нужно куда-то деть.");
    expect(deleteDescription(3)).toBe("У него 3 товара. Их нужно куда-то деть.");
    expect(deleteDescription(12)).toBe("У него 12 товаров. Их нужно куда-то деть.");
  });
});

describe("предупреждение «некуда переносить»", () => {
  it("склеенный абзац звучит цельно", () => {
    expect(joined(7)).toBe(
      "Переносить товары некуда — других поставщиков в справочнике нет. Если удалить, все 7 позиций останутся без поставщика: пропадут из вкладок и фильтров по поставщику, хотя история сохранится.",
    );
  });

  it("жирным выделены число и «без поставщика»", () => {
    const strong = orphanWarningParts(7)
      .filter((part) => part.strong)
      .map((part) => part.text);
    expect(strong).toEqual(["7", "без поставщика"]);
  });

  it("падеж «позиций» подстраивается под число", () => {
    expect(joined(1)).toContain("1 позиция останутся");
    expect(joined(2)).toContain("2 позиции останутся");
    expect(joined(11)).toContain("11 позиций останутся");
  });

  it("подсказка про архив предлагает выход без потерь", () => {
    expect(orphanArchiveHint()).toContain("«Архивировать»");
  });
});

describe("подсказка под выбором получателя", () => {
  it("обещает, что переедут все позиции, включая проданные", () => {
    expect(transferHint(5)).toBe(
      "Переедут все 5 позиций — включая проданные и списанные, чтобы отчёты не потеряли историю.",
    );
  });
});

describe("кнопки", () => {
  const modes: DeleteMode[] = ["empty", "transfer", "orphan"];

  it("вторая кнопка: «Отмена», но при некуда переносить — «Архивировать вместо»", () => {
    expect(secondaryLabel("empty")).toBe(DELETE_TEXT.cancel);
    expect(secondaryLabel("transfer")).toBe(DELETE_TEXT.cancel);
    expect(secondaryLabel("orphan")).toBe(DELETE_TEXT.archiveInstead);
  });

  it("красная главная кнопка только там, где теряются связи", () => {
    expect(primaryVariant("orphan")).toBe("danger");
    expect(modes.filter((mode) => primaryVariant(mode) === "default")).toEqual([
      "empty",
      "transfer",
    ]);
  });

  it("пока идёт удаление, надпись меняется", () => {
    expect(primaryLabel(false)).toBe("Удалить");
    expect(primaryLabel(true)).toBe("Удаляем…");
  });
});
