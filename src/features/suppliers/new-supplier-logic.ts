import type { Supplier } from "@/db/types";
import { cleanSupplierName } from "@/domain/supplier-name";
import { isSupplierNameTaken, nextSupplierColor, nextSupplierOrder } from "@/domain/suppliers";

/**
 * Что уйдёт в справочник при создании поставщика.
 *
 * Здесь два решения, которые легко принять молча и потом искать, откуда в
 * фильтрах взялся огрызок реквизитов: имя чистится (в справочник идёт ядро,
 * «Две Линии», а не строка из накладной) и занятое имя не пропускается.
 */

/**
 * Ядро имени: «ООО ПКФ Две Линии, ИНН …» → «Две Линии».
 *
 * Если после чистки не осталось ничего (человек ввёл одни реквизиты),
 * возвращаем ввод как есть: без имени позиции не за что зацепиться.
 */
export function cleanedSupplierName(typed: string): string {
  // `trim` на запасном пути: в окне строка уже обрезана, но модуль не должен
  // возвращать пробелы как имя — снаружи это выглядит как поставщик «   ».
  return cleanSupplierName(typed) || typed.trim();
}

export interface NewSupplierNameState {
  /** Имя, которое попадёт в справочник. */
  cleaned: string;
  /** Такое имя в справочнике уже есть. */
  taken: boolean;
  /** Текст ошибки под полем; пустая строка — ошибки нет. */
  error: string;
}

export function newSupplierNameState(
  typed: string,
  directory: readonly Supplier[],
): NewSupplierNameState {
  const cleaned = cleanedSupplierName(typed);
  if (typed === "") return { cleaned, taken: false, error: "" };
  const taken = isSupplierNameTaken(directory, cleaned);
  return { cleaned, taken, error: taken ? "Такая запись уже есть в справочнике." : "" };
}

/** Поля новой записи справочника, кроме имени. */
export interface NewSupplierDraft {
  name: string;
  color: string;
  aliases: string[];
  hidden: boolean;
  order: number;
}

/**
 * Запись для `addSupplier`.
 *
 * Если чистка изменила имя, исходное написание сохраняется как вариант для
 * поиска: старая накладная с «ООО …» должна находить этого же поставщика.
 * Если не изменила — вариантов нет, иначе список синонимов забился бы копиями.
 */
export function newSupplierRecord(
  cleaned: string,
  typed: string,
  directory: readonly Supplier[],
): NewSupplierDraft {
  return {
    name: cleaned,
    color: nextSupplierColor(directory),
    aliases: cleaned === typed ? [] : [typed],
    hidden: false,
    order: nextSupplierOrder(directory),
  };
}
