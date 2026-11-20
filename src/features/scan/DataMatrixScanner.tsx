import { ScanLine } from "lucide-react";

import { Dialog } from "@/components/ui/dialog";

import { CameraPanel, PhotoPanel, ManualPanel, ActionsPanel, SlowEngineHint } from "@/features/scan/scanner-panels";
import { useDataMatrixScanner } from "@/features/scan/useDataMatrixScanner";

/**
 * Сканер DataMatrix для кодов «Честный знак».
 *
 * Здесь только разметка диалога: состояние камеры, движок и правила показа
 * живут в useDataMatrixScanner, выбор движка — в scanner-engines, решения
 * «что показать» — в scanner-logic.
 *
 * Ручной ввод идёт тем же путём, что и скан (accept → разбор → подстановка),
 * поэтому кнопка «Подставить код» и камера никогда не расходятся в поведении.
 */

export interface DataMatrixScannerProps {
  open: boolean;
  onClose: () => void;
  /** Вызвать с сырой строкой скана (GTIN+серийник+хвост). */
  onDetected: (raw: string) => void;
}

export function DataMatrixScanner({ open, onClose, onDetected }: DataMatrixScannerProps) {
  const scanner = useDataMatrixScanner({ open, onClose, onDetected });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Сканировать марку"
      description="Наведите камеру на DataMatrix или загрузите картинку с кодом — код подставится сам."
    >
      <div className="space-y-3">
        <CameraPanel
          cameraBlocked={scanner.cameraBlocked}
          starting={scanner.status === "starting"}
          videoRef={scanner.videoRef}
        />

        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <ScanLine className="size-4 shrink-0" />
          {scanner.statusLabel}
        </p>

        <SlowEngineHint show={scanner.slowEngine && !scanner.cameraBlocked} />

        <PhotoPanel
          photoRecommended={scanner.photoRecommended}
          imageName={scanner.imageName}
          message={scanner.message}
          onFile={(file) => void scanner.scanImage(file)}
        />

        <ManualPanel manualCode={scanner.manualCode} onChange={scanner.setManualCode} onSubmit={scanner.acceptManual} />

        <ActionsPanel
          starting={scanner.status === "starting"}
          onRestart={scanner.restart}
          onClose={onClose}
        />
      </div>
    </Dialog>
  );
}