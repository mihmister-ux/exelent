import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Combine, Plus } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { db } from "@/db/db";
import { deleteSupplier } from "@/db/suppliers";
import {
  findSimilarSuppliers,
  nextSupplierColor,
  supplierRows,
  type SupplierRow,
} from "@/domain/suppliers";
import { errorText } from "@/lib/utils";
import { SuppliersCleanup } from "./SupplierCleanup";
import { SupplierDeleteDialog } from "./SupplierDeleteDialog";
import { SupplierEditor } from "./SupplierEditor";
import { SupplierArchive, SupplierCards, SupplierSuggestions } from "./SupplierList";
import { SupplierMergeDialog } from "./SupplierMergeDialog";
import { archiveSupplierWithToast, saveSupplierDraft } from "./supplier-actions";
import { supplierDeleteToast } from "./supplier-toasts";

/**
 * Справочник поставщиков: объединение дублей и архивация пустых.
 *
 * Задвоение появлялось так: в Excel поставщик был листом («ГРИНФИТО ООО»),
 * а в накладной тот же поставщик приходил другим написанием («Гринфито»).
 * Справочник считал их разными записями, и в выпадающем списке оказывались
 * оба варианта. Объединение переносит позиции на одну запись, а старую
 * прячет в архив — история при этом остаётся целой.
 */

export default function SuppliersPage() {
  const directory = useLiveQuery(() => db.suppliers.toArray(), [], []);
  const items = useLiveQuery(() => db.items.toArray(), [], []);

  const [mergeOpen, setMergeOpen] = useState(false);
  const [oldId, setOldId] = useState("");
  const [targetId, setTargetId] = useState("");

  // Правка справочника: `editorId === "new"` — добавление, иначе id записи.
  const [editorId, setEditorId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const rows = useMemo(() => supplierRows(directory, items), [directory, items]);

  const active = rows.filter((row) => !row.supplier.hidden);
  const archived = rows.filter((row) => row.supplier.hidden);
  const suggestions = useMemo(() => findSimilarSuppliers(directory), [directory]);

  function openMerge(from = "", to = "") {
    setOldId(from);
    setTargetId(to);
    setMergeOpen(true);
  }

  async function onArchive(row: SupplierRow) {
    if (row.inStock > 0) {
      toast(
        "У этого поставщика есть товары в наличии. Сначала объедините его с другим или распродайте товар",
        "danger",
        6000,
      );
      return;
    }
    try {
      await archiveSupplierWithToast(row.supplier.id, row.supplier.name);
    } catch (cause) {
      toast(errorText(cause), "danger");
    }
  }

  /**
   * Сохранение из диалога: одна и та же функция добавляет и правит.
   * Для новой записи цвет и порядок берём из палитры — так новая вкладка
   * не сливается с соседней по цвету.
   */
  async function onSaveSupplier(draft: { name: string; color: string }) {
    try {
      const message = await saveSupplierDraft({ editorId, directory, draft });
      if (message) toast(message, "success");
    } catch (cause) {
      toast(errorText(cause), "danger");
    }
  }

  async function onConfirmDelete(targetId: string | null) {
    const row = rows.find((entry) => entry.supplier.id === deleteTarget);
    if (!row) return;
    try {
      // id берём из найденной строки: он и есть `deleteTarget`, но уже string.
      const result = await deleteSupplier(row.supplier.id, targetId);
      toast(supplierDeleteToast(row.supplier.name, result), "success");
    } catch (cause) {
      toast(errorText(cause), "danger");
    }
  }

  // `editorId === "new"` — добавление: в справочнике такой записи нет и быть не
  // может (id создаётся как `sup-…`), поэтому поиск просто вернёт null.
  const editorSupplier = directory.find((supplier) => supplier.id === editorId) ?? null;

  const deleting = rows.find((row) => row.supplier.id === deleteTarget) ?? null;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Справочник"
        title="Поставщики"
        action={
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setEditorId("new")}>
              <Plus className="size-4" />
              Добавить поставщика
            </Button>
            <Button size="sm" variant="outline" onClick={() => openMerge()}>
              <Combine className="size-4" />
              Объединить
            </Button>
          </div>
        }
      />

      <p className="rounded-lg border border-border bg-card px-3 py-2.5 text-xs text-muted-foreground">
        Тот же поставщик в Excel и в накладной может называться по-разному — так в списке
        появляются двойники. «Объединить» переносит все товары (включая проданные и просроченные)
        к одному поставщику, а старую запись архивирует: история остаётся, список становится чище.
      </p>

      <SuppliersCleanup active={active} />

      <SupplierSuggestions
        suggestions={suggestions}
        onMerge={(suggestion) => openMerge(suggestion.b.id, suggestion.a.id)}
      />

      <SupplierCards
        rows={active}
        onMerge={(id) => openMerge(id, targetId)}
        onEdit={setEditorId}
        onArchive={(row) => void onArchive(row)}
        onDelete={setDeleteTarget}
      />

      <SupplierArchive rows={archived} />

      {/* `key` по открытости: каждое открытие начинается с «только похожих»,
          флаг «Показать всех» не переезжает с прошлого раза. */}
      <SupplierMergeDialog
        key={mergeOpen ? "merge-open" : "merge-closed"}
        open={mergeOpen}
        onClose={() => setMergeOpen(false)}
        active={active}
        directory={directory}
        oldId={oldId}
        targetId={targetId}
        onOldId={setOldId}
        onTargetId={setTargetId}
      />

      <SupplierEditor
        open={editorId !== null}
        onClose={() => setEditorId(null)}
        directory={directory}
        supplier={editorSupplier}
        suggestedColor={nextSupplierColor(directory)}
        onSave={onSaveSupplier}
      />

      <SupplierDeleteDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        supplier={deleting?.supplier ?? null}
        count={deleting?.total ?? 0}
        targets={active
          .filter((row) => row.supplier.id !== deleteTarget)
          .map((row) => row.supplier)}
        onConfirm={onConfirmDelete}
        onArchive={async () => {
          if (!deleting) return;
          try {
            await archiveSupplierWithToast(deleting.supplier.id, deleting.supplier.name);
          } catch (cause) {
            toast(errorText(cause), "danger");
          }
        }}
      />
    </div>
  );
}
