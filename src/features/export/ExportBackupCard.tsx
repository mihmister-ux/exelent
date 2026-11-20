import type { RefObject } from "react";
import { Download, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";

interface ExportBackupCardProps {
  /** Якорь для перехода по адресу /export#backup. */
  cardRef: RefObject<HTMLDivElement | null>;
  busy: boolean;
  onSave: () => void;
  onRestore: () => void;
}

/**
 * Блок «Резервная копия»: сохранить журнал в .json и восстановить из файла.
 *
 * Разметка и надписи перенесены дословно; кнопки только получили обработчики
 * пропсами, поэтому странице не нужно держать их внутри себя.
 */
export function ExportBackupCard({ cardRef, busy, onSave, onRestore }: ExportBackupCardProps) {
  return (
    <div
      ref={cardRef}
      className="rounded-xl border border-border bg-card p-4 shadow-sm scroll-mt-4"
    >
      <p className="text-base font-semibold">Резервная копия</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Журнал хранится только на этом устройстве. Сохраните копию, чтобы перенести его на
        другой телефон или восстановить после очистки данных браузера.
      </p>

      <div className="mt-3 grid gap-2">
        <Button onClick={onSave} disabled={busy}>
          <Download className="size-4" />
          Сохранить копию (.json)
        </Button>
        <Button variant="outline" onClick={onRestore} disabled={busy}>
          <Upload className="size-4" />
          Восстановить из копии
        </Button>
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Восстановление заменяет весь журнал данными из файла.
      </p>
    </div>
  );
}