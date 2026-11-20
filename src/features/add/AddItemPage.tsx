import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarPlus, Save } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { db } from "@/db/db";
import { addItem } from "@/db/repo";
import { EXPIRY_STYLE, expiryInfo } from "@/domain/expiry";
import { supplierOptions } from "@/domain/filter";
import { toISODate } from "@/lib/dates";
import { useHandleDetected } from "@/lib/useHandleDetected";
import { AddItemFields } from "@/features/add/AddItemFields";
import { MarkSection } from "@/features/add/MarkSection";
import { StatusPreview } from "@/features/add/StatusPreview";
import { addedToast, readNewItemDraft } from "@/features/add/new-item-draft";
import { DataMatrixScanner } from "@/features/scan/DataMatrixScanner";
import { useShelfItems, useToday } from "@/features/shelf/useShelf";

/**
 * «Добавить товар» — четыре поля вместо девяти колонок.
 * Дата поступления подставляется сегодняшней, как и просили в ТЗ.
 *
 * Правила формы (порядок проверок, черновик, тексты) — в new-item-draft,
 * поля, маркировка и блок статуса — в соседних компонентах.
 */
export default function AddItemPage() {
  const items = useShelfItems();
  const on = useToday();
  const navigate = useNavigate();

  const directory = useLiveQuery(() => db.suppliers.toArray(), [], []);
  // Выбор поставщика — из справочника: «сырые» написания из накладных в списке
  // не нужны, это работа диалога объединения, а не поля ввода.
  const suppliers = supplierOptions(items ?? [], directory);
  const [name, setName] = useState("");
  const [supplier, setSupplier] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [receivedAt, setReceivedAt] = useState(toISODate(on));
  const [marked, setMarked] = useState(false);
  const [markCode, setMarkCode] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Статус считается на лету — то же, что показывала колонка F и подсветка.
  const preview = expiryInfo(expiresAt || null, on);
  const previewStyle = EXPIRY_STYLE[preview.kind];

  const handleDetected = useHandleDetected(setMarkCode, setMarked);

  const handleSubmit = async () => {
    const result = readNewItemDraft({ name, supplier, expiresAt, receivedAt, marked, markCode });
    if (!result.ok) {
      toast(result.message, "danger");
      return;
    }

    setSaving(true);
    try {
      const id = await addItem(result.draft);
      if (id === null) {
        toast("Такая позиция уже есть в наличии — добавьте новый срок, если это другая партия", "danger");
        return;
      }
      toast(addedToast(result.draft.name), "success");
      navigate("/");
    } catch (error) {
      toast(`Не удалось сохранить: ${String(error)}`, "danger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Новая позиция" title="Добавить товар" />

      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm">
        <AddItemFields
          name={name}
          onNameChange={setName}
          supplier={supplier}
          onSupplierChange={setSupplier}
          suppliers={suppliers}
          expiresAt={expiresAt}
          onExpiresAtChange={setExpiresAt}
          receivedAt={receivedAt}
          onReceivedAtChange={setReceivedAt}
        />

        <MarkSection
          marked={marked}
          onMarkedChange={setMarked}
          onScan={() => setScanOpen(true)}
          markCode={markCode}
          onClearCode={() => {
            setMarkCode("");
            setMarked(false);
          }}
        />

        <StatusPreview expiresAt={expiresAt} preview={preview} style={previewStyle} />

        <div className="flex gap-2">
          <Button className="flex-1" onClick={handleSubmit} disabled={saving}>
            <Save className="size-4" />
            {saving ? "Сохраняем…" : "Добавить в журнал"}
          </Button>
          <Button variant="outline" onClick={() => navigate("/")} disabled={saving}>
            Отмена
          </Button>
        </div>
      </div>

      <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
        <CalendarPlus className="mt-0.5 size-4 shrink-0" />
        <span>
          «Дата поступления» и «Честный знак» нужны только для журнала: на расчёт сроков они
          не влияют.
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