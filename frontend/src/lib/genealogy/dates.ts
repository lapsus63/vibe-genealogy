export function chronologicalDateValue(date?: string): number {
  if (!date) return Number.POSITIVE_INFINITY;
  const isoDate = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDate) return Date.UTC(Number(isoDate[1]), Number(isoDate[2]) - 1, Number(isoDate[3]));
  const dayFirstDate = date.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (dayFirstDate) return Date.UTC(Number(dayFirstDate[3]), Number(dayFirstDate[2]) - 1, Number(dayFirstDate[1]));
  const year = date.match(/\d{4}/);
  return year ? Date.UTC(Number(year[0]), 0, 1) : Number.POSITIVE_INFINITY;
}
