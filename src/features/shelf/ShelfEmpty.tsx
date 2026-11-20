import { CalendarClock, PackageSearch } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { ExpiryKind } from "@/domain/expiry";

/** Журнал пуст: предлагаем добавить товар вручную (импорт уже прошёл при запуске). */
export function JournalEmpty() {
  return (
    <EmptyState
      icon={CalendarClock}
      title="Журнал пуст"
      description="Импорт из Excel выполняется при первом запуске. Если строк нет — добавьте товар вручную."
      action={
        <Link
          to="/add"
          className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Добавить товар
        </Link>
      }
    />
  );
}

export interface NothingFoundProps {
  /** Плитка-итог: для неё своя причина пустоты. */
  statFilter: ExpiryKind | null;
  onReset: () => void;
}

/** Фильтр ничего не нашёл: причина зависит от того, чем фильтровали. */
export function NothingFound({ statFilter, onReset }: NothingFoundProps) {
  return (
    <EmptyState
      icon={PackageSearch}
      title="Ничего не нашлось"
      description={
        statFilter
          ? "В этой группе сейчас нет позиций."
          : "Попробуйте изменить запрос или выбрать другого поставщика."
      }
      action={
        <Button variant="outline" onClick={onReset}>
          Сбросить фильтр
        </Button>
      }
    />
  );
}