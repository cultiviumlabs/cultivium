export const CHEMICAL_FORMS = ["N", "P", "P2O5", "K", "K2O", "ELEMENTAL"] as const;

export type ChemicalForm = (typeof CHEMICAL_FORMS)[number];

export function isChemicalForm(value: string): value is ChemicalForm {
  return (CHEMICAL_FORMS as readonly string[]).includes(value);
}