import { parseChestnyZnak, type ChestnyZnakCode } from "@/domain/chestny-znak";

/**
 * Решения сканера, которые не зависят от DOM и React: что написать человеку,
 * годится ли нативный декодер, стоит ли рекомендовать фото, можно ли опрашивать
 * кадр. Здесь же интервал опроса и разбор ручного ввода.
 *
 * Компонент остаётся тонким: он спрашивает у этих функций «что показать», а у
 * движков — «что делать с камерой».
 */

/** Опрос кадра: и нативный, и ZXing спрашивают камеру с этим шагом. */
export const POLL_INTERVAL_MS = 250;

export type ScannerStatus = "idle" | "starting" | "scanning" | "unsupported";
export type ScannerEngine = "native" | "zxing" | "none";
/** Что известно про быстрый встроенный декодер браузера. */
export type NativeDecoder = "checking" | "ready" | "missing";

/** Ошибку ZXing переводим в совет, что делать человеку. */
export function explainImageFailure(error: unknown): string {
  const name = error instanceof Error ? error.message : String(error);
  if (/Checksum|Format/i.test(name)) {
    return "Код на фото найден, но не читается: сфотографируйте марку ближе, резче и без бликов.";
  }
  if (/NotFound/i.test(name)) {
    return "На фото не видно кода: снимите марку крупно, чтобы квадратный код занимал большую часть кадра.";
  }
  return "Файл не удалось прочитать. Попробуйте другое фото — крупнее и резче.";
}

/** Список форматов пустой или с data_matrix — нативный декодер годится. */
export function formatsAllowDataMatrix(formats: string[]): boolean {
  return formats.length === 0 || formats.includes("data_matrix");
}

export function isCameraBlocked(status: ScannerStatus): boolean {
  return status === "unsupported";
}

/** Нет быстрого декодера — на этой платформе фото и ручной ввод надёжнее камеры. */
export function isSlowEngine(nativeDecoder: NativeDecoder): boolean {
  return nativeDecoder === "missing";
}

export function isPhotoRecommended(state: { status: ScannerStatus; nativeDecoder: NativeDecoder }): boolean {
  return isCameraBlocked(state.status) || isSlowEngine(state.nativeDecoder);
}

/** Кадр годен к опросу: код ещё не найден и видео уже отдаёт картинку. */
export function frameReady(detected: boolean, readyState: number): boolean {
  return !detected && readyState >= 2;
}

export function describeStatus(status: ScannerStatus, engine: ScannerEngine): string {
  if (status === "scanning") {
    return engine === "native" ? "Сканирует: быстрый встроенный декодер" : "Сканирует: резервный декодер";
  }
  if (status === "starting") return "Включаем камеру…";
  if (status === "unsupported") return "Камера недоступна";
  return "Ожидание";
}

export type ManualCodeResult = { ok: true; code: ChestnyZnakCode } | { ok: false; message: string };

/** Ручной ввод идёт тем же путём, что и скан: разбор → accept(). */
export function readManualCode(input: string): ManualCodeResult {
  const raw = input.trim();
  if (!raw) return { ok: false, message: "Введите код маркировки" };
  return { ok: true, code: parseChestnyZnak(raw) };
}

export type ScheduleKind = "native" | "zxing";

/** Таймеры снаружи: хуку нужны window-функции, тестам — фейки. */
export interface TimerPort {
  setInterval(tick: () => void, ms: number): number;
  clearInterval(handle: number): void;
}

export interface ScannerScheduler {
  schedule(kind: ScheduleKind, tick: () => void): void;
  clear(): void;
}

/**
 * Два опроса (нативный и запасной) живут раздельно, но гасятся одной кнопкой:
 * stop() должен снять оба, иначе после закрытия диалога камера продолжит дёргаться.
 */
export function createScanScheduler(timers: TimerPort): ScannerScheduler {
  const handles = new Map<ScheduleKind, number>();
  return {
    schedule(kind, tick) {
      handles.set(kind, timers.setInterval(tick, POLL_INTERVAL_MS));
    },
    clear() {
      for (const handle of handles.values()) timers.clearInterval(handle);
      handles.clear();
    },
  };
}