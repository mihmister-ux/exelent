import { plural } from "@/lib/utils";

/** Склонения для счётчиков: «3 строки», «5 строк», «1 лист». */
export const rowsWord = (n: number) => plural(n, "строка", "строки", "строк");
export const sheetsWord = (n: number) => plural(n, "лист", "листа", "листов");