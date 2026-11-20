import type { ShelfItem } from "@/db/types";
import type { ToastTone } from "@/components/ui/toast";

import { draftProblem, patchFromDraft, type EditItemDraft } from "./edit-item-form";
import { EDIT_ITEM_TEXT, saveFailureText } from "./edit-item-text";

/**
 * Сохранение правки позиции.
 *
 * Побочные действия (запись в базу, уведомление, закрытие окна) приходят
 * снаружи: сценарий проверяется тестом без рендера, а компонент остаётся
 * разметкой. Порядок сохранён прежний: проверка → запись → зелёный тост →
 * закрытие; ошибка — красный тост и окно остаётся открытым, чтобы правки не
 * пропали.
 */
export interface SaveItemEditsDeps {
  update: (id: string, patch: Partial<ShelfItem>) => Promise<void>;
  notify: (message: string, tone: ToastTone) => void;
  close: () => void;
}

/** `true` — сохранили; `false` — нечего/не удалось, окно открыто. */
export async function saveItemEdits(
  item: ShelfItem,
  draft: EditItemDraft,
  deps: SaveItemEditsDeps,
): Promise<boolean> {
  const problem = draftProblem(draft);
  if (problem) {
    deps.notify(problem, "danger");
    return false;
  }

  try {
    await deps.update(item.id, patchFromDraft(item, draft));
    deps.notify(EDIT_ITEM_TEXT.saved, "success");
    deps.close();
    return true;
  } catch (error) {
    deps.notify(saveFailureText(error), "danger");
    return false;
  }
}