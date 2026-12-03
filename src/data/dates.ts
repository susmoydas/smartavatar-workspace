// Date helpers. The whole company works on Amsterdam time; dates show as day-month-year (PRD section 4).

export const pad = (n: number) => String(n).padStart(2, "0");

/** ISO key "YYYY-MM-DD" in local time. */
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromKey = (k: string) => {
    const [y, m, d] = k.split("-").map(Number);
    return new Date(y, m - 1, d);
};

/** "18-11-2026" */
export const fmtDate = (d: Date | string) => {
    const x = typeof d === "string" ? fromKey(d) : d;
    return `${pad(x.getDate())}-${pad(x.getMonth() + 1)}-${x.getFullYear()}`;
};

/** "18-11" */
export const fmtShort = (d: Date | string) => fmtDate(d).slice(0, 5);

export const addDays = (d: Date, n: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
};

export const startOfWeek = (d: Date) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const day = (x.getDay() + 6) % 7; // Monday = 0
    return addDays(x, -day);
};

export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const dayName = (d: Date) => WEEKDAYS[(d.getDay() + 6) % 7];

export const weekNumber = (d: Date) => {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
};

/** Minutes as "2h 30m", "45m", "8h". */
export const fmtMin = (min: number) => {
    const m = Math.round(min);
    const h = Math.floor(m / 60);
    const r = m % 60;
    if (!h) return `${r}m`;
    return r ? `${h}h ${r}m` : `${h}h`;
};

/** Hours as "7.5h". */
export const fmtHours = (min: number) => `${Math.round((min / 60) * 10) / 10}h`;

/** Round to the PRD's 30 minute unit (TIM-2). Anything from 10 minutes counts as at least 30. */
export const roundTo30 = (min: number) => {
    if (min <= 0) return 0;
    if (min < 10) return 0;
    return Math.max(30, Math.round(min / 30) * 30);
};

export const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export const minutesToHHMM = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

export const workdaysInMonth = (year: number, month: number) => {
    const days: Date[] = [];
    const d = new Date(year, month, 1);
    while (d.getMonth() === month) {
        if (!isWeekend(d)) days.push(new Date(d));
        d.setDate(d.getDate() + 1);
    }
    return days;
};

/** PRD section 10: 1 person-month = 143.3 hours. */
export const PERSON_MONTH_HOURS = 143.3;

/** Hours Dhaka is ahead of Amsterdam on a given day (5 in winter, 4 in summer). */
export const bdOffsetHours = (d: Date = new Date()) => {
    const h = (tz: string) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(d));
    return (h("Asia/Dhaka") - h("Europe/Amsterdam") + 24) % 24;
};

/** "10:00" Amsterdam time → "10:00 NL · 15:00 BD" so both teams read the same moment. */
export const fmtBothZones = (hhmm: string, d: Date = new Date()) => {
    const [h, m] = hhmm.split(":").map(Number);
    const bd = (h + bdOffsetHours(d)) % 24;
    return `${hhmm} NL · ${pad(bd)}:${pad(m)} BD`;
};
