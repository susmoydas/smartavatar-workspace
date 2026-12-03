// Calendar (SRS 6.4, CAL-1 to CAL-12): meetings, deadlines, contract dates and leave in one month.
// Built from Untitled UI parts: the Untitled date-picker Calendar on the side for navigation, Toggles for
// layers, Badges for events, ButtonGroup for Month and Week. Drag a deadline to move it (FR-034).
import { useState } from "react";
import { CalendarDate, getLocalTimeZone, today as ariaToday } from "@internationalized/date";
import { ChevronLeft, ChevronRight, Plus } from "@untitledui/icons";
import { useNavigate } from "react-router";
import { Calendar as UCalendar } from "@/components/application/date-picker/calendar";
import { Button } from "@/components/base/buttons/button";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { Toggle } from "@/components/base/toggle/toggle";
import { Card, PageHeader, PersonAvatar } from "@/components/app/ui";
import { MONTHS, addDays, dayName, fmtDate, fmtMin, isWeekend, startOfWeek, toKey } from "@/data/dates";
import { CURRENT_USER_ID, DELIVERABLES, HOLIDAYS, MEETINGS, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

type Ev = { id: string; kind: "meeting" | "due" | "contract" | "leave" | "holiday"; label: string; color?: string; tint?: string; ink?: string; taskId?: string; personId?: string };

export const CalendarPage = () => {
    const { tasks, leaves, todayKey, now, me, setToast, updateTask, toastUndo, isManager, isBlocked } = useStore();
    const nav = useNavigate();
    const [cursor, setCursor] = useState(() => new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1));
    const [mode, setMode] = useState<"month" | "week">("month");
    const [layers, setLayers] = useState({ meetings: true, deadlines: true, leave: true, holidays: true });
    const [selected, setSelected] = useState(todayKey);
    const [dragId, setDragId] = useState<string | null>(null);
    const [over, setOver] = useState<string | null>(null);
    const canEdit = (taskId: string) => {
        const t = tasks.find((x) => x.id === taskId)!;
        return isManager || t.accountable === CURRENT_USER_ID || t.responsible.includes(CURRENT_USER_ID);
    };

    const eventsOn = (k: string): Ev[] => {
        const out: Ev[] = [];
        if (layers.holidays) HOLIDAYS.filter((h) => h.date === k && h.country === me.country).forEach((h) => out.push({ id: `h${h.name}`, kind: "holiday", label: h.name }));
        if (layers.deadlines) {
            DELIVERABLES.filter((d) => d.due === k).forEach((d) => out.push({ id: `c${d.code}`, kind: "contract", label: `${d.code} ${d.title}` }));
            tasks.filter((t) => t.due === k && t.status !== "Done" && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID)).forEach((t) => out.push({ id: `t${t.id}`, kind: "due", label: t.title, taskId: t.id, color: projectById(t.projectId)?.color }));
        }
        if (layers.meetings) MEETINGS.filter((m) => m.date === k && m.attendees.includes(CURRENT_USER_ID)).forEach((m) => out.push({ id: m.id, kind: "meeting", label: `${m.start} ${m.title}`, tint: projectById(m.projectId)?.tint, ink: projectById(m.projectId)?.ink, color: projectById(m.projectId)?.color }));
        if (layers.leave) leaves.filter((l) => l.status === "Approved" && k >= l.from && k <= l.to).forEach((l) => out.push({ id: `l${l.id}`, kind: "leave", label: `${l.personId === CURRENT_USER_ID ? "You" : personById(l.personId)?.name.split(" ")[0]} · ${l.type === "Holiday" ? "Paid time off" : "Away"}`, personId: l.personId }));
        return out;
    };

    const drop = (k: string, id?: string) => {
        const t = tasks.find((x) => x.id === (id || dragId));
        setDragId(null);
        setOver(null);
        if (!t || t.due === k) return;
        if (isBlocked(t.id, "date changes")) return setToast("This work package is frozen for date changes.");
        toastUndo(`“${t.title}” moved to ${fmtDate(k)}`);
        updateTask(t.id, { due: k }, `Due date ${fmtDate(t.due)} → ${fmtDate(k)}`);
    };

    const Pill = ({ e }: { e: Ev }) => {
        const base = "flex w-full items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 text-left text-xs font-medium";
        if (e.kind === "due")
            return (
                <span
                    draggable={canEdit(e.taskId!)}
                    onDragStart={(ev) => { ev.dataTransfer.setData("text/plain", e.taskId!); setDragId(e.taskId!); }}
                    onDragEnd={() => { setDragId(null); setOver(null); }}
                    onClick={(ev) => { ev.stopPropagation(); nav(`/tasks?open=${e.taskId}`); }}
                    title={canEdit(e.taskId!) ? "Drag to another day to move the due date" : e.label}
                    className={cx(base, "cursor-grab bg-primary ring-1 ring-secondary ring-inset hover:bg-primary_hover", dragId === e.taskId && "opacity-40")}
                >
                    <span className="size-1.5 shrink-0 rounded-full bg-error-solid" />
                    <span className="truncate text-secondary">{e.label}</span>
                </span>
            );
        if (e.kind === "meeting") return <span className={base} style={{ background: e.tint, color: e.ink }}><span className="size-1.5 shrink-0 rounded-full" style={{ background: e.color }} /><span className="truncate">{e.label}</span></span>;
        if (e.kind === "contract") return <span className={cx(base, "bg-brand-primary font-semibold text-brand-secondary")} title="Contract date: never moves">◆ <span className="truncate">{e.label}</span></span>;
        if (e.kind === "leave") return <span className={cx(base, "bg-warning-primary text-warning-primary")}>{e.label}</span>;
        return <span className={cx(base, "bg-secondary text-tertiary")}>{e.label}</span>;
    };

    // grid days
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const start = mode === "month" ? startOfWeek(new Date(y, m, 1)) : startOfWeek(new Date(selected));
    const count = mode === "month" ? Math.ceil(((new Date(y, m + 1, 0).getDate() + ((new Date(y, m, 1).getDay() + 6) % 7)) / 7)) * 7 : 7;
    const days = Array.from({ length: count }, (_, i) => addDays(start, i));
    const sel = new Date(selected);
    const selEvents = eventsOn(selected);
    const upcoming = Array.from({ length: 14 }, (_, i) => toKey(addDays(new Date(now), i))).flatMap((k) => eventsOn(k).filter((e) => e.kind === "due" || e.kind === "contract").map((e) => ({ ...e, k }))).slice(0, 6);
    const ariaValue = new CalendarDate(sel.getFullYear(), sel.getMonth() + 1, sel.getDate());

    return (
        <>
            <PageHeader
                title="Calendar"
                subtitle="Meetings, deadlines and leave together. Drag a deadline to move it."
                actions={
                    <>
                        <Button color="secondary" onClick={() => nav("/leave?tab=leave&request=1")}>Plan leave</Button>
                        <Button iconLeading={Plus} onClick={() => setToast("New meeting: SmartAvatar only, Outlook event, or Outlook with a Teams link")}>New meeting</Button>
                    </>
                }
            />
            <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
                <section className="overflow-hidden rounded-xl bg-primary shadow-xs ring-1 ring-secondary ring-inset">
                    <header className="flex flex-wrap items-center gap-3 border-b border-secondary px-5 py-4">
                        <div className="flex size-14 flex-col items-center justify-center overflow-hidden rounded-lg ring-1 ring-secondary ring-inset">
                            <span className="w-full bg-secondary text-center text-[10px] font-semibold text-quaternary uppercase">{MONTHS[new Date(now).getMonth()].slice(0, 3)}</span>
                            <span className="text-lg font-bold text-brand-secondary">{new Date(now).getDate()}</span>
                        </div>
                        <div>
                            <p className="text-lg font-semibold text-primary">{mode === "month" ? `${MONTHS[m]} ${y}` : `Week of ${fmtDate(start)}`}</p>
                            <p className="text-sm text-tertiary">{fmtDate(days[0])} – {fmtDate(days[days.length - 1])}</p>
                        </div>
                        <div className="ml-auto flex items-center gap-2">
                            <Button size="sm" color="secondary" iconLeading={ChevronLeft} aria-label="Previous" onClick={() => (mode === "month" ? setCursor(new Date(y, m - 1, 1)) : setSelected(toKey(addDays(sel, -7))))} />
                            <Button size="sm" color="secondary" onClick={() => { setCursor(new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1)); setSelected(todayKey); }}>Today</Button>
                            <Button size="sm" color="secondary" iconLeading={ChevronRight} aria-label="Next" onClick={() => (mode === "month" ? setCursor(new Date(y, m + 1, 1)) : setSelected(toKey(addDays(sel, 7))))} />
                            <ButtonGroup selectedKeys={[mode]} onSelectionChange={(k) => { const v = [...k][0]; if (v) setMode(v as "month" | "week"); }}>
                                <ButtonGroupItem id="month">Month</ButtonGroupItem>
                                <ButtonGroupItem id="week">Week</ButtonGroupItem>
                            </ButtonGroup>
                        </div>
                    </header>
                    <div className="grid grid-cols-7 border-b border-secondary bg-secondary_alt text-xs font-semibold text-quaternary">
                        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="px-3 py-2">{d}</div>)}
                    </div>
                    <div className="grid grid-cols-7">
                        {days.map((d) => {
                            const k = toKey(d);
                            const ev = eventsOn(k);
                            const inMonth = mode === "week" || d.getMonth() === m;
                            const max = mode === "week" ? 12 : 3;
                            return (
                                <div
                                    key={k}
                                    onClick={() => setSelected(k)}
                                    onDragOver={(e) => { if (dragId || e.dataTransfer.types.includes("text/plain")) { e.preventDefault(); setOver(k); } }}
                                    onDragLeave={() => setOver((o) => (o === k ? null : o))}
                                    onDrop={(e) => { e.preventDefault(); drop(k, e.dataTransfer.getData("text/plain")); }}
                                    className={cx(
                                        "flex cursor-pointer flex-col gap-1 border-r border-b border-secondary p-2 [&:nth-child(7n)]:border-r-0",
                                        mode === "week" ? "min-h-80" : "min-h-30",
                                        !inMonth && "bg-secondary_alt",
                                        isWeekend(d) && inMonth && "bg-secondary_alt/60",
                                        selected === k && "ring-2 ring-brand ring-inset",
                                        over === k && "bg-brand-primary",
                                    )}
                                >
                                    <span className={cx("flex size-6 items-center justify-center rounded-full text-xs font-semibold", k === todayKey ? "bg-brand-solid text-white" : inMonth ? "text-secondary" : "text-quaternary")}>{d.getDate()}</span>
                                    {ev.slice(0, max).map((e) => <Pill key={e.id} e={e} />)}
                                    {ev.length > max && <span className="px-1.5 text-xs font-semibold text-tertiary">{ev.length - max} more…</span>}
                                </div>
                            );
                        })}
                    </div>
                </section>

                <aside className="flex flex-col gap-6">
                    <Card>
                        <UCalendar
                            aria-label="Pick a day"
                            value={ariaValue}
                            onChange={(v) => { const k = `${v.year}-${String(v.month).padStart(2, "0")}-${String(v.day).padStart(2, "0")}`; setSelected(k); setCursor(new Date(v.year, v.month - 1, 1)); }}
                            highlightedDates={[ariaToday(getLocalTimeZone())]}
                        />
                    </Card>
                    <Card title={`${dayName(sel)} ${fmtDate(sel)}`}>
                        {selEvents.length === 0 ? <p className="text-sm text-tertiary">Nothing on this day.</p> : (
                            <ul className="flex flex-col gap-2">
                                {selEvents.map((e) => (
                                    <li key={e.id} className="flex items-center gap-2 text-sm">
                                        {e.personId ? <PersonAvatar id={e.personId} size="xs" /> : <span className="size-2 rounded-full" style={{ background: e.kind === "due" ? "#F04438" : e.color ?? "#98A2B3" }} />}
                                        <span className="text-secondary">{e.label}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {selected >= todayKey && !isWeekend(sel) && (
                            <div className="mt-4 flex flex-wrap gap-2">
                                <Button size="sm" color="secondary" onClick={() => nav(`/leave?tab=leave&request=1&from=${selected}`)}>Plan leave</Button>
                                <Button size="sm" color="secondary" onClick={() => nav("/tasks?new=1")}>Task due this day</Button>
                            </div>
                        )}
                    </Card>
                    <Card title="Coming up">
                        <ul className="flex flex-col gap-2.5">
                            {upcoming.map((e) => (
                                <li key={e.id + e.k} className="flex items-center gap-3 text-sm">
                                    <span className="w-12 font-semibold text-brand-secondary">{fmtDate(e.k).slice(0, 5)}</span>
                                    <span className="truncate text-secondary">{e.label}</span>
                                </li>
                            ))}
                        </ul>
                    </Card>
                    <Card title="Layers">
                        <div className="flex flex-col gap-3">
                            {(Object.keys(layers) as (keyof typeof layers)[]).map((k) => (
                                <Toggle key={k} label={k === "leave" ? "Team leave" : k === "deadlines" ? "Deadlines and contract dates" : k.charAt(0).toUpperCase() + k.slice(1)} isSelected={layers[k]} onChange={(v) => setLayers({ ...layers, [k]: v })} />
                            ))}
                        </div>
                        <p className="mt-4 text-xs text-tertiary">Meetings take {fmtMin(30)} to 1h; they are added to your hours from Time.</p>
                    </Card>
                </aside>
            </div>
        </>
    );
};
