import { describe, expect, it, vi } from "vitest";

import {
  POLL_INTERVAL_MS,
  createScanScheduler,
  describeStatus,
  explainImageFailure,
  frameReady,
  formatsAllowDataMatrix,
  isCameraBlocked,
  isPhotoRecommended,
  isSlowEngine,
  readManualCode,
} from "@/features/scan/scanner-logic";

/**
 * Снято с DataMatrixScanner до разбиения: тексты и решения берутся из кода,
 * который был, а не из того, который удобно тестировать.
 */
describe("explainImageFailure", () => {
  it("битый код на фото — совет снять ближе и резче", () => {
    expect(explainImageFailure(new Error("ChecksumException: foo"))).toBe(
      "Код на фото найден, но не читается: сфотографируйте марку ближе, резче и без бликов.",
    );
  });

  it("формат не тот — тот же совет, что и для битого кода", () => {
    expect(explainImageFailure(new Error("FormatException"))).toBe(
      "Код на фото найден, но не читается: сфотографируйте марку ближе, резче и без бликов.",
    );
  });

  it("кода на фото нет — просим снять марку крупно", () => {
    expect(explainImageFailure(new Error("NotFoundException"))).toBe(
      "На фото не видно кода: снимите марку крупно, чтобы квадратный код занимал большую часть кадра.",
    );
  });

  it("неизвестная ошибка — общий совет попробовать другое фото", () => {
    expect(explainImageFailure(new Error("boom"))).toBe(
      "Файл не удалось прочитать. Попробуйте другое фото — крупнее и резче.",
    );
  });

  it("бросили не Error — берём строку как есть и тоже даём общий совет", () => {
    expect(explainImageFailure(undefined)).toBe(
      "Файл не удалось прочитать. Попробуйте другое фото — крупнее и резче.",
    );
  });
});

describe("formatsAllowDataMatrix", () => {
  it("пустой список форматов — считаем, что DataMatrix умеет", () => {
    expect(formatsAllowDataMatrix([])).toBe(true);
  });

  it("data_matrix в списке — нативный движок годится", () => {
    expect(formatsAllowDataMatrix(["qr_code", "data_matrix"])).toBe(true);
  });

  it("только чужие форматы — нативный движок не годится", () => {
    expect(formatsAllowDataMatrix(["qr_code", "ean_13"])).toBe(false);
  });
});

describe("describeStatus", () => {
  it("сканирует нативным декодером", () => {
    expect(describeStatus("scanning", "native")).toBe("Сканирует: быстрый встроенный декодер");
  });

  it("сканирует резервным декодером", () => {
    expect(describeStatus("scanning", "zxing")).toBe("Сканирует: резервный декодер");
  });

  it("движок none при статусе scanning всё равно показан как резервный", () => {
    expect(describeStatus("scanning", "none")).toBe("Сканирует: резервный декодер");
  });

  it("камера включается", () => {
    expect(describeStatus("starting", "none")).toBe("Включаем камеру…");
  });

  it("ждём", () => {
    expect(describeStatus("idle", "none")).toBe("Ожидание");
  });

  it("камера недоступна", () => {
    expect(describeStatus("unsupported", "none")).toBe("Камера недоступна");
  });
});

describe("флаги интерфейса", () => {
  it("камера заблокирована только статусом unsupported", () => {
    expect(isCameraBlocked("unsupported")).toBe(true);
    expect(isCameraBlocked("idle")).toBe(false);
    expect(isCameraBlocked("starting")).toBe(false);
    expect(isCameraBlocked("scanning")).toBe(false);
  });

  it("медленный движок — только когда нативного декодера нет", () => {
    expect(isSlowEngine("missing")).toBe(true);
    expect(isSlowEngine("checking")).toBe(false);
    expect(isSlowEngine("ready")).toBe(false);
  });

  it("фото рекомендуем и без камеры, и при медленном движке", () => {
    expect(isPhotoRecommended({ status: "unsupported", nativeDecoder: "ready" })).toBe(true);
    expect(isPhotoRecommended({ status: "idle", nativeDecoder: "missing" })).toBe(true);
    expect(isPhotoRecommended({ status: "idle", nativeDecoder: "checking" })).toBe(false);
    expect(isPhotoRecommended({ status: "scanning", nativeDecoder: "ready" })).toBe(false);
  });
});

describe("frameReady", () => {
  it("кадр годен, когда не нашли код и видео уже играет", () => {
    expect(frameReady(false, 4)).toBe(true);
    expect(frameReady(false, 2)).toBe(true);
  });

  it("уже нашли код — опрос пропускаем", () => {
    expect(frameReady(true, 4)).toBe(false);
  });

  it("видео не готово — опрос пропускаем", () => {
    expect(frameReady(false, 1)).toBe(false);
    expect(frameReady(false, 0)).toBe(false);
  });
});

describe("readManualCode", () => {
  it("пустая строка — просим ввести код", () => {
    expect(readManualCode("")).toEqual({ ok: false, message: "Введите код маркировки" });
    expect(readManualCode("   ")).toEqual({ ok: false, message: "Введите код маркировки" });
  });

  it("код маркировки разбирается тем же путём, что и скан", () => {
    const result = readManualCode("010460123456789021SER999");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code.raw).toBe("010460123456789021SER999");
    expect(result.code.looksLikeMarking).toBe(true);
  });

  it("пробелы по краям отрезаются, как в поле ввода", () => {
    const result = readManualCode("  010460123456789021SER999  ");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code.raw).toBe("010460123456789021SER999");
  });

  it("не маркировка — всё равно отдаём код, разбор не блокирует подстановку", () => {
    const result = readManualCode("129");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code.looksLikeMarking).toBe(false);
  });
});

describe("createScanScheduler", () => {
  const fakeTimers = () => {
    const setInterval = vi.fn((_tick: () => void, ms: number) => {
      void _tick;
      void ms;
      return 7;
    });
    const clearInterval = vi.fn((_handle: number) => {
      void _handle;
    });
    return { setInterval, clearInterval };
  };

  it("опрос заводится с шагом 250 мс", () => {
    const timers = fakeTimers();
    createScanScheduler(timers).schedule("native", () => {});
    expect(timers.setInterval).toHaveBeenCalledTimes(1);
    expect(timers.setInterval.mock.calls[0][1]).toBe(250);
    expect(POLL_INTERVAL_MS).toBe(250);
  });

  it("clear гасит оба опроса и второй раз ничего не трогает", () => {
    const timers = fakeTimers();
    const scheduler = createScanScheduler(timers);
    scheduler.schedule("native", () => {});
    scheduler.schedule("zxing", () => {});
    scheduler.clear();
    expect(timers.clearInterval.mock.calls).toEqual([[7], [7]]);
    scheduler.clear();
    expect(timers.clearInterval).toHaveBeenCalledTimes(2);
  });
});