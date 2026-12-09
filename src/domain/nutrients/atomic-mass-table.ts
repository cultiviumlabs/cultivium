import { persistChemicalSymbol } from "../shared/text";

/**
 * Fonte normativa dos pesos atômicos convencionais (g/mol) utilizados no domínio.
 * Valores alinhados à tabela IUPAC/CIAAW de 2021; elementos com intervalo usam o
 * valor convencional publicado. Símbolos sem peso padrão aceito ficam fora da tabela.
 */
export const ATOMIC_MASS_REFERENCE_SOURCE =
  "IUPAC/CIAAW 2021 — conventional standard atomic weights (g/mol)";

/**
 * Pesos atômicos convencionais indexados pelo símbolo químico canônico (ex.: Fe, Ca).
 * Alterações nesta tabela não retroagem em nutrientes já persistidos (ver design.md).
 */
export const STANDARD_ATOMIC_MASSES: Readonly<Record<string, number>> = {
  H: 1.008,
  He: 4.0026,
  Li: 6.94,
  Be: 9.0121831,
  B: 10.81,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  F: 18.998403163,
  Ne: 20.1797,
  Na: 22.98976928,
  Mg: 24.305,
  Al: 26.9815385,
  Si: 28.085,
  P: 30.973761998,
  S: 32.06,
  Cl: 35.45,
  Ar: 39.95,
  K: 39.0983,
  Ca: 40.078,
  Sc: 44.955908,
  Ti: 47.867,
  V: 50.9415,
  Cr: 51.9961,
  Mn: 54.938044,
  Fe: 55.845,
  Co: 58.933194,
  Ni: 58.6934,
  Cu: 63.546,
  Zn: 65.38,
  Ga: 69.723,
  Ge: 72.63,
  As: 74.921595,
  Se: 78.971,
  Br: 79.904,
  Kr: 83.798,
  Rb: 85.4678,
  Sr: 87.62,
  Y: 88.90584,
  Zr: 91.224,
  Nb: 92.90637,
  Mo: 95.95,
  Ru: 101.07,
  Rh: 102.9055,
  Pd: 106.42,
  Ag: 107.8682,
  Cd: 112.414,
  In: 114.818,
  Sn: 118.71,
  Sb: 121.76,
  Te: 127.6,
  I: 126.90447,
  Xe: 131.293,
  Cs: 132.90545196,
  Ba: 137.327,
  La: 138.90547,
  Ce: 140.116,
  Pr: 140.90766,
  Nd: 144.242,
  Sm: 150.36,
  Eu: 151.964,
  Gd: 157.25,
  Tb: 158.92535,
  Dy: 162.5,
  Ho: 164.93033,
  Er: 167.259,
  Tm: 168.93422,
  Yb: 173.045,
  Lu: 174.9668,
  Hf: 178.49,
  Ta: 180.94788,
  W: 183.84,
  Re: 186.207,
  Os: 190.23,
  Ir: 192.217,
  Pt: 195.084,
  Au: 196.966569,
  Hg: 200.592,
  Tl: 204.38,
  Pb: 207.2,
  Bi: 208.9804,
  Th: 232.0377,
  Pa: 231.03588,
  U: 238.02891,
};

export type AtomicMassTable = Readonly<Record<string, number>>;

export function lookupAtomicMass(
  symbol: string,
  table: AtomicMassTable = STANDARD_ATOMIC_MASSES,
): number | undefined {
  const canonical = persistChemicalSymbol(symbol);
  if (canonical.length === 0 || /\s/.test(canonical)) {
    return undefined;
  }
  const mass = table[canonical];
  return mass;
}
