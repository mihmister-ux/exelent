import { Info } from "lucide-react";

import type { InvoiceParseResult } from "@/domain/invoice";

import { PreviewCard, PreviewRow, rowKey } from "./InvoicePreview";

/**
 * Строки накладной: таблица на широком экране, карточки на телефоне и сноска,
 * откуда взялся номер строки. Исключённые строки остаются видны, но галочка снята.
 */
export function InvoiceRowsTable({
  result,
  excluded,
  includedCount,
  onToggle,
}: {
  result: InvoiceParseResult;
  excluded: Set<string>;
  includedCount: number;
  onToggle: (key: string) => void;
}) {
  const showSheet = result.sheets.length > 1;

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <p className="text-base font-semibold">Строки накладной</p>
          <span className="text-xs text-muted-foreground">
            к записи: {includedCount} · исключено: {excluded.size}
          </span>
        </div>

        {/* Таблица шириной min-w-[52rem] на телефоне разводит галочку и «Годен до»
            по разным концам прокрутки, поэтому ниже md рисуем те же строки карточками. */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[52rem] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-secondary/50 text-muted-foreground">
                <th className="w-10 border-b border-border px-2 py-2 font-medium">✓</th>
                <th className="border-b border-border px-2 py-2 font-medium">№</th>
                <th className="border-b border-border px-2 py-2 font-medium">Наименование</th>
                <th className="border-b border-border px-2 py-2 font-medium">Код</th>
                <th className="border-b border-border px-2 py-2 font-medium">Кол-во</th>
                <th className="border-b border-border px-2 py-2 font-medium">Ед.</th>
                <th className="border-b border-border px-2 py-2 font-medium">Цена</th>
                <th className="border-b border-border px-2 py-2 font-medium">Сумма</th>
                <th className="border-b border-border px-2 py-2 font-medium">Годен до</th>
                <th className="border-b border-border px-2 py-2 font-medium">Примечание</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <PreviewRow
                  key={rowKey(row)}
                  row={row}
                  showSheet={showSheet}
                  included={!excluded.has(rowKey(row))}
                  onToggle={() => onToggle(rowKey(row))}
                />
              ))}
            </tbody>
          </table>
        </div>

        <ul className="divide-y divide-border md:hidden">
          {result.rows.map((row) => (
            <PreviewCard
              key={rowKey(row)}
              row={row}
              showSheet={showSheet}
              included={!excluded.has(rowKey(row))}
              onToggle={() => onToggle(rowKey(row))}
            />
          ))}
        </ul>

        <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
          {showSheet
            ? "Номер строки — из исходного листа; перед номером — лист книги или страница PDF."
            : `Номер строки — из исходного файла, строка ${result.headerRow} была заголовком.`}{" "}
          Реквизиты, итоги и подписи в таблицу не попали.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-accent" />
        <span>
          Срок «годен до» распознаётся как дата; если в файле текст вроде «18.09..29», строка
          попадёт в группу «Без срока», а исходный текст сохранится в примечании.
        </span>
      </div>
    </>
  );
}