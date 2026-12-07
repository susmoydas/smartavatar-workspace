// Calendar (SRS 6.4, CAL-1 to CAL-12): meetings, deadlines, contract dates and leave in one month.
// Untitled calendar pattern: full-width grid, toolbar with period, Today and Month/Week,
// legend chips that switch layers on and off, then the selected day and Coming up below. Drag a deadline to move it (FR-034).
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "@/icons";
import { useNavigate } from "react-router";
import { Button } from "@/components/base/buttons/button";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { Card, PageHeader, PersonAvatar } from "@/components/app/ui";
import { MeetingModal } from "@/components/app/meeting-modal";
import { MONTHS, addDays, dayName, fmtBothZones, fmtDate, isWeekend, startOfWeek, toKey } from "@/data/dates";
import { CURRENT_USER_ID, DELIVERABLES, HOLIDAYS, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

type Ev = { id: string; kind: "meeting" | "due" | "contract" | "leave" | "holiday"; label: string; color?: string; tint?: string; ink?: string; taskId?: string; personId?: string };

export const CalendarPage = () => {
    const { tasks, leaves, meetings, todayKey, now, me, setToast, updateTask, toastUndo, isManager, isBlocked } = useStore();
    const nav = useNavigate();
    const [cursor, setCursor] = useState(() => new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1));
    const [mode, setMode] = useState<"month" | "week">("month");
    const [layers, setLayers] = useState({ meetings: true, deadlines: true, leave: true, holidays: true });
    const [selected, setSelected] = useState(todayKey);
    const [dragId, setDragId] = useState<string | null>(null);
    const [over, setOver] = useState<string | null>(null);
    const [meetingOpen, setMeetingOpen] = useState(false);
    const canEdit = (taskId: string) => {
        const t = tasks.find((x) => x.id === taskId)!;
        return isManager || t.accountable === CURRENT_USER_ID || t.responsible.includes(CURRENT_USER_ID);
    };

    const eventsOn = (k: string): Ev[] => {
        const out: Ev[] = [];
        if (layers.holidays) HOLIDAYS.filter((h) => h.date === k && h.country === me.country).forEach((h) => out.push({ id: `h${h.name}`, kind: "holiday", label: h.name }));
        if (layers.deadlines) {
            DELIVERABLES.filter((d) => d.due === k).forEach((d) => out.push({ id: `c${d.code}`, kind: "contract", label: `${d.code} ${d.title}`, color: "#7A5AF8", tint: "#F4F3FF", ink: "#5925DC" }));
            tasks.filter((t) => t.due === k && t.status !== "Done" && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID)).forEach((t) => {
                const project = projectById(t.projectId);
                out.push({ id: `t${t.id}`, kind: "due", label: t.title, taskId: t.id, color: project?.color, tint: project?.tint, ink: project?.ink });
            });
        }
        if (layers.meetings) meetings.filter((m) => m.date === k && m.attendees.includes(CURRENT_USER_ID)).forEach((m) => out.push({ id: m.id, kind: "meeting", label: `${m.start} ${m.title}`, tint: projectById(m.projectId)?.tint, ink: projectById(m.projectId)?.ink, color: projectById(m.projectId)?.color }));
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

    const KIND = {
        meeting: { dot: "bg-blue-500", chip: "bg-utility-blue-50 text-utility-blue-700 ring-utility-blue-200" },
        due: { dot: "bg-error-solid", chip: "bg-error-50 text-error-700 ring-error-200" },
        contract: { dot: "bg-purple-500", chip: "bg-utility-purple-50 text-utility-purple-700 ring-utility-purple-200" },
        leave: { dot: "bg-warning-solid", chip: "bg-warning-primary text-warning-primary ring-warning" },
        holiday: { dot: "bg-fg-quaternary", chip: "bg-secondary text-tertiary ring-secondary" },
    } as const;
    const Pill = ({ e, full }: { e: Ev; full?: boolean }) => {
        const k = KIND[e.kind];
        const drag = e.kind === "due" && canEdit(e.taskId!);
        const className = cx("flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium ring-1 ring-inset", k.chip, drag && "cursor-grab hover:shadow-xs", dragId === e.taskId && "opacity-40");
        const style = e.tint && e.ink ? { backgroundColor: e.tint, color: e.ink, borderColor: `${e.color ?? e.ink}66` } : undefined;
        const content = <><span className={cx("size-1.5 shrink-0 rounded-full", k.dot)} /><span className={full ? "line-clamp-2" : "truncate"}>{e.label}</span></>;
        if (e.taskId) {
            return (
                <button
                    type="button"
                    draggable={drag}
                    onDragStart={drag ? (ev) => { ev.dataTransfer.setData("text/plain", e.taskId!); setDragId(e.taskId!); } : undefined}
                    onDragEnd={() => { setDragId(null); setOver(null); }}
                    onClick={(ev) => { ev.stopPropagation(); nav(`/tasks?open=${e.taskId}`); }}
                    aria-label={`Open task: ${e.label}`}
                    title={drag ? `${e.label} · drag to another day to move it` : e.label}
                    style={style}
                    className={className}
                >
                    {content}
                </button>
            );
        }
        return <span title={e.label} style={style} className={className}>{content}</span>;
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

    return (
        <>
            <PageHeader
                title="Calendar"
                actions={
                    <>
                        <Button color="secondary" onClick={() => nav("/leave?tab=leave&request=1")}>Request leave</Button>
                        <Button iconLeading={Plus} onClick={() => setMeetingOpen(true)}>New meeting</Button>
                        <MeetingModal isOpen={meetingOpen} onClose={() => setMeetingOpen(false)} date={selected} />
                    </>
                }
            />

            <section className="rounded-xl bg-primary shadow-xs ring-1 ring-secondary ring-inset">
                {/* Toolbar: period and navigation left, view switch right; filters as a legend underneath */}
                <header className="flex flex-col gap-4 border-b border-secondary px-5 py-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1">
                            <Button size="sm" color="tertiary" iconLeading={ChevronLeft} aria-label={`Previous ${mode}`} onClick={() => (mode === "month" ? setCursor(new Date(y, m - 1, 1)) : setSelected(toKey(addDays(sel, -7))))} />
                            <Button size="sm" color="tertiary" iconLeading={ChevronRight} aria-label={`Next ${mode}`} onClick={() => (mode === "month" ? setCursor(new Date(y, m + 1, 1)) : setSelected(toKey(addDays(sel, 7))))} />
                        </div>
                        <p className="text-lg font-semibold text-primary">{mode === "month" ? `${MONTHS[m]} ${y}` : `${fmtDate(days[0]).slice(0, 5)} – ${fmtDate(days[6])}`}</p>
                        <Button size="sm" color="secondary" onClick={() => { setCursor(new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1)); setSelected(todayKey); }}>Go to today</Button>
                        <div className="ml-auto">
                            <ButtonGroup selectedKeys={[mode]} onSelectionChange={(k) => { const v = [...k][0]; if (v) setMode(v as "month" | "week"); }}>
                                <ButtonGroupItem id="month">Month</ButtonGroupItem>
                                <ButtonGroupItem id="week">Week</ButtonGroupItem>
                            </ButtonGroup>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="mr-1 text-sm text-tertiary">Show:</span>
                        {([["meetings", "Meetings", "bg-blue-500"], ["deadlines", "Deadlines", "bg-error-solid"], ["leave", "Team leave", "bg-warning-solid"], ["holidays", "Holidays", "bg-fg-quaternary"]] as const).map(([key, label, dot]) => (
                            <button key={key} type="button" aria-pressed={layers[key]} onClick={() => setLayers({ ...layers, [key]: !layers[key] })} className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset transition", layers[key] ? "bg-primary text-secondary ring-primary" : "bg-secondary text-quaternary line-through ring-secondary")}>
                                <span className={cx("size-2 rounded-full", layers[key] ? dot : "bg-fg-disabled")} />{label}
                            </button>
                        ))}
                    </div>
                </header>

                <div className="grid grid-cols-7 border-b border-secondary text-xs font-semibold text-tertiary">
                    {days.slice(0, 7).map((d) => <div key={d.getDay()} className={cx("px-3 py-2.5", mode === "week" && toKey(d) === todayKey && "text-brand-secondary")}>{dayName(d)}</div>)}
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
                                    "flex min-w-0 cursor-pointer flex-col gap-1 border-r border-b border-secondary p-1.5 transition [&:nth-child(7n)]:border-r-0",
                                    mode === "week" ? "min-h-96" : "min-h-32",
                                    !inMonth ? "bg-secondary_subtle" : isWeekend(d) ? "bg-secondary_subtle" : "hover:bg-primary_hover",
                                    selected === k && "bg-brand-primary_alt ring-2 ring-brand-solid ring-inset",
                                    over === k && "bg-brand-primary",
                                )}
                            >
                                <button
                                    type="button"
                                    aria-label={`Select ${fmtDate(d)}`}
                                    aria-pressed={selected === k}
                                    onClick={(e) => { e.stopPropagation(); setSelected(k); }}
                                    className={cx("mb-0.5 flex size-7 items-center justify-center rounded-full text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand", k === todayKey ? "bg-brand-solid text-white" : inMonth ? "text-secondary hover:bg-primary" : "text-quaternary")}
                                >
                                    {d.getDate()}
                                </button>
                                {ev.slice(0, max).map((e) => <Pill key={e.id} e={e} full={mode === "week"} />)}
                                {ev.length > max && <span className="px-1.5 text-xs font-semibold text-brand-secondary">+{ev.length - max} more</span>}
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* Below the grid: the day you clicked, and the next two weeks */}
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <Card title={<span className="block"><span className="block text-md font-semibold text-primary">{selected === todayKey ? "Today" : dayName(sel)}, {fmtDate(sel)}</span><span className="block text-sm font-normal text-tertiary">Click any day in the calendar to see it here.</span></span>}>
                    {selEvents.length === 0 ? <p className="rounded-lg bg-secondary px-4 py-6 text-center text-sm text-tertiary">Nothing on this day.</p> : (
                        <ul className="flex flex-col gap-2">
                            {selEvents.map((e) => (
                                <li key={e.id} className="flex items-center gap-3">
                                    {e.personId ? <PersonAvatar id={e.personId} size="xs" /> : <span className={cx("size-2.5 shrink-0 rounded-full", KIND[e.kind].dot)} />}
                                    <span className="min-w-0 flex-1 truncate text-sm text-secondary">{e.label}</span>
                                    {e.taskId && <Button size="sm" color="link-color" onClick={() => nav(`/tasks?open=${e.taskId}`)}>Open task</Button>}
                                </li>
                            ))}
                        </ul>
                    )}
                    {selected >= todayKey && !isWeekend(sel) && (
                        <div className="mt-4 flex flex-wrap gap-2 border-t border-secondary pt-4">
                            <Button size="sm" color="secondary" onClick={() => nav(`/leave?tab=leave&request=1&from=${selected}`)}>Request leave</Button>
                            <Button size="sm" color="secondary" onClick={() => nav("/tasks?new=1")}>Assign task</Button>
                        </div>
                    )}
                </Card>
                <Card title={<span className="block"><span className="block text-md font-semibold text-primary">Coming up</span><span className="block text-sm font-normal text-tertiary">Deadlines and contract dates in the next two weeks.</span></span>}>
                    {upcoming.length === 0 ? <p className="rounded-lg bg-secondary px-4 py-6 text-center text-sm text-tertiary">Nothing due in the next two weeks.</p> : (
                        <ul className="divide-y divide-secondary">
                            {upcoming.map((e) => {
                                const d = new Date(e.k);
                                return (
                                    <li key={e.id + e.k} className="flex items-center gap-3 py-2.5">
                                        <span className="flex w-12 shrink-0 flex-col items-center rounded-lg py-1 ring-1 ring-secondary ring-inset">
                                            <span className="text-xs font-medium text-tertiary">{dayName(d)}</span>
                                            <span className="text-md font-semibold text-primary">{d.getDate()}</span>
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-semibold text-primary">{e.label}</span>
                                            <span className="block text-xs text-tertiary">{e.kind === "contract" ? "Contract date, never moves" : `Task deadline · ${fmtBothZones("17:00", d)}`}</span>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Card>
            </div>
        </>
    );
};
