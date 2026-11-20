import { DatabaseBackup } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Карточка перечитывания демо-журнала — инструмент разработки.
 *
 * В публичной сборке демо-строк нет, и кнопка вела бы к ошибке, поэтому
 * карточка целиком отдаёт `null`. Проверка `DEV` живёт здесь, а не на
 * странице: странице не нужен ещё один условный блок в разметке.
 */
export function ExportDevCard({ onReseed }: { onReseed: () => void }) {
  if (!import.meta.env.DEV) return null;

  return (
    <div className="rounded-xl border border-border bg-card/70 p-4">
      <p className="text-base font-semibold">Данные журнала</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Если журнал пересобрали на этапе 1, можно перечитать те же 146 строк. Ручные позиции и
        строки из накладных при этом сохраняются.
      </p>
      <Button variant="outline" className="mt-3" onClick={onReseed}>
        <DatabaseBackup className="size-4" />
        Перечитать data/shelf-data.json
      </Button>
    </div>
  );
}