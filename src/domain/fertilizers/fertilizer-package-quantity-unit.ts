export const FERTILIZER_PACKAGE_QUANTITY_UNITS = ["G", "ML"] as const;

export type FertilizerPackageQuantityUnit =
  (typeof FERTILIZER_PACKAGE_QUANTITY_UNITS)[number];

export function isFertilizerPackageQuantityUnit(
  value: string,
): value is FertilizerPackageQuantityUnit {
  return (FERTILIZER_PACKAGE_QUANTITY_UNITS as readonly string[]).includes(value);
}

export function packageQuantityUnitForPhysicalState(
  physicalState: "SOLID" | "LIQUID",
): FertilizerPackageQuantityUnit {
  return physicalState === "LIQUID" ? "ML" : "G";
}