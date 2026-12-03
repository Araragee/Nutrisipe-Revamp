const pad = (n: number) => String(n).padStart(2, '0');

/** Local YYYY-MM-DD (the API stores plan dates at UTC midnight of that day). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** Monday-start week containing `d`. */
export function weekOf(d = new Date()) {
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return { days, from: ymd(days[0]!), to: ymd(days[6]!) };
}

export const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-US', o);

export const greeting = (h = new Date().getHours()) => (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');

/** Today's index (0 = Mon) inside its week. */
export const todayIndex = () => (new Date().getDay() + 6) % 7;
