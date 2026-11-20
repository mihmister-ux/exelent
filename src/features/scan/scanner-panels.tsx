import type { RefObject } from "react";
import { Camera, CameraOff, ImageUp, Info, Keyboard, LoaderCircle, ScanLine, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { describeChestnyZnak, parseChestnyZnak } from "@/domain/chestny-znak";

/**
 * Разметка сканера, разрезанная по блокам диалога. Структура, классы и тексты —
 * те же, что были в монолитном компоненте: вынесены только ветки показа.
 */

interface CameraPanelProps {
  cameraBlocked: boolean;
  starting: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
}

export function CameraPanel({ cameraBlocked, starting, videoRef }: CameraPanelProps) {
  if (cameraBlocked) {
    return (
      <div className="rounded-xl border border-border bg-muted/60 p-3">
        <p className="flex items-center gap-2 text-sm font-medium">
          <CameraOff className="size-4 shrink-0" /> Камера недоступна
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Марку всё равно можно прочитать — двумя способами ниже: загрузите фото марки или
          введите код вручную.
        </p>
      </div>
    );
  }
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
      <video ref={videoRef} muted playsInline className="size-full object-cover" />
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="size-40 rounded-lg border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
      </div>
      {starting ? (
        <div className="absolute inset-0 grid place-items-center bg-black/60 text-sm text-white">
          <span className="flex items-center gap-2">
            <LoaderCircle className="size-4 animate-spin" /> Включаем камеру…
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function SlowEngineHint({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl bg-secondary/70 px-3 py-2 text-xs text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0" />
      <span>
        В этом браузере нет быстрого встроенного декодера марок (он есть в Chrome на Android
        и Safari на iPhone). Резервный декодер читает код только с чёткой картинки, поэтому
        надёжнее загрузить фото марки или ввести код вручную.
      </span>
    </div>
  );
}

interface PhotoPanelProps {
  photoRecommended: boolean;
  imageName: string;
  message: string;
  onFile: (file: File) => void;
}

export function PhotoPanel({ photoRecommended, imageName, message, onFile }: PhotoPanelProps) {
  return (
    <div
      className={
        photoRecommended
          ? "rounded-xl border border-primary/40 bg-secondary/40 p-3"
          : "rounded-xl border border-dashed border-border p-3"
      }
    >
      <p className="mb-2 flex items-center gap-2 text-sm font-medium">
        <ImageUp className="size-4 shrink-0" /> Фото марки
        {photoRecommended ? (
          <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
            Рекомендуется
          </span>
        ) : null}
      </p>
      <p className="mb-2 text-xs text-muted-foreground">
        Сфотографируйте марку крупно, резко и без бликов — квадратный код должен занимать
        большую часть кадра.
      </p>
      <Input
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
        }}
        className="text-xs"
      />
      {imageName ? <p className="mt-2 text-xs text-muted-foreground">Файл: {imageName}</p> : null}
      {message ? (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-destructive">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>{message}</span>
        </p>
      ) : null}
    </div>
  );
}

interface ManualPanelProps {
  manualCode: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

export function ManualPanel({ manualCode, onChange, onSubmit }: ManualPanelProps) {
  return (
    <div className="rounded-xl border border-dashed border-border p-3">
      <p className="mb-2 flex items-center gap-2 text-sm font-medium">
        <Keyboard className="size-4 shrink-0" /> Ввести код вручную
      </p>
      <Field label="Строка DataMatrix" hint="Для теста без камеры. Например: 010460123456789021SER999">
        <Input
          value={manualCode}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onSubmit();
          }}
          placeholder="010460123456789021SER999"
          className="font-mono text-xs"
        />
      </Field>
      {manualCode.trim() ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {describeChestnyZnak(parseChestnyZnak(manualCode.trim()))}
        </p>
      ) : null}
      <Button className="mt-2 w-full" onClick={onSubmit} disabled={!manualCode.trim()}>
        <ScanLine className="size-4" /> Подставить код
      </Button>
    </div>
  );
}

interface ActionsPanelProps {
  starting: boolean;
  onRestart: () => void;
  onClose: () => void;
}

export function ActionsPanel({ starting, onRestart, onClose }: ActionsPanelProps) {
  return (
    <div className="flex gap-2">
      <Button className="flex-1" onClick={onRestart} disabled={starting}>
        <Camera className="size-4" /> Повторить
      </Button>
      <Button variant="outline" onClick={onClose}>
        <X className="size-4" /> Закрыть
      </Button>
    </div>
  );
}