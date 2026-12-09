import type { Fertilizer } from "../../domain/fertilizers/fertilizer";

export function filterFertilizersBySearchName(
  options: readonly Fertilizer[],
  inputValue: string,
): Fertilizer[] {
  const needle = inputValue.trim().toLowerCase();
  if (needle.length === 0) {
    return [...options];
  }
  return options.filter((option) => option.name.toLowerCase().includes(needle));
}