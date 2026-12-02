// Calendar (PRD section 11): meetings, deadlines and leave together, each layer with its own switch.
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "@untitledui/icons";
import { useNavigate } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Toggle } from "@/components/base/toggle/toggle";
import { Card, PageHeader } from "@/components/app/ui";
import { MONTHS, isWeekend, toKey } from "@/data/dates";
import { CURRENT_USER_ID, DELIVERABLES, HOLIDAYS, MEETINGS, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

export const CalendarPage = () => {
    const { tasks, leaves, todayKey, now, me, setToast, updateTask, toastUndo, isManager } = useStore();
    const [dragId, setDragId] = useState<string | null>(null);
    const [overKey, setOverKey] = useState<string | null>(null);
    // FR-034: people may move a due date by drag only when they may edit the task.
    const canEdit = (t: (typeof tasks)[number]) => isManager || t.accountable === CURRENT_USER_ID || t.responsible.includes(CURRENT_USER_ID);
    const drop = (k: string, id?: string) => {
        const t = tasks.find((x) => x.id === (id || dragId));
        setDragId(null);
        setOverKey(null);
        if (!t || t.due === k) return;
        toastUndo(`Due date of “${t.title}” moved to ${k.split("-").reverse().join("-")}`);
        updateTask(t.id, { due: k }, `Due date ${t.due.split("-").reverse().join("-")} → ${k.split("-").reverse().join("-")}`);
    };
    const nav = useNavigate();
    const [offset, setOffset] = useState(0);
    const [layers, setLayers] = useState({ meetings: true, deadlines: true, leave: true, holidays: true });
    const [menu, setMenu] = useState<string | null>(null);
    const ref = new Date(new Date(now).getFullYear(), new Date(now).getMonth() + offset, 1);
    const y = ref.getFullYear();
    const m = ref.getMonth();
    const first = (new Date(y, m, 1).getDay() + 6) % 7;
    const days: (Date | null)[] = [...Array(first).fill(null)];
    for (let d = new Date(y, m, 1); d.getMonth() === m; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(d);

    return (
        <>
            <PageHeader
                title="Calendar"
                subtitle="Synced two ways with your Outlook calendar. Drag a deadline to another day to move it."
                actions={
                    <>
                        <Button color="secondary" onClick={() => nav("/leave?request=1")}>Plan leave</Button>
                        <Button iconLeading={Plus} onClick={() => setToast("New meeting: choose SmartAvatar only, Outlook, or Outlook with Teams")}>New meeting</Button>
                    </>
                }
            />
            <div className="grid gap-6 xl:grid-cols-[1fr_240px]">
                <Card>
                    <div className="mb-4 flex items-center gap-2">
                        <Button size="sm" color="secondary" iconLeading={ChevronLeft} aria-label="Previous" onClick={() => setOffset((o) => o - 1)} />
                        <Button size="sm" color="secondary" iconLeading={ChevronRight} aria-label="Next" onClick={() => setOffset((o) => o + 1)} />
                        <h2 className="ml-2 text-lg font-semibold text-primary">{MONTHS[m]} {y}</h2>
                        {offset !== 0 && <Button size="sm" color="link-color" onClick={() => setOffset(0)}>Today</Button>}
                    </div>
                    <div className="grid grid-cols-7 border-t border-l border-secondary text-xs">
                        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                            <div key={d} className="border-r border-b border-secondary bg-secondary px-2 py-1.5 font-semibold text-tertiary">{d}</div>
                        ))}
                        {days.map((d, i) => {
                            if (!d) return <div key={`b${i}`} className="min-h-28 border-r border-b border-secondary bg-secondary_alt" />;
                            const k = toKey(d);
                            const meet = layers.meetings ? MEETINGS.filter((x) => x.date === k && x.attendees.includes(CURRENT_USER_ID)) : [];
                            const due = layers.deadlines ? tasks.filter((t) => t.due === k && t.status !== "Done" && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID)) : [];
                            const contract = layers.deadlines ? DELIVERABLES.filter((x) => x.due === k) : [];
                            const lv = layers.leave ? leaves.filter((l) => l.status !== "Declined" && k >= l.from && k <= l.to) : [];
                            const hol = layers.holidays ? HOLIDAYS.filter((h) => h.date === k && h.country === me.country) : [];
                            return (
                                <div key={k} className={cx("group relative min-h-28 border-r border-b border-secondary p-1.5", isWeekend(d) && "bg-secondary_alt", overKey === k && "bg-brand-primary ring-2 ring-brand ring-inset")} onClick={() => setMenu(menu === k ? null : k)} onDragOver={(e) => { if (dragId || e.dataTransfer.types.includes("text/plain")) { e.preventDefault(); setOverKey(k); } }} onDragLeave={() => setOverKey((o) => (o === k ? null : o))} onDrop={(e) => { e.preventDefault(); drop(k, e.dataTransfer.getData("text/plain")); }}>
                                    <div className="flex items-center">
                                        <span className={cx("flex size-6 items-center justify-center rounded-full text-xs font-semibold", k === todayKey ? "bg-brand-solid text-white" : "text-secondary")}>{d.getDate()}</span>
                                        <Plus className="ml-auto size-3.5 text-fg-quaternary opacity-0 group-hover:opacity-100" />
                                    </div>
                                    <div className="mt-1 flex flex-col gap-0.5">
                                        {hol.map((h) => <span key={h.name} className="truncate rounded bg-secondary px-1 text-[11px] text-tertiary">{h.name}</span>)}
                                        {meet.map((x) => <span key={x.id} className="truncate rounded px-1 text-[11px] font-medium" style={{ background: projectById(x.projectId)?.tint, color: projectById(x.projectId)?.ink }}>{x.start} {x.title}</span>)}
                                        {due.map((t) => (
                                            <span
                                                key={t.id}
                                                draggable={canEdit(t)}
                                                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", t.id); setDragId(t.id); }}
                                                onDragEnd={() => { setDragId(null); setOverKey(null); }}
                                                onClick={(e) => e.stopPropagation()}
                                                title={canEdit(t) ? "Drag to another day to move the due date" : "You cannot change this task"}
                                                className={cx("truncate rounded bg-error-primary px-1 text-[11px] font-medium text-error-primary", canEdit(t) && "cursor-grab active:cursor-grabbing", dragId === t.id && "opacity-40")}
                                            >
                                                Due: {t.title}{t.recurrence ? " ↻" : ""}
                                            </span>
                                        ))}
                                        {contract.map((x) => <span key={x.code} title="Contract date from the Grant Agreement: it never moves" className="truncate rounded bg-brand-primary px-1 text-[11px] font-semibold text-brand-secondary">Contract: {x.code} {x.title}</span>)}
                                        {lv.map((l) => <span key={l.id} className="truncate rounded bg-warning-primary px-1 text-[11px] text-warning-primary">{personById(l.personId)?.name.split(" ")[0]} · {l.type === "Holiday" ? "Paid time off" : "Away"}</span>)}
                                    </div>
                                    {menu === k && (
                                        <div className="absolute top-8 left-2 z-20 w-44 rounded-lg bg-primary p-1 shadow-lg ring-1 ring-secondary" onClick={(e) => e.stopPropagation()}>
                                            {!isWeekend(d) && k >= todayKey && <button type="button" className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-primary_hover" onClick={() => nav(`/leave?request=1&from=${k}`)}>Plan leave</button>}
                                            <button type="button" className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-primary_hover" onClick={() => { setToast("New meeting on " + k.split("-").reverse().join("-")); setMenu(null); }}>New meeting</button>
                                            <button type="button" className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-primary_hover" onClick={() => nav("/tasks?new=1")}>New task due this day</button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </Card>
                <Card title="Layers">
                    <div className="flex flex-col gap-4">
                        {(Object.keys(layers) as (keyof typeof layers)[]).map((k) => (
                            <Toggle key={k} label={k === "leave" ? "Team leave" : k.charAt(0).toUpperCase() + k.slice(1)} isSelected={layers[k]} onChange={(v) => setLayers({ ...layers, [k]: v })} />
                        ))}
                    </div>
                    <div className="mt-6 flex flex-col gap-2 text-xs text-tertiary">
                        <span className="flex items-center gap-2"><Badge size="sm" color="error">Due</Badge> Your deadlines</span>
                        <span className="flex items-center gap-2"><Badge size="sm" color="warning">Away</Badge> Team leave</span>
                    </div>
                </Card>
            </div>
        </>
    );
};
