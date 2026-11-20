import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import type { Supplier } from "@/db/types";

import { ColorSwatches } from "./ColorSwatches";
import { isRenamed, nameProblem } from "./supplier-editor-logic";
import {
  EDITOR_TEXT,
  editorDescription,
  editorTitle,
  renameNote,
  saveLabel,
} from "./supplier-editor-text";

export interface SupplierEditorProps {
  open: boolean;
  onClose: () => void;
  /** Весь справочник — нужен, чтобы не дать занять чужое имя. */
  directory: readonly Supplier[];
  /** Что редактируем; пусто — заводим нового. */
  supplier?: Supplier | null;
  /** Цвет для новой записи: следующий свободный в палитре. */
  suggestedColor: string;
  onSave: (draft: { name: string; color: string }) => Promise<void>;
}

/**
 * Один диалог на «добавить» и «редактировать»: поля те же, отличается только
 * заголовок и предзаполнение. Разводить их по двум окнам незачем — человек
 * видит одну и ту же форму и не ищет, где что.
 *
 * Имя при правке меняет и написание у связанных товаров (это делает
 * `putSupplier`), поэтому прямо в окне предупреждаем, что связи переедут.
 *
 * Что считать занятым именем и когда предупреждать о переносе связей —
 * в `supplier-editor-logic`, у этих правил есть тесты.
 */
export function SupplierEditor({
  open,
  onClose,
  directory,
  supplier,
  suggestedColor,
  onSave,
}: SupplierEditorProps) {
  const editing = Boolean(supplier);
  const [name, setName] = useState("");
  const [color, setColor] = useState(suggestedColor);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  // Открыли окно — заполнили поля тем, что редактируем. Без этого повторный
  // вход в «Редактировать» показал бы прошлые значения.
  useEffect(() => {
    if (!open) return;
    setName(supplier?.name ?? "");
    setColor(supplier?.color ?? suggestedColor);
    setTouched(false);
    setBusy(false);
  }, [open, supplier, suggestedColor]);

  const trimmed = name.trim();
  const problem = useMemo(
    () => nameProblem(directory, trimmed, supplier?.id),
    [directory, supplier?.id, trimmed],
  );
  // Ошибку показываем не сразу, а после первой попытки сохранить: иначе окно
  // ругается на пустое поле, которое человек ещё не успел заполнить.
  const problemText = touched ? problem : null;
  const renamed = isRenamed(supplier, trimmed);

  async function submit() {
    setTouched(true);
    if (problem) return;
    setBusy(true);
    try {
      await onSave({ name: trimmed, color });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => (busy ? undefined : onClose())}
      title={editorTitle(editing)}
      description={editorDescription(editing)}
    >
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Field label={EDITOR_TEXT.nameLabel}>
          <Input
            value={name}
            autoFocus
            onChange={(event) => setName(event.target.value)}
            placeholder={EDITOR_TEXT.namePlaceholder}
            aria-invalid={problemText ? true : undefined}
          />
        </Field>

        {problemText ? (
          <p role="alert" className="text-sm text-destructive">
            {problemText}
          </p>
        ) : null}

        <div className="space-y-1.5">
          <span className="block text-sm font-medium">{EDITOR_TEXT.colorLabel}</span>
          <ColorSwatches color={color} onChange={setColor} />
        </div>

        {renamed && supplier ? (
          <p className="rounded-lg border border-border bg-secondary/40 px-3 py-2.5 text-xs text-muted-foreground">
            {renameNote(supplier.name, trimmed)}
          </p>
        ) : null}

        <div className="flex gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={onClose}
            disabled={busy}
          >
            {EDITOR_TEXT.cancel}
          </Button>
          <Button type="submit" className="flex-1" disabled={problem !== null || busy}>
            {saveLabel(busy, editing)}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
