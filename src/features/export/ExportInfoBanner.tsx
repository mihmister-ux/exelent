import { Info } from "lucide-react";

/** Предупреждение: исходный .xlsm приложение не перезаписывает. */
export function ExportInfoBanner() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-xs text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0 text-accent" />
      <span>
        Исходный файл «Учёт сроков хранения.xlsm» приложение не перезаписывает никогда:
        выгрузка создаёт новый файл рядом.
      </span>
    </div>
  );
}