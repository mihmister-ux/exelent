import { describe, expect, it, vi } from "vitest";

import {
  type BarcodeDetectorCtor,
  type ScannerPorts,
  type ScannerReport,
  type ScheduleKind,
  startScanning,
} from "@/features/scan/scanner-engines";

/**
 * Снято с DataMatrixScanner.start() до разбиения: порядок движков
 * (нативный BarcodeDetector → fallback ZXing), интервал опроса, все ветки
 * отказов и даже то, что в catch нативной ветки nativeDecoder не трогается.
 */

const fakeStream = () => ({ getTracks: () => [] }) as unknown as MediaStream;
const playingVideo = () =>
  ({ srcObject: null, readyState: 4, play: async () => {} }) as unknown as HTMLVideoElement;

type BarcodeHit = { rawValue: string };
type Detect = (source: unknown) => Promise<BarcodeHit[]>;

interface HarnessOptions {
  /** Нативный декодер: форматы, которые он заявляет, и его detect. */
  native?: { formats: string[] | "rejects"; detect?: Detect };
  media?: (call: number) => Promise<MediaStream>;
  video?: HTMLVideoElement | null;
  decode?: (source: unknown) => { getText(): string };
}

/** Нативный конструктор, умеющий (или нет) data_matrix. */
function makeDetectorCtor(formats: string[] | "rejects", detect: Detect): BarcodeDetectorCtor {
  return class {
    static getSupportedFormats = () =>
      formats === "rejects" ? Promise.reject(new Error("нет доступа")) : Promise.resolve(formats);
    detect = detect;
  } as unknown as BarcodeDetectorCtor;
}

function harness(options: HarnessOptions = {}) {
  const reports: ScannerReport[] = [];
  const accepted: string[] = [];
  const scheduled: { kind: ScheduleKind; tick: () => void }[] = [];
  const log: string[] = [];
  let done = false;
  let mediaCalls = 0;

  const detect = vi.fn(options.native?.detect ?? (async () => [] as BarcodeHit[]));
  const decode =
    options.decode ??
    ((source: unknown) => {
      void source;
      return { getText: () => "" };
    });
  const readerDecode = vi.fn(decode);
  const createReader = vi.fn(() => {
    log.push("reader");
    return { decode: readerDecode };
  });

  const detectorCtor = options.native ? makeDetectorCtor(options.native.formats, detect) : undefined;
  const video = options.video === undefined ? playingVideo() : options.video;

  const ports: ScannerPorts = {
    getMedia: () => {
      mediaCalls += 1;
      log.push(`media:${mediaCalls}`);
      return options.media ? options.media(mediaCalls) : Promise.resolve(fakeStream());
    },
    getVideo: () => video,
    getDetectorCtor: () => detectorCtor,
    createReader: () => createReader() as never,
    holdStream: () => {
      log.push("hold");
    },
    schedule: (kind, tick) => {
      log.push(`schedule:${kind}`);
      scheduled.push({ kind, tick });
    },
    stop: () => {
      log.push("stop");
    },
    isDone: () => done,
    reset: () => {
      done = false;
      log.push("reset");
    },
    report: (update) => {
      reports.push(update);
      log.push("report");
    },
    accept: (raw) => {
      accepted.push(raw);
      log.push(`accept:${raw}`);
    },
  };

  /** Итоговое состояние — как его увидел бы компонент после всех отчётов. */
  const view = () =>
    reports.reduce<Record<string, unknown>>((acc, update) => ({ ...acc, ...update }), {
      status: "idle",
      engine: "none",
      nativeDecoder: "checking",
      message: "",
    });

  return {
    ports,
    reports,
    accepted,
    scheduled,
    log,
    view,
    detect,
    readerDecode,
    createReader,
    setDone: (value: boolean) => {
      done = value;
    },
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("startScanning — выбор движка", () => {
  it("старт: статус starting, сообщение пустое, сброс и stop — до первого getUserMedia", async () => {
    const world = harness();
    await startScanning(world.ports);
    expect(world.log.slice(0, 3)).toEqual(["report", "reset", "stop"]);
    expect(world.reports[0]).toEqual({ status: "starting", message: "" });
  });

  it("нет BarcodeDetector — сразу ZXing, декодер помечен отсутствующим", async () => {
    const world = harness();
    await startScanning(world.ports);
    expect(world.view()).toEqual({
      status: "scanning",
      engine: "zxing",
      nativeDecoder: "missing",
      message: "",
    });
    expect(world.createReader).toHaveBeenCalledTimes(1);
    expect(world.scheduled.map((s) => s.kind)).toEqual(["zxing"]);
  });

  it("нативный декодер умеет data_matrix — ZXing не создаём", async () => {
    const world = harness({ native: { formats: ["data_matrix"] } });
    await startScanning(world.ports);
    expect(world.view()).toEqual({
      status: "scanning",
      engine: "native",
      nativeDecoder: "ready",
      message: "",
    });
    expect(world.createReader).not.toHaveBeenCalled();
    expect(world.scheduled.map((s) => s.kind)).toEqual(["native"]);
  });

  it("пустой список форматов — считаем, что нативный годится", async () => {
    const world = harness({ native: { formats: [] } });
    await startScanning(world.ports);
    expect(world.view().engine).toBe("native");
  });

  it("getSupportedFormats упал — тоже считаем, что нативный годится", async () => {
    const world = harness({ native: { formats: "rejects" } });
    await startScanning(world.ports);
    expect(world.view().engine).toBe("native");
  });

  it("нативный есть, но data_matrix не умеет — уходим в ZXing и гасим камеру", async () => {
    const world = harness({ native: { formats: ["qr_code"] } });
    await startScanning(world.ports);
    expect(world.view()).toEqual({
      status: "scanning",
      engine: "zxing",
      nativeDecoder: "missing",
      message: "",
    });
    expect(world.log.filter((entry) => entry === "stop")).toHaveLength(2);
  });
});

describe("startScanning — отказы камеры", () => {
  it("первый getUserMedia упал, второй сработал — тихий переход в ZXing", async () => {
    const world = harness({
      native: { formats: ["data_matrix"] },
      media: (call) =>
        call === 1 ? Promise.reject(new Error("NotAllowedError")) : Promise.resolve(fakeStream()),
    });
    await startScanning(world.ports);
    expect(world.view()).toEqual({
      status: "scanning",
      engine: "zxing",
      nativeDecoder: "checking",
      message: "",
    });
    expect(world.createReader).toHaveBeenCalledTimes(1);
  });

  it("камеры нет совсем при живом нативном декодере — unsupported, декодер так и «checking»", async () => {
    const world = harness({
      native: { formats: ["data_matrix"] },
      media: () => Promise.reject(new Error("NotAllowedError")),
    });
    await startScanning(world.ports);
    expect(world.view()).toEqual({
      status: "unsupported",
      engine: "none",
      nativeDecoder: "checking",
      message: "",
    });
  });

  it("камеры нет и нативного декодера нет — unsupported с missing", async () => {
    const world = harness({ media: () => Promise.reject(new Error("NotAllowedError")) });
    await startScanning(world.ports);
    expect(world.view()).toEqual({
      status: "unsupported",
      engine: "none",
      nativeDecoder: "missing",
      message: "",
    });
  });

  it("видеоэлемента нет — оба движка падают в unsupported", async () => {
    const world = harness({ video: null });
    await startScanning(world.ports);
    expect(world.view().status).toBe("unsupported");
    expect(world.view().engine).toBe("none");
  });
});

describe("опрос кадра", () => {
  it("нативный тик: найденный код уходит в accept", async () => {
    const world = harness({
      native: { formats: ["data_matrix"], detect: async () => [{ rawValue: "010460123456789021SER999" }] },
    });
    await startScanning(world.ports);
    world.scheduled[0].tick();
    await flush();
    expect(world.accepted).toEqual(["010460123456789021SER999"]);
  });

  it("нативный тик: пустой rawValue не считается находкой", async () => {
    const world = harness({
      native: { formats: ["data_matrix"], detect: async () => [{ rawValue: "" }] },
    });
    await startScanning(world.ports);
    world.scheduled[0].tick();
    await flush();
    expect(world.accepted).toEqual([]);
  });

  it("уже найденный код — detect не вызывается", async () => {
    const world = harness({ native: { formats: ["data_matrix"] } });
    await startScanning(world.ports);
    world.setDone(true);
    world.scheduled[0].tick();
    await flush();
    expect(world.detect).not.toHaveBeenCalled();
  });

  it("видео не готово — detect не вызывается", async () => {
    const video = { ...playingVideo(), readyState: 1 } as unknown as HTMLVideoElement;
    const world = harness({ native: { formats: ["data_matrix"] }, video });
    await startScanning(world.ports);
    world.scheduled[0].tick();
    await flush();
    expect(world.detect).not.toHaveBeenCalled();
  });

  it("detect бросил — тик молчит и не роняет сканер", async () => {
    const world = harness({
      native: {
        formats: ["data_matrix"],
        detect: () => Promise.reject(new Error("кадр не готов")),
      },
    });
    await startScanning(world.ports);
    world.scheduled[0].tick();
    await flush();
    expect(world.accepted).toEqual([]);
    expect(world.view().status).toBe("scanning");
  });

  it("ZXing-тик: текст из decode уходит в accept", async () => {
    const world = harness({ decode: () => ({ getText: () => "RAW-1" }) });
    await startScanning(world.ports);
    world.scheduled[0].tick();
    expect(world.accepted).toEqual(["RAW-1"]);
  });

  it("ZXing-тик: пустой текст не считается находкой", async () => {
    const world = harness({ decode: () => ({ getText: () => "" }) });
    await startScanning(world.ports);
    world.scheduled[0].tick();
    expect(world.accepted).toEqual([]);
  });

  it("ZXing-тик: decode бросил — тик молчит", async () => {
    const world = harness({
      decode: () => {
        throw new Error("NotFoundException");
      },
    });
    await startScanning(world.ports);
    world.scheduled[0].tick();
    expect(world.accepted).toEqual([]);
    expect(world.view().status).toBe("scanning");
  });

  it("ZXing-тик: найденный код останавливает дальнейшие кадры", async () => {
    const world = harness({ decode: () => ({ getText: () => "RAW-1" }) });
    await startScanning(world.ports);
    world.setDone(true);
    world.scheduled[0].tick();
    expect(world.readerDecode).not.toHaveBeenCalled();
  });
});