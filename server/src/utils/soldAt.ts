/** Stamp soldAt when stock hits 0; clear when restocked. Keep prior stamp if already sold. */
export function resolveSoldAt(
  stock: number,
  previous?: Date | string | null,
): Date | null {
  if (stock > 0) return null;
  if (previous != null && previous !== "") {
    const d = previous instanceof Date ? previous : new Date(previous);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}
