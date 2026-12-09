/**
 * Non-negative least squares (Lawson–Hanson active set), pure TypeScript.
 * Minimizes ||A x - b||_2^2 subject to x >= 0.
 * A is m rows by n columns (row-major: A[row][col]).
 */

function dot(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    sum += a[i]! * b[i]!;
  }
  return sum;
}

function matVec(A: readonly (readonly number[])[], x: readonly number[]): number[] {
  return A.map((row) => dot(row, x));
}

function residualNormSquared(A: readonly (readonly number[])[], x: readonly number[], b: readonly number[]): number {
  const ax = matVec(A, x);
  let sum = 0;
  for (let i = 0; i < b.length; i += 1) {
    const d = ax[i]! - b[i]!;
    sum += d * d;
  }
  return sum;
}

function solveUnconstrainedLeastSquares(
  A: readonly (readonly number[])[],
  b: readonly number[],
  passive: readonly number[],
): number[] | undefined {
  const n = A[0]?.length ?? 0;
  if (passive.length === 0) {
    return new Array(n).fill(0);
  }
  // Normal equations for passive columns: (A_P^T A_P) z = A_P^T b
  const p = passive.length;
  const atA: number[][] = Array.from({ length: p }, () => new Array(p).fill(0));
  const atb = new Array(p).fill(0);
  for (let pi = 0; pi < p; pi += 1) {
    const colI = passive[pi]!;
    for (let pj = 0; pj < p; pj += 1) {
      const colJ = passive[pj]!;
      let s = 0;
      for (let row = 0; row < A.length; row += 1) {
        s += A[row]![colI]! * A[row]![colJ]!;
      }
      atA[pi]![pj] = s;
    }
    let sb = 0;
    for (let row = 0; row < A.length; row += 1) {
      sb += A[row]![colI]! * b[row]!;
    }
    atb[pi] = sb;
  }
  const z = solveSymmetricPositiveDefinite(atA, atb);
  if (z === undefined) {
    return undefined;
  }
  const x = new Array(n).fill(0);
  for (let pi = 0; pi < p; pi += 1) {
    x[passive[pi]!] = z[pi]!;
  }
  return x;
}

function solveSymmetricPositiveDefinite(matrix: number[][], rhs: number[]): number[] | undefined {
  const n = rhs.length;
  const a = matrix.map((row) => [...row]);
  const b = [...rhs];
  for (let col = 0; col < n; col += 1) {
    let pivot = a[col]![col]!;
    if (Math.abs(pivot) < 1e-14) {
      return undefined;
    }
    for (let row = col + 1; row < n; row += 1) {
      const factor = a[row]![col]! / pivot;
      for (let k = col; k < n; k += 1) {
        a[row]![k]! -= factor * a[col]![k]!;
      }
      b[row]! -= factor * b[col]!;
    }
  }
  const x = new Array(n).fill(0);
  for (let row = n - 1; row >= 0; row -= 1) {
    let s = b[row]!;
    for (let k = row + 1; k < n; k += 1) {
      s -= a[row]![k]! * x[k]!;
    }
    const diag = a[row]![row]!;
    if (Math.abs(diag) < 1e-14) {
      return undefined;
    }
    x[row] = s / diag;
  }
  return x;
}

export function nnlsLawsonHanson(
  A: readonly (readonly number[])[],
  b: readonly number[],
): number[] {
  const m = A.length;
  const n = A[0]?.length ?? 0;
  if (m === 0 || n === 0) {
    return [];
  }
  const x = new Array(n).fill(0);
  let passive: number[] = [];

  const maxIter = n * 8;
  for (let iter = 0; iter < maxIter; iter += 1) {
    const ax = matVec(A, x);
    const gradient = new Array(n).fill(0);
    for (let col = 0; col < n; col += 1) {
      let g = 0;
      for (let row = 0; row < m; row += 1) {
        g += A[row]![col]! * (ax[row]! - b[row]!);
      }
      gradient[col] = g;
    }

    let allNonNegative = true;
    for (let col = 0; col < n; col += 1) {
      if (!passive.includes(col) && gradient[col]! < -1e-12) {
        allNonNegative = false;
        break;
      }
    }
    if (allNonNegative) {
      break;
    }

    let enterCol = -1;
    let minGradient = 0;
    for (let col = 0; col < n; col += 1) {
      if (!passive.includes(col) && gradient[col]! < minGradient) {
        minGradient = gradient[col]!;
        enterCol = col;
      }
    }
    if (enterCol < 0) {
      break;
    }

    passive = [...passive, enterCol];
    let feasible = false;
    while (!feasible && passive.length > 0) {
      const candidate = solveUnconstrainedLeastSquares(A, b, passive);
      if (candidate === undefined) {
        passive = passive.filter((c) => c !== enterCol);
        break;
      }
      let alpha = 1;
      for (let pi = 0; pi < passive.length; pi += 1) {
        const col = passive[pi]!;
        if (candidate[col]! < 0) {
          const t = x[col]! / (x[col]! - candidate[col]!);
          if (t >= 0 && t < alpha) {
            alpha = t;
          }
        }
      }
      for (let col = 0; col < n; col += 1) {
        x[col] = x[col]! + alpha * (candidate[col]! - x[col]!);
      }
      const stillNegative = passive.filter((col) => x[col]! <= 1e-12);
      if (stillNegative.length > 0) {
        for (const col of stillNegative) {
          x[col] = 0;
          passive = passive.filter((c) => c !== col);
        }
      } else {
        feasible = true;
      }
    }
  }

  for (let col = 0; col < n; col += 1) {
    if (x[col]! < 0) {
      x[col] = 0;
    }
  }

  return x;
}

export function buildDenseMatrixFromColumns(
  nutrientIds: readonly string[],
  columns: readonly { unitColumnMgByNutrientId: ReadonlyMap<string, number> }[],
): number[][] {
  return nutrientIds.map((nutrientId) =>
    columns.map((column) => column.unitColumnMgByNutrientId.get(nutrientId) ?? 0),
  );
}

export function residualSumOfSquaresFromSolution(
  A: readonly (readonly number[])[],
  b: readonly number[],
  x: readonly number[],
): number {
  return residualNormSquared(A, x, b);
}