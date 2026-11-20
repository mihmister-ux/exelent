import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Info, PackageSearch, CalendarClock, Printer } from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrustLine } from "@/components/ui/TrustLine";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import type { ShelfItem } from "@/db/types";
import { db } from "@/db/db";
import { activeSuppliers, supplierShortFrom } from "@/domain/suppliers";
import { ALL_SUPPLIERS, EMPTY_FILTER, filterItems, supplierOptions, type ShelfFilter } from "@/domain/filter";
import { activeItems, GROUP_META, groupItems, summarize } from "@/domain/groups";
import { EXPIRY_STYLE, expiryKind, type ExpiryKind } from "@/domain/expiry";
import { formatRuLong } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { EditItemDialog } from "@/features/shelf/EditItemDialog";
import { ItemCard } from "@/features/shelf/ItemCard";
import { StatsStrip } from "@/features/shelf/StatsStrip";
import { SupplierTabs, type SupplierTab } from "@/features/shelf/SupplierTabs";
import { FilterBar } from "@/features/shelf/FilterBar";
import { useShelfItems, useToday } from "@/features/shelf/useShelf";
import { WeekDigest } from "@/features/shelf/WeekDigest";
import { notifyWeekExpiry } from "@/features/shelf/reminder";
import { printExpiredList } from "@/features/print/print";

/**
 * Р“Р»Р°РІРЅС‹Р№ СЌРєСЂР°РЅ. Р“СЂСѓРїРїС‹ РїРѕ РѕРїР°СЃРЅРѕСЃС‚Рё (РўР—, Рї. 1):
 * РџСЂРѕСЃСЂРѕС‡РµРЅРѕ в†’ РСЃС‚РµРєР°РµС‚ в‰¤30 РґРЅРµР№ в†’ 31вЂ“60 РґРЅРµР№ в†’ Р’СЃС‘ РѕСЃС‚Р°Р»СЊРЅРѕРµ в†’ Р‘РµР· СЃСЂРѕРєР°.
 *
 * РџСЂРѕСЃСЂРѕС‡РµРЅРЅС‹Рµ РѕСЃС‚Р°СЋС‚СЃСЏ РЅР° РјРµСЃС‚Рµ, РєР°Рє СЃС‚СЂРѕРєРё Р¶СѓСЂРЅР°Р»Р° РІ Excel: РѕРЅРё РЅРµ
 * В«РїРµСЂРµРµР·Р¶Р°СЋС‚В» СЃР°РјРё, РїРѕРєР° С‡РµР»РѕРІРµРє РЅРµ РЅР°Р¶РјС‘С‚ В«РЎРїРёСЃР°С‚СЊВ» РёР»Рё В«РџСЂРѕРґР°РЅРѕВ».
 */
export default function ShelfPage() {
  const items = useShelfItems();
  const on = useToday();
  const [filter, setFilter] = useState<ShelfFilter>(EMPTY_FILTER);
  const [statFilter, setStatFilter] = useState<ExpiryKind | null>(null);
  const [editing, setEditing] = useState<ShelfItem | null>(null);

  const all = items ?? [];
  const directory = useLiveQuery(() => db.suppliers.toArray(), [], []);
  const active = activeItems(all);
  const filtered = filterItems(active, filter, directory);

  /**
   * Р’С‚РѕСЂР°СЏ СЃС‚СѓРїРµРЅСЊ С„РёР»СЊС‚СЂР° вЂ” РЅР°Р¶Р°С‚Р°СЏ РїР»РёС‚РєР°-РёС‚РѕРі. РС‚РѕРіРё РґР»СЏ РїР»РёС‚РѕРє СЃС‡РёС‚Р°РµРј РїРѕ
   * РїРѕР·РёС†РёСЏРј РІ РЅР°Р»РёС‡РёРё: В«РџСЂРѕСЃСЂРѕС‡РµРЅРѕ 1В» РїРѕ РІСЃРµРјСѓ Р¶СѓСЂРЅР°Р»Сѓ РІРєР»СЋС‡Р°Р»Рѕ РІС‹Р±С‹РІС€СѓСЋ
   * СЃС‚СЂРѕРєСѓ, РїРѕРґ РїР»РёС‚РєРѕР№ РЅРµ Р±С‹Р»Рѕ РЅРё РѕРґРЅРѕР№ СЃС‚СЂРѕРєРё, Рё РЅР°Р¶Р°С‚РёРµ РґР°РІР°Р»Рѕ РїСѓСЃС‚РѕР№ СЌРєСЂР°РЅ.
   */
  const visible = statFilter
    ? filtered.filter((item) => expiryKind(item.expiresAt, on) === statFilter)
    : filtered;
  const groups = groupItems(visible, on);
  // РџРѕРєР°Р·С‹РІР°РµРј С‚РѕР»СЊРєРѕ РІС‹Р±СЂР°РЅРЅСѓСЋ РіСЂСѓРїРїСѓ: РѕСЃС‚Р°Р»СЊРЅС‹Рµ РїРѕСЃР»Рµ С„РёР»СЊС‚СЂР° РїСѓСЃС‚С‹Рµ.
  const visibleGroups = statFilter ? groups.filter((group) => group.meta.id === statFilter) : groups;
  const summary = summarize(all, on);
  const onScreen = summarize(active, on);

  // РЈС‚СЂРµРЅРЅСЏСЏ СЃРІРѕРґРєР° РІ СѓРІРµРґРѕРјР»РµРЅРёРµ вЂ” РѕРґРёРЅ СЂР°Р· РІ РґРµРЅСЊ, РµСЃР»Рё С‡РµР»РѕРІРµРє СЂР°Р·СЂРµС€РёР».
  // РџР»Р°С€РєР° РЅРёР¶Рµ РїРѕРєР°Р·С‹РІР°РµС‚СЃСЏ РІСЃРµРіРґР°, РїРѕСЌС‚РѕРјСѓ РЅР°РїРѕРјРёРЅР°РЅРёРµ РЅРµ РѕР±СЏР·Р°С‚РµР»СЊРЅРѕ.
  useEffect(() => {
    if (items === undefined) return;
    notifyWeekExpiry(items, on);
  }, [items, on]);
  const suppliers = supplierOptions(all, directory);
  const directorySuppliers = activeSuppliers(directory);

  /**
   * Р’РєР»Р°РґРєРё: В«Р’СЃРµВ» + РїРѕ РѕРґРЅРѕР№ РЅР° РїРѕСЃС‚Р°РІС‰РёРєР°. РЎС‡С‘С‚С‡РёРє вЂ” РїРѕР·РёС†РёРё РІ РЅР°Р»РёС‡РёРё,
   * РєСЂР°СЃРЅС‹Р№ СЃС‡С‘С‚С‡РёРє вЂ” СЃРєРѕР»СЊРєРѕ РёР· РЅРёС… РїСЂРѕСЃСЂРѕС‡РµРЅРѕ (РўР—, Рї. 3).
   */
  const tabs = useMemo<SupplierTab[]>(() => {
    const groups = groupItems(active, on);
    const expiredBySupplier = new Map<string, number>();

    for (const entry of groups.find((group) => group.meta.id === "expired")?.entries ?? []) {
      const key = entry.item.supplier;
      expiredBySupplier.set(key, (expiredBySupplier.get(key) ?? 0) + 1);
    }

    const counts = new Map<string, number>();
    for (const item of active) counts.set(item.supplier, (counts.get(item.supplier) ?? 0) + 1);

    return [
      { value: ALL_SUPPLIERS, label: "Р’СЃРµ", count: active.length, expired: onScreen.expired },
      ...directorySuppliers.map((supplier) => ({
        value: supplier.name,
        label: supplierShortFrom(directory, supplier.name),
        count: counts.get(supplier.name) ?? 0,
        expired: expiredBySupplier.get(supplier.name) ?? 0,
      })),
    ];
  }, [active, directory, directorySuppliers, on, onScreen.expired, suppliers]);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={`РЎРµРіРѕРґРЅСЏ В· ${formatRuLong(on)}`}
        title="РЎСЂРѕРєРё"
        action={<Badge variant="secondary">{summary.total} РїРѕР·РёС†РёР№</Badge>}
      />

      <TrustLine count={summary.total} />

      <WeekDigest items={active} on={on} />

      {items === undefined ? (
        <div className="space-y-2" aria-busy>
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-28 animate-pulse rounded-lg bg-secondary/70" />
          ))}
        </div>
      ) : all.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Р–СѓСЂРЅР°Р» РїСѓСЃС‚"
          description="РРјРїРѕСЂС‚ РёР· Excel РІС‹РїРѕР»РЅСЏРµС‚СЃСЏ РїСЂРё РїРµСЂРІРѕРј Р·Р°РїСѓСЃРєРµ. Р•СЃР»Рё СЃС‚СЂРѕРє РЅРµС‚ вЂ” РґРѕР±Р°РІСЊС‚Рµ С‚РѕРІР°СЂ РІСЂСѓС‡РЅСѓСЋ."
          action={
            <Link
              to="/add"
              className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              Р”РѕР±Р°РІРёС‚СЊ С‚РѕРІР°СЂ
            </Link>
          }
        />
      ) : (
        <>
          <StatsStrip
            tiles={[
              { id: "expired", label: "РџСЂРѕСЃСЂРѕС‡РµРЅРѕ", value: onScreen.expired, tone: "expired", hint: "СЃРЅСЏС‚СЊ СЃ РїРѕР»РєРё" },
              { id: "soon", label: "РСЃС‚РµРєР°РµС‚ в‰¤30 РґРЅРµР№", value: onScreen.soon, tone: "soon", hint: "СѓСЃРїРµС‚СЊ РїСЂРѕРґР°С‚СЊ" },
              { id: "warning", label: "31вЂ“60 РґРЅРµР№", value: onScreen.warning, tone: "warning", hint: "РїРѕРґ РєРѕРЅС‚СЂРѕР»РµРј" },
              { id: "no_date", label: "Р‘РµР· СЃСЂРѕРєР°", value: onScreen.noDate, tone: "no_date", hint: "РЅСѓР¶РЅР° РґР°С‚Р°" },
            ]}
            active={statFilter}
            onSelect={(id) => setStatFilter((current) => (current === id ? null : (id as ExpiryKind)))}
          />

          <SupplierTabs
            tabs={tabs}
            active={filter.supplier}
            onChange={(supplier) => setFilter((current) => ({ ...current, supplier }))}
          />

          <FilterBar
            filter={filter}
            onChange={setFilter}
            suppliers={suppliers}
            resultCount={visible.length}
            totalCount={active.length}
          />

          {statFilter ? (
            <p className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs">
              <span>
                РџРѕРєР°Р·Р°РЅРѕ С‚РѕР»СЊРєРѕ В«{GROUP_META[statFilter].title}В» вЂ” {visible.length} РїРѕР·.
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto"
                onClick={() => setStatFilter(null)}
              >
                РџРѕРєР°Р·Р°С‚СЊ РІСЃРµ
              </Button>
            </p>
          ) : null}

          {onScreen.expired > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex min-w-[15rem] flex-1 items-start gap-2 rounded-lg border border-expired/20 bg-expired/5 px-3 py-2.5 text-xs text-foreground">
                <Info className="mt-0.5 size-4 shrink-0 text-expired" />
                <span>
                  РџСЂРѕСЃСЂРѕС‡РµРЅРЅС‹Рµ РѕСЃС‚Р°СЋС‚СЃСЏ РІ СЃРїРёСЃРєРµ, РїРѕРєР° РёС… РЅРµ СЃРїРёС€СѓС‚ РёР»Рё РЅРµ РїСЂРѕРґР°РґСѓС‚ вЂ” РєР°Рє СЃС‚СЂРѕРєР°
                  Р¶СѓСЂРЅР°Р»Р° РІ Excel. В«РЎРїРёСЃР°С‚СЊВ» РїРµСЂРµРІРѕРґРёС‚ РїРѕР·РёС†РёСЋ РІ В«РђСЂС…РёРІ / РІС‹Р±С‹РІС€РёРµВ».
                </span>
              </p>
              <Button variant="outline" size="sm" onClick={() => printExpiredList(all, on)}>
                <Printer className="size-4" />
                РџРµС‡Р°С‚СЊ РїСЂРѕСЃСЂРѕС‡РµРЅРЅРѕРіРѕ
              </Button>
            </div>
          ) : null}

          {visible.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="РќРёС‡РµРіРѕ РЅРµ РЅР°С€Р»РѕСЃСЊ"
              description={
                statFilter
                  ? "Р’ СЌС‚РѕР№ РіСЂСѓРїРїРµ СЃРµР№С‡Р°СЃ РЅРµС‚ РїРѕР·РёС†РёР№."
                  : "РџРѕРїСЂРѕР±СѓР№С‚Рµ РёР·РјРµРЅРёС‚СЊ Р·Р°РїСЂРѕСЃ РёР»Рё РІС‹Р±СЂР°С‚СЊ РґСЂСѓРіРѕРіРѕ РїРѕСЃС‚Р°РІС‰РёРєР°."
              }
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setFilter({ query: "", supplier: ALL_SUPPLIERS });
                    setStatFilter(null);
                  }}
                >
                  РЎР±СЂРѕСЃРёС‚СЊ С„РёР»СЊС‚СЂ
                </Button>
              }
            />
          ) : (
            <div className="space-y-5">
              {visibleGroups.map((group) => (
                <section key={group.meta.id} aria-label={group.meta.title} className="space-y-2">
                  <header className="sticky top-[3.9rem] z-20 flex items-center gap-2 rounded-xl border border-border/60 bg-background/90 px-3 py-2 backdrop-blur-xl md:top-[4.6rem]">
                    <span
                      aria-hidden
                      className={cn("size-2.5 shrink-0 rounded-full", EXPIRY_STYLE[group.meta.id].dotClass)}
                    />
                    <h2 className="text-base font-semibold tracking-tight">{group.meta.title}</h2>
                    <Badge variant="secondary">{group.entries.length}</Badge>
                    <span className="ml-auto hidden text-xs text-muted-foreground sm:block">
                      {group.meta.hint}
                    </span>
                  </header>

                  {group.entries.length === 0 ? (
                    <p className="px-1 text-xs text-muted-foreground">РЅРµС‚ РїРѕР·РёС†РёР№</p>
                  ) : (
                    <div className="space-y-2">
                      {group.entries.map(({ item, expiry }) => (
                        <ItemCard key={item.id} item={item} expiry={expiry} onEdit={setEditing} />
                      ))}
                    </div>
                  )}
                </section>
              ))}

              {summary.writtenOff > 0 ? (
                <p className="px-1 text-xs text-muted-foreground">
                  Р•С‰С‘ {summary.writtenOff} РїРѕР·РёС†РёР№ РІ Р°СЂС…РёРІРµ вЂ” РїСЂРѕРґР°РЅРЅС‹Рµ Рё СЃРїРёСЃР°РЅРЅС‹Рµ.{" "}
                  <Link to="/archive" className="underline">
                    РћС‚РєСЂС‹С‚СЊ Р°СЂС…РёРІ
                  </Link>
                </p>
              ) : null}
            </div>
          )}
        </>
      )}

      <EditItemDialog item={editing} suppliers={suppliers} onClose={() => setEditing(null)} />
    </div>
  );
}

