import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { INVOICE_ACCEPT, type PickedFile } from "./invoice-file";

/**
 * Зона загрузки: выбор файла, перетаскивание и сброс. Состоянием файла не
 * владеет — только сообщает наружу, что человек выбрал или сбросил.
 */
export function InvoiceDropZone({
  file,
  busy,
  hasParsed,
  onPick,
  onClear,
}: {
  file: PickedFile | null;
  busy: boolean;
  hasParsed: boolean;
  onPick: (picked: File | null | undefined) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setDragging] = useState(false);

  // Сброс выбора должен чистить и само поле ввода: иначе повторный выбор того
  // же файла не вызовет change, и человек решит, что кнопка не работает.
  useEffect(() => {
    if (!file && inputRef.current) inputRef.current.value = "";
  }, [file]);

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        onPick(event.dataTransfer.files?.[0]);
      }}
      className={cn(
        "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-5 py-9 text-center transition-colors",
        isDragging ? "border-accent bg-accent/10" : "border-input bg-card/60",
      )}
    >
      <div className="grid size-12 place-items-center rounded-lg bg-secondary text-accent">
        {busy && !hasParsed ? <Loader2 className="size-6 animate-spin" /> : <Upload className="size-6" />}
      </div>

      <div className="space-y-1">
        <p className="text-lg font-semibold">Выберите файл накладной</p>
        <p className="text-sm text-muted-foreground">
          Excel (.xlsx, .xls, .xlsm) или текстовый PDF. Файл не покидает устройство.
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={INVOICE_ACCEPT}
        className="sr-only"
        aria-label="Файл накладной"
        onChange={(event) => onPick(event.target.files?.[0])}
      />

      <div className="flex flex-wrap justify-center gap-2">
        <Button size="lg" onClick={() => inputRef.current?.click()} disabled={busy}>
          <Upload className="size-4" />
          Выбрать файл
        </Button>
        {file ? (
          <Button variant="outline" size="lg" onClick={onClear} disabled={busy}>
            <RotateCcw className="size-4" />
            Другой файл
          </Button>
        ) : null}
      </div>
    </div>
  );
}