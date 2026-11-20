import { AlertTriangle, CheckCircle2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Supplier } from "@/db/types";
import type { InvoiceParseResult } from "@/domain/invoice";

import { InvoiceAcceptanceFields } from "./InvoiceAcceptanceFields";
import { ParseTrust } from "./ParseTrust";
import { rowsWord, sheetsWord } from "./invoice-words";

/**
 * Что сказал файл: подсказка о поставщике, а не применённое значение.
 * Предвыбор из справочника подсвечиваем отдельно от «такого поставщика нет».
 */
function SupplierHint({
  raw,
  pretty,
  suggested,
  onNewSupplier,
}: {
  raw: string;
  pretty: string;
  suggested: Supplier | null;
  onNewSupplier: () => void;
}) {
  if (!raw) {
    return (
      <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-700">
        <AlertTriangle className="size-3.5" />
        В файле поставщика нет — выберите его вручную.
      </p>
    );
  }

  if (suggested) {
    return (
      <p className="mt-2 text-xs text-muted-foreground">
        В файле: «{pretty}» → подставлен{" "}
        <strong>{suggested.name}</strong> из справочника. Проверьте выбор — запишется
        только по кнопке «Добавить в журнал».
      </p>
    );
  }

  return (
    <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
      <p className="flex items-start gap-1.5">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
        <span>
          В файле поставщик «{pretty}», но такой записи в справочнике нет.
          Сама она не заведётся: выберите другого поставщика или создайте нового.
        </span>
      </p>
      <button
        type="button"
        className="mt-1.5 font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onNewSupplier}
      >
        Создать «{pretty}»
      </button>
    </div>
  );
}

/**
 * Сводка разбора и поля приёмки. Здесь человек видит, что нашли в файле, кого
 * предлагаем в поставщики и когда пришла партия, — до таблицы строк.
 */
export function InvoiceReview({
  result,
  receivedAt,
  chosenSupplierId,
  supplierNamesForPicker,
  fileDate,
  supplierRaw,
  supplierPretty,
  suggested,
  warnings,
  onSupplier,
  onReceived,
  onNewSupplier,
}: {
  result: InvoiceParseResult;
  receivedAt: string;
  chosenSupplierId: string;
  supplierNamesForPicker: Supplier[];
  fileDate: string | null;
  supplierRaw: string;
  supplierPretty: string;
  suggested: Supplier | null;
  warnings: number;
  onSupplier: (id: string) => void;
  onReceived: (date: string) => void;
  onNewSupplier: () => void;
}) {
  return (
    <>
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-base font-semibold">Что нашли в файле</p>
            <p className="text-xs text-muted-foreground">
              {result.sheets.length > 1
                ? `${result.sheets.length} ${sheetsWord(result.sheets.length)} · ` +
                  `всего ${result.rows.length} ${rowsWord(result.rows.length)}`
                : `Лист «${result.sheet}» · заголовок в строке ${result.headerRow} · ` +
                  `${result.rows.length} ${rowsWord(result.rows.length)}`}
            </p>
          </div>
          <Badge variant="secondary">
            <CheckCircle2 className="size-3" /> разобрано
          </Badge>
        </div>

        <ParseTrust result={result} />

        {/* Приёмка накладной: кого и когда привезли. Оба поля заполняет
            человек — из файла берётся только подсказка. */}
        <InvoiceAcceptanceFields
          receivedAt={receivedAt}
          chosenSupplierId={chosenSupplierId}
          supplierNamesForPicker={supplierNamesForPicker}
          fileDate={fileDate}
          onSupplier={onSupplier}
          onReceived={onReceived}
          onNewSupplier={onNewSupplier}
        />

        <SupplierHint raw={supplierRaw} pretty={supplierPretty} suggested={suggested} onNewSupplier={onNewSupplier} />
      </div>

      {warnings > 0 ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            {warnings} строк с предупреждениями. Проверьте даты и суммы в таблице ниже —
            при сомнении уберите галочку, и строка не попадёт в журнал.
          </span>
        </div>
      ) : null}
    </>
  );
}