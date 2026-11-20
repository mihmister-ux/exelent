import { Button } from "@/components/ui/button";

import { MERGE_TEXT } from "./merge-dialog-text";

export interface MergeActionsProps {
  canMerge: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Кнопки диалога объединения.
 *
 * Только разметка: тост и запись в базу остаются в `confirmMerge` компонента,
 * чтобы «объединяем…» не превращалось в «объединено» раньше времени.
 */
export function MergeActions({ canMerge, busy, onClose, onConfirm }: MergeActionsProps) {
  return (
    <div className="flex gap-2 pt-1">
      <Button variant="outline" className="flex-1" onClick={onClose} disabled={busy}>
        {MERGE_TEXT.cancel}
      </Button>
      <Button className="flex-1" onClick={onConfirm} disabled={!canMerge || busy}>
        {busy ? MERGE_TEXT.busy : MERGE_TEXT.confirm}
      </Button>
    </div>
  );
}