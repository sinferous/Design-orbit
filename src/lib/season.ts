/**
 * Christmas season: 1 December to 1 January (local time), both days included.
 * Every Christmas touch checks this, so the theme turns itself on and off.
 */
export function isChristmasSeason(d: Date = new Date()): boolean {
  const m = d.getMonth();
  const day = d.getDate();
  return m === 11 || (m === 0 && day === 1);
}

/** Whole days left until 25 December of this year (0 on the day, negative after it). */
export function daysToChristmas(d: Date = new Date()): number {
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const christmas = new Date(d.getFullYear(), 11, 25);
  return Math.round((christmas.getTime() - today.getTime()) / 86_400_000);
}
