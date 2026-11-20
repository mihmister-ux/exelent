/**
 * Тексты тостов экрана выгрузки.
 *
 * Собраны в одном месте, чтобы разбиение страницы на компоненты не сдвинуло
 * ни одной фразы: раньше это были шаблонные строки прямо в обработчиках.
 */

/** «Скачать .xlsx»: сколько листов и строк попало в файл. */
export function downloadSaved(sheets: number, rows: number): string {
  return `Файл сохранён: ${sheets} листов, ${rows} строк`;
}

/** Сборка книги упала: показываем причину, а не молчим. */
export function downloadFailed(error: unknown): string {
  return `Не удалось собрать .xlsx: ${String(error)}`;
}

/** Копия журнала сохранена на устройство. */
export function backupSaved(items: number, suppliers: number): string {
  return `Копия сохранена: ${items} позиций, ${suppliers} поставщиков`;
}

export function backupFailed(error: unknown): string {
  return `Не удалось сохранить копию: ${String(error)}`;
}

/** Восстановление из файла копии. */
export function restoreDone(items: number, suppliers: number): string {
  return `Восстановлено: ${items} позиций, ${suppliers} поставщиков`;
}

export function restoreFailed(error: unknown): string {
  return `Не удалось восстановить: ${String(error)}`;
}

/** Перечитывание демо-журнала: копия сохранена, строки заменены. */
export function reseedDone(rows: number): string {
  return `Копия сохранена · перечитано ${rows} строк из data/shelf-data.json`;
}

export function reseedFailed(error: unknown): string {
  return `Не удалось: ${String(error)}`;
}