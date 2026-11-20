import { Archive, Combine, Pencil, Trash2, TriangleAlert, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { SupplierSuggestion } from "@/domain/suppliers";
import type { SupplierRow } from "@/domain/suppliers";

export interface SupplierSuggestionsProps {
  suggestions: readonly SupplierSuggestion[];
  /** Открыть объединение: `a` станет «Старым», `b` — «Новым». */
  onMerge: (suggestion: SupplierSuggestion) => void;
}

/**
 * Подсказки «похоже, это один и тот же поставщик».
 *
 * Показываем причину совпадения («совпадают первые слова», «отличается только
 * окончание»): без неё человек не понимает, почему система предлагает слить
 * две разные, на его взгляд, строки.
 */
export function SupplierSuggestions({ suggestions, onMerge }: SupplierSuggestionsProps) {
  if (suggestions.length === 0) return null;

  return (
    <section aria-label="Возможно, дубли" className="space-y-2">
      <h2 className="flex items-center gap-2 px-1 text-sm font-semibold">
        <TriangleAlert className="size-4 text-expired" />
        Похоже, это один и тот же поставщик
      </h2>
      {suggestions.map((suggestion) => (
        <div
          key={`${suggestion.a.id}-${suggestion.b.id}`}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-expired/20 bg-expired/5 px-3 py-2.5 text-sm"
        >
          <span className="font-medium">{suggestion.a.name}</span>
          <span aria-hidden className="text-muted-foreground">+</span>
          <span className="font-medium">{suggestion.b.name}</span>
          <span className="text-xs text-muted-foreground">— {suggestion.reason}</span>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={() => onMerge(suggestion)}
          >
            Объединить
          </Button>
        </div>
      ))}
    </section>
  );
}

export interface SupplierCardsProps {
  rows: readonly SupplierRow[];
  onMerge: (id: string) => void;
  onEdit: (id: string) => void;
  onArchive: (row: SupplierRow) => void;
  onDelete: (id: string) => void;
}

/**
 * Активные поставщики: цветная точка, имя, два счётчика и четыре действия.
 *
 * «Архивировать» заблокирована, пока под поставщиком есть товары в наличии:
 * архив — это способ убрать пустую запись, а не спрятать товар. Об этом же
 * говорит всплывающая подсказка, чтобы кнопка не выглядела сломанной.
 */
export function SupplierCards({ rows, onMerge, onEdit, onArchive, onDelete }: SupplierCardsProps) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Поставщиков нет"
        description="Они появятся из накладных и первого импорта журнала."
      />
    );
  }

  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li
          key={row.supplier.id}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3 shadow-sm"
        >
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: row.supplier.color }}
          />
          <span className="min-w-0 flex-1 truncate font-medium" title={row.supplier.name}>
            {row.supplier.name}
          </span>

          <Badge variant="secondary">{row.inStock} в наличии</Badge>
          <Badge variant="outline">всего {row.total}</Badge>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onMerge(row.supplier.id)}
            aria-label={`Объединить ${row.supplier.name}`}
          >
            <Combine className="size-4" />
            Объединить
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(row.supplier.id)}
            title="Изменить название и цвет"
            aria-label={`Редактировать ${row.supplier.name}`}
          >
            <Pencil className="size-4" />
            <span className="sr-only">Редактировать</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onArchive(row)}
            disabled={row.inStock > 0}
            title={
              row.inStock > 0
                ? "У этого поставщика есть товары в наличии — доступно только объединение"
                : "Архивировать поставщика"
            }
            aria-label={`Архивировать ${row.supplier.name}`}
          >
            <Archive className="size-4" />
            <span className="sr-only">Архивировать</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(row.supplier.id)}
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            title="Удалить поставщика"
            aria-label={`Удалить ${row.supplier.name}`}
          >
            <Trash2 className="size-4" />
            <span className="sr-only">Удалить</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}

export interface SupplierArchiveProps {
  rows: readonly SupplierRow[];
}

/** Свёрнутый список архивных записей — только имя и число товаров. */
export function SupplierArchive({ rows }: SupplierArchiveProps) {
  if (rows.length === 0) return null;

  return (
    <section aria-label="Архив поставщиков" className="space-y-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">
        Архив ({rows.length})
      </h2>
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li
            key={row.supplier.id}
            className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-input bg-secondary/40 px-3 py-2 text-sm"
          >
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {row.supplier.name}
            </span>
            <span className="text-xs text-muted-foreground">
              товаров: {row.total}
            </span>
          </li>
        ))}
      </ul>
      <p className="px-1 text-xs text-muted-foreground">
        Архивные записи не появляются в фильтрах, но товары и история под ними сохранены.
      </p>
    </section>
  );
}