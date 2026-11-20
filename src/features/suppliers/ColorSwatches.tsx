import { SUPPLIER_PALETTE } from "@/domain/suppliers";
import { cn } from "@/lib/utils";

import { colorSwatchLabel } from "./supplier-editor-text";

/**
 * Выбор цвета поставщика.
 *
 * Цвет — единственное, чем поставщики различаются в списке, поэтому кружки
 * крупные и одинакового размера: попасть в нужный должно быть можно пальцем.
 * Выбранный обведён кольцом — не только цветом, иначе на светлой палитре
 * выбор не виден.
 */
export function ColorSwatches({
  color,
  onChange,
}: {
  color: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Цвет поставщика">
      {SUPPLIER_PALETTE.map((option) => (
        <ColorSwatch
          key={option}
          option={option}
          selected={option.toLowerCase() === color.toLowerCase()}
          onSelect={() => onChange(option)}
        />
      ))}
    </div>
  );
}

function ColorSwatch({
  option,
  selected,
  onSelect,
}: {
  option: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={colorSwatchLabel(option)}
      aria-pressed={selected}
      style={{ backgroundColor: option }}
      className={cn(
        "size-8 rounded-full ring-offset-2 ring-offset-card transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "ring-2 ring-foreground" : "hover:scale-105",
      )}
    />
  );
}
