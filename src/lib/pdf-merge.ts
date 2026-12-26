/**
 * Склейка визуальных строк PDF в логические позиции.
 *
 * Вынесено из `pdf.ts` без изменения поведения: разбор документа (координаты,
 * колонки, текст) остаётся там, а правило «это продолжение названия или новая
 * позиция» живёт здесь и проверяется тестами отдельно от реальных файлов.
 */

/** Визуальная строка на странице: значения ячеек и вертикальная позиция. */
export interface PdfRowEntry {
  row: unknown[];
  y: number;
}

/** Ячейка пуста: null, undefined или строка из одних пробелов. */
export function isEmptyCell(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  return String(value).trim() === "";
}

const NUMERIC_ONLY = /^[\d\s.,-]+$/;

/** Текст из одних цифр и разделителей — нумерация строк и колонок, а не название. */
export function isNumericText(text: string): boolean {
  return NUMERIC_ONLY.test(text);
}

function cellsText(row: unknown[]): string[] {
  return row.filter((cell) => !isEmptyCell(cell)).map((cell) => String(cell).trim());
}

/**
 * Похоже ли значение на деньги или количество.
 * Голые «1», «2», «7» (нумерация строк и колонок) сюда не попадают.
 */
function looksLikeValue(text: string): boolean {
  if (/[.,]\d{1,2}$/.test(text)) return true;
  if (/\d[\s ]\d{3}/.test(text)) return true;
  return Number(text.replace(/[\s ]/g, "").replace(",", ".")) >= 100;
}

/**
 * Колонки, в которых лежат «весовые» значения — суммы и количества.
 *
 * Нужны, чтобы отличить перенос строки внутри наименования от настоящей
 * следующей позиции: в каждой позиции цена и сумма заполнены, а в переносе
 * названия — пусты.
 *
 * Опираться на «первую числовую колонку» нельзя: это номер строки («№»),
 * он бывает заполнен не в каждой позиции и ломает сравнение. Поэтому берём
 * только колонки, где числа похожи на деньги или количество — есть разделитель
 * копеек, пробел-разделитель тысяч, либо значения достаточно крупные.
 */
export function valueColumns(rows: unknown[][]): number[] {
  const scores = new Map<number, { filled: number; valuable: number }>();
  for (const row of rows) {
    row.forEach((cell, index) => {
      if (isEmptyCell(cell)) return;
      const text = String(cell).trim();
      if (!isNumericText(text)) return;
      const entry = scores.get(index) ?? { filled: 0, valuable: 0 };
      entry.filled += 1;
      if (looksLikeValue(text)) entry.valuable += 1;
      scores.set(index, entry);
    });
  }
  return [...scores.entries()]
    .filter(([, s]) => s.filled >= 2 && s.valuable / s.filled >= 0.8)
    .map(([index]) => index);
}

/**
 * Типичный шаг между соседними строками текста — медиана, а не среднее:
 * несколько крупных разрывов (между шапкой и таблицей) не должны его раздуть.
 */
export function medianGap(entries: Array<{ y: number }>): number | null {
  const gaps: number[] = [];
  for (let index = 1; index < entries.length; index += 1) {
    const gap = entries[index].y - entries[index - 1].y;
    if (gap > 0.5) gaps.push(gap);
  }
  if (gaps.length === 0) return null;
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}

interface RowTraits {
  /** Сколько заполнено колонок со значениями (цена, сумма, количество). */
  filledValues: number;
  /** Есть текст, не сводящийся к числам. */
  hasText: boolean;
  /** Строка целиком из чисел — это нумерация, а не перенос названия. */
  allNumeric: boolean;
}

function traitsOf(row: unknown[], valuable: number[]): RowTraits {
  const texts = cellsText(row);
  return {
    filledValues: valuable.filter((index) => !isEmptyCell(row[index])).length,
    hasText: texts.some((text) => !isNumericText(text)),
    allNumeric: texts.length > 0 && texts.every((text) => isNumericText(text)),
  };
}

/** Продолжение названия: текст есть, значений в колонках нет. */
function isContinuation(traits: RowTraits): boolean {
  return traits.hasText && !traits.allNumeric && traits.filledValues === 0;
}

/** Соседняя строка: не дальше полутора обычных шагов (заголовок так не прилипнет). */
function isAdjacent(previous: PdfRowEntry, entry: PdfRowEntry, gap: number): boolean {
  return entry.y - previous.y <= gap * 1.6;
}

/** Дописывает непустые ячейки продолжения в строку-цель через пробел. */
function mergeInto(target: unknown[], source: unknown[]): void {
  source.forEach((cell, index) => {
    if (isEmptyCell(cell)) return;
    const existing = target[index];
    target[index] = isEmptyCell(existing) ? cell : `${String(existing)} ${String(cell)}`;
  });
}

/**
 * Склеивает продолжения наименований с их позициями.
 *
 * В PDF длинное название переносится на вторую визуальную строку, и в сетке
 * это выглядит как отдельная строка: текст в колонке имени, значения же
 * (цена, сумма, количество) пустые. Без склейки «Конфеты шоколадные "Кедровое
 * пралине в» и «шоколаде" 140г» попадают в журнал как два разных товара.
 *
 * Два предохранителя, без которых склейка портит документ:
 *  1. Расстояние по вертикали. Заголовок таблицы тоже «текст без чисел», и
 *     без проверки шага он прилипал к строке реквизитов сверху, теряя колонки.
 *  2. Числовая строка (нумерация «1 2 3 4 5») продолжением не бывает.
 */
export function mergeWrappedRows(entries: PdfRowEntry[]): unknown[][] {
  if (entries.length < 2) return entries.map((entry) => entry.row);

  const rows = entries.map((entry) => entry.row);
  const valuable = valueColumns(rows);
  const gap = medianGap(entries);
  if (valuable.length === 0 || gap === null) return rows;

  const merged: PdfRowEntry[] = [];
  for (const entry of entries) {
    const previous = merged[merged.length - 1];
    if (previous !== undefined && isAdjacent(previous, entry, gap) && isContinuation(traitsOf(entry.row, valuable))) {
      mergeInto(previous.row, entry.row);
      // Строка-цель теперь заканчивается на этой визуальной строке: следующая
      // строка длинного названия (3+ переноса) должна сравниваться с ней, а не
      // с первой строкой позиции — иначе 3-я строка уже не проходит порог шага
      // и остаётся в журнале отдельным товаром без цены и количества.
      previous.y = entry.y;
      continue;
    }
    merged.push({ row: [...entry.row], y: entry.y });
  }
  return merged.map((entry) => entry.row);
}
