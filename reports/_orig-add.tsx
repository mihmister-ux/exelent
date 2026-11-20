import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarPlus, Save, ScanLine } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { db } from "@/db/db";
import { addItem } from "@/db/repo";
import { describeChestnyZnak, parseChestnyZnak } from "@/domain/chestny-znak";
import { EXPIRY_STYLE, expiryInfo } from "@/domain/expiry";
import { supplierOptions } from "@/domain/filter";
import { formatRu, toISODate } from "@/lib/dates";
import { useHandleDetected } from "@/lib/useHandleDetected";
import { cn } from "@/lib/utils";
import { DataMatrixScanner } from "@/features/scan/DataMatrixScanner";
import { SupplierField } from "@/features/shelf/SupplierField";
import { useShelfItems, useToday } from "@/features/shelf/useShelf";

/**
 * В«Р”РѕР±Р°РІРёС‚СЊ С‚РѕРІР°СЂВ» вЂ” С‡РµС‚С‹СЂРµ РїРѕР»СЏ РІРјРµСЃС‚Рѕ РґРµРІСЏС‚Рё РєРѕР»РѕРЅРѕРє.
 * Р”Р°С‚Р° РїРѕСЃС‚СѓРїР»РµРЅРёСЏ РїРѕРґСЃС‚Р°РІР»СЏРµС‚СЃСЏ СЃРµРіРѕРґРЅСЏС€РЅРµР№, РєР°Рє Рё РїСЂРѕСЃРёР»Рё РІ РўР—.
 */
export default function AddItemPage() {
  const items = useShelfItems();
  const on = useToday();
  const navigate = useNavigate();

  const directory = useLiveQuery(() => db.suppliers.toArray(), [], []);
  // Р’С‹Р±РѕСЂ РїРѕСЃС‚Р°РІС‰РёРєР° вЂ” РёР· СЃРїСЂР°РІРѕС‡РЅРёРєР°: В«СЃС‹СЂС‹РµВ» РЅР°РїРёСЃР°РЅРёСЏ РёР· РЅР°РєР»Р°РґРЅС‹С… РІ СЃРїРёСЃРєРµ
  // РЅРµ РЅСѓР¶РЅС‹, СЌС‚Рѕ СЂР°Р±РѕС‚Р° РґРёР°Р»РѕРіР° РѕР±СЉРµРґРёРЅРµРЅРёСЏ, Р° РЅРµ РїРѕР»СЏ РІРІРѕРґР°.
  const suppliers = supplierOptions(items ?? [], directory);
  const [name, setName] = useState("");
  const [supplier, setSupplier] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [receivedAt, setReceivedAt] = useState(toISODate(on));
  const [marked, setMarked] = useState(false);
  const [markCode, setMarkCode] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // РЎС‚Р°С‚СѓСЃ СЃС‡РёС‚Р°РµС‚СЃСЏ РЅР° Р»РµС‚Сѓ вЂ” С‚Рѕ Р¶Рµ, С‡С‚Рѕ РїРѕРєР°Р·С‹РІР°Р»Р° РєРѕР»РѕРЅРєР° F Рё РїРѕРґСЃРІРµС‚РєР°.
  const preview = expiryInfo(expiresAt || null, on);
  const previewStyle = EXPIRY_STYLE[preview.kind];
  const parsedMark = markCode ? parseChestnyZnak(markCode) : null;

  const handleDetected = useHandleDetected(setMarkCode, setMarked);

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast("Р’РїРёС€РёС‚Рµ РЅР°РёРјРµРЅРѕРІР°РЅРёРµ С‚РѕРІР°СЂР°", "danger");
      return;
    }
    if (!supplier.trim()) {
      toast("Р’С‹Р±РµСЂРёС‚Рµ РїРѕСЃС‚Р°РІС‰РёРєР°", "danger");
      return;
    }

    setSaving(true);
    try {
      const id = await addItem({
        name: name.trim(),
        supplier: supplier.trim(),
        expiresAt: expiresAt || null,
        receivedAt: receivedAt || null,
        marked,
        note: markCode ? `Р§Р—: ${markCode}` : null,
        status: "in_stock",
        source: "manual",
      });
      if (id === null) {
        toast("РўР°РєР°СЏ РїРѕР·РёС†РёСЏ СѓР¶Рµ РµСЃС‚СЊ РІ РЅР°Р»РёС‡РёРё вЂ” РґРѕР±Р°РІСЊС‚Рµ РЅРѕРІС‹Р№ СЃСЂРѕРє, РµСЃР»Рё СЌС‚Рѕ РґСЂСѓРіР°СЏ РїР°СЂС‚РёСЏ", "danger");
        return;
      }
      toast(`В«${name.trim().slice(0, 30)}В» РґРѕР±Р°РІР»РµРЅ`, "success");
      navigate("/");
    } catch (error) {
      toast(`РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕС…СЂР°РЅРёС‚СЊ: ${String(error)}`, "danger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="РќРѕРІР°СЏ РїРѕР·РёС†РёСЏ" title="Р”РѕР±Р°РІРёС‚СЊ С‚РѕРІР°СЂ" />

      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm">
        <Field label="РќР°РёРјРµРЅРѕРІР°РЅРёРµ С‚РѕРІР°СЂР°" hint="РљР°Рє РЅР°РїРёСЃР°РЅРѕ РЅР° СѓРїР°РєРѕРІРєРµ вЂ” РїРѕ СЌС‚РѕРјСѓ РїРѕР»СЋ РёС‰РµРј РїРѕС‚РѕРј.">
          <Input
            value={name}
            autoFocus
            placeholder="РќР°РїСЂРёРјРµСЂ: РљРѕРЅС„РµС‚С‹ С€РѕРєРѕР»Р°РґРЅС‹Рµ, 140 Рі"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>

        <SupplierField value={supplier} onChange={setSupplier} options={suppliers} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Р“РѕРґРµРЅ РґРѕ" hint="РљР»СЋС‡РµРІРѕРµ РїРѕР»Рµ: РёР· РЅРµРіРѕ СЃС‡РёС‚Р°СЋС‚СЃСЏ РІСЃРµ СЃС‚Р°С‚СѓСЃС‹.">
            <Input type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />
          </Field>

          <Field label="Р”Р°С‚Р° РїРѕСЃС‚СѓРїР»РµРЅРёСЏ" hint="РџРѕ СѓРјРѕР»С‡Р°РЅРёСЋ СЃРµРіРѕРґРЅСЏ вЂ” РјРѕР¶РЅРѕ РїРѕРїСЂР°РІРёС‚СЊ.">
            <Input
              type="date"
              value={receivedAt}
              onChange={(event) => setReceivedAt(event.target.value)}
            />
          </Field>
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-3 rounded-xl border border-input bg-background/60 px-3 py-3">
            <input
              type="checkbox"
              className="size-5 accent-[#1a1714]"
              checked={marked}
              onChange={(event) => setMarked(event.target.checked)}
            />
            <span className="text-sm font-medium">Р§РµСЃС‚РЅС‹Р№ Р·РЅР°Рє (РјР°СЂРєРёСЂРѕРІРєР°)</span>
          </label>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setScanOpen(true)}
          >
            <ScanLine className="size-4" /> РЎРєР°РЅРёСЂРѕРІР°С‚СЊ РјР°СЂРєСѓ РєР°РјРµСЂРѕР№
          </Button>

          {markCode ? (
            <div className="rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs">
              <p className="font-medium">{parsedMark ? describeChestnyZnak(parsedMark) : "РљРѕРґ"}</p>
              <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">{markCode}</p>
              <button
                type="button"
                className="mt-1 text-destructive underline"
                onClick={() => {
                  setMarkCode("");
                  setMarked(false);
                }}
              >
                РћС‡РёСЃС‚РёС‚СЊ РєРѕРґ
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          {/* РўРѕС‚ Р¶Рµ СЏР·С‹Рє, С‡С‚Рѕ РІ СЃРїРёСЃРєРµ: С†РІРµС‚ СЃС‚Р°С‚СѓСЃР° РїРѕР»РѕСЃРѕР№ Рё РїР»Р°С€РєРѕР№. */}
          <span
            aria-hidden
            className="w-1.5 shrink-0"
            style={{ backgroundColor: previewStyle.stripe }}
          />
          <div className={cn("flex-1 px-3 py-2.5 text-sm", previewStyle.tint)}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">РЎС‚Р°С‚СѓСЃ СЃСЂР°Р·Сѓ РїРѕСЃР»Рµ РґРѕР±Р°РІР»РµРЅРёСЏ</p>
              <span
                className={cn(
                  "shrink-0 rounded px-2 py-1 text-[11px] font-semibold leading-none",
                  previewStyle.chip,
                )}
              >
                {preview.headline}
              </span>
            </div>
            <p className="mt-1.5">
              {expiresAt
                ? `Р“РѕРґРµРЅ РґРѕ ${formatRu(expiresAt)} В· РіСЂСѓРїРїР° В«${previewStyle.title}В»`
                : "Р‘РµР· РґР°С‚С‹ РїРѕР·РёС†РёСЏ РїРѕРїР°РґС‘С‚ РІ РіСЂСѓРїРїСѓ В«Р‘РµР· СЃСЂРѕРєР°В» вЂ” РµС‘ РЅСѓР¶РЅРѕ Р±СѓРґРµС‚ СѓС‚РѕС‡РЅРёС‚СЊ."}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button className="flex-1" onClick={handleSubmit} disabled={saving}>
            <Save className="size-4" />
            {saving ? "РЎРѕС…СЂР°РЅСЏРµРјвЂ¦" : "Р”РѕР±Р°РІРёС‚СЊ РІ Р¶СѓСЂРЅР°Р»"}
          </Button>
          <Button variant="outline" onClick={() => navigate("/")} disabled={saving}>
            РћС‚РјРµРЅР°
          </Button>
        </div>
      </div>

      <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
        <CalendarPlus className="mt-0.5 size-4 shrink-0" />
        <span>
          В«Р”Р°С‚Р° РїРѕСЃС‚СѓРїР»РµРЅРёСЏВ» Рё В«Р§РµСЃС‚РЅС‹Р№ Р·РЅР°РєВ» РЅСѓР¶РЅС‹ С‚РѕР»СЊРєРѕ РґР»СЏ Р¶СѓСЂРЅР°Р»Р°: РЅР° СЂР°СЃС‡С‘С‚ СЃСЂРѕРєРѕРІ РѕРЅРё
          РЅРµ РІР»РёСЏСЋС‚.
        </span>
      </p>

      <DataMatrixScanner
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onDetected={handleDetected}
      />
    </div>
  );
}

