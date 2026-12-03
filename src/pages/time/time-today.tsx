// Time, Day view: the easy way to log hours (SRS 6.5 rules, no timer).
// 1. pick the day (Mon to Fri strip shows each day's total)
// 2. your tasks are already listed; tap +30m, +1h, +2h or +4h next to the one you worked on
// 3. meetings from your calendar: tap Add
// That is all. Hours are in 30-minute steps; a note is optional.
import { useState } from "react";
import { Calendar, Check, ChevronLeft, ChevronRight, MessageSquare01, Minus, Plus } from "@untitledui/icons";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { ProgressBar } from "@/components/base/progress-indicators/progress-indicators";
import { Select } from "@/components/base/select/select";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { Card } from "@/components/app/ui";
import { addDays, dayName, fmtDate, fmtMin, fromKey, startOfWeek, toKey } from "@/data/dates";
import { CURRENT_USER_ID, INTERNAL_CATEGORIES, INTERNAL_ID, MEETINGS, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { expectedMinutes, holidayOn, leaveOn } from "./time-utils";

const QUICK = [30, 60, 120, 240];

export const TimeToday = () => {
    const s = useStore();
    const { tasks, entriesFor, addEntry, updateEntry, removeEntry, todayKey, me, leaves, monthRecord, isBlocked, setToast } = s;
    const [day, setDay] = useState(todayKey);
    const [noteFor, setNoteFor] = useState<string | null>(null);
    const [extra, setExtra] = useState<string[]>([]);
    const d = fromKey(day);
    const monday = startOfWeek(d);
    const week = Array.from({ length: 5 }, (_, i) => addDays(monday, i));
    const entries = entriesFor(day);
    const total = entries.reduce((a, e) => a + e.minutes, 0);
    const expected = expectedMinutes(me, leaves, d) || (me.weeklyHours / 5) * 60;
    const locked = monthRecord(CURRENT_USER_ID, day.slice(0, 7)).status !== "Open";
    const lv = leaveOn(leaves, CURRENT_USER_ID, day);
    const hol = holidayOn(me, day);
    const future = day > toKey(addDays(new Date(s.now), 31));

    // Rows: my open tasks, plus anything already logged that day, plus internal categories I added.
    const myTasks = tasks.filter((t) => t.status !== "Done" && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID));
    type Row = { key: string; projectId: string; taskId?: string; category?: string; title: string; sub: string; color: string };
    const rows: Row[] = myTasks.map((t) => ({ key: `t:${t.id}`, projectId: t.projectId, taskId: t.id, title: t.title, sub: `${projectById(t.projectId)?.name}${t.wp ? ` · ${t.wp}` : ""}`, color: projectById(t.projectId)?.color ?? "#98A2B3" }));
    for (const e of entries) {
        const key = e.taskId ? `t:${e.taskId}` : `c:${e.category ?? e.projectId}`;
        if (rows.some((r) => r.key === key) || e.note?.startsWith("meeting:")) continue;
        const t = tasks.find((x) => x.id === e.taskId);
        rows.push({ key, projectId: e.projectId, taskId: e.taskId, category: e.category, title: t?.title ?? e.category ?? projectById(e.projectId)?.name ?? "", sub: projectById(e.projectId)?.name ?? "", color: projectById(e.projectId)?.color ?? "#98A2B3" });
    }
    for (const c of extra) if (!rows.some((r) => r.key === `c:${c}`)) rows.push({ key: `c:${c}`, projectId: INTERNAL_ID, category: c, title: c, sub: "SmartAvatar internal", color: projectById(INTERNAL_ID)!.color });

    const rowEntries = (r: Row) => entries.filter((e) => (r.taskId ? e.taskId === r.taskId : !e.taskId && e.category === r.category && !e.note?.startsWith("meeting:")));
    const rowMin = (r: Row) => rowEntries(r).reduce((a, e) => a + e.minutes, 0);
    const guard = (r: Row) => {
        if (locked) { setToast("This month is confirmed. Withdraw it in Month to change hours."); return false; }
        if (future) { setToast("Hours can be logged up to one month ahead."); return false; }
        if (isBlocked(r.taskId, "hours")) { setToast("This work package is frozen for hours."); return false; }
        return true;
    };
    const change = (r: Row, delta: number) => {
        if (!guard(r)) return;
        const list = rowEntries(r);
        const next = Math.max(0, rowMin(r) + delta);
        if (list.length) {
            list.forEach((e, i) => (i === 0 && next > 0 ? updateEntry(e.id, { minutes: next }) : removeEntry(e.id)));
        } else if (next > 0) addEntry({ date: day, projectId: r.projectId, taskId: r.taskId, category: r.category, minutes: next, source: "manual" });
        setToast(delta > 0 ? `+${fmtMin(delta)} on ${r.title}` : `${r.title}: ${fmtMin(next)}`);
    };
    const setNote = (r: Row, note: string) => rowEntries(r).forEach((e) => updateEntry(e.id, { note: note || undefined }));

    const meetings = MEETINGS.filter((m) => m.date === day && m.attendees.includes(CURRENT_USER_ID));
    const loggedMeetings = new Set(entries.map((e) => e.note));
    const pct = Math.min(100, Math.round((total / expected) * 100));
    const filled = rows.filter((r) => rowMin(r) > 0);
    const empty = rows.filter((r) => rowMin(r) === 0);

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
            {/* 1. Day picker */}
            <div className="flex items-center gap-2">
                <Button size="sm" color="secondary" iconLeading={ChevronLeft} aria-label="Previous week" onClick={() => setDay(toKey(addDays(monday, -7)))} />
                <div className="grid flex-1 grid-cols-5 gap-2">
                    {week.map((w) => {
                        const k = toKey(w);
                        const m = entriesFor(k).reduce((a, e) => a + e.minutes, 0);
                        const off = leaveOn(leaves, CURRENT_USER_ID, k) || holidayOn(me, k);
                        return (
                            <button key={k} type="button" onClick={() => setDay(k)} className={cx("flex flex-col items-center rounded-xl px-2 py-2.5 ring-1 ring-inset transition", k === day ? "bg-brand-solid text-white ring-transparent" : "bg-primary text-secondary ring-secondary hover:bg-primary_hover")}>
                                <span className="text-xs font-semibold">{k === todayKey ? "Today" : dayName(w)}</span>
                                <span className={cx("text-sm font-semibold", k === day ? "text-white" : "text-primary")}>{off ? "Off" : m ? fmtMin(m) : "–"}</span>
                            </button>
                        );
                    })}
                </div>
                <Button size="sm" color="secondary" iconLeading={ChevronRight} aria-label="Next week" onClick={() => setDay(toKey(addDays(monday, 7)))} />
            </div>

            {/* Day summary */}
            <Card>
                <div className="flex items-end gap-4">
                    <div>
                        <p className="text-sm text-tertiary">{dayName(d)} {fmtDate(d)}</p>
                        <p className="text-display-sm font-semibold text-primary">{fmtMin(total)} <span className="text-lg font-medium text-tertiary">of {fmtMin(expected)}</span></p>
                        {total < expected && <p className="text-sm font-medium text-secondary">{fmtMin(expected - total)} left to log</p>}
                    </div>
                    {total >= expected && <Badge size="md" color="success">Day complete</Badge>}
                    {locked && <Badge size="md" color="gray">Month confirmed, read only</Badge>}
                </div>
                <div className="mt-4"><ProgressBar value={pct} /></div>
                {(lv || hol) && <p className="mt-3 text-sm text-tertiary">{lv ? (lv.type === "Holiday" ? "You are on leave this day." : `${lv.type}.`) : `${hol!.name}.`} No hours expected.</p>}
            </Card>

            {/* 2. Tasks with one-tap hours */}
            <section>
                <div className="mb-3 flex items-baseline">
                    <h2 className="text-lg font-semibold text-primary">What did you work on?</h2>
                    <span className="ml-auto text-sm text-tertiary">Tap to add time</span>
                </div>
                <ul className="flex flex-col gap-2">
                    {[...filled, ...empty].map((r) => {
                        const m = rowMin(r);
                        const note = rowEntries(r).find((e) => e.note)?.note;
                        return (
                            <li key={r.key} className={cx("rounded-xl bg-primary p-4 shadow-xs ring-1 ring-inset", m ? "ring-brand" : "ring-secondary")}>
                                <div className="flex flex-wrap items-center gap-3">
                                    <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: r.color }} />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-semibold text-primary">{r.title}</p>
                                        <p className="truncate text-xs text-tertiary">{r.sub}</p>
                                    </div>
                                    {m > 0 && (
                                        <div className="flex items-center rounded-lg bg-brand-primary ring-1 ring-brand ring-inset">
                                            <button type="button" aria-label="30 minutes less" onClick={() => change(r, -30)} className="p-2 text-fg-brand-secondary hover:text-fg-brand-primary"><Minus className="size-4" /></button>
                                            <span className="min-w-14 text-center text-sm font-semibold text-brand-secondary tabular-nums">{fmtMin(m)}</span>
                                            <button type="button" aria-label="30 minutes more" onClick={() => change(r, 30)} className="p-2 text-fg-brand-secondary hover:text-fg-brand-primary"><Plus className="size-4" /></button>
                                        </div>
                                    )}
                                    <div className="flex gap-1.5">
                                        {QUICK.map((q) => (
                                            <button key={q} type="button" onClick={() => change(r, q)} disabled={locked} className="rounded-full px-3 py-1.5 text-sm font-semibold text-secondary ring-1 ring-primary ring-inset hover:bg-brand-primary hover:text-brand-secondary hover:ring-brand disabled:opacity-40">
                                                +{fmtMin(q)}
                                            </button>
                                        ))}
                                    </div>
                                    {m > 0 && (
                                        <button type="button" aria-label="Add a note" title="Add a note (optional)" onClick={() => setNoteFor(noteFor === r.key ? null : r.key)} className={cx("rounded-md p-1.5 hover:bg-secondary", note ? "text-fg-brand-primary" : "text-fg-quaternary")}>
                                            <MessageSquare01 className="size-4" />
                                        </button>
                                    )}
                                </div>
                                {noteFor === r.key && (
                                    <input autoFocus defaultValue={note ?? ""} maxLength={140} placeholder="What did you do? (optional, 140 characters)" onBlur={(e) => { setNote(r, e.target.value); setNoteFor(null); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} className="mt-3 w-full rounded-lg px-3 py-2 text-sm text-primary ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand" />
                                )}
                            </li>
                        );
                    })}
                </ul>
                <div className="mt-3 w-72">
                    <Select size="sm" aria-label="Something else" placeholder="+ Something else (admin, training…)" items={INTERNAL_CATEGORIES.map((c) => ({ id: c, label: c, supportingText: "SmartAvatar internal" }))} selectedKey={null} onSelectionChange={(k) => k && setExtra((x) => [...x, String(k)])}>
                        {(i) => <Select.Item id={i.id} label={i.label} supportingText={i.supportingText} />}
                    </Select>
                </div>
            </section>

            {/* 3. Meetings */}
            {meetings.length > 0 && (
                <section>
                    <h2 className="mb-3 text-lg font-semibold text-primary">Meetings this day</h2>
                    <ul className="flex flex-col gap-2">
                        {meetings.map((m) => {
                            const added = loggedMeetings.has(`meeting:${m.id}`);
                            return (
                                <li key={m.id} className="flex items-center gap-3 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
                                    <FeaturedIcon icon={Calendar} color="gray" theme="light" size="sm" />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-semibold text-primary">{m.title}</p>
                                        <p className="text-xs text-tertiary">{m.start} · {fmtMin(m.minutes)} · {projectById(m.projectId)?.name}</p>
                                    </div>
                                    {added ? (
                                        <Badge size="sm" color="success">Added</Badge>
                                    ) : (
                                        <Button size="sm" color="secondary" iconLeading={Check} isDisabled={locked} onClick={() => { addEntry({ date: day, projectId: m.projectId, category: m.projectId === INTERNAL_ID ? "Internal meetings" : undefined, minutes: m.minutes, start: m.start, note: `meeting:${m.id}`, source: "calendar" }); setToast(`${m.title} added`); }}>
                                            Add {fmtMin(m.minutes)}
                                        </Button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            {/* 4. Handover for the other office */}
            {day === todayKey && <HandoverCard key={day} day={day} />}
        </div>
    );
};

const HANDOVER_FIELDS = [
    { id: "done", label: "Finished today", ph: "For example: homepage mobile layout uploaded." },
    { id: "doing", label: "Still working on", ph: "What you pick up tomorrow." },
    { id: "blocked", label: "Stuck on", ph: "Leave empty if nothing." },
    { id: "question", label: "Question for the other office", ph: "They answer before you start tomorrow." },
] as const;

const HandoverCard = ({ day }: { day: string }) => {
    const { handovers, addHandover, setToast } = useStore();
    const mine = handovers.find((h) => h.by === CURRENT_USER_ID && h.date === day);
    const [v, setV] = useState({ done: mine?.done ?? "", doing: mine?.doing ?? "", blocked: mine?.blocked ?? "", question: mine?.question ?? "" });
    const [open, setOpen] = useState(!mine);
    if (!open && mine)
        return (
            <Card>
                <div className="flex items-center gap-3">
                    <Badge size="md" color="success">Handover sent</Badge>
                    <p className="flex-1 truncate text-sm text-tertiary">{mine.done || mine.doing}</p>
                    <Button size="sm" color="link-gray" onClick={() => setOpen(true)}>Edit</Button>
                </div>
            </Card>
        );
    return (
        <Card>
            <h2 className="text-lg font-semibold text-primary">End of day handover</h2>
            <p className="mt-1 text-sm text-tertiary">Two lines for the other office. They read it first thing tomorrow, so nobody needs to ask on WhatsApp.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
                {HANDOVER_FIELDS.map((f) => (
                    <label key={f.id} className="flex flex-col gap-1">
                        <span className="text-sm font-medium text-secondary">{f.label}</span>
                        <textarea rows={2} maxLength={280} value={v[f.id]} placeholder={f.ph} onChange={(e) => setV({ ...v, [f.id]: e.target.value })} className="w-full rounded-lg bg-primary px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand" />
                    </label>
                ))}
            </div>
            <div className="mt-4 flex justify-end">
                <Button size="sm" isDisabled={!v.done.trim() && !v.doing.trim()} onClick={() => { addHandover({ by: CURRENT_USER_ID, date: day, ...v }); setOpen(false); setToast("Handover sent. It shows on Today for your team."); }}>
                    Send handover
                </Button>
            </div>
        </Card>
    );
};