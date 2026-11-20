import { cn } from "@/lib/utils";
import type { ShelfStatus } from "@/db/types";

/**
 * Плитки архива: два итога без нажатия и два фильтра. Оформление одно,
 * поэтому режим задаётся только тем, нажимается плитка или нет.
 */

interface TileProps {
  label: string;
  value: number;
}

function Tile({ label, value }: TileProps) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5">
      <p className="font-mono text-2xl font-semibold leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-xs font-medium leading-tight">{label}</p>
    </div>
  );
}

/**
 * Плитка-фильтр: то же оформление, что у соседних итогов, но нажимается —
 * «Продано 16» так и просится под палец, чтобы посмотреть именно их.
 */
interface FilterTileProps {
  label: string;
  value: number;
  active: boolean;
  onClick: () => void;
}

function FilterTile({ label, value, active, onClick }: FilterTileProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      title={active ? "Показать все" : `Показать только: ${label}`}
      onClick={onClick}
      className={cn(
        "rounded-lg border bg-card px-3 py-2.5 text-left transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "border-foreground/40 bg-secondary/60 ring-1 ring-foreground/25" : "border-border",
      )}
    >
      <p className="font-mono text-2xl font-semibold leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-xs font-medium leading-tight">{label}</p>
    </button>
  );
}

export interface ArchiveTilesProps {
  total: number;
  inStock: number;
  sold: number;
  writtenOff: number;
  status: ShelfStatus | null;
  onToggle: (status: "sold" | "written_off") => void;
}

export function ArchiveTiles({ total, inStock, sold, writtenOff, status, onToggle }: ArchiveTilesProps) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      <Tile label="Всего позиций" value={total} />
      <Tile label="В наличии" value={inStock} />
      {/* «Продано» и «Списано» — кнопки: это готовые фильтры списка ниже. */}
      <FilterTile label="Продано" value={sold} active={status === "sold"} onClick={() => onToggle("sold")} />
      <FilterTile
        label="Списано"
        value={writtenOff}
        active={status === "written_off"}
        onClick={() => onToggle("written_off")}
      />
    </div>
  );
}