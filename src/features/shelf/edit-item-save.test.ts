import { describe, expect, it } from "vitest";

import type { ShelfItem } from "@/db/types";
import type { ToastTone } from "@/components/ui/toast";

import { EMPTY_ITEM_DRAFT, type EditItemDraft } from "./edit-item-form";
import { saveItemEdits, type SaveItemEditsDeps } from "./edit-item-save";

/*
  Сценарий сохранения позиции. Раньше он жил целиком в `handleSave` компонента
  и проверялся только глазами; здесь эффекты внедрены, поэтому видно, какие
  побочные действия произошли и в каком порядке.
*/

const item: ShelfItem = {
  id: "item-1",
  name: "Пульмотаб",
  supplier: "Алфит",
  receivedAt: "2026-09-18",
  expiresAt: "2026-09-29",
  marked: false,
  status: "in_stock",
  note: null,
  excelSheet: "Алфит",
  excelRow: 12,
  rawExpires: null,
};

const draft = (over: Partial<EditItemDraft> = {}): EditItemDraft => ({
  ...EMPTY_ITEM_DRAFT,
  name: "Пульмотаб",
  supplier: "Алфит",
  receivedAt: "2026-09-18",
  expiresAt: "2026-09-29",
  ...over,
});

function harness(updateResult: "ok" | Error = "ok") {
  const calls: string[] = [];
  const toasts: Array<{ message: string; tone: ToastTone }> = [];
  const patches: Array<Partial<ShelfItem>> = [];

  const deps: SaveItemEditsDeps = {
    update: async (id, patch) => {
      calls.push(`update:${id}`);
      if (updateResult instanceof Error) throw updateResult;
      patches.push(patch);
    },
    notify: (message, tone) => {
      calls.push(`notify:${tone}`);
      toasts.push({ message, tone });
    },
    close: () => {
      calls.push("close");
    },
  };

  return { deps, calls, toasts, patches };
}

describe("saveItemEdits", () => {
  it("без названия не сохраняет и объясняет почему", async () => {
    const { deps, calls, toasts } = harness();

    await expect(saveItemEdits(item, draft({ name: "  " }), deps)).resolves.toBe(false);

    expect(calls).toEqual(["notify:danger"]);
    expect(toasts).toEqual([{ message: "Нельзя оставить товар без названия", tone: "danger" }]);
  });

  it("без поставщика не сохраняет и объясняет почему", async () => {
    const { deps, toasts } = harness();

    await expect(saveItemEdits(item, draft({ supplier: "" }), deps)).resolves.toBe(false);

    expect(toasts).toEqual([{ message: "Укажите поставщика", tone: "danger" }]);
  });

  it("успех: патч в базу, зелёный тост, окно закрывается", async () => {
    const { deps, calls, toasts, patches } = harness();

    await expect(saveItemEdits(item, draft({ name: "Пульмотаб 2" }), deps)).resolves.toBe(true);

    expect(calls).toEqual(["update:item-1", "notify:success", "close"]);
    expect(toasts).toEqual([{ message: "Изменения сохранены", tone: "success" }]);
    expect(patches).toEqual([
      {
        name: "Пульмотаб 2",
        supplier: "Алфит",
        receivedAt: "2026-09-18",
        expiresAt: "2026-09-29",
        marked: false,
        note: null,
        rawExpires: null,
      },
    ]);
  });

  it("ошибка базы: красный тост с текстом ошибки, окно НЕ закрывается", async () => {
    const { deps, calls, toasts } = harness(new Error("нет связи"));

    await expect(saveItemEdits(item, draft(), deps)).resolves.toBe(false);

    expect(calls).toEqual(["update:item-1", "notify:danger"]);
    expect(toasts).toEqual([
      { message: "Не удалось сохранить: Error: нет связи", tone: "danger" },
    ]);
  });
});