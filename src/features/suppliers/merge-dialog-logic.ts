import type { Supplier } from "@/db/types";
import { mergeCandidates, type SupplierRow } from "@/domain/suppliers";

/**
 * Логика диалога объединения поставщиков без разметки.
 *
 * Правила простые, но ошибаются в них тихо: «Новый» показывает не весь
 * список, а только дубли и похожие названия, поэтому после смены «Старого»
 * прежний выбор может выпасть из списка. Что делать в этом случае — решает
 * `targetAfterOldChange`, и это проверяется тестом, а не глазами.
 */

/** Поставщик из строки справочника по id; `null` — не выбран или не найден. */
export function supplierById(active: readonly SupplierRow[], id: string): Supplier | null {
  return active.find((row) => row.supplier.id === id)?.supplier ?? null;
}

/** Можно ли объединять: выбраны двое, и это разные записи. */
export function canMergePair(
  oldSupplier: Supplier | null | undefined,
  targetSupplier: Supplier | null | undefined,
): boolean {
  return Boolean(oldSupplier && targetSupplier && oldSupplier.id !== targetSupplier.id);
}

/**
 * Каким станет «Новый» после смены «Старого».
 *
 * Если прежний выбор остался в отфильтрованном списке (дубль или похожее
 * название) — сохраняем его: человек уже сделал выбор. Если выпал — сбрасываем
 * на пусто, иначе в поле оказался бы поставщик, которого нет среди вариантов.
 */
export function targetAfterOldChange(
  directory: readonly Supplier[],
  nextOldId: string,
  currentTargetId: string,
): string {
  if (!currentTargetId || currentTargetId === nextOldId) return currentTargetId;

  const candidates = mergeCandidates(directory, nextOldId);
  const stillFits =
    !nextOldId ||
    candidates.exact.some((supplier) => supplier.id === currentTargetId) ||
    candidates.similar.some((supplier) => supplier.id === currentTargetId);

  return stillFits ? currentTargetId : "";
}