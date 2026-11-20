import { FileSpreadsheet, FileText, X } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { PickedFile } from "./invoice-file";

/** Размер файла человеку: байты, килобайты, мегабайты — без лишних знаков. */
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

/** Карточка выбранного файла под зоной загрузки. */
export function InvoiceFileCard({
  file,
  busy,
  onRemove,
}: {
  file: PickedFile;
  busy: boolean;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm">
      <div className="grid size-10 place-items-center rounded-xl bg-secondary text-accent">
        {file.kind === "pdf" ? <FileText className="size-5" /> : <FileSpreadsheet className="size-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{file.name}</p>
        <p className="text-xs text-muted-foreground">
          {file.kind === "pdf" ? "PDF" : "Excel"} · {formatSize(file.size)}
        </p>
      </div>
      <Button variant="ghost" size="icon" aria-label="Убрать файл" onClick={onRemove} disabled={busy}>
        <X className="size-4" />
      </Button>
    </div>
  );
}