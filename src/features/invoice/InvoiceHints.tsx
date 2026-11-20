import { FileText } from "lucide-react";

import type { PickedFile } from "./invoice-file";

/**
 * Подсказки вместо пустого экрана: почему таблицу не нашли (когда файл уже
 * выбран) и что приложение сделает с накладной (когда файла ещё нет).
 */
export function InvoiceHints({
  file,
  busy,
  hasParsed,
}: {
  file: PickedFile | null;
  busy: boolean;
  hasParsed: boolean;
}) {
  const showNoTable = file !== null && !busy && !hasParsed;
  const showIntro = file === null;

  return (
    <>
      {showNoTable ? (
        <div className="rounded-xl border border-border bg-card/70 p-5">
          <p className="text-base font-semibold">Таблицу товаров не нашли</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Попробуйте файл, где есть колонки «Наименование» и «Кол-во» / «Цена» / «Сумма».
            Строки с ИНН, КПП и адресами намеренно игнорируются.
          </p>
        </div>
      ) : null}

      {showIntro ? (
        <div className="rounded-xl border border-border bg-card/70 p-5">
          <p className="text-base font-semibold">Что приложение сделает с накладной</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {[
              "Найдёт таблицу товаров ниже шапки с реквизитами",
              "Покажет все строки для проверки — ничего не запишется сразу",
              "Спросит поставщика и дату поступления: их выбирает человек",
              "Создаст позиции в журнале и перенесёт их на экран «Сроки»",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <FileText className="mt-0.5 size-4 shrink-0 text-accent" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}