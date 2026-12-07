// Client-side store standing in for the backend. State is kept in localStorage so the
// prototype remembers what you did. Every write goes through these actions, the same
// place the real API calls will go later.
import { type PropsWithChildren, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { fromKey, hhmm, roundTo30, toKey } from "@/data/dates";
import {
    CURRENT_USER_ID,
    EXPENSES,
    type Expense,
    INBOX,
    INTERNAL_ID,
    type InboxItem,
    LEAVES,
    type Leave,
    MEETINGS,
    type Meeting,
    PEOPLE,
    PROJECTS,
    type Project,
    type Role,
    TASKS,
    HANDOVERS,
    type Handover,
    type Task,
    type TimeEntry,
    personById,
    seedEntries,
} from "@/data/mock";

export interface Timer {
    projectId: string;
    taskId?: string;
    category?: string;
    note?: string;
    startedAt: number;
}

export type MonthStatus = "Open" | "Sent" | "Confirmed" | "Approved";
export interface MonthRecord {
    status: MonthStatus;
    sentAt?: string;
    confirmedBy?: string;
    confirmedAt?: string;
    approvedBy?: string;
    approvedAt?: string;
}

/** One line of the end-of-day card, before it is saved. */
export interface DraftLine {
    key: string;
    projectId: string;
    taskId?: string;
    category?: string;
    minutes: number;
    source: TimeEntry["source"] | "running";
    note?: string;
    meetingId?: string;
}

interface Settings {
    reminderTime: string; // HH:MM, may only move earlier than 16:30 (TIM-11)
    theme: "light" | "dark" | "system";
    weeklyDigest: boolean;
}

interface State {
    role: Role;
    entries: TimeEntry[];
    timer: Timer | null;
    confirmedDays: string[];
    months: Record<string, Record<string, MonthRecord>>; // personId -> "YYYY-MM" -> record
    tasks: Task[];
    inbox: InboxItem[];
    leaves: Leave[];
    expenses: Expense[];
    meetings: Meeting[];
    snoozedUntil?: number;
    settings: Settings;
    tourDone: boolean;
    setupDone: boolean;
    memberOnboarded: boolean;
    customProjects: Project[];
    signedIn: boolean;
    /** FR-084: dashboard layout per person, one for All projects and one per project. */
    dashLayouts: Record<string, DashPanel[]>;
    /** FR-071: work package freezes, key "projectId|WP2". */
    freezes: Record<string, Freeze>;
    handovers: Handover[];
    projectTeamsChannels: Record<string, string>;
}

export type FreezeBlock = "new tasks" | "date changes" | "scope changes" | "hours" | "file uploads";
export interface Freeze {
    active: boolean;
    blocks: FreezeBlock[];
    reason: string;
    from: string;
    history: { at: string; by: string; text: string }[];
}

export interface DashPanel {
    id: string;
    w: number; // columns out of 24
}

const STORAGE_KEY = "smartavatar-workspace-v3";

const initialMonths = (): State["months"] => {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const pk = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
    const out: State["months"] = {};
    const statuses: Record<string, MonthStatus> = { neeli: "Approved", mahbubul: "Approved", jose: "Confirmed", rafi: "Confirmed", sabbir: "Confirmed", emma: "Sent", susmoy: "Open", tania: "Open", lars: "Open" };
    for (const p of PEOPLE) {
        const s = statuses[p.id] ?? "Open";
        out[p.id] = {
            [pk]: {
                status: s,
                sentAt: s !== "Open" ? toKey(now) : undefined,
                confirmedBy: s === "Confirmed" || s === "Approved" ? p.approverId ?? "neeli" : undefined,
                approvedBy: s === "Approved" ? "neeli" : undefined,
            },
        };
    }
    return out;
};

const freshState = (): State => {
    // SRS 1.2: no start and stop timer in Release 1.
    return {
        role: "admin",
        entries: seedEntries(),
        timer: null,
        confirmedDays: [],
        months: initialMonths(),
        tasks: TASKS,
        inbox: INBOX,
        leaves: LEAVES,
        expenses: EXPENSES,
        meetings: MEETINGS,
        settings: { reminderTime: "16:30", theme: "light", weeklyDigest: true },
        tourDone: false,
        setupDone: false,
        memberOnboarded: false,
        customProjects: [],
        signedIn: false,
        dashLayouts: {},
        freezes: {},
        handovers: HANDOVERS,
        projectTeamsChannels: {},
    };
};

const load = (): State => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const saved = JSON.parse(raw);
            const fresh = freshState();
            // Add demo tasks that were seeded after this browser first saved its data.
            const ids = new Set((saved.tasks ?? []).map((t: { id: string }) => t.id));
            const tasks = saved.tasks ? [...saved.tasks, ...fresh.tasks.filter((t) => !ids.has(t.id))] : fresh.tasks;
            return { ...fresh, ...saved, tasks };
        }
    } catch {
        /* ignore */
    }
    return freshState();
};

let idCounter = Date.now();
const newId = (p: string) => `${p}${(idCounter++).toString(36)}`;

const useStoreValue = () => {
    const [state, setState] = useState<State>(load);
    const [now, setNow] = useState(() => Date.now());
    const [toast, setToast] = useState<string | null>(null);
    const [undoSnap, setUndoSnap] = useState<State | null>(null);

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }, [state]);

    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 15_000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        if (!toast) return;
        const id = setTimeout(() => { setToast(null); setUndoSnap(null); }, undoSnap ? 8000 : 2600);
        return () => clearTimeout(id);
    }, [toast, undoSnap]);

    const me = personById(CURRENT_USER_ID)!;
    const todayKey = toKey(new Date(now));

    const update = useCallback((fn: (s: State) => State) => setState((s) => fn(s)), []);
    /** Call BEFORE the change: remembers the current state so the toast can offer Undo for 8 seconds (FR-011). */
    const toastUndo = (text: string) => { setUndoSnap(state); setToast(text); };
    const undo = () => { if (undoSnap) { setState(undoSnap); setUndoSnap(null); setToast("Undone"); } };
    /** Start this task (TOD-3): no timer, the task just moves to In progress. */
    const startTask = (taskId: string) => {
        const t = state.tasks.find((x) => x.id === taskId);
        if (!t) return;
        toastUndo(t.status === "To do" ? `Started: ${t.title}` : `${t.title} is in progress`);
        if (t.status === "To do") setState((s) => ({ ...s, tasks: s.tasks.map((x) => (x.id === taskId ? { ...x, status: "In progress", history: [...x.history, { at: toKey(new Date()), by: CURRENT_USER_ID, text: "Status To do → In progress" }] } : x)) }));
    };

    // ---------- timer ----------
    /** Stops the running timer and saves what it counted as a timer entry. */
    const closeTimer = (s: State, at = Date.now()): State => {
        if (!s.timer) return s;
        const minutes = Math.round((at - s.timer.startedAt) / 60_000);
        const entries =
            minutes >= 1
                ? [
                      ...s.entries,
                      {
                          id: newId("e"),
                          personId: CURRENT_USER_ID,
                          date: toKey(new Date(s.timer.startedAt)),
                          projectId: s.timer.projectId,
                          taskId: s.timer.taskId,
                          category: s.timer.category,
                          note: s.timer.note,
                          minutes,
                          start: hhmm(new Date(s.timer.startedAt)),
                          source: "timer" as const,
                      },
                  ]
                : s.entries;
        return { ...s, entries, timer: null };
    };

    const startTimer = (t: Omit<Timer, "startedAt">) => {
        update((s) => ({ ...closeTimer(s), timer: { ...t, startedAt: Date.now() } }));
        const task = state.tasks.find((x) => x.id === t.taskId);
        setToast(`Now working on ${task?.title ?? t.category ?? "SmartAvatar internal"}`);
    };
    const stopTimer = () => {
        update((s) => closeTimer(s));
        setToast("Paused. The time so far is saved.");
    };
    const timerMinutes = state.timer ? Math.max(0, Math.round((now - state.timer.startedAt) / 60_000)) : 0;

    // ---------- entries ----------
    const addEntry = (e: Omit<TimeEntry, "id" | "personId">) => setUndoSnap(state) ?? update((s) => ({ ...s, entries: [...s.entries, { ...e, id: newId("e"), personId: CURRENT_USER_ID }] }));
    const updateEntry = (id: string, patch: Partial<TimeEntry>) => setUndoSnap(state) ?? update((s) => ({ ...s, entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
    const removeEntry = (id: string) => setUndoSnap(state) ?? update((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) }));

    const myEntries = useMemo(() => state.entries.filter((e) => e.personId === CURRENT_USER_ID), [state.entries]);
    const entriesFor = (date: string, personId = CURRENT_USER_ID) => state.entries.filter((e) => e.personId === personId && e.date === date);

    /** The end-of-day card: saved entries + the running timer + meetings not logged yet, grouped per task. */
    const buildDraft = (date: string): DraftLine[] => {
        const map = new Map<string, DraftLine>();
        const push = (l: DraftLine) => {
            const k = `${l.projectId}|${l.taskId ?? l.category ?? ""}`;
            const ex = map.get(k);
            if (ex) {
                ex.minutes += l.minutes;
                if (l.source === "running") ex.source = "running";
            } else map.set(k, { ...l, key: k });
        };
        for (const e of entriesFor(date)) push({ key: "", projectId: e.projectId, taskId: e.taskId, category: e.category, minutes: e.minutes, source: e.source, note: e.note });
        if (state.timer && toKey(new Date(state.timer.startedAt)) === date)
            push({ key: "", projectId: state.timer.projectId, taskId: state.timer.taskId, category: state.timer.category, minutes: timerMinutes, source: "running" });
        const logged = new Set(entriesFor(date).map((e) => e.note));
        for (const m of state.meetings.filter((m) => m.date === date && m.attendees.includes(CURRENT_USER_ID))) {
            if (logged.has(`meeting:${m.id}`)) continue;
            map.set(`meeting|${m.id}`, {
                key: `meeting|${m.id}`,
                projectId: m.projectId,
                category: m.projectId === INTERNAL_ID ? "Internal meetings" : undefined,
                minutes: m.minutes,
                source: "calendar",
                note: m.title,
                meetingId: m.id,
            });
        }
        return [...map.values()].map((l) => ({ ...l, minutes: roundTo30(l.minutes) })).filter((l) => l.minutes > 0);
    };

    /** Saves the confirmed card as the day's entries (replacing what was there) and marks the day confirmed. */
    const confirmDay = (date: string, lines: DraftLine[]) => {
        update((s) => {
            let next = s;
            if (s.timer && toKey(new Date(s.timer.startedAt)) === date) {
                // keep counting: restart the timer from now so nothing is double counted
                next = { ...s, timer: { ...s.timer, startedAt: Date.now() } };
            }
            const others = next.entries.filter((e) => !(e.personId === CURRENT_USER_ID && e.date === date));
            const saved: TimeEntry[] = lines
                .filter((l) => l.minutes > 0)
                .map((l) => ({
                    id: newId("e"),
                    personId: CURRENT_USER_ID,
                    date,
                    projectId: l.projectId,
                    taskId: l.taskId,
                    category: l.category,
                    minutes: l.minutes,
                    source: l.source === "running" ? "timer" : l.source,
                    note: l.meetingId ? `meeting:${l.meetingId}` : l.note,
                }));
            return { ...next, entries: [...others, ...saved], confirmedDays: [...new Set([...next.confirmedDays, date])] };
        });
        setToast("Day confirmed. Nothing else to do today.");
    };
    const isDayConfirmed = (date: string) => state.confirmedDays.includes(date) || date < todayKey;

    // ---------- month ----------
    const monthRecord = (personId: string, month: string): MonthRecord => state.months[personId]?.[month] ?? { status: "Open" };
    const setMonth = (personId: string, month: string, rec: Partial<MonthRecord>) =>
        update((s) => ({ ...s, months: { ...s.months, [personId]: { ...s.months[personId], [month]: { ...monthRecord(personId, month), ...rec } } } }));

    // ---------- tasks / inbox / leave / expenses ----------
    /** Next due date for a repeating task (FR-026). */
    const nextDue = (due: string, r: NonNullable<Task["recurrence"]>) => {
        const d = fromKey(due);
        if (r === "daily") d.setDate(d.getDate() + 1);
        if (r === "weekly") d.setDate(d.getDate() + 7);
        if (r === "monthly") d.setMonth(d.getMonth() + 1);
        return toKey(d);
    };
    const updateTask = (id: string, patch: Partial<Task>, historyText?: string) =>
        setUndoSnap(state) ?? update((s) => {
            const before = s.tasks.find((t) => t.id === id);
            let tasks = s.tasks.map((t) => (t.id === id ? { ...t, ...patch, history: historyText ? [...t.history, { at: todayKey, by: CURRENT_USER_ID, text: historyText }] : t.history } : t));
            if (before && before.recurrence && patch.status === "Done" && before.status !== "Done") {
                const due = nextDue(before.due, before.recurrence);
                tasks = [...tasks, { ...before, id: newId("t"), status: "To do", due, approvals: [], comments: [], subtasks: before.subtasks.map((x) => ({ ...x, done: false })), history: [{ at: todayKey, by: CURRENT_USER_ID, text: `Created by repeat (${before.recurrence}) from the finished task` }] }];
            }
            return { ...s, tasks };
        });
    const addTask = (t: Omit<Task, "id" | "comments" | "history" | "subtasks">) =>
        update((s) => ({ ...s, tasks: [...s.tasks, { ...t, id: newId("t"), comments: [], subtasks: [], history: [{ at: todayKey, by: CURRENT_USER_ID, text: "Created the task" }] }] }));
    const duplicateTask = (id: string) => {
        const source = state.tasks.find((task) => task.id === id);
        if (!source) return undefined;
        const duplicate: Task = {
            ...source,
            id: newId("t"),
            status: "To do",
            pinned: undefined,
            recurrence: undefined,
            blocked: undefined,
            blockedBy: undefined,
            approvals: [],
            reviews: [],
            comments: [],
            subtasks: source.subtasks.map((item) => ({ ...item, done: false })),
            history: [{ at: todayKey, by: CURRENT_USER_ID, text: `Duplicated from ${source.id}` }],
        };
        toastUndo(`Duplicated ${source.title}.`);
        update((s) => ({ ...s, tasks: [...s.tasks, duplicate] }));
        return duplicate.id;
    };
    const updateInbox = (id: string, patch: Partial<InboxItem>) => update((s) => ({ ...s, inbox: s.inbox.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
    const addLeave = (l: Omit<Leave, "id" | "personId" | "status">) =>
        update((s) => ({ ...s, leaves: [...s.leaves, { ...l, id: newId("l"), personId: CURRENT_USER_ID, status: l.type === "Sick day" ? "Approved" : "Waiting" }] }));
    const setLeaveStatus = (id: string, status: Leave["status"]) => setUndoSnap(state) ?? update((s) => ({ ...s, leaves: s.leaves.map((l) => (l.id === id ? { ...l, status } : l)) }));
    const addExpense = (x: Omit<Expense, "id" | "personId" | "status">) => update((s) => ({ ...s, expenses: [...s.expenses, { ...x, id: newId("x"), personId: CURRENT_USER_ID, status: "Draft" }] }));
    const addMeeting = (meeting: Omit<Meeting, "id">) => {
        const created = { ...meeting, id: newId("m") };
        update((s) => ({ ...s, meetings: [...s.meetings, created] }));
        return created;
    };
    const setExpenseStatus = (ids: string[], status: Expense["status"]) => setUndoSnap(state) ?? update((s) => ({ ...s, expenses: s.expenses.map((x) => (ids.includes(x.id) ? { ...x, status } : x)) }));

    const setRole = (role: Role) => update((s) => ({ ...s, role }));
    const setSettings = (patch: Partial<Settings>) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
    const snooze = (ms: number) => update((s) => ({ ...s, snoozedUntil: Date.now() + ms }));
    const finishTour = () => update((s) => ({ ...s, tourDone: true }));
    const finishSetup = () => update((s) => ({ ...s, setupDone: true, tourDone: true }));
    const finishOnboarding = () => update((s) => ({ ...s, memberOnboarded: true }));
    const addProject = (p: Project) => update((s) => ({ ...s, customProjects: [...s.customProjects, p] }));
    const setProjectTeamsChannel = (projectId: string, url: string) => update((s) => {
        const projectTeamsChannels = { ...s.projectTeamsChannels };
        if (url) projectTeamsChannels[projectId] = url;
        else delete projectTeamsChannels[projectId];
        return { ...s, projectTeamsChannels };
    });
    const setFreeze = (key: string, f: Freeze) => update((s) => ({ ...s, freezes: { ...s.freezes, [key]: f } }));
    /** True when this task sits in a frozen work package that blocks the given thing. */
    const isBlocked = (taskId: string | undefined, block: FreezeBlock) => {
        const t = state.tasks.find((x) => x.id === taskId);
        if (!t?.wp) return false;
        const f = state.freezes[`${t.projectId}|${t.wp}`];
        return !!f && f.active && f.blocks.includes(block) && f.from <= todayKey;
    };
    const addHandover = (h: Omit<Handover, "id">) => update((s) => ({ ...s, handovers: [{ ...h, id: newId("h") }, ...s.handovers.filter((x) => !(x.by === h.by && x.date === h.date))] }));
    const setDashLayout = (key: string, panels: DashPanel[]) => update((s) => ({ ...s, dashLayouts: { ...s.dashLayouts, [key]: panels } }));
    const signIn = (role: Role) => update((s) => ({ ...s, signedIn: true, role }));
    const signOut = () => update((s) => ({ ...s, signedIn: false }));
    const allProjects = [...PROJECTS, ...state.customProjects];
    const reset = () => {
        localStorage.removeItem(STORAGE_KEY);
        setState(freshState());
        setToast("Demo data reset.");
    };

    const isManager = state.role !== "member";
    const isAdmin = state.role === "admin";

    return {
        ...state,
        now,
        todayKey,
        me,
        isManager,
        isAdmin,
        toast,
        setToast,
        toastUndo,
        undo,
        canUndo: !!undoSnap,
        startTask,
        startTimer,
        stopTimer,
        timerMinutes,
        addEntry,
        updateEntry,
        removeEntry,
        myEntries,
        entriesFor,
        buildDraft,
        confirmDay,
        isDayConfirmed,
        monthRecord,
        setMonth,
        updateTask,
        addTask,
        duplicateTask,
        updateInbox,
        addLeave,
        setLeaveStatus,
        addExpense,
        setExpenseStatus,
        addMeeting,
        setRole,
        setSettings,
        snooze,
        finishTour,
        finishSetup,
        finishOnboarding,
        addProject,
        setProjectTeamsChannel,
        signIn,
        setDashLayout,
        setFreeze,
        addHandover,
        isBlocked,
        signOut,
        allProjects,
        reset,
    };
};

export type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);

export const AppStoreProvider = ({ children }: PropsWithChildren) => {
    const value = useStoreValue();
    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useStore = () => {
    const v = useContext(Ctx);
    if (!v) throw new Error("useStore must be used inside AppStoreProvider");
    return v;
};
