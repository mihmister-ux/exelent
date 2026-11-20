import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Summary } from "@/domain/groups";

/** Колонки исходного журнала — выгрузка должна повторить их 1:1. */
const COLUMNS = [
  { letter: "A", title: "п/н", auto: true },
  { letter: "B", title: "Наименование товара", auto: false },
  { letter: "C", title: "Дата поступления", auto: false },
  { letter: "D", title: "Годен до", auto: false },
  { letter: "E", title: "Остаток на конец месяца", auto: true },
  { letter: "F", title: "Истёк срок годности", auto: true },
  { letter: "G", title: "Выбыл", auto: false },
  { letter: "H", title: "Честный знак", auto: false },
  { letter: "I", title: "Дата акта на списании", auto: true },
];

interface ExportDownloadCardProps {
  summary: Summary;
  /** Сколько листов получится в книге (по чистым поставщикам). */
  sheetCount: number;
  building: boolean;
  onDownload: () => void;
}

/**
 * Блок «Выгрузить в Excel»: описание формата, таблица колонок, сводка и
 * кнопка. Вся разметка перенесена дословно — надписи те же, что были.
 */
export function ExportDownloadCard({
  summary,
  sheetCount,
  building,
  onDownload,
}: ExportDownloadCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <p className="text-sm">
        Журнал выгружается в том же виде, что и раньше: те же 9 колонок и отдельный лист на
        каждого поставщика. Excel остаётся для печати и архива — источником истины остаётся
        приложение.
      </p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[22rem] border-collapse text-left text-xs">
          <thead>
            <tr className="text-muted-foreground">
              <th className="border-b border-border py-1.5 pr-2 font-medium">Кол.</th>
              <th className="border-b border-border py-1.5 pr-2 font-medium">Название</th>
              <th className="border-b border-border py-1.5 font-medium">Кто заполняет</th>
            </tr>
          </thead>
          <tbody>
            {COLUMNS.map((column) => (
              <tr key={column.letter}>
                <td className="border-b border-border/60 py-1.5 pr-2 font-mono">{column.letter}</td>
                <td className="border-b border-border/60 py-1.5 pr-2">{column.title}</td>
                <td className="border-b border-border/60 py-1.5 text-muted-foreground">
                  {column.auto ? "приложение" : "приложение (из данных)"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Сейчас в журнале {summary.total} позиций: {summary.total - summary.writtenOff} в наличии,{" "}
        {summary.writtenOff} выбыло, {summary.noDate} без срока. Листов в книге: {sheetCount}.
      </p>

      <Button className="mt-4 w-full" size="lg" onClick={onDownload} disabled={building}>
        <Download className="size-4" />
        {building ? "Собираем файл…" : "Скачать .xlsx"}
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Файл собирается на этом устройстве и никуда не отправляется.
      </p>
    </div>
  );
}