import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Info, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { db } from "@/db/db";
import { addSupplier } from "@/db/suppliers";
import type { Supplier } from "@/db/types";

import { newSupplierNameState, newSupplierRecord } from "./new-supplier-logic";
import {
  NEW_SUPPLIER_TEXT,
  blockedMessage,
  cleanNoteParts,
  createFailureToast,
  createdToast,
} from "./new-supplier-text";

export interface NewSupplierFormProps {
  initialName?: string;
  onClose: () => void;
  onCreated: (supplier: Supplier) => void;
}

/**
 * Форма «Создать нового поставщика».
 *
 * Запись в справочнике заводится только отсюда — по явному действию человека.
 * Раньше её создавал импорт накладной: имя из файла («ООО "ПКФ "ДВЕ ЛИНИИ",
 * ИНН …») молча становилось новым поставщиком, и вкладки с фильтрами
 * наполнялись огрызками реквизитов.
 *
 * Что именно уйдёт в справочник (чистка имени, синонимы, цвет, место в
 * списке), решает `new-supplier-logic` — у этих правил есть тесты.
 */
export function NewSupplierForm({ initialName = "", onClose, onCreated }: NewSupplierFormProps) {
  const directory = useLiveQuery(() => db.suppliers.toArray(), [], []);

  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);

  const typed = name.trim();
  const { cleaned, taken, error } = newSupplierNameState(typed, directory);
  // Пустое поле и занятое имя одинаково мешают создать — считаем это один раз,
  // чтобы кнопка и тост не разошлись в том, что считать ошибкой.
  const blocked = blockedMessage(typed, taken, cleaned);
  const showsCleanNote = cleaned !== typed && cleaned !== "";

  async function submit() {
    if (blocked) {
      toast(blocked, "danger");
      return;
    }

    setBusy(true);
    try {
      const supplier = await addSupplier(newSupplierRecord(cleaned, typed, directory));
      toast(createdToast(supplier.name), "success");
      onCreated(supplier);
      onClose();
    } catch (cause) {
      toast(createFailureToast(cause), "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <Field label={NEW_SUPPLIER_TEXT.nameLabel} hint={NEW_SUPPLIER_TEXT.nameHint}>
        <Input
          value={name}
          autoFocus
          placeholder={NEW_SUPPLIER_TEXT.placeholder}
          aria-invalid={error ? true : undefined}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void submit();
          }}
        />
      </Field>

      {error ? (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}

      {/* Показываем, что именно попадёт в справочник: имя чистится, и это не всегда очевидно. */}
      {showsCleanNote ? <CleanNameNote cleaned={cleaned} /> : null}

      <div className="flex gap-2 pt-1">
        <Button variant="outline" className="flex-1" onClick={onClose} disabled={busy}>
          {NEW_SUPPLIER_TEXT.cancel}
        </Button>
        <Button
          className="flex-1"
          onClick={() => void submit()}
          disabled={busy || blocked !== null}
        >
          <UserPlus className="size-4" />
          {busy ? NEW_SUPPLIER_TEXT.busy : NEW_SUPPLIER_TEXT.create}
        </Button>
      </div>
    </div>
  );
}

/** «В справочник уйдёт «Ромашка»…» — с выделенным итоговым именем. */
function CleanNameNote({ cleaned }: { cleaned: string }) {
  return (
    <p className="flex items-start gap-1.5 rounded-lg bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <span>
        {cleanNoteParts(cleaned).map((part, index) =>
          part.strong ? (
            <strong key={index} className="text-foreground">
              {part.text}
            </strong>
          ) : (
            <span key={index}>{part.text}</span>
          ),
        )}
      </span>
    </p>
  );
}
