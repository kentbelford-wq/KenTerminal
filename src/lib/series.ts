export const sma = (values: number[], n: number): (number | null)[] => {
  let sum = 0;
  return values.map((v, k) => {
    sum += v - (k >= n ? values[k - n]! : 0);
    return k >= n - 1 ? sum / n : null;
  });
};

/** Index to 100 at position `from`. */
export const rebase = (values: number[], from: number): number[] => values.map((v) => (v / values[from]!) * 100);
