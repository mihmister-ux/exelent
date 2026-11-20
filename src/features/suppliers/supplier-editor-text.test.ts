import { describe, expect, it } from "vitest";

import {
  EDITOR_TEXT,
  colorSwatchLabel,
  editorDescription,
  editorTitle,
  renameNote,
  saveLabel,
} from "./supplier-editor-text";

/*
  Характеризация текстов окна «Поставщик»: один диалог обслуживает и
  создание, и правку, поэтому проверяем оба режима и что они не слиплись.
*/

describe("заголовок и подзаголовок", () => {
  it("создание и правка называют себя по-разному", () => {
    expect(editorTitle(false)).toBe("Новый поставщик");
    expect(editorTitle(true)).toBe("Поставщик");
  });

  it("в правке обещаем, что связи сохранятся", () => {
    expect(editorDescription(true)).toBe("Название и цвет. Связи с товарами сохранятся.");
    expect(editorDescription(false)).toBe("Появится в списке поставщиков и в фильтрах.");
  });
});

describe("надпись на кнопке сохранения", () => {
  it("создание — «Добавить», правка — «Сохранить»", () => {
    expect(saveLabel(false, false)).toBe(EDITOR_TEXT.create);
    expect(saveLabel(false, true)).toBe(EDITOR_TEXT.save);
  });

  it("во время сохранения обе надписи сменяются одной", () => {
    expect(saveLabel(true, false)).toBe("Сохраняем…");
    expect(saveLabel(true, true)).toBe("Сохраняем…");
  });
});

describe("предупреждение о переименовании", () => {
  it("называет оба имени и успокаивает про старые накладные", () => {
    expect(renameNote("Лотос", "Лотос Опт")).toBe(
      "Все товары, привязанные к «Лотос», станут «Лотос Опт». Прежнее название останется в синонимах — старые накладные продолжат его находить.",
    );
  });
});

describe("подпись цветного кружка", () => {
  it("называет цвет словами, а не только заливкой", () => {
    expect(colorSwatchLabel("#1d4ed8")).toBe("Цвет #1d4ed8");
  });
});
