import { AlertTriangle } from "lucide-react";

import type { InvoiceRow } from "@/domain/invoice";
import { formatRu } from "@/lib/dates";
import { cn } from "@/lib/utils";

import { cellText } from "./invoice-drafts";

/** Ключ строки в предпросмотре: её номер уникален только внутри одного листа. */
export function rowKey(row: InvoiceRow): string {
  return `${row.sheet}#${row.sourceRow}`;
}

/** Длинное имя обрезаем многоточием: в таблице и в подписи галочки место ограничено. */
export function shortName(name: string, limit = 40): string {
  return name.length > limit ? `${name.slice(0, limit - 1)}…` : name;
}

/** Подпись галочки одинакова и в таблице, и в карточке на телефоне. */
export function rowCheckboxLabel(row: InvoiceRow): string {
  return `Включить строку ${row.sheet} · ${row.sourceRow}: ${shortName(row.name, 25)}`;
}

/** «Годен до»: распознанная дата, иначе исходный текст — видно, что именно не разобралось. */
export function ExpiryValue({ row, limit = 14 }: { row: InvoiceRow; limit?: number }) {
  if (row.expiresAt) return <>{formatRu(row.expiresAt)}</>;
  if (row.rawExpires) {
    return (
      <span className="text-amber-700" title={row.rawExpires}>
        {shortName(row.rawExpires, limit)}
      </span>
    );
  }
  return <>—</>;
}

/** Строка таблицы на широком экране. */
export function PreviewRow({
  row,
  included,
  onToggle,
  showSheet,
}: {
  row: InvoiceRow;
  included: boolean;
  onToggle: () => void;
  showSheet: boolean;
}) {
  return (
    <tr className={cn(!included && "opacity-45", row.warning && "bg-amber-50")}>
      <td className="border-b border-border/60 px-2 py-2">
        <input
          type="checkbox"
          className="size-4 accent-[#1a1714]"
          aria-label={rowCheckboxLabel(row)}
          checked={included}
          onChange={onToggle}
        />
      </td>
      <td className="border-b border-border/60 px-2 py-2 text-muted-foreground">
        {showSheet ? `${row.sheet} · ${row.sourceRow}` : row.sourceRow}
      </td>
      <td className="border-b border-border/60 px-2 py-2 font-medium" title={row.name}>
        {shortName(row.name)}
      </td>
      <td className="border-b border-border/60 px-2 py-2 font-mono text-muted-foreground">{row.code || "—"}</td>
      <td className="border-b border-border/60 px-2 py-2 tabular-nums">{row.quantity || "—"}</td>
      <td className="border-b border-border/60 px-2 py-2">{row.unit || "—"}</td>
      <td className="border-b border-border/60 px-2 py-2 tabular-nums">{row.price || "—"}</td>
      <td className="border-b border-border/60 px-2 py-2 tabular-nums">{row.amount || "—"}</td>
      <td className="border-b border-border/60 px-2 py-2">
        <ExpiryValue row={row} />
      </td>
      <td className="border-b border-border/60 px-2 py-2">
        {row.warning ? (
          <span className="text-amber-700" title={row.warning}>
            <AlertTriangle className="size-3.5" />
          </span>
        ) : "—"}
      </td>
    </tr>
  );
}

/**
 * Карточка строки для телефона: в таблице галочка и «Годен до» оказывались на
 * противоположных концах горизонтальной прокрутки, и срок приходилось искать.
 */
export function PreviewCard({
  row,
  included,
  onToggle,
  showSheet,
}: {
  row: InvoiceRow;
  included: boolean;
  onToggle: () => void;
  showSheet: boolean;
}) {
  const cells: Array<[string, string]> = [
    ["Код", cellText(row.code) || "—"],
    ["Кол-во", cellText(row.quantity) || "—"],
    ["Ед.", cellText(row.unit) || "—"],
    ["Цена", cellText(row.price) || "—"],
    ["Сумма", cellText(row.amount) || "—"],
  ];

  return (
    <li className={cn("space-y-2 px-3 py-3", !included && "opacity-45", row.warning && "bg-amber-50")}>
      <div className="flex items-start gap-2.5">
        <input
          type="checkbox"
          className="mt-0.5 size-5 accent-[#1a1714]"
          aria-label={rowCheckboxLabel(row)}
          checked={included}
          onChange={onToggle}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium break-words">{row.name}</p>
          <p className="text-[11px] text-muted-foreground">
            {showSheet ? `${row.sheet} · ` : ""}строка {row.sourceRow}
          </p>
        </div>
        {/* Срок держим рядом с галочкой — это главное, что проверяют на складе. */}
        <div className="shrink-0 text-right">
          <p className="text-[11px] text-muted-foreground">Годен до</p>
          <p className="text-sm font-semibold">
            <ExpiryValue row={row} limit={18} />
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-x-3 gap-y-1 text-xs">
        {cells.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {row.warning ? (
        <p className="flex items-start gap-1.5 text-[11px] text-amber-700">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          {row.warning}
        </p>
      ) : null}
    </li>
  );
}