import { Fragment } from "react";

import type { Supplier } from "@/db/types";

import { MERGE_TEXT, mergeConfirmParts } from "./merge-dialog-text";

export interface MergeConfirmNoteProps {
  oldSupplier: Supplier | null;
  targetSupplier: Supplier | null;
}

/**
 * Что именно произойдёт — или почему кнопка пока не работает.
 *
 * Пока пара не выбрана, вместо предупреждения стоит подсказка: пустая красная
 * плашка выглядела бы как ошибка. Имена в предупреждении выделены жирным —
 * абзац собирается из частей, чтобы текст остался прежним.
 */
export function MergeConfirmNote({ oldSupplier, targetSupplier }: MergeConfirmNoteProps) {
  if (!oldSupplier || !targetSupplier || oldSupplier.id === targetSupplier.id) {
    return <p className="text-xs text-muted-foreground">{MERGE_TEXT.idleHint}</p>;
  }

  const parts = mergeConfirmParts(oldSupplier.name, targetSupplier.name);

  return (
    <div role="alert" className="rounded-lg border border-expired/30 bg-expired/5 px-3 py-2.5 text-sm">
      {parts.map((part, index) =>
        part.strong ? (
          <strong key={index}>{part.text}</strong>
        ) : (
          <Fragment key={index}>{part.text}</Fragment>
        ),
      )}
    </div>
  );
}