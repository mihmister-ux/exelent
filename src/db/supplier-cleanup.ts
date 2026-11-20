/**
 * План очистки имён поставщиков — чистое преобразование, без Dexie.
 *
 * Раньше вся логика жила в `cleanSupplierNames` одной функцией на 147 строк:
 * чтение базы, группировка, выбор главной записи, архивирование дублей,
 * переписывание позиций и отчёт были перемешаны. Здесь та же логика разложена
 * на шаги, каждый из которых можно проверить отдельно, а `cleanSupplierNames`
 * остаётся тонкой оболочкой: прочитать, посчитать, записать.
 *
 * Важно: транзакция и запись — снаружи. Здесь нет ни одного обращения к базе,
 * поэтому план можно посчитать сколько угодно раз и сравнить.
 */

import { cleanSupplierName, sameSpelling, supplierNameKey } from "@/domain/supplier-name";

import { planSupplierLinks } from "./supplier-links";
import type { ShelfItem, Supplier } from "./types";

/** Что сделала очистка: сколько было, сколько стало и что именно изменилось. */
export interface CleanResult {
  /** Сколько записей было до очистки. */
  before: number;
  /** Сколько стало после объединения дублей. */
  after: number;
  /** Сколько записей справочника переименовано. */
  renamed: number;
  /** Сколько записей позиций переписано на чистое имя. */
  itemsTouched: number;
  /** Какие записи ушли в архив как дубли. */
  merged: Array<{ from: string; into: string }>;
}

/** Что записать в базу и что вернуть вызывающему. */
export interface CleanupPlan {
  /** Новые/изменённые записи справочника, включая созданные привязкой позиций. */
  supplierUpdates: Supplier[];
  /** Итоговые позиции с проставленным `supplierId`. */
  items: ShelfItem[];
  /** Отчёт для экрана очистки. */
  result: CleanResult;
}

/** Запись справочника с посчитанным чистым именем и ключом сравнения. */
interface CleanedEntry {
  supplier: Supplier;
  /** Имя после чистки; если чистить нечего — исходное. */
  name: string;
  /** Ключ, по которому ищем двойников. */
  key: string;
}

interface GroupPlan {
  updates: Supplier[];
  merged: Array<{ from: string; into: string }>;
}

function countActive(suppliers: readonly Supplier[]): number {
  return suppliers.filter((supplier) => !supplier.hidden).length;
}

/** Шаг 1: каждой записи — чистое имя и ключ, по которому ищем двойников. */
function cleanEntries(suppliers: readonly Supplier[]): CleanedEntry[] {
  return suppliers.map((supplier) => {
    const name = cleanSupplierName(supplier.name) || supplier.name;
    return { supplier, name, key: supplierNameKey(name) };
  });
}

/**
 * Шаг 2: группы двойников. Порядок групп — по первой встрече, он же порядок
 * записей справочника, чтобы вкладки на экране не перетасовались.
 */
function groupEntries(entries: readonly CleanedEntry[]): Map<string, CleanedEntry[]> {
  const groups = new Map<string, CleanedEntry[]>();
  for (const entry of entries) {
    const list = groups.get(entry.key);
    if (list) list.push(entry);
    else groups.set(entry.key, [entry]);
  }
  return groups;
}

/** Шаг 3: сколько позиций стоит за каждым написанием поставщика. */
function countItemRefs(items: readonly ShelfItem[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = supplierNameKey(item.supplier);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** Одиночная уже чистая запись без дублей в алиасах — её не трогаем вовсе. */
function isAlreadyCleanSingle(list: readonly CleanedEntry[]): boolean {
  if (list.length !== 1) return false;
  const [entry] = list;
  return (
    entry.name === entry.supplier.name &&
    entry.supplier.aliases.every((alias) => !sameSpelling(alias, entry.name))
  );
}

/**
 * Главная запись группы. Сначала активная, чьё имя уже совпадает с чистым:
 * она и должна выжить, чтобы не потерять цвет и место во вкладках. Если такой
 * нет — активная (а без активных — любая) с наибольшим числом позиций, при
 * равенстве — с большим числом алиасов.
 */
function choosePrimary(
  list: readonly CleanedEntry[],
  itemCounts: Map<string, number>,
): CleanedEntry {
  const active = list.filter((entry) => !entry.supplier.hidden);
  const pool = active.length > 0 ? active : list;
  const alreadyClean = pool.filter((entry) => sameSpelling(entry.name, entry.supplier.name));
  const candidates = (alreadyClean.length > 0 ? alreadyClean : pool).slice();
  candidates.sort(
    (a, b) =>
      (itemCounts.get(b.key) ?? 0) - (itemCounts.get(a.key) ?? 0) ||
      b.supplier.aliases.length - a.supplier.aliases.length,
  );
  return candidates[0];
}

/** Архивную запись переименовываем, но из архива не достаём. */
function renamedArchive(entry: CleanedEntry, stamp: string): Supplier | null {
  if (entry.name === entry.supplier.name) return null;
  return { ...entry.supplier, name: entry.name, updatedAt: stamp };
}

/**
 * Активный двойник уходит в архив: чистое имя становится именем записи, а
 * прежнее написание и прежние алиасы остаются в алиасах — по ним позиции и
 * история продолжают находить запись.
 */
function archiveDuplicate(
  entry: CleanedEntry,
  primary: CleanedEntry,
  stamp: string,
): Supplier {
  return {
    ...entry.supplier,
    name: entry.name,
    aliases: [...new Set([...entry.supplier.aliases, entry.name])].filter(
      (alias) => !sameSpelling(alias, primary.name),
    ),
    hidden: true,
    updatedAt: stamp,
  };
}

/** Что пишем в справочник по одной группе двойников. */
function planGroup(
  list: readonly CleanedEntry[],
  itemCounts: Map<string, number>,
  stamp: string,
): GroupPlan {
  const updates: Supplier[] = [];
  const merged: Array<{ from: string; into: string }> = [];
  if (isAlreadyCleanSingle(list)) return { updates, merged };

  const primary = choosePrimary(list, itemCounts);
  for (const entry of list) {
    if (entry.supplier.id === primary.supplier.id) continue;

    if (entry.supplier.hidden) {
      const renamed = renamedArchive(entry, stamp);
      if (renamed) updates.push(renamed);
      continue;
    }

    // Отчёт «было → стало» — только когда написания действительно разные:
    // «Две Линии → Две Линии» человеку ничего не говорит.
    if (!sameSpelling(entry.name, primary.name)) {
      merged.push({ from: entry.supplier.name, into: primary.name });
    }
    updates.push(archiveDuplicate(entry, primary, stamp));
  }

  // Главная запись получает чистое имя и вбирает написания дублей.
  const aliases = primary.supplier.aliases.slice();
  for (const entry of list) {
    if (entry.supplier.id === primary.supplier.id) continue;
    aliases.push(entry.supplier.name, entry.name);
  }

  updates.push({
    ...primary.supplier,
    name: primary.name,
    aliases: [...new Set(aliases)].filter((alias) => !sameSpelling(alias, primary.name)),
    updatedAt: stamp,
  });

  return { updates, merged };
}

/** Шаг 4: позиции — имя поставщика переписываем на чистое. */
function rewriteItems(
  items: readonly ShelfItem[],
  stamp: string,
): { touched: number; changed: ShelfItem[] } {
  let touched = 0;
  const changed: ShelfItem[] = [];
  for (const item of items) {
    const clean = cleanSupplierName(item.supplier);
    // `!clean` — имя целиком из реквизитов; такое оставляем как есть, иначе
    // позиция потеряет привязку к поставщику совсем.
    if (!clean) continue;
    // Сравниваем как написания, а не по символам: «Две  линии » и «Две линии»
    // это одно имя, и трогать его незачем.
    if (sameSpelling(clean, item.supplier)) continue;
    touched += 1;
    changed.push({ ...item, supplier: clean, updatedAt: stamp });
  }
  return { touched, changed };
}

function applyUpdates(suppliers: readonly Supplier[], updates: readonly Supplier[]): Supplier[] {
  return suppliers.map((supplier) => updates.find((update) => update.id === supplier.id) ?? supplier);
}

function applyItems(items: readonly ShelfItem[], changed: readonly ShelfItem[]): ShelfItem[] {
  const byId = new Map(changed.map((entry) => [entry.id, entry]));
  return items.map((item) => byId.get(item.id) ?? item);
}

function countRenamed(updates: readonly Supplier[], suppliers: readonly Supplier[]): number {
  return updates.filter((supplier) => {
    const was = suppliers.find((old) => old.id === supplier.id);
    return was !== undefined && !supplier.hidden && was.name !== supplier.name;
  }).length;
}

/**
 * Считает очистку целиком, ничего не записывая.
 *
 * После переименования и слияния в справочнике появляются записи, которых
 * позиции ещё не знают, — поэтому привязка (`planSupplierLinks`) считается
 * здесь же, на итоговых массивах, и возвращает то, что надо записать.
 */
export function planCleanup(
  suppliers: readonly Supplier[],
  items: readonly ShelfItem[],
  stamp: string,
): CleanupPlan {
  const groups = groupEntries(cleanEntries(suppliers));
  const itemCounts = countItemRefs(items);

  const updates: Supplier[] = [];
  const merged: Array<{ from: string; into: string }> = [];
  for (const list of groups.values()) {
    const group = planGroup(list, itemCounts, stamp);
    updates.push(...group.updates);
    merged.push(...group.merged);
  }

  const { touched, changed } = rewriteItems(items, stamp);
  const finalSuppliers = applyUpdates(suppliers, updates);
  const linkPlan = planSupplierLinks(applyItems(items, changed), finalSuppliers, stamp);

  return {
    supplierUpdates: [...updates, ...linkPlan.newSuppliers],
    items: linkPlan.items,
    result: {
      before: countActive(suppliers),
      after: countActive([...finalSuppliers, ...linkPlan.newSuppliers]),
      renamed: countRenamed(updates, suppliers),
      itemsTouched: touched,
      merged: merged.filter((entry) => !sameSpelling(entry.from, entry.into)),
    },
  };
}