import type { Supplier } from "@/db/types";
import { isSupplierNameTaken } from "@/domain/suppliers";

/**
 * Правила окна «Поставщик» без разметки.
 *
 * Оба правила нарушаются тихо: пустое имя создаёт запись-невидимку, занятое —
 * раздваивает поставщика, и потом одни товары висят на «Лотос», другие на
 * «лотос». Проверяются тестом, потому что в окне это видно только тому, кто
 * специально попробует.
 */

/**
 * Что не так с именем. `null` — можно сохранять.
 *
 * `supplierId` — исключение для правимой записи: своё же имя занятым не
 * считается, иначе сохранить без переименования было бы нельзя.
 */
export function nameProblem(
  directory: readonly Supplier[],
  trimmed: string,
  supplierId?: string,
): string | null {
  if (!trimmed) return "Введите название поставщика";
  if (isSupplierNameTaken(directory, trimmed, supplierId)) {
    return "Такой поставщик уже есть в справочнике";
  }
  return null;
}

/**
 * Меняется ли имя по существу.
 *
 * Регистр не в счёт: «Лотос» → «лотос» — это не переименование, и пугать
 * человека переносом связей из-за него незачем.
 */
export function isRenamed(supplier: Supplier | null | undefined, trimmed: string): boolean {
  if (!supplier || !trimmed) return false;
  return trimmed.toLowerCase() !== supplier.name.toLowerCase();
}
