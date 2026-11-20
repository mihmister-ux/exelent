import { AlertTriangle, Info } from "lucide-react";

import type { InvoiceParseResult } from "@/domain/invoice";
import { cn } from "@/lib/utils";

import { rowsWord } from "./invoice-words";

/** Первые номера пропущенных строк: список из сотни номеров раздул бы экран. */
const SKIPPED_PREVIEW = 12;
/** Ниже 70% разбор мог принять за товары не то — подсвечиваем акцентом. */
const LOW_CONFIDENCE = 70;

/**
 * Честная сводка разбора: уверенность, номера пропущенных строк и разбивка по
 * листам. Без неё «разобрано» выглядит одинаково и когда поняли весь файл,
 * и когда выбросили половину строк.
 */
export function ParseTrust({ result }: { result: InvoiceParseResult }) {
  // confidence приходит из разбора и может быть битым — лучше «0%», чем «NaN%».
  const rawConfidence = Number.isFinite(result.confidence) ? result.confidence : 0;
  const confidence = Math.round(Math.min(1, Math.max(0, rawConfidence)) * 100);
  const low = confidence < LOW_CONFIDENCE;

  const skipped = result.skipped ?? [];
  const shownSkipped = skipped.slice(0, SKIPPED_PREVIEW);
  const restSkipped = skipped.length - shownSkipped.length;

  return (
    <div className="mt-3 space-y-1.5 rounded-lg bg-secondary/40 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={cn("inline-flex items-center gap-1 font-medium", low ? "text-amber-700" : "text-muted-foreground")}
          title="Насколько уверенно разбор нашёл таблицу товаров и распознал колонки"
        >
          {low ? <AlertTriangle className="size-3.5" /> : <Info className="size-3.5" />}
          уверенность разбора: {confidence}%
          {low ? " — проверьте колонки внимательно" : ""}
        </span>

        {/* Ноль пропущенных ничего не объясняет — тогда этой строки нет вовсе. */}
        {skipped.length > 0 ? (
          <span
            className="text-muted-foreground"
            title="Шапка, реквизиты, итоги и пустые строки — в журнал они не попадают"
          >
            пропущено {skipped.length} {rowsWord(skipped.length)}: {shownSkipped.join(", ")}
            {restSkipped > 0 ? ` и ещё ${restSkipped}` : ""}
          </span>
        ) : null}
      </div>

      {/* Разбивка по листам нужна только когда листов правда несколько. */}
      {result.sheets.length > 1 ? (
        <ul className="space-y-0.5">
          {result.sheets.map((part, index) => (
            <li
              key={`${part.sheet}-${index}`}
              className="flex flex-wrap items-center gap-x-2 text-muted-foreground"
            >
              <span className="font-medium text-foreground">«{part.sheet}»</span>
              <span>
                {part.rowCount} {rowsWord(part.rowCount)}
              </span>
              {part.skipped > 0 ? <span>· пропущено {part.skipped}</span> : null}
              {part.continuation ? (
                <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] tracking-wide uppercase">
                  продолжение предыдущего листа
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}