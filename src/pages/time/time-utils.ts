import { isWeekend, toKey } from "@/data/dates";
import { HOLIDAYS, type Leave, type Person, type TimeEntry } from "@/data/mock";

export const leaveOn = (leaves: Leave[], personId: string, date: string) =>
    leaves.find((l) => l.personId === personId && l.status === "Approved" && date >= l.from && date <= l.to);

export const holidayOn = (person: Person, date: string) => HOLIDAYS.find((h) => h.date === date && h.country === person.country);

export const expectedMinutes = (person: Person, leaves: Leave[], date: Date) => {
    const k = toKey(date);
    if (isWeekend(date) || leaveOn(leaves, person.id, k) || holidayOn(person, k)) return 0;
    return (person.weeklyHours / 5) * 60;
};

export const sumMin = (entries: TimeEntry[]) => entries.reduce((s, e) => s + e.minutes, 0);

export type DayState = "confirmed" | "to-confirm" | "missing" | "upcoming" | "leave" | "holiday" | "weekend" | "today";

export const PROJECT_SHARES = (entries: TimeEntry[]) => {
    const m = new Map<string, number>();
    for (const e of entries) m.set(e.projectId, (m.get(e.projectId) ?? 0) + e.minutes);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
