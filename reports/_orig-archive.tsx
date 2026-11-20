import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { PackageSearch, RotateCcw, Printer } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toast";
import { db } from "@/db/db";
import { returnToStock } from "@/db/repo";
import { isWrittenOff, STATUS_LABEL, type ShelfItem, type ShelfStatus } from "@/db/types";
import {
  ALL_SUPPLIERS,
  EMPTY_FILTER,
  filterItems,
  supplierOptions,
  type ShelfFilter,
} from "@/domain/filter";
import { summarize } from "@/domain/groups";
import { receivedShort } from "@/domain/received";
import { formatRu } from "@/lib/dates";
import { cn, errorText } from "@/lib/utils";
import { FilterBar } from "@/features/shelf/FilterBar";
import { useShelfItems, useToday } from "@/features/shelf/useShelf";
import { printWriteOffAct } from "@/features/print/print";

/**
 * В«РђСЂС…РёРІ / РІС‹Р±С‹РІС€РёРµВ» вЂ” СЌС‚Рѕ РєРѕР»РѕРЅРєР° G В«Р’С‹Р±С‹Р»В» РёР· Р¶СѓСЂРЅР°Р»Р°, С‚РѕР»СЊРєРѕ РѕС‚РґРµР»СЊРЅС‹Рј
 * СЌРєСЂР°РЅРѕРј. Р’ Excel СЃС‚СЂРѕРєР° СЃРѕ Р·РЅР°С‡РµРЅРёРµРј В«РїСЂРѕРґР°РЅВ» РѕСЃС‚Р°РІР°Р»Р°СЃСЊ РІ С‚Р°Р±Р»РёС†Рµ Рё
 * РїРѕРїР°РґР°Р»Р° РІ РёС‚РѕРіРё `РћР±РЅРѕРІРёС‚СЊР–СѓСЂРЅР°Р»`; Р·РґРµСЃСЊ РѕРЅР° СѓС…РѕРґРёС‚ РёР· В«РЎСЂРѕРєРѕРІВ», РЅРѕ
 * РЅРёРєСѓРґР° РЅРµ СѓРґР°Р»СЏРµС‚СЃСЏ: РїРѕР·РёС†РёСЋ РјРѕР¶РЅРѕ РІРµСЂРЅСѓС‚СЊ РІ РЅР°Р»РёС‡РёРµ.
 *
 * РџРѕРёСЃРє Рё С„РёР»СЊС‚СЂ РїРѕ РїРѕСЃС‚Р°РІС‰РёРєСѓ вЂ” С‚РѕС‚ Р¶Рµ `FilterBar`, С‡С‚Рѕ РЅР° В«РЎСЂРѕРєР°С…В» Рё
 * В«РўРѕРІР°СЂР°С…В»: РІ Р°СЂС…РёРІРµ СЃРѕС‚РЅРё СЃС‚СЂРѕРє, Рё В«Р’РµСЂРЅСѓС‚СЊВ» РёСЃРєР°Р»Рё РїРµСЂРµР±РѕСЂРѕРј РіР»Р°Р·Р°РјРё.
 */
export default function ArchivePage() {
  const items = useShelfItems();
  const on = useToday();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [status, setStatus] = useState<ShelfStatus | null>(null);
  const [filter, setFilter] = useState<ShelfFilter>(EMPTY_FILTER);

  const all = items ?? [];
  const directory = useLiveQuery(() => db.suppliers.toArray(), [], []);
  const summary = summarize(all, on);

  const written = useMemo(
    () =>
      all
        .filter(isWrittenOff)
        .sort((a, b) => (b.soldAt ?? b.writtenOffAt ?? "").localeCompare(a.soldAt ?? a.writtenOffAt ?? "")),
    [all],
  );

  const sold = written.filter((item) => item.status === "sold").length;
  const writtenOff = written.filter((item) => item.status === "written_off").length;

  const byStatus = status ? written.filter((item) => item.status === status) : written;
  const visible = filterItems(byStatus, filter, directory);
  const suppliers = supplierOptions(written, directory);

  const handleRestore = async (item: ShelfItem) => {
    setBusyId(item.id);
    try {
      await returnToStock(item.id);
      toast(`В«${item.name.slice(0, 30)}В» СЃРЅРѕРІР° РІ РЅР°Р»РёС‡РёРё`, "success");
    } catch (error) {
      // Р Р°РЅСЊС€Рµ РѕС‚РєР°Р· Р·Р°РїРёСЃРё С‚РѕРЅСѓР» РІ РєРѕРЅСЃРѕР»Рё: РїРѕР·РёС†РёСЏ РїСЂРѕСЃС‚Рѕ РѕСЃС‚Р°РІР°Р»Р°СЃСЊ РІ Р°СЂС…РёРІРµ,
      // Рё РєРЅРѕРїРєСѓ В«Р’РµСЂРЅСѓС‚СЊВ» РЅР°Р¶РёРјР°Р»Рё РµС‰С‘ СЂР°Р·.
      toast(`РќРµ СѓРґР°Р»РѕСЃСЊ РІРµСЂРЅСѓС‚СЊ В«${item.name.slice(0, 30)}В»: ${errorText(error)}`, "danger");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="РџСЂРѕРґР°РЅРЅС‹Рµ Рё СЃРїРёСЃР°РЅРЅС‹Рµ"
        title="РђСЂС…РёРІ / РІС‹Р±С‹РІС€РёРµ"
        action={<Badge variant="secondary">{summary.writtenOff}</Badge>}
      />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Tile label="Р’СЃРµРіРѕ РїРѕР·РёС†РёР№" value={summary.total} />
        <Tile label="Р’ РЅР°Р»РёС‡РёРё" value={summary.total - summary.writtenOff} />
        {/* В«РџСЂРѕРґР°РЅРѕВ» Рё В«РЎРїРёСЃР°РЅРѕВ» вЂ” РєРЅРѕРїРєРё: СЌС‚Рѕ РіРѕС‚РѕРІС‹Рµ С„РёР»СЊС‚СЂС‹ СЃРїРёСЃРєР° РЅРёР¶Рµ. */}
        <FilterTile
          label="РџСЂРѕРґР°РЅРѕ"
          value={sold}
          active={status === "sold"}
          onClick={() => setStatus((current) => (current === "sold" ? null : "sold"))}
        />
        <FilterTile
          label="РЎРїРёСЃР°РЅРѕ"
          value={writtenOff}
          active={status === "written_off"}
          onClick={() => setStatus((current) => (current === "written_off" ? null : "written_off"))}
        />
      </div>

      <p className="rounded-lg border border-border bg-card px-3 py-2.5 text-xs text-muted-foreground">
        РС‚РѕРіРё РїРµСЂРµСЃС‡РёС‚С‹РІР°СЋС‚СЃСЏ СЃСЂР°Р·Сѓ вЂ” СЌС‚Рѕ СЂР°Р±РѕС‚Р° РјР°РєСЂРѕСЃР° В«РћР±РЅРѕРІРёС‚СЊР–СѓСЂРЅР°Р»В», РєРѕС‚РѕСЂС‹Р№ РІ Excel РЅР°РґРѕ
        Р±С‹Р»Рѕ Р·Р°РїСѓСЃРєР°С‚СЊ РєРЅРѕРїРєРѕР№.
      </p>

      {writtenOff > 0 ? (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => printWriteOffAct(written)}
        >
          <Printer className="size-4" />
          РђРєС‚ СЃРїРёСЃР°РЅРёСЏ ({writtenOff})
        </Button>
      ) : null}

      {items === undefined ? (
        <div className="space-y-2" aria-busy>
          {[0, 1].map((row) => (
            <div key={row} className="h-20 animate-pulse rounded-lg bg-secondary/70" />
          ))}
        </div>
      ) : written.length === 0 ? (
        <EmptyState
          icon={RotateCcw}
          title="Р’С‹Р±С‹РІС€РёС… РїРѕРєР° РЅРµС‚"
          description="РЎСЋРґР° РїРѕРїР°РґСѓС‚ РїРѕР·РёС†РёРё РїРѕСЃР»Рµ РєРЅРѕРїРєРё В«РџСЂРѕРґР°РЅРѕВ» РёР»Рё В«РЎРїРёСЃР°С‚СЊВ». РР· Excel СѓР¶Рµ РїРµСЂРµРЅРµСЃРµРЅРѕ 16 РїСЂРѕРґР°РЅРЅС‹С… СЃС‚СЂРѕРє."
        />
      ) : (
        <>
          <FilterBar
            filter={filter}
            onChange={setFilter}
            suppliers={suppliers}
            resultCount={visible.length}
            totalCount={byStatus.length}
          />

          {visible.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="РќРёС‡РµРіРѕ РЅРµ РЅР°С€Р»РѕСЃСЊ"
              description="РџРѕРїСЂРѕР±СѓР№С‚Рµ РёР·РјРµРЅРёС‚СЊ Р·Р°РїСЂРѕСЃ РёР»Рё РІС‹Р±СЂР°С‚СЊ РґСЂСѓРіРѕРіРѕ РїРѕСЃС‚Р°РІС‰РёРєР°."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setFilter({ query: "", supplier: ALL_SUPPLIERS });
                    setStatus(null);
                  }}
                >
                  РЎР±СЂРѕСЃРёС‚СЊ С„РёР»СЊС‚СЂ
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2">
              {visible.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug">{item.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.supplier} В· РіРѕРґРµРЅ РґРѕ {formatRu(item.expiresAt)} В·{" "}
                      {receivedShort(item.receivedAt)}
                      {item.status === "sold" && item.soldAt
                        ? ` В· РїСЂРѕРґР°РЅ ${formatRu(dayOf(item.soldAt))}`
                        : ""}
                      {item.status === "written_off" && item.writtenOffAt
                        ? ` В· СЃРїРёСЃР°РЅ ${formatRu(dayOf(item.writtenOffAt))}`
                        : ""}
                    </p>
                  </div>

                  <Badge variant={item.status === "sold" ? "secondary" : "outline"}>
                    {STATUS_LABEL[item.status]}
                  </Badge>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-11 shrink-0"
                    disabled={busyId === item.id}
                    aria-label={`Р’РµСЂРЅСѓС‚СЊ РІ РЅР°Р»РёС‡РёРµ: ${item.name}`}
                    onClick={() => handleRestore(item)}
                  >
                    <RotateCcw className="size-3.5" />
                    Р’РµСЂРЅСѓС‚СЊ
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5">
      <p className="font-mono text-2xl font-semibold leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-xs font-medium leading-tight">{label}</p>
    </div>
  );
}

/**
 * РџР»РёС‚РєР°-С„РёР»СЊС‚СЂ: С‚Рѕ Р¶Рµ РѕС„РѕСЂРјР»РµРЅРёРµ, С‡С‚Рѕ Сѓ СЃРѕСЃРµРґРЅРёС… РёС‚РѕРіРѕРІ, РЅРѕ РЅР°Р¶РёРјР°РµС‚СЃСЏ вЂ”
 * В«РџСЂРѕРґР°РЅРѕ 16В» С‚Р°Рє Рё РїСЂРѕСЃРёС‚СЃСЏ РїРѕРґ РїР°Р»РµС†, С‡С‚РѕР±С‹ РїРѕСЃРјРѕС‚СЂРµС‚СЊ РёРјРµРЅРЅРѕ РёС….
 */
function FilterTile({
  label,
  value,
  active,
  onClick,
}: {
  label: string;
  value: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      title={active ? "РџРѕРєР°Р·Р°С‚СЊ РІСЃРµ" : `РџРѕРєР°Р·Р°С‚СЊ С‚РѕР»СЊРєРѕ: ${label}`}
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

/**
 * РќРѕРІС‹Рµ Р·Р°РїРёСЃРё С…СЂР°РЅСЏС‚ РґР°С‚Сѓ РїСЂРѕРґР°Р¶Рё РєР°Р»РµРЅРґР°СЂРЅС‹Рј РґРЅС‘Рј (YYYY-MM-DD), РЅРѕ Сѓ СЃС‚СЂРѕРє,
 * РѕС‚РјРµС‡РµРЅРЅС‹С… РґРѕ СЌС‚РѕР№ РїСЂР°РІРєРё, С‚Р°Рј РїРѕР»РЅС‹Р№ ISO-С‚Р°Р№РјС€С‚Р°РјРї вЂ” Рё `formatRu` РµРіРѕ РЅРµ
 * СЂР°Р·Р±РµСЂС‘С‚. Р”Р»СЏ РїРѕРєР°Р·Р° РІ РѕР±РѕРёС… СЃР»СѓС‡Р°СЏС… РґРѕСЃС‚Р°С‚РѕС‡РЅРѕ РїРµСЂРІС‹С… РґРµСЃСЏС‚Рё Р·РЅР°РєРѕРІ.
 */
function dayOf(value: string): string {
  return value.slice(0, 10);
}

