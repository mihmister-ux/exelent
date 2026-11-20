import { describe, expect, it } from "vitest";

import { canDelete, deleteMode, transferTarget } from "./delete-dialog-logic";

/*
  Характеризация логики «Удалить поставщика» до выноса из компонента.
  Главное, что здесь закреплено: что именно уходит в onConfirm и когда
  кнопка вообще доступна. Остальное — тексты — проверяется отдельно.
*/

describe("deleteMode — что будет с товарами", () => {
  it("товаров нет — терять нечего, даже если получателей тоже нет", () => {
    expect(deleteMode(0, 0)).toBe("empty");
    expect(deleteMode(0, 3)).toBe("empty");
  });

  it("товары есть и есть кому отдать — перенос", () => {
    expect(deleteMode(7, 2)).toBe("transfer");
  });

  it("товары есть, а отдавать некому — предупреждение", () => {
    expect(deleteMode(7, 0)).toBe("orphan");
  });

  it("отрицательное число товаров считаем пустым: это не живые связи", () => {
    expect(deleteMode(-1, 0)).toBe("empty");
  });
});

describe("transferTarget — что уйдёт в onConfirm", () => {
  it("в режиме переноса — выбранный получатель", () => {
    expect(transferTarget("transfer", "s-alfit")).toBe("s-alfit");
  });

  it("в остальных режимах — null, товары остаются без поставщика", () => {
    expect(transferTarget("empty", "s-alfit")).toBeNull();
    expect(transferTarget("orphan", "s-alfit")).toBeNull();
  });

  it("перенос без выбранного получателя — null, а не пустая строка", () => {
    expect(transferTarget("transfer", "")).toBeNull();
  });
});

describe("canDelete — активна ли кнопка «Удалить»", () => {
  it("товаров нет — нажимать можно сразу", () => {
    expect(canDelete("empty", false, false)).toBe(true);
  });

  it("перенос: без выбранного получателя кнопка закрыта", () => {
    expect(canDelete("transfer", false, false)).toBe(false);
  });

  it("перенос: получатель выбран — открыта, галочка не нужна", () => {
    expect(canDelete("transfer", false, true)).toBe(true);
  });

  it("некуда переносить: закрыта, пока не подтвердили потерю связей", () => {
    expect(canDelete("orphan", false, false)).toBe(false);
    expect(canDelete("orphan", true, false)).toBe(true);
  });

  it("некуда переносить: галочка важнее наличия получателя", () => {
    // Такого состояния в окне не бывает, но пусть галочка остаётся решающей.
    expect(canDelete("orphan", false, true)).toBe(false);
  });
});
