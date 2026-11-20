import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { updateItem } from "@/db/repo";
import type { ShelfItem } from "@/db/types";
import { useHandleDetected } from "@/lib/useHandleDetected";
import { DataMatrixScanner } from "@/features/scan/DataMatrixScanner";

import {
  EMPTY_ITEM_DRAFT,
  draftFromItem,
  supplierChoices,
  type EditItemDraft,
} from "./edit-item-form";
import { saveItemEdits } from "./edit-item-save";
import { EDIT_ITEM_TEXT, editItemDescription, editItemSourceLine } from "./edit-item-text";
import { EditItemFields } from "./EditItemFields";
import { MarkPanel } from "./MarkPanel";

export interface EditItemDialogProps {
  item: ShelfItem | null;
  suppliers: string[];
  onClose: () => void;
}

/**
 * Кнопка «Изменить».
 *
 * Нужна прежде всего для строк, где в Excel в колонке D стоял не дата
 * (например «18.09..29» у «Пульмотаба»): приложение такую строку держит
 * в группе «Без срока» и показывает исходный текст, пока человек не впишет
 * настоящую дату. Файл-источник при этом не трогаем.
 *
 * Компонент — только разметка и состояние полей: правила формы живут в
 * `edit-item-form.ts`, сценарий сохранения — в `edit-item-save.ts`, тексты —
 * в `edit-item-text.ts`, блок «Честный знак» — в `MarkPanel.tsx`.
 */
export function EditItemDialog({ item, suppliers, onClose }: EditItemDialogProps) {
  const [draft, setDraft] = useState<EditItemDraft>(EMPTY_ITEM_DRAFT);
  const [scanOpen, setScanOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (item) setDraft(draftFromItem(item));
  }, [item]);

  const update = (patch: Partial<EditItemDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  const handleDetected = useHandleDetected(
    (raw) => update({ markCode: raw }),
    (marked) => update({ marked }),
  );

  const handleSave = async () => {
    if (!item) return;
    setSaving(true);
    try {
      await saveItemEdits(item, draft, { update: updateItem, notify: toast, close: onClose });
    } finally {
      setSaving(false);
    }
  };

  const sourceLine = item ? editItemSourceLine(item) : null;

  return (
    <Dialog
      open={item !== null}
      onClose={onClose}
      title={EDIT_ITEM_TEXT.title}
      description={editItemDescription(item?.rawExpires)}
    >
      <div className="space-y-4">
        {item?.rawExpires && !draft.expiresAt ? (
          <p className="rounded-xl bg-warning/70 px-3 py-2 text-xs text-[#1a1714]">
            {EDIT_ITEM_TEXT.noDateYet}
          </p>
        ) : null}

        <EditItemFields
          draft={draft}
          update={update}
          supplierOptions={supplierChoices(draft.supplier, suppliers)}
        />

        <MarkPanel
          marked={draft.marked}
          onMarked={(marked) => update({ marked })}
          markCode={draft.markCode}
          onScan={() => setScanOpen(true)}
          onClear={() => update({ markCode: "", marked: false })}
        />

        {sourceLine ? <p className="text-xs text-muted-foreground">{sourceLine}</p> : null}

        <div className="flex gap-2">
          <Button className="flex-1" onClick={handleSave} disabled={saving}>
            {saving ? EDIT_ITEM_TEXT.saving : EDIT_ITEM_TEXT.save}
          </Button>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {EDIT_ITEM_TEXT.cancel}
          </Button>
        </div>
      </div>

      <DataMatrixScanner
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onDetected={handleDetected}
      />
    </Dialog>
  );
}