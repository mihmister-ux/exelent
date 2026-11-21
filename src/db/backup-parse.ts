/**
 * Разбор файла резервной копии — без обращения к базе.
 *
 * Отдельный модуль, потому что это вход чужих данных: файл мог побиться,
 * быть от другой версии или вообще не быть копией. Всё недоверие собрано
 * здесь, а `restoreBackup` получает уже проверенный набор таблиц.
 */
import type { ShelfItem, SettingRow, Supplier } from "./types";

export interface BackupPayload {
  items: ShelfItem[];
  settings: SettingRow[];
  suppliers: Supplier[];
}

function parseJson(json: string): Record<string, unknown> {
  try {
    const data: unknown = JSON.parse(json);
    if (data === null || typeof data !== "object") {
      throw new TypeError("в копии не объект");
    }
    return data as Record<string, unknown>;
  } catch {
    throw new Error("Не удалось разобрать JSON: файл повреждён или это не копия");
  }
}

function tableOf<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/**
 * Проверяет копию и раскладывает её по таблицам.
 *
 * Пустая копия — ошибка, а не «восстановить пустоту»: иначе один случайный
 * файл молча сотрёт журнал.
 */
export function parseBackup(json: string): BackupPayload {
  const backup = parseJson(json);

  if (backup.version !== 1) {
    throw new Error(
      `Неизвестный формат копии (ожидалась версия 1, получена ${String(backup.version ?? "—")})`,
    );
  }

  const items = tableOf<ShelfItem>(backup.items);
  const settings = tableOf<SettingRow>(backup.settings);
  const suppliers = tableOf<Supplier>(backup.suppliers);

  if (items.length === 0 && suppliers.length === 0) {
    throw new Error("Копия пуста: в ней нет ни позиций, ни поставщиков");
  }

  return { items, settings, suppliers };
}
