export function aggregateReferencePositiveDoses(
  doses: readonly { fertilizerId: string; quantity: number }[],
  positiveThreshold = 0,
): {
  doseByFertilizerId: Map<string, number>;
  positiveFertilizerIds: Set<string>;
} {
  const doseByFertilizerId = new Map<string, number>();
  const positiveFertilizerIds = new Set<string>();
  for (const dose of doses) {
    if (dose.quantity <= positiveThreshold) {
      continue;
    }
    positiveFertilizerIds.add(dose.fertilizerId);
    doseByFertilizerId.set(
      dose.fertilizerId,
      (doseByFertilizerId.get(dose.fertilizerId) ?? 0) + dose.quantity,
    );
  }
  return { doseByFertilizerId, positiveFertilizerIds };
}