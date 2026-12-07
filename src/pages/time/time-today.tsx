// Time, Day view: the easy way to log hours (SRS 6.5 rules, no timer).
// 1. pick the day (Mon to Fri strip shows each day's total)
// 2. your tasks are already listed; press + (30 minutes) or +1h next to the one you worked on
// 3. meetings from your calendar: tap Add
// That is all. Hours are in 30-minute steps; a note is optional.
import { useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, MessageSquare01, Minus, Plus } from "@/icons";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { ProgressBarCircle } from "@/components/base/progress-indicators/progress-circles";
import { Select } from "@/components/base/select/select";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { Card } from "@/components/app/ui";
import { addDays, dayName, fmtDate, fmtMin, fromKey, startOfWeek, toKey } from "@/data/dates";
import { CURRENT_USER_ID, INTERNAL_CATEGORIES, INTERNAL_ID, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { expectedMinutes, holidayOn, leaveOn } from "./time-utils";
import { VoiceField } from "@/components/app/voice";

export const TimeToday = () => {
    const s = useStore();
    const { tasks, meetings: allMeetings, entriesFor, addEntry, updateEntry, removeEntry, todayKey, me, leaves, monthRecord, isBlocked, setToast } = s;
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

    const meetings = allMeetings.filter((m) => m.date === day && m.attendees.includes(CURRENT_USER_ID));
    const loggedMeetings = new Set(entries.map((e) => e.note));
    const pct = Math.min(100, Math.round((total / expected) * 100));
    const filled = rows.filter((r) => rowMin(r) > 0);
    const empty = rows.filter((r) => rowMin(r) === 0);

    const Row = ({ r }: { r: Row }) => {
        const m = rowMin(r);
        const note = rowEntries(r).find((e) => e.note)?.note;
        return (
            <li className={cx("px-5 py-3", m > 0 && "bg-brand-primary_alt")}>
                <div className="flex items-center gap-3">
                    <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: r.color }} />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-primary">{r.title}</p>
                        <p className="truncate text-sm text-tertiary">{note ? `“${note}”` : r.sub}</p>
                    </div>
                    {m > 0 && (
                        <button type="button" aria-label="Add a note" title={note ? "Edit note" : "Add a note (optional)"} onClick={() => setNoteFor(noteFor === r.key ? null : r.key)} className={cx("rounded-md p-2 hover:bg-primary_hover", note ? "text-fg-brand-primary" : "text-fg-quaternary")}>
                            <MessageSquare01 className="size-4" />
                        </button>
                    )}
                    {/* One control per row: minus, hours, plus (30-minute steps) */}
                    <div className={cx("flex shrink-0 items-center rounded-lg ring-1 ring-inset", m ? "bg-primary ring-brand" : "bg-primary ring-primary")}>
                        <button type="button" aria-label="30 minutes less" disabled={!m || locked} onClick={() => change(r, -30)} className="p-2 text-fg-quaternary hover:text-fg-secondary disabled:opacity-30"><Minus className="size-4" /></button>
                        <span className={cx("w-16 text-center text-sm font-semibold tabular-nums", m ? "text-brand-secondary" : "text-quaternary")}>{m ? fmtMin(m) : "0h"}</span>
                        <button type="button" aria-label="30 minutes more" disabled={locked} onClick={() => change(r, 30)} className="p-2 text-fg-brand-secondary hover:text-fg-brand-primary disabled:opacity-30"><Plus className="size-4" /></button>
                    </div>
                    <Button size="sm" color="secondary" isDisabled={locked} onClick={() => change(r, 60)} className="hidden shrink-0 sm:inline-flex">+1h</Button>
                </div>
                {noteFor === r.key && (
                    <VoiceField><input autoFocus defaultValue={note ?? ""} maxLength={140} placeholder="What did you do? (optional, 140 characters)" onBlur={(e) => { setNote(r, e.target.value); setNoteFor(null); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} className="mt-3 w-full rounded-lg bg-primary px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand" /></VoiceField>
                )}
            </li>
        );
    };

    return (
        <div className="flex flex-col gap-6">
            {/* 1. Pick the day: the week as five tabs, each with its total */}
            <div className="flex items-center gap-2 rounded-xl bg-primary p-2 shadow-xs ring-1 ring-secondary ring-inset">
                <Button size="sm" color="tertiary" iconLeading={ChevronLeft} aria-label="Previous week" onClick={() => setDay(toKey(addDays(monday, -7)))} />
                <div className="grid flex-1 grid-cols-5 gap-1">
                    {week.map((w) => {
                        const k = toKey(w);
                        const m = entriesFor(k).reduce((a, e) => a + e.minutes, 0);
                        const off = leaveOn(leaves, CURRENT_USER_ID, k) || holidayOn(me, k);
                        const sel = k === day;
                        return (
                            <button key={k} type="button" onClick={() => setDay(k)} className={cx("flex flex-col items-center rounded-lg px-2 py-2 transition", sel ? "bg-brand-primary ring-2 ring-brand-solid ring-inset" : "hover:bg-primary_hover")}>
                                <span className={cx("text-xs font-medium", sel ? "text-brand-secondary" : "text-tertiary")}>{k === todayKey ? "Today" : `${dayName(w)} ${w.getDate()}`}</span>
                                <span className={cx("text-md font-semibold tabular-nums", sel ? "text-brand-secondary" : off ? "text-quaternary" : m ? "text-primary" : "text-quaternary")}>{off ? "Off" : m ? fmtMin(m) : "–"}</span>
                            </button>
                        );
                    })}
                </div>
                <Button size="sm" color="tertiary" iconLeading={ChevronRight} aria-label="Next week" onClick={() => setDay(toKey(addDays(monday, 7)))} />
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                {/* 2. What did you work on: one list, logged rows first */}
                <section className="min-w-0 rounded-xl bg-primary shadow-xs ring-1 ring-secondary ring-inset">
                    <div className="flex flex-wrap items-start gap-3 border-b border-secondary px-5 py-4">
                        <div className="min-w-0 flex-1">
                            <h2 className="text-lg font-semibold text-primary">What did you work on?</h2>
                            <p className="text-sm text-tertiary">Press + to add 30 minutes, or +1h. Your tasks are already listed.</p>
                        </div>
                        <div className="w-64">
                            <Select size="sm" aria-label="Something else" placeholder="+ Something else" items={INTERNAL_CATEGORIES.map((c) => ({ id: c, label: c, supportingText: "SmartAvatar internal" }))} selectedKey={null} onSelectionChange={(k) => k && setExtra((x) => [...x, String(k)])}>
                                {(i) => <Select.Item id={i.id} label={i.label} supportingText={i.supportingText} />}
                            </Select>
                        </div>
                    </div>
                    {filled.length > 0 && (
                        <>
                            <p className="bg-secondary_subtle px-5 py-2 text-xs font-semibold text-tertiary">LOGGED · {fmtMin(filled.reduce((a, r) => a + rowMin(r), 0))}</p>
                            <ul className="divide-y divide-secondary">{filled.map((r) => <Row key={r.key} r={r} />)}</ul>
                        </>
                    )}
                    {empty.length > 0 && (
                        <>
                            <p className="border-t border-secondary bg-secondary_subtle px-5 py-2 text-xs font-semibold text-tertiary">NOT LOGGED YET · {empty.length}</p>
                            <ul className="divide-y divide-secondary">{empty.map((r) => <Row key={r.key} r={r} />)}</ul>
                        </>
                    )}
                </section>

                {/* 3. Day summary, meetings and handover */}
                <div className="flex min-w-0 flex-col gap-6">
                    <Card>
                        <p className="text-sm font-medium text-tertiary">{day === todayKey ? "Today" : dayName(d)}, {fmtDate(d)}</p>
                        <div className="mt-3 flex items-center gap-4">
                            <ProgressBarCircle size="xxs" value={pct} />
                            <div className="min-w-0">
                                <p className="whitespace-nowrap text-display-xs font-semibold text-primary tabular-nums">{fmtMin(total)}</p>
                                <p className="text-sm text-tertiary">of {fmtMin(expected)} expected</p>
                            </div>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                            {total >= expected ? <Badge size="md" color="success">Day complete</Badge> : <Badge size="md" color="warning">{fmtMin(expected - total)} left to log</Badge>}
                            {locked && <Badge size="md" color="gray">Month confirmed, read only</Badge>}
                        </div>
                        {(lv || hol) && <p className="mt-3 text-sm text-tertiary">{lv ? (lv.type === "Holiday" ? "You are on leave this day." : `${lv.type}.`) : `${hol!.name}.`} No hours expected.</p>}
                    </Card>

                    <Card title={<span className="block"><span className="block text-md font-semibold text-primary">Meetings this day</span><span className="block text-sm font-normal text-tertiary">Add a meeting to your hours in one click.</span></span>}>
                        {meetings.length === 0 ? <p className="rounded-lg bg-secondary px-4 py-5 text-center text-sm text-tertiary">No meetings this day.</p> : (
                            <ul className="flex flex-col gap-3">
                                {meetings.map((m) => {
                                    const added = loggedMeetings.has(`meeting:${m.id}`);
                                    return (
                                        <li key={m.id} className="flex items-center gap-3">
                                            <FeaturedIcon icon={Calendar} color="gray" theme="modern" size="sm" />
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-semibold text-primary">{m.title}</p>
                                                <p className="text-xs text-tertiary">{m.start} · {fmtMin(m.minutes)}</p>
                                            </div>
                                            {added ? <Badge size="sm" color="success">Added</Badge> : (
                                                <Button size="sm" color="secondary" isDisabled={locked} onClick={() => { addEntry({ date: day, projectId: m.projectId, category: m.projectId === INTERNAL_ID ? "Internal meetings" : undefined, minutes: m.minutes, start: m.start, note: `meeting:${m.id}`, source: "calendar" }); setToast(`${m.title} added to Time.`); }}>Add to Time</Button>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </Card>

                    {day === todayKey && <HandoverCard key={day} day={day} />}
                </div>
            </div>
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
                    <Button size="sm" color="link-gray" onClick={() => setOpen(true)}>Edit handover</Button>
                </div>
            </Card>
        );
    return (
        <Card>
            <h2 className="text-lg font-semibold text-primary">End of day handover</h2>
            <p className="mt-1 text-sm text-tertiary">Two lines for the other office. They read it first thing tomorrow, so nobody needs to ask on WhatsApp.</p>
            <div className="mt-4 flex flex-col gap-3">
                {HANDOVER_FIELDS.map((f) => (
                    <label key={f.id} className="flex flex-col gap-1">
                        <span className="text-sm font-medium text-secondary">{f.label}</span>
                        <VoiceField><textarea rows={2} maxLength={280} value={v[f.id]} placeholder={f.ph} onChange={(e) => setV({ ...v, [f.id]: e.target.value })} className="w-full rounded-lg bg-primary px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand" /></VoiceField>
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