// The low-friction time capture pieces (redesign of PRD section 9):
//  - a timer that runs in the background and moves with you from task to task,
//  - one end-of-day card that is already filled in, confirmed with one click,
//  - a small manual form only for days you forgot.
import { useEffect, useMemo, useState } from "react";
import { Calendar, Check, Clock, PauseCircle, PlayCircle, Plus, SearchLg, SwitchHorizontal01, XClose } from "@/icons";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Select } from "@/components/base/select/select";
import { fmtDate, fmtMin, roundTo30 } from "@/data/dates";
import { CURRENT_USER_ID, INTERNAL_CATEGORIES, INTERNAL_ID, PROJECTS, projectById } from "@/data/mock";
import { type DraftLine, useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { VoiceField } from "@/components/app/voice";

export const useEntryLabel = () => {
    const { tasks } = useStore();
    return (projectId: string, taskId?: string, category?: string, note?: string) => {
        const p = projectById(projectId);
        const t = tasks.find((x) => x.id === taskId);
        return {
            title: t?.title ?? (note && !note.startsWith("meeting:") ? note : undefined) ?? category ?? p?.name ?? "Unknown",
            sub: [p?.name, t?.wp, !t && category ? null : null].filter(Boolean).join(" · "),
            project: p,
        };
    };
};

/* ------------------------------------------------------------------ */
/* Pick what you are working on                                        */
/* ------------------------------------------------------------------ */
export const TaskPicker = ({ isOpen, onClose, onPick, title = "What are you working on?" }: { isOpen: boolean; onClose: () => void; onPick: (v: { projectId: string; taskId?: string; category?: string }) => void; title?: string }) => {
    const { tasks, timer } = useStore();
    const [q, setQ] = useState("");
    const mine = useMemo(
        () =>
            tasks
                .filter((t) => t.status !== "Done" && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID))
                .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || a.due.localeCompare(b.due)),
        [tasks],
    );
    const match = (s: string) => s.toLowerCase().includes(q.toLowerCase());
    const list = mine.filter((t) => match(t.title) || match(projectById(t.projectId)?.name ?? ""));
    const others = tasks.filter((t) => t.status !== "Done" && !mine.includes(t) && q.length > 1 && (match(t.title) || match(projectById(t.projectId)?.name ?? "")));

    const Row = ({ projectId, taskId, category, label, sub }: { projectId: string; taskId?: string; category?: string; label: string; sub: string }) => {
        const p = projectById(projectId);
        const active = timer?.taskId === taskId && timer?.projectId === projectId && timer?.category === category;
        return (
            <button
                type="button"
                onClick={() => {
                    onPick({ projectId, taskId, category });
                    setQ("");
                }}
                className={cx("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-primary_hover", active && "bg-brand-primary")}
            >
                <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: p?.color }} />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-primary">{label}</span>
                    <span className="block truncate text-xs text-tertiary">{sub}</span>
                </span>
                {active ? (
                    <Badge size="sm" color="success">
                        Running
                    </Badge>
                ) : (
                    <PlayCircle className="size-5 text-fg-quaternary" />
                )}
            </button>
        );
    };

    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable>
            <Modal className="max-w-lg">
                <Dialog aria-label={title}>
                    <div className="p-5">
                        <div className="mb-3 flex items-center">
                            <h2 className="text-lg font-semibold text-primary">{title}</h2>
                            <button type="button" onClick={onClose} className="ml-auto rounded-md p-1 text-fg-quaternary hover:bg-primary_hover" aria-label="Close time entry">
                                <XClose className="size-5" />
                            </button>
                        </div>
                        <label className="flex items-center gap-2 rounded-lg px-3 py-2 ring-1 ring-primary ring-inset focus-within:ring-2 focus-within:ring-brand">
                            <SearchLg className="size-4 text-fg-quaternary" />
                            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a task or project" className="w-full bg-transparent text-sm text-primary outline-none placeholder:text-placeholder" />
                        </label>
                        <p className="mt-2 text-xs text-tertiary">The current task stops and its time is saved. One click, no form.</p>
                    </div>
                    <div className="max-h-[50vh] overflow-y-auto px-2 pb-2">
                        <p className="px-3 pb-1 text-xs font-semibold text-quaternary uppercase">Your tasks</p>
                        {list.map((t) => (
                            <Row key={t.id} projectId={t.projectId} taskId={t.id} label={t.title} sub={`${projectById(t.projectId)?.name}${t.wp ? ` · ${t.wp}` : ""} · due ${fmtDate(t.due)}`} />
                        ))}
                        {others.length > 0 && <p className="px-3 pt-3 pb-1 text-xs font-semibold text-quaternary uppercase">Other tasks</p>}
                        {others.map((t) => (
                            <Row key={t.id} projectId={t.projectId} taskId={t.id} label={t.title} sub={projectById(t.projectId)?.name ?? ""} />
                        ))}
                        <p className="px-3 pt-3 pb-1 text-xs font-semibold text-quaternary uppercase">Not on a task</p>
                        {INTERNAL_CATEGORIES.filter((c) => match(c) || !q).map((c) => (
                            <Row key={c} projectId={INTERNAL_ID} category={c} label={c} sub="SmartAvatar internal" />
                        ))}
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};

/* ------------------------------------------------------------------ */
/* Timer pill, always visible in the top bar                           */
/* ------------------------------------------------------------------ */
export const TimerPill = () => {
    const { timer, timerMinutes, startTimer, stopTimer } = useStore();
    const label = useEntryLabel();
    const [open, setOpen] = useState(false);
    const info = timer ? label(timer.projectId, timer.taskId, timer.category) : null;

    return (
        <>
            {timer && info ? (
                <div className="flex items-center gap-2 rounded-full bg-primary py-1 pr-1 pl-3 shadow-xs ring-1 ring-secondary ring-inset">
                    <span className="relative flex size-2.5">
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-fg-success-secondary opacity-60" />
                        <span className="relative inline-flex size-2.5 rounded-full bg-fg-success-secondary" />
                    </span>
                    <button type="button" onClick={() => setOpen(true)} className="flex max-w-56 items-center gap-2 text-left" title="Switch task">
                        <span className="truncate text-sm font-semibold text-secondary">{info.title}</span>
                        <span className="text-sm font-semibold whitespace-nowrap text-tertiary tabular-nums">{fmtMin(timerMinutes)}</span>
                    </button>
                    <button type="button" onClick={() => setOpen(true)} className="rounded-full p-1.5 text-fg-quaternary hover:bg-primary_hover" aria-label="Switch task" title="Switch task">
                        <SwitchHorizontal01 className="size-4" />
                    </button>
                    <button type="button" onClick={stopTimer} className="rounded-full p-1.5 text-fg-quaternary hover:bg-primary_hover" aria-label="Pause timer" title="Pause timer">
                        <PauseCircle className="size-4" />
                    </button>
                </div>
            ) : (
                <Button size="sm" color="secondary" iconLeading={PlayCircle} onClick={() => setOpen(true)}>
                    Start working
                </Button>
            )}
            <TaskPicker
                isOpen={open}
                onClose={() => setOpen(false)}
                onPick={(v) => {
                    startTimer(v);
                    setOpen(false);
                }}
            />
        </>
    );
};

/* ------------------------------------------------------------------ */
/* End-of-day card                                                     */
/* ------------------------------------------------------------------ */
const QUICK = [30, 60, 90, 120, 180, 240, 300];

export const ConfirmDayModal = ({ isOpen, onClose, date }: { isOpen: boolean; onClose: () => void; date: string }) => {
    const { buildDraft, confirmDay, tasks, me } = useStore();
    const label = useEntryLabel();
    const [lines, setLines] = useState<DraftLine[]>([]);
    const [openKey, setOpenKey] = useState<string | null>(null);
    const [seeded, setSeeded] = useState<string | null>(null);

    if (isOpen && seeded !== date) {
        setLines(buildDraft(date));
        setSeeded(date);
        setOpenKey(null);
    }
    if (!isOpen && seeded) setSeeded(null);

    const total = lines.reduce((s, l) => s + l.minutes, 0);
    const usual = (me.weeklyHours / 5) * 60;
    const set = (key: string, patch: Partial<DraftLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
    const taskOptions = [
        ...tasks.filter((t) => t.status !== "Done").map((t) => ({ id: `task:${t.id}`, label: t.title, supportingText: [projectById(t.projectId)?.name, t.wp].filter(Boolean).join(" · ") })),
        ...INTERNAL_CATEGORIES.map((c) => ({ id: `cat:${c}`, label: c, supportingText: "SmartAvatar internal" })),
    ];

    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable>
            <Modal className="max-w-xl">
                <Dialog aria-label="Confirm your day">
                    <div className="p-6">
                        <p className="text-sm font-semibold text-brand-secondary">{fmtDate(date)}</p>
                        <h2 className="mt-1 text-display-xs font-semibold text-primary">How did your day look?</h2>
                        <p className="mt-1 text-md text-tertiary">We filled this in from your timer and your Teams calendar. If it looks right, you are done.</p>

                        <div className="mt-5 flex flex-col gap-2">
                            {lines.map((l) => {
                                const info = label(l.projectId, l.taskId, l.category, l.note);
                                const open = openKey === l.key;
                                return (
                                    <div key={l.key} className={cx("rounded-xl p-3 ring-1 ring-inset", open ? "bg-brand-primary ring-brand" : "bg-secondary ring-transparent", l.minutes === 0 && "opacity-50")}>
                                        <div className="flex items-center gap-3">
                                            <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setOpenKey(open ? null : l.key)}>
                                                <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: info.project?.color }} />
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-semibold text-primary">{info.title}</span>
                                                    <span className="mt-0.5 flex items-center gap-2 text-xs text-tertiary">
                                                        {info.project?.name}
                                                        <Badge size="sm" type="modern" color="gray">
                                                            {l.source === "running" ? "Timer, still running" : l.source === "calendar" ? "From calendar" : l.source === "timer" ? "From timer" : "Added by you"}
                                                        </Badge>
                                                    </span>
                                                </span>
                                            </button>
                                            <div className="flex items-center rounded-lg bg-primary ring-1 ring-secondary ring-inset">
                                                <button type="button" className="px-2.5 py-1.5 text-fg-quaternary hover:text-fg-secondary" onClick={() => set(l.key, { minutes: Math.max(0, l.minutes - 30) })} aria-label="Subtract 30 minutes">
                                                    −
                                                </button>
                                                <span className="min-w-14 text-center text-sm font-semibold text-primary tabular-nums">{fmtMin(l.minutes)}</span>
                                                <button type="button" className="px-2.5 py-1.5 text-fg-quaternary hover:text-fg-secondary" onClick={() => set(l.key, { minutes: l.minutes + 30 })} aria-label="Add 30 minutes">
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                        {open && (
                                            <div className="mt-3 flex flex-col gap-3 pl-4">
                                                <div className="flex flex-wrap gap-2">
                                                    {QUICK.map((q) => (
                                                        <button
                                                            key={q}
                                                            type="button"
                                                            onClick={() => set(l.key, { minutes: q })}
                                                            className={cx("rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset", q === l.minutes ? "bg-brand-solid text-white ring-transparent" : "bg-primary text-secondary ring-primary")}
                                                        >
                                                            {fmtMin(q)}
                                                        </button>
                                                    ))}
                                                    <button type="button" onClick={() => set(l.key, { minutes: 0 })} className="rounded-full px-3 py-1 text-sm font-medium text-error-primary ring-1 ring-primary ring-inset">
                                                        Remove
                                                    </button>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <Select
                                                        size="sm"
                                                        aria-label="Move to another task"
                                                        placeholder="Move to another task"
                                                        items={taskOptions}
                                                        onSelectionChange={(k) => {
                                                            const v = String(k);
                                                            if (v.startsWith("task:")) {
                                                                const t = tasks.find((x) => x.id === v.slice(5));
                                                                if (t) set(l.key, { taskId: t.id, projectId: t.projectId, category: undefined, note: undefined });
                                                            } else set(l.key, { projectId: INTERNAL_ID, taskId: undefined, category: v.slice(4), note: undefined });
                                                        }}
                                                    >
                                                        {(item) => <Select.Item id={item.id} label={item.label} supportingText={item.supportingText} />}
                                                    </Select>
                                                    <input
                                                        maxLength={140}
                                                        placeholder="Note (optional)"
                                                        defaultValue={l.note && !l.meetingId ? l.note : ""}
                                                        onChange={(e) => set(l.key, { note: e.target.value })}
                                                        className="rounded-lg bg-primary px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset placeholder:text-placeholder focus:ring-2 focus:ring-brand"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-secondary"
                            onClick={() => {
                                const key = `added-${Date.now()}`;
                                setLines((ls) => [...ls, { key, projectId: INTERNAL_ID, category: "Administration", minutes: 30, source: "manual" }]);
                                setOpenKey(key);
                            }}
                        >
                            <Plus className="size-4" /> Add something I missed
                        </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 border-t border-secondary px-6 py-4">
                        <span className="text-sm text-tertiary">Total</span>
                        <span className="text-xl font-semibold text-primary">{fmtMin(total)}</span>
                        {total < usual && (
                            <Badge size="sm" color="warning">
                                Usually {fmtMin(usual)}
                            </Badge>
                        )}
                        <div className="ml-auto flex gap-2">
                            <Button color="tertiary" onClick={onClose}>
                                Later
                            </Button>
                            <Button
                                color="primary"
                                size="lg"
                                iconLeading={Check}
                                onClick={() => {
                                    confirmDay(date, lines);
                                    onClose();
                                }}
                            >
                                Looks right
                            </Button>
                        </div>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};

/* ------------------------------------------------------------------ */
/* Manual add, only for a day you forgot                               */
/* ------------------------------------------------------------------ */
export const AddTimeModal = ({ isOpen, onClose, date: initialDate, taskId: initialTaskId }: { isOpen: boolean; onClose: () => void; date: string; taskId?: string }) => {
    const { addEntry, tasks, setToast, isBlocked } = useStore();
    const [date, setDate] = useState(initialDate);
    const [target, setTarget] = useState<string | null>(initialTaskId ? `task:${initialTaskId}` : null);
    const [minutes, setMinutes] = useState(60);
    const [note, setNote] = useState("");
    useEffect(() => {
        if (!isOpen) return;
        setDate(initialDate);
        setTarget(initialTaskId ? `task:${initialTaskId}` : null);
        setMinutes(60);
        setNote("");
    }, [isOpen, initialDate, initialTaskId]);

    const options = [
        ...tasks.filter((t) => t.status !== "Done" || t.id === initialTaskId).map((t) => ({ id: `task:${t.id}`, label: t.title, supportingText: [projectById(t.projectId)?.name, t.wp].filter(Boolean).join(" · ") })),
        ...PROJECTS.filter((p) => p.id !== INTERNAL_ID).map((p) => ({ id: `proj:${p.id}`, label: `${p.name} (no task)`, supportingText: "Project" })),
        ...INTERNAL_CATEGORIES.map((c) => ({ id: `cat:${c}`, label: c, supportingText: "SmartAvatar internal" })),
    ];
    const chargeNote = (() => {
        if (!target) return null;
        const pid = target.startsWith("task:") ? tasks.find((t) => t.id === target.slice(5))?.projectId : target.startsWith("proj:") ? target.slice(5) : INTERNAL_ID;
        const p = projectById(pid);
        if (p?.chargeableFrom && date < p.chargeableFrom) return `${p.name} is chargeable from ${fmtDate(p.chargeableFrom)}. These hours are kept but marked not chargeable.`;
        return null;
    })();

    const save = () => {
        if (!target) return;
        let projectId = INTERNAL_ID;
        let taskId: string | undefined;
        let category: string | undefined;
        if (target.startsWith("task:")) {
            taskId = target.slice(5);
            projectId = tasks.find((t) => t.id === taskId)?.projectId ?? INTERNAL_ID;
        } else if (target.startsWith("proj:")) projectId = target.slice(5);
        else category = target.slice(4);
        if (isBlocked(taskId, "hours")) return setToast("This work package is frozen for hours. Ask the project manager.");
        addEntry({ date, projectId, taskId, category, minutes: roundTo30(minutes), note: note || undefined, source: "manual" });
        setToast(`${fmtMin(minutes)} added to ${fmtDate(date)}`);
        setTarget(null);
        setNote("");
        onClose();
    };

    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable>
            <Modal className="max-w-md">
                <Dialog aria-label="Add time">
                    <div className="flex flex-col gap-4 p-6">
                        <div>
                            <h2 className="text-lg font-semibold text-primary">Add time</h2>
                            <p className="mt-1 text-sm text-tertiary">For a day the timer missed. Usually you will not need this.</p>
                        </div>
                        <label className="flex flex-col gap-1.5">
                            <span className="text-sm font-medium text-secondary">Day</span>
                            <span className="flex items-center gap-2 rounded-lg px-3 py-2 shadow-xs ring-1 ring-primary ring-inset">
                                <Calendar className="size-4 text-fg-quaternary" />
                                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-transparent text-sm text-primary outline-none" />
                            </span>
                        </label>
                        <Select label="Task or category" placeholder="Pick a task" items={options} selectedKey={target} onSelectionChange={(k) => setTarget(String(k))}>
                            {(item) => <Select.Item id={item.id} label={item.label} supportingText={item.supportingText} />}
                        </Select>
                        <div>
                            <span className="text-sm font-medium text-secondary">Time</span>
                            <div className="mt-1.5 flex flex-wrap gap-2">
                                {QUICK.concat([360, 480]).map((q) => (
                                    <button key={q} type="button" onClick={() => setMinutes(q)} className={cx("rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset", q === minutes ? "bg-brand-solid text-white ring-transparent" : "bg-primary text-secondary ring-primary")}>
                                        {fmtMin(q)}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <label className="flex flex-col gap-1.5">
                            <span className="flex text-sm font-medium text-secondary">
                                Work note <span className="ml-auto font-normal text-tertiary">{note.length}/140 · optional</span>
                            </span>
                            <VoiceField><input value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} placeholder="What did you do?" className="rounded-lg px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand" /></VoiceField>
                        </label>
                        {chargeNote && <p className="rounded-lg bg-warning-primary px-3 py-2 text-sm text-warning-primary">{chargeNote}</p>}
                    </div>
                    <div className="flex justify-end gap-2 border-t border-secondary px-6 py-4">
                        <Button color="secondary" onClick={onClose}>
                            Cancel time entry
                        </Button>
                        <Button color="primary" isDisabled={!target} onClick={save}>
                            Add {fmtMin(minutes)}
                        </Button>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};

/* ------------------------------------------------------------------ */
/* Gentle 16:30 nudge (TIM-11), shown once, snoozable                  */
/* ------------------------------------------------------------------ */
export const EndOfDayNudge = ({ onOpen }: { onOpen: () => void }) => {
    const { now, settings, todayKey, isDayConfirmed, snoozedUntil, snooze } = useStore();
    const d = new Date(now);
    const [h, m] = settings.reminderTime.split(":").map(Number);
    const due = d.getHours() * 60 + d.getMinutes() >= h * 60 + m;
    const weekday = d.getDay() !== 0 && d.getDay() !== 6;
    if (!due || !weekday || isDayConfirmed(todayKey) || (snoozedUntil && snoozedUntil > now)) return null;
    return (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-primary px-4 py-3 ring-1 ring-brand ring-inset">
            <Clock className="size-5 text-fg-brand-primary" />
            <p className="text-sm font-medium text-brand-secondary">Your day is ready to check. It takes one click.</p>
            <div className="ml-auto flex gap-2">
                <Button size="sm" color="tertiary" onClick={() => snooze(60 * 60_000)}>
                    In an hour
                </Button>
                <Button size="sm" color="primary" onClick={onOpen}>
                    Check my day
                </Button>
            </div>
        </div>
    );
};
