export function setsEqual(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  if (left.size !== right.size) {
    return false;
  }
  for (const value of left) {
    if (!right.has(value)) {
      return false;
    }
  }
  return true;
}

export function detectFormulationPath(
  candidateFertilizerIds: readonly string[],
  referencePositiveDoseFertilizerIds: ReadonlySet<string>,
): "identity" | "nnls" {
  const candidateSet = new Set(candidateFertilizerIds);
  return setsEqual(candidateSet, referencePositiveDoseFertilizerIds) ? "identity" : "nnls";
}