export type PackageContentUnit = "G" | "KG" | "ML" | "L";

export function isPackageContentUnit(value: string): value is PackageContentUnit {
  return value === "G" || value === "KG" || value === "ML" || value === "L";
}