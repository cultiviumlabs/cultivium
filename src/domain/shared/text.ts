export function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function namesMatch(left: string, right: string): boolean {
  return (
    collapseWhitespace(left).toLocaleLowerCase("pt-BR") ===
    collapseWhitespace(right).toLocaleLowerCase("pt-BR")
  );
}

export function persistChemicalSymbol(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || /\s/.test(trimmed)) {
    return trimmed;
  }
  const [first = ""] = trimmed;
  return `${first.toUpperCase()}${trimmed.slice(1).toLowerCase()}`;
}

export function symbolsMatch(left: string, right: string): boolean {
  return persistChemicalSymbol(left).toLowerCase() === persistChemicalSymbol(right).toLowerCase();
}
