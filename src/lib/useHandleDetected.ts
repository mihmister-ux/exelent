import { toast } from "@/components/ui/toast";
import { describeChestnyZnak, parseChestnyZnak } from "@/domain/chestny-znak";

/**
 * Обработчик сканирования марки «Честный знак» — общий для создания позиции
 * и для правки. Код кладём в поле как пришёл (его сверяют с системой ЧЗ),
 * отметку включаем сами: человек пришёл сканировать, чтобы её поставить.
 *
 * Состояние остаётся у компонента — сюда приходят сеттеры. Так правило
 * «что происходит после сканирования» живёт в одном месте и проверяется
 * без рендера: у нас нет ни jsdom, ни testing-library, а поведение — это
 * выбранный тон плашки и порядок вызовов, а не разметка.
 */
export function useHandleDetected(
  setMarkCode: (raw: string) => void,
  setMarked: (marked: boolean) => void,
): (raw: string) => void {
  return (raw: string) => {
    const code = parseChestnyZnak(raw);
    setMarkCode(code.raw);
    setMarked(true);
    toast(
      code.looksLikeMarking
        ? `Марка прочитана: ${describeChestnyZnak(code)}`
        : "Код прочитан, но маркировкой не выглядит",
      code.looksLikeMarking ? "success" : "default",
    );
  };
}