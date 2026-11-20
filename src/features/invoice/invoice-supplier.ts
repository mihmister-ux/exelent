import type { Supplier } from "@/db/types";
import { buildSupplierIndex, findSupplier } from "@/domain/suppliers";

import type { ParsedState } from "./invoice-state";

/**
 * Предвыбор поставщика по написанию из файла. Пустое написание — не подсказка:
 * иначе `findSupplier` мог бы вернуть запись на пустой ключ.
 */
export function suggestSupplier(supplierNames: Supplier[], raw: string): Supplier | null {
  if (!raw) return null;
  return findSupplier(buildSupplierIndex(supplierNames), raw);
}

/**
 * Что стоит в списке поставщиков: выбор человека побеждает подсказку.
 * `??` — не `||`: пустая строка означает «человек очистил выбор», и подсказка
 * не должна возвращаться на место.
 */
export function supplierIdOf(parsed: ParsedState | null, suggested: Supplier | null): string {
  return parsed ? (parsed.supplierId ?? suggested?.id ?? "") : "";
}