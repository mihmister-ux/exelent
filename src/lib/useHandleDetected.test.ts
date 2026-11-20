import { describe, expect, it, vi } from "vitest";

/**
 * toast рисует плашку и ставит `window.setTimeout`, которого в node-окружении
 * нет. Мок ловит аргументы — проверяем решение «что человек увидит», а сам
 * рендер плашки живёт в toast.tsx и к этому обработчику не относится.
 */
const toastMock = vi.hoisted(() => vi.fn());
vi.mock("@/components/ui/toast", () => ({ toast: toastMock }));

import { useHandleDetected } from "@/lib/useHandleDetected";

/** Марка из одного поля: 01 + GTIN(14) + 21 + серийник. */
const MARK = "011234567890123421SER-9";

function spies() {
  const setMarkCode = vi.fn();
  const setMarked = vi.fn();
  return { setMarkCode, setMarked, handle: useHandleDetected(setMarkCode, setMarked) };
}

describe("useHandleDetected — что происходит после сканирования марки", () => {
  it("код маркировки: в поле кладётся он сам, отметка включается, плашка зелёная", () => {
    const { setMarkCode, setMarked, handle } = spies();

    handle(MARK);

    expect(setMarkCode).toHaveBeenCalledWith(MARK);
    expect(setMarked).toHaveBeenCalledWith(true);
    expect(toastMock).toHaveBeenCalledWith(
      "Марка прочитана: GTIN 12345678901234 · сер. SER-9",
      "success",
    );
  });

  it("посторонний код: всё равно в поле и с отметкой, но плашка нейтральная", () => {
    const { setMarkCode, setMarked, handle } = spies();

    handle("просто строка");

    expect(setMarkCode).toHaveBeenCalledWith("просто строка");
    expect(setMarked).toHaveBeenCalledWith(true);
    expect(toastMock).toHaveBeenCalledWith("Код прочитан, но маркировкой не выглядит", "default");
  });

  it("код ставится раньше уведомления: человек видит поле, а не пустое место под плашкой", () => {
    const { setMarkCode, handle } = spies();

    handle(MARK);

    expect(setMarkCode.mock.invocationCallOrder[0]).toBeLessThan(
      toastMock.mock.invocationCallOrder[0],
    );
  });

  it("код с разделителями GS сохраняется как пришёл: его сверяют с системой ЧЗ", () => {
    const { setMarkCode, handle } = spies();
    const withGs = "\u001d0104607053892834\u001d21ABC";

    handle(withGs);

    expect(setMarkCode).toHaveBeenCalledWith(withGs);
    expect(toastMock).toHaveBeenCalledWith(
      "Марка прочитана: GTIN 04607053892834 · сер. ABC",
      "success",
    );
  });
});