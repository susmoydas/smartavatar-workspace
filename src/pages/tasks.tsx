// Tasks (PRD sections 7 and 8): board, list and timeline views, a task drawer with RACI,
// the sign-off flow, subtasks, comments and history. Start this task moves it to In progress.
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Copy01, DotsVertical, LayoutAlt01, Lock01, PlayCircle, Plus, Star01, SwitchHorizontal01, XClose } from "@/icons";
import { useSearchParams } from "react-router";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { AvatarStack, Card, Empty, PageHeader, PersonAvatar, ProjectTag, Segmented, StatusBadge } from "@/components/app/ui";
import { addDays, fmtBothZones, fmtDate, fromKey, startOfWeek, toKey } from "@/data/dates";
import { CURRENT_USER_ID, PEOPLE, PROJECTS, STATUSES, type Task, type TaskStatus, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { TodoView } from "./todo-view";
import { BulkList, QuickAddTask, TemplatesModal, type GroupBy } from "./tasks-bulk";
import { cx } from "@/utils/cx";
import { VoiceField } from "@/components/app/voice";
import { AddTimeModal } from "@/components/app/time-widgets";
import { MeetingModal } from "@/components/app/meeting-modal";

const isLate = (t: Task, today: string) => t.status !== "Done" && t.due < today;
type TaskView = "focus" | "board" | "list" | "timeline";
const isTaskView = (value: string | null): value is TaskView => value === "focus" || value === "board" || value === "list" || value === "timeline";
const taskPreferenceKey = `smartavatar-tasks:${CURRENT_USER_ID}`;
const readTaskFilter = (view: TaskView) => ({
    scope: localStorage.getItem(`${taskPreferenceKey}:${view}:scope`) === "all" ? "all" as const : "mine" as const,
    project: localStorage.getItem(`${taskPreferenceKey}:${view}:project`) ?? "all",
    onlyLate: localStorage.getItem(`${taskPreferenceKey}:${view}:late`) === "true",
    priority: localStorage.getItem(`${taskPreferenceKey}:${view}:priority`) ?? "all",
    dueThisWeek: localStorage.getItem(`${taskPreferenceKey}:${view}:week`) === "true",
});

export const TasksPage = () => {
    const { tasks, todayKey, isManager, allProjects } = useStore();
    const [params, setParams] = useSearchParams();
    const [savedView] = useState<TaskView | null>(() => {
        const value = localStorage.getItem(`${taskPreferenceKey}:view`);
        return isTaskView(value) ? value : null;
    });
    const [savedFilters] = useState<Record<TaskView, ReturnType<typeof readTaskFilter>>>(() => ({
        focus: readTaskFilter("focus"),
        board: readTaskFilter("board"),
        list: readTaskFilter("list"),
        timeline: readTaskFilter("timeline"),
    }));
    const requestedView = params.get("view");
    const view = isTaskView(requestedView) ? requestedView : savedView ?? (isManager ? "board" : "focus");
    const requestedScope = params.get("scope");
    const scope = requestedScope === "mine" || requestedScope === "all" ? requestedScope : params.get("late") === "1" ? "all" : savedFilters[view].scope;
    const onlyLate = params.has("late") ? params.get("late") === "1" : savedFilters[view].onlyLate;
    const requestedProject = params.get("project");
    const savedProject = savedFilters[view].project;
    const project = requestedProject === "all" ? "all" : allProjects.some((item) => item.id === requestedProject) ? requestedProject! : allProjects.some((item) => item.id === savedProject) ? savedProject : "all";
    const requestedPriority = params.get("priority");
    const savedPriority = savedFilters[view].priority;
    const priority = requestedPriority === "all" ? "all" : requestedPriority === "High" || requestedPriority === "Medium" || requestedPriority === "Low" ? requestedPriority : savedPriority;
    const dueThisWeek = params.has("week") ? params.get("week") === "1" : savedFilters[view].dueThisWeek;
    const openId = params.get("open");
    const [newOpen, setNewOpen] = useState(params.get("new") === "1");
    useEffect(() => { if (params.get("new") === "1") setNewOpen(true); }, [params]);
    const [tplOpen, setTplOpen] = useState(false);
    const [savedGroupBy] = useState<GroupBy>(() => {
        const value = localStorage.getItem(`${taskPreferenceKey}:group`);
        return value === "project" || value === "due" || value === "person" ? value : "status";
    });
    const [groupBy, setGroupBy] = useState<GroupBy>(savedGroupBy);

    useEffect(() => {
        localStorage.setItem(`${taskPreferenceKey}:view`, view);
        localStorage.setItem(`${taskPreferenceKey}:${view}:scope`, scope);
        localStorage.setItem(`${taskPreferenceKey}:${view}:project`, project);
        localStorage.setItem(`${taskPreferenceKey}:${view}:late`, String(onlyLate));
    }, [view, scope, project, onlyLate]);
    useEffect(() => {
        localStorage.setItem(`${taskPreferenceKey}:group`, groupBy);
    }, [groupBy]);
    useEffect(() => {
        localStorage.setItem(`${taskPreferenceKey}:${view}:priority`, priority);
        localStorage.setItem(`${taskPreferenceKey}:${view}:week`, String(dueThisWeek));
    }, [view, priority, dueThisWeek]);

    const weekEnd = toKey(addDays(startOfWeek(fromKey(todayKey)), 6));
    const visible = useMemo(
        () =>
            tasks
                .filter((t) => (scope === "mine" ? t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID || t.consulted.includes(CURRENT_USER_ID) : true))
                .filter((t) => project === "all" || t.projectId === project)
                .filter((t) => !onlyLate || isLate(t, todayKey))
                .filter((t) => priority === "all" || t.priority === priority)
                .filter((t) => !dueThisWeek || (t.due >= todayKey && t.due <= weekEnd))
                .sort((a, b) => Number(isLate(b, todayKey)) - Number(isLate(a, todayKey)) || Number(!!b.pinned) - Number(!!a.pinned) || a.due.localeCompare(b.due)),
        [tasks, scope, project, todayKey, onlyLate, priority, dueThisWeek, weekEnd],
    );
    const open = tasks.find((t) => t.id === openId);
    const moveTask = (offset: -1 | 1) => {
        const index = visible.findIndex((task) => task.id === openId);
        const nextTask = visible[index + offset];
        if (!nextTask) return;
        const nextParams = new URLSearchParams(params);
        nextParams.set("open", nextTask.id);
        setParams(nextParams);
    };
    const changeView = (nextView: TaskView) => {
        const nextParams = new URLSearchParams(params);
        nextParams.set("view", nextView);
        setParams(nextParams);
    };
    const changeScope = (nextScope: "mine" | "all") => {
        const nextParams = new URLSearchParams(params);
        nextParams.set("scope", nextScope);
        setParams(nextParams);
    };
    const changeProject = (nextProject: string) => {
        const nextParams = new URLSearchParams(params);
        nextParams.set("project", nextProject);
        setParams(nextParams);
    };
    const changePriority = (nextPriority: string) => {
        const nextParams = new URLSearchParams(params);
        nextParams.set("priority", nextPriority);
        setParams(nextParams);
    };
    const changeDueThisWeek = () => {
        const nextParams = new URLSearchParams(params);
        nextParams.set("week", dueThisWeek ? "0" : "1");
        setParams(nextParams);
    };
    const clearFilters = () => {
        const nextParams = new URLSearchParams(params);
        nextParams.set("scope", "mine");
        nextParams.set("project", "all");
        nextParams.set("late", "0");
        nextParams.set("priority", "all");
        nextParams.set("week", "0");
        setParams(nextParams);
    };
    const openTask = (id: string) => {
        const nextParams = new URLSearchParams(params);
        nextParams.set("open", id);
        setParams(nextParams);
    };
    const closeTask = () => {
        const nextParams = new URLSearchParams(params);
        nextParams.delete("open");
        setParams(nextParams);
    };

    return (
        <>
            <PageHeader
                title="Tasks"
                actions={
                    <>
                        <Segmented value={view} onChange={changeView} options={[{ id: "focus", label: "My focus" }, { id: "board", label: "Board", title: "Drag tasks between status columns." }, { id: "list", label: "List" }, { id: "timeline", label: "Timeline" }]} />
                        {view === "list" && <div className="w-40"><Select size="sm" aria-label="Group tasks by" selectedKey={groupBy} onSelectionChange={(key) => setGroupBy(String(key) as GroupBy)} items={[{ id: "status", label: "Group by status" }, { id: "project", label: "Group by project" }, { id: "due", label: "Group by due date" }, { id: "person", label: "Group by person" }]}>{(item) => <Select.Item id={item.id} label={item.label} />}</Select></div>}
                        <Button color="secondary" iconLeading={LayoutAlt01} onClick={() => setTplOpen(true)}>
                            Templates
                        </Button>
                        <Button iconLeading={Plus} onClick={() => setNewOpen(true)}>
                            Assign a task
                        </Button>
                    </>
                }
            />
            {view !== "focus" && (
                <div className="mb-6 flex flex-wrap items-center gap-3">
                    <Segmented size="sm" value={scope} onChange={changeScope} options={[{ id: "mine", label: "My tasks" }, { id: "all", label: "Everyone's" }]} />
                    <div className="w-48">
                        <Select size="sm" aria-label="Project" selectedKey={project} onSelectionChange={(k) => changeProject(String(k))} items={[{ id: "all", label: "All projects" }, ...allProjects.map((p) => ({ id: p.id, label: p.name }))]}>
                            {(i) => <Select.Item id={i.id} label={i.label} />}
                        </Select>
                    </div>
                    <div className="w-40">
                        <Select size="sm" aria-label="Filter by priority" selectedKey={priority} onSelectionChange={(key) => changePriority(String(key))} items={[{ id: "all", label: "Any priority" }, ...(["High", "Medium", "Low"] as const).map((value) => ({ id: value, label: value }))]}>
                            {(item) => <Select.Item id={item.id} label={item.label} />}
                        </Select>
                    </div>
                    <button type="button" aria-pressed={dueThisWeek} onClick={changeDueThisWeek} className={cx("rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset", dueThisWeek ? "bg-brand-primary text-brand-secondary ring-brand" : "bg-primary text-secondary ring-secondary hover:bg-primary_hover")}>Due this week</button>
                    {(scope === "all" || project !== "all" || onlyLate || priority !== "all" || dueThisWeek) && (
                        <div className="flex w-full flex-wrap items-center gap-2 pt-1">
                            <span className="text-xs font-medium text-tertiary">Active filters</span>
                            {scope === "all" && <button type="button" onClick={() => changeScope("mine")} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary">Everyone’s ×</button>}
                            {project !== "all" && <button type="button" onClick={() => changeProject("all")} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary">{projectById(project)?.name ?? "Project"} ×</button>}
                            {onlyLate && <button type="button" onClick={() => { const next = new URLSearchParams(params); next.set("late", "0"); setParams(next); }} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary">Late ×</button>}
                            {priority !== "all" && <button type="button" onClick={() => changePriority("all")} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary">{priority} priority ×</button>}
                            {dueThisWeek && <button type="button" onClick={changeDueThisWeek} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary">Due this week ×</button>}
                            <button type="button" onClick={clearFilters} className="ml-auto text-xs font-semibold text-brand-secondary hover:underline">Clear filters</button>
                        </div>
                    )}
                </div>
            )}

            {view === "focus" && <TodoView onOpen={openTask} />}

            {view === "board" && <Board tasks={visible} onOpen={openTask} defaultProjectId={project === "all" ? undefined : project} />}

            {view === "list" && (
                <>
                    <p className="-mt-2 mb-4 text-sm text-tertiary">Select tasks to edit them together.</p>
                    <BulkList tasks={visible} onOpen={openTask} groupBy={groupBy} defaultProjectId={project === "all" ? undefined : project} />
                </>
            )}

            {view === "timeline" && <Timeline tasks={visible} onOpen={openTask} />}

            {open && <TaskDrawer task={open} onClose={closeTask} onNext={() => moveTask(1)} onPrevious={() => moveTask(-1)} />}
            <TemplatesModal isOpen={tplOpen} onClose={() => setTplOpen(false)} canEu={isManager} />
            <NewTaskModal isOpen={newOpen} onClose={() => setNewOpen(false)} canEu={isManager} />
        </>
    );
};

/** Todoist-style board: drag a card to another column to change its status. RACI still applies. */
const Board = ({ tasks, onOpen, defaultProjectId }: { tasks: Task[]; onOpen: (id: string) => void; defaultProjectId?: string }) => {
    const { updateTask, setToast, isManager } = useStore();
    const [dragId, setDragId] = useState<string | null>(null);
    const [over, setOver] = useState<TaskStatus | null>(null);
    const drop = (st: TaskStatus, id: string | null) => {
        const t = tasks.find((x) => x.id === id);
        setDragId(null);
        setOver(null);
        if (!t || t.status === st) return;
        if (st === "Done" && t.accountable !== CURRENT_USER_ID && !isManager) {
            setToast("Only the Accountable person can mark this done");
            return;
        }
        updateTask(t.id, { status: st }, `Status ${t.status} → ${st}`);
        setToast(`Moved to ${st}`);
    };
    return (
        <>
            <div className="flex min-w-0 gap-4 overflow-x-auto pb-4">
                {STATUSES.map((st) => {
                    const col = tasks.filter((t) => t.status === st);
                    const active = over === st && dragId !== null;
                    return (
                        <div
                            key={st}
                            onDragOver={(e) => { e.preventDefault(); setOver(st); }}
                            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
                            onDrop={(e) => { e.preventDefault(); drop(st, e.dataTransfer.getData("text/plain") || dragId); }}
                            className={cx("flex min-h-40 w-80 shrink-0 flex-col gap-3 rounded-xl p-3 transition", active ? "bg-brand-primary ring-2 ring-brand-solid ring-inset" : "bg-secondary")}
                        >
                            <div className="flex items-center gap-2 px-1">
                                <p className="text-sm font-semibold text-secondary">{st}</p>
                                <Badge size="sm" color="gray">{col.length}</Badge>
                            </div>
                            {active && <p className="rounded-md bg-primary px-2 py-1 text-xs font-medium text-brand-secondary">Drop to move to {st}</p>}
                            {st !== "Done" && <QuickAddTask status={st} defaultProjectId={defaultProjectId} />}
                            {col.map((t) => (
                                <div
                                    key={t.id}
                                    draggable
                                    onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", t.id); setDragId(t.id); }}
                                    onDragEnd={() => { setDragId(null); setOver(null); }}
                                    className={cx("cursor-grab active:cursor-grabbing", dragId === t.id && "opacity-40")}
                                >
                                    <TaskCard t={t} onOpen={() => onOpen(t.id)} />
                                </div>
                            ))}
                            {col.length === 0 && (
                                <p className={cx("rounded-lg border border-dashed px-3 py-6 text-center text-sm", active ? "border-brand text-brand-secondary" : "border-secondary text-quaternary")}>Drop here</p>
                            )}
                        </div>
                    );
                })}
            </div>
        </>
    );
};

const TaskCard = ({ t, onOpen }: { t: Task; onOpen: () => void }) => {
    const { todayKey } = useStore();
    const late = isLate(t, todayKey);
    return (
        <button type="button" onClick={onOpen} className="flex w-full flex-col gap-2.5 rounded-lg bg-primary p-3 text-left shadow-xs ring-1 ring-secondary ring-inset hover:ring-primary">
            <div className="flex items-start gap-2">
                <p className="flex-1 text-sm font-semibold text-primary">{t.title}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
                <ProjectTag id={t.projectId} label={`${projectById(t.projectId)?.name}${t.wp ? ` · ${t.wp}` : ""}`} />
                {t.kind && <Badge size="sm" color="purple">{t.kind}</Badge>}
                {t.recurrence && <Badge size="sm" color="blue">Repeats {t.recurrence}</Badge>}
                {t.priority === "High" && <Badge size="sm" color="orange">High</Badge>}
            </div>
            <div className="flex items-center">
                <span className={cx("text-xs", late ? "font-semibold text-error-primary" : "text-tertiary")}>{late ? "Late · " : ""}Due {fmtDate(t.due)}</span>
                <span className="ml-auto"><AvatarStack ids={t.responsible} max={3} /></span>
            </div>
            {t.blockedBy && <p className="flex items-center gap-1 text-xs text-warning-primary"><AlertTriangle className="size-3.5" /> {t.blockedBy}</p>}
        </button>
    );
};

const Timeline = ({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) => {
    const { todayKey } = useStore();
    const start = addDays(new Date(), -7);
    const days = 35;
    const pos = (k: string) => Math.max(0, Math.min(100, ((new Date(k).getTime() - start.getTime()) / (days * 86400000)) * 100));
    return (
        <Card>
            <div className="relative mb-2 ml-56 flex h-6 text-xs text-quaternary">
                {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} className="absolute" style={{ left: `${(i * 7 * 100) / days}%` }}>{fmtDate(addDays(start, i * 7)).slice(0, 5)}</span>
                ))}
            </div>
            <div className="flex flex-col gap-2">
                {tasks.map((t) => {
                    const from = toKey(addDays(new Date(t.due), -Math.max(2, Math.round(t.estimate / 4))));
                    const p = projectById(t.projectId);
                    return (
                        <div key={t.id} className="flex items-center gap-3">
                            <button type="button" onClick={() => onOpen(t.id)} className="w-53 truncate text-left text-sm font-medium text-secondary hover:text-primary">{t.title}</button>
                            <div className="relative h-7 flex-1 rounded bg-secondary">
                                <div className="absolute inset-y-0 w-px bg-error-solid" style={{ left: `${pos(todayKey)}%` }} />
                                <div className="absolute inset-y-1 rounded" style={{ left: `${pos(from)}%`, width: `${Math.max(1.5, pos(t.due) - pos(from))}%`, background: isLate(t, todayKey) ? "#F04438" : p?.color, opacity: t.status === "Done" ? 0.4 : 1 }} />
                            </div>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
};

const RaciRow = ({ label, ids, hint }: { label: string; ids: string[]; hint: string }) => (
    <div className="flex items-start gap-3 py-2">
        <div className="w-28 shrink-0">
            <p className="text-sm font-semibold text-secondary">{label}</p>
            <p className="text-xs text-tertiary">{hint}</p>
        </div>
        <div className="flex flex-wrap gap-2">
            {ids.length === 0 && <span className="text-sm text-quaternary">Nobody</span>}
            {ids.map((id) => (
                <span key={id} className="flex items-center gap-1.5 rounded-full bg-secondary py-0.5 pr-2.5 pl-0.5">
                    <PersonAvatar id={id} size="xs" />
                    <span className="text-sm font-medium text-secondary">{id === CURRENT_USER_ID ? "You" : personById(id)?.name}</span>
                </span>
            ))}
        </div>
    </div>
);

const TaskDrawer = ({ task: t, onClose, onNext, onPrevious }: { task: Task; onClose: () => void; onNext: () => void; onPrevious: () => void }) => {
    const { updateTask, duplicateTask, todayKey, startTask, setToast, isManager, isBlocked, allProjects } = useStore();
    const [comment, setComment] = useState("");
    const [subtaskDraft, setSubtaskDraft] = useState("");
    const [tab, setTab] = useState<"details" | "activity">("details");
    const [activityFilter, setActivityFilter] = useState<"all" | "comments" | "history">("all");
    const [ask, setAsk] = useState<null | "changes" | "blocked">(null);
    const [askText, setAskText] = useState("");
    const [moreOpen, setMoreOpen] = useState(false);
    const [logTimeOpen, setLogTimeOpen] = useState(false);
    const [meetingOpen, setMeetingOpen] = useState(false);
    const [editingTitle, setEditingTitle] = useState(false);
    const [titleDraft, setTitleDraft] = useState(t.title);
    const [, setParams] = useSearchParams();
    const isAccountable = t.accountable === CURRENT_USER_ID;
    const isResponsible = t.responsible.includes(CURRENT_USER_ID);
    const canEdit = isManager || isAccountable || isResponsible;
    const canPlan = isManager || isAccountable;
    const approvals = t.approvals ?? [];
    const iApproved = approvals.includes(CURRENT_USER_ID);
    const allApproved = t.responsible.every((r) => approvals.includes(r));
    const p = allProjects.find((project) => project.id === t.projectId);
    const canCreateInProject = isManager || p?.type === "internal";
    const shortCode = `SA-${t.id.toUpperCase()}`;
    const mentionQuery = comment.match(/(?:^|\s)@([^\s]*)$/)?.[1];
    const mentionMatches = mentionQuery === undefined ? [] : PEOPLE.filter((person) => person.name.toLowerCase().includes(mentionQuery.toLowerCase()));
    const activity = [
        ...t.comments.map((item) => ({ type: "comment" as const, key: item.id, at: item.at, by: item.by, text: item.text })),
        ...t.history.map((item, index) => ({ type: "history" as const, key: `${item.at}-${index}`, at: item.at, by: item.by, text: item.text })),
    ]
        .filter((item) => activityFilter === "all" || item.type === (activityFilter === "comments" ? "comment" : "history"))
        .sort((a, b) => a.at.localeCompare(b.at));

    useEffect(() => {
        setTitleDraft(t.title);
        setEditingTitle(false);
        setComment("");
    }, [t.id, t.title]);

    useEffect(() => {
        const handleKey = (event: KeyboardEvent) => {
            const target = event.target;
            if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
            if (event.ctrlKey || event.metaKey) {
                if (event.key.toLowerCase() === "l") {
                    event.preventDefault();
                    void copyTaskLink();
                }
                return;
            }
            if (event.altKey) return;
            switch (event.key.toLowerCase()) {
                case "s":
                    event.preventDefault();
                    startTask(t.id);
                    break;
                case "e":
                    event.preventDefault();
                    if (canPlan) setEditingTitle(true);
                    break;
                case "d":
                    event.preventDefault();
                    if (canPlan) document.getElementById("task-due-date")?.focus();
                    break;
                case "p":
                    event.preventDefault();
                    if (canPlan) document.querySelector<HTMLElement>('[aria-label="Task priority"] button')?.focus();
                    break;
                case "a":
                    event.preventDefault();
                    if (canPlan) document.querySelector<HTMLElement>('[aria-label="Responsible person"] button')?.focus();
                    break;
                case "j":
                    event.preventDefault();
                    onNext();
                    break;
                case "k":
                    event.preventDefault();
                    onPrevious();
                    break;
            }
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [canPlan, onNext, onPrevious, startTask, t.id]);

    const copyText = async (value: string, success: string) => {
        if (!navigator.clipboard) {
            setToast("Clipboard is unavailable. Copy the text from the address bar.");
            return;
        }
        try {
            await navigator.clipboard.writeText(value);
            setToast(success);
        } catch (error) {
            const reason = error instanceof Error ? error.message : "Clipboard access was denied.";
            setToast(`Could not copy: ${reason}`);
        }
    };
    const copyTaskLink = () => {
        const url = new URL(window.location.href);
        url.searchParams.set("open", t.id);
        return copyText(url.toString(), "Link copied");
    };
    const saveTitle = () => {
        const nextTitle = titleDraft.trim();
        setEditingTitle(false);
        if (!nextTitle || nextTitle === t.title) {
            setTitleDraft(t.title);
            return;
        }
        updateTask(t.id, { title: nextTitle }, `Title “${t.title}” → “${nextTitle}”`);
        setToast("Task title updated.");
    };
    const sendComment = () => {
        const text = comment.trim();
        if (!text) return;
        updateTask(t.id, { comments: [...t.comments, { id: `c${Date.now()}`, by: CURRENT_USER_ID, at: todayKey, text }] }, "Commented");
        setComment("");
        setActivityFilter("all");
    };
    const addSubtask = () => {
        const title = subtaskDraft.trim();
        if (!title || !canEdit) return;
        updateTask(t.id, { subtasks: [...t.subtasks, { id: `s${Date.now()}`, title, done: false, ownerId: CURRENT_USER_ID }] }, "Added a checklist item");
        setSubtaskDraft("");
    };

    const setStatus = (status: TaskStatus) => {
        if (status === "Done" && !isAccountable && !isManager) return setToast("Only the Accountable person can mark a task done.");
        const reviews = status === "Done" && isAccountable ? [...(t.reviews ?? []), { at: todayKey, by: CURRENT_USER_ID, kind: "approved" as const, text: "Approved" }] : t.reviews;
        updateTask(t.id, { status, reviews }, `Status ${t.status} → ${status}`);
    };
    const sendAsk = () => {
        const text = askText.trim();
        if (!text) return;
        if (ask === "changes") {
            updateTask(t.id, { status: "In progress", approvals: [], reviews: [...(t.reviews ?? []), { at: todayKey, by: CURRENT_USER_ID, kind: "changes", text }], comments: [...t.comments, { id: `c${Date.now()}`, by: CURRENT_USER_ID, at: todayKey, text: `Changes requested: ${text}` }] }, "Requested changes, back to In progress");
            setToast("Sent back with your notes. The Responsible people see it at the top of Today.");
        } else {
            updateTask(t.id, { blocked: { reason: text, by: CURRENT_USER_ID, at: todayKey } }, `Marked blocked: ${text}`);
            setToast(`Marked blocked. ${personById(t.accountable)?.name} sees it in Decisions.`);
        }
        setAsk(null);
        setAskText("");
    };

    return (
        <>
        <ModalOverlay isOpen onOpenChange={(o) => !o && onClose()} isDismissable className="justify-end p-0 sm:items-stretch sm:justify-end sm:p-0">
            <Modal className="h-dvh max-h-dvh w-full max-w-2xl rounded-none sm:rounded-none">
                <Dialog aria-label={t.title} className="h-full">
                    <div className="flex h-full flex-col">
                        <div className="flex items-start gap-3 border-b border-secondary p-6">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <ProjectTag id={t.projectId} label={`${p?.name}${t.wp ? ` · ${t.wp}` : ""}`} />
                                    <button type="button" onClick={() => void copyText(shortCode, "Task ID copied")} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-tertiary hover:bg-primary_hover" aria-label={`Copy task ID ${shortCode}`} title="Copy task ID">
                                        {shortCode}<Copy01 className="size-3.5" />
                                    </button>
                                    <StatusBadge status={isLate(t, todayKey) ? "Late" : t.status} />
                                    {t.kind && <Badge size="sm" color="purple">{t.kind}</Badge>}
                                    {t.recurrence && <Badge size="sm" color="blue">Repeats {t.recurrence}</Badge>}
                                </div>
                                {editingTitle && canPlan ? (
                                    <input
                                        autoFocus
                                        aria-label="Task title"
                                        value={titleDraft}
                                        onChange={(event) => setTitleDraft(event.target.value)}
                                        onBlur={saveTitle}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter") {
                                                event.preventDefault();
                                                event.currentTarget.blur();
                                            }
                                            if (event.key === "Escape") {
                                                event.preventDefault();
                                                event.stopPropagation();
                                                setTitleDraft(t.title);
                                                setEditingTitle(false);
                                            }
                                        }}
                                        className="mt-2 w-full rounded-md bg-primary px-1 py-0.5 text-xl font-semibold text-primary outline-none ring-2 ring-brand"
                                    />
                                ) : (
                                    <button type="button" disabled={!canPlan} onClick={() => setEditingTitle(true)} className="mt-2 block max-w-full truncate text-left text-xl font-semibold text-primary disabled:cursor-default">
                                        {t.title}
                                    </button>
                                )}
                                <p className="mt-1 text-sm text-tertiary">Due {fmtDate(t.due)}, {fmtBothZones("17:00", fromKey(t.due))} · Estimate {t.estimate}h · Priority {t.priority}</p>
                            </div>
                            <button type="button" onClick={() => { updateTask(t.id, { pinned: !t.pinned }, t.pinned ? "Unpinned task" : "Pinned task"); setToast(t.pinned ? "Task unpinned." : "Task pinned."); }} className="rounded-md p-1.5 text-fg-quaternary hover:bg-primary_hover" aria-label={t.pinned ? "Unpin task" : "Pin task"} title={t.pinned ? "Unpin task" : "Pin task"}>
                                <Star01 className={cx("size-5", t.pinned && "fill-current text-fg-warning-primary")} />
                            </button>
                                            <div className="relative">
                                <button type="button" onClick={() => setMoreOpen(!moreOpen)} onKeyDown={(event) => {
                                    if (event.key === "Escape" && moreOpen) {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        setMoreOpen(false);
                                    }
                                }} className="rounded-md p-1.5 text-fg-quaternary hover:bg-primary_hover" aria-label="More task actions" aria-expanded={moreOpen}>
                                    <DotsVertical className="size-5" />
                                </button>
                                {moreOpen && (
                                                    <div role="menu" onKeyDown={(event) => {
                                                        if (event.key === "Escape") {
                                                            event.preventDefault();
                                                            event.stopPropagation();
                                                            setMoreOpen(false);
                                                        }
                                                    }} className="absolute right-0 z-10 mt-1 flex w-48 flex-col rounded-lg bg-primary p-1 shadow-lg ring-1 ring-secondary">
                                        {canCreateInProject && <button type="button" role="menuitem" className="rounded-md px-3 py-2 text-left text-sm text-secondary hover:bg-primary_hover" onClick={() => { const duplicatedId = duplicateTask(t.id); if (duplicatedId) { const next = new URLSearchParams(window.location.search); next.set("open", duplicatedId); setParams(next); } setMoreOpen(false); }}>Duplicate task</button>}
                                        <button type="button" role="menuitem" className="rounded-md px-3 py-2 text-left text-sm text-secondary hover:bg-primary_hover" onClick={() => { void copyTaskLink(); setMoreOpen(false); }}>Copy link</button>
                                        <button type="button" role="menuitem" className="rounded-md px-3 py-2 text-left text-sm text-secondary hover:bg-primary_hover" onClick={() => { setMeetingOpen(true); setMoreOpen(false); }}>New meeting</button>
                                    </div>
                                )}
                            </div>
                            <button type="button" onClick={onClose} className="rounded-md p-1.5 text-fg-quaternary hover:bg-primary_hover" aria-label="Close task panel">
                                <XClose className="size-5" />
                            </button>
                        </div>

                        <div className="flex flex-wrap gap-2 border-b border-secondary px-6 py-3">
                            <Button size="sm" color="secondary" onClick={() => setLogTimeOpen(true)}>Log hours</Button>
                            {t.status === "To do" && (
                                <Button size="sm" iconLeading={PlayCircle} onClick={() => startTask(t.id)}>
                                    Start this task
                                </Button>
                            )}
                            {isResponsible && t.status === "Responsible sign-off" && !iApproved && (
                                <Button
                                    size="sm"
                                    color="secondary"
                                    iconLeading={Check}
                                    onClick={() => {
                                        const next = [...approvals, CURRENT_USER_ID];
                                        const locked = t.responsible.every((r) => next.includes(r));
                                        updateTask(t.id, { approvals: next, status: locked ? "Locked" : t.status }, locked ? "Last Responsible approved, version locked" : "Approved the final version");
                                        setToast(locked ? "Version locked. The Accountable person takes it from here." : "Approved. Waiting for the other Responsible.");
                                    }}
                                >
                                    Approve final version
                                </Button>
                            )}
                            {isResponsible && t.status === "In progress" && (
                                <Button size="sm" color="secondary" onClick={() => setStatus("Responsible sign-off")}>
                                    Ready for sign-off
                                </Button>
                            )}
                            {(isAccountable || isManager) && (t.status === "Locked" || t.status === "In review") && (
                                <>
                                    <Button size="sm" iconLeading={Check} onClick={() => setStatus("Done")}>
                                        Approve and mark done
                                    </Button>
                                    <Button size="sm" color="secondary" onClick={() => setAsk("changes")}>
                                        Request changes
                                    </Button>
                                </>
                            )}
                            {isResponsible && t.status !== "Done" && !t.blocked && (
                                <Button size="sm" color="tertiary" iconLeading={AlertTriangle} onClick={() => setAsk("blocked")}>
                                    Report a blocker
                                </Button>
                            )}
                            <Button size="sm" color="tertiary" iconLeading={SwitchHorizontal01} onClick={() => setToast("Handover request sent. The new owner must accept.")}>
                                Hand over
                            </Button>
                            <div className="ml-auto w-40">
                                <Select size="sm" aria-label="Repeat" selectedKey={t.recurrence ?? "none"} onSelectionChange={(k) => updateTask(t.id, { recurrence: k === "none" ? undefined : (k as Task["recurrence"]) }, k === "none" ? "Stopped repeating" : `Set to repeat ${k}`)} items={[{ id: "none", label: "Does not repeat" }, { id: "daily", label: "Repeats daily" }, { id: "weekly", label: "Repeats weekly" }, { id: "monthly", label: "Repeats monthly" }]}>
                                    {(i) => <Select.Item id={i.id} label={i.label} />}
                                </Select>
                            </div>
                            <div className="w-52">
                                <Select size="sm" aria-label="Status" selectedKey={t.status} onSelectionChange={(k) => setStatus(k as TaskStatus)} items={STATUSES.map((s) => ({ id: s, label: s, isDisabled: s === "Done" && !isAccountable && !isManager }))}>
                                    {(i) => <Select.Item id={i.id} label={i.label} isDisabled={i.isDisabled} />}
                                </Select>
                            </div>
                        </div>

                        {ask && (
                            <div className="flex flex-col gap-2 border-b border-secondary bg-secondary px-6 py-4">
                                <label htmlFor="ask-text" className="text-sm font-semibold text-primary">{ask === "changes" ? "What needs to change?" : "What is blocking you?"}</label>
                                <VoiceField><textarea id="ask-text" autoFocus rows={3} value={askText} onChange={(e) => setAskText(e.target.value)} placeholder={ask === "changes" ? "Be specific, so the Responsible can fix it without a call." : "For example: waiting for the hero copy from NL."} className="w-full rounded-lg bg-primary px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand" /></VoiceField>
                                <div className="flex justify-end gap-2">
                                    <Button size="sm" color="secondary" onClick={() => { setAsk(null); setAskText(""); }}>Cancel request</Button>
                                    <Button size="sm" isDisabled={!askText.trim()} onClick={sendAsk}>{ask === "changes" ? "Send back" : "Mark blocked"}</Button>
                                </div>
                            </div>
                        )}

                        <div className="px-6 pt-4">
                            <Segmented size="sm" value={tab} onChange={setTab} options={[{ id: "details", label: "Details" }, { id: "activity", label: `Activity (${t.comments.length + t.history.length})` }]} />
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            {tab === "details" && (
                                <div className="flex flex-col gap-6">
                                    <div>
                                        <h3 className="mb-1 text-sm font-semibold text-primary">Description</h3>
                                        <VoiceField>
                                            <textarea
                                                aria-label="Description"
                                                rows={3}
                                                defaultValue={t.description}
                                                readOnly={!canEdit}
                                                onBlur={(event) => {
                                                    if (event.currentTarget.value === t.description) return;
                                                    updateTask(t.id, { description: event.currentTarget.value }, "Updated description");
                                                    setToast("Description updated.");
                                                }}
                                                onKeyDown={(event) => {
                                                    if (event.key === "Enter" && !event.shiftKey) {
                                                        event.preventDefault();
                                                        event.currentTarget.blur();
                                                    }
                                                }}
                                                placeholder={canEdit ? "Add a clear description." : "No description yet."}
                                                className="w-full rounded-lg bg-primary px-3 py-2 text-sm text-secondary ring-1 ring-secondary outline-none ring-inset focus:ring-2 focus:ring-brand read-only:bg-secondary"
                                            />
                                        </VoiceField>
                                    </div>
                                    <div className="grid gap-3 sm:grid-cols-3">
                                        <label className="flex flex-col gap-1.5">
                                            <span className="text-sm font-medium text-secondary">Due date</span>
                                            <input id="task-due-date" type="date" value={t.due} disabled={!canPlan || isBlocked(t.id, "date changes")} onChange={(event) => {
                                                const due = event.currentTarget.value;
                                                if (!due) return;
                                                updateTask(t.id, { due }, `Due date ${fmtDate(t.due)} → ${fmtDate(due)}`);
                                                setToast(`Due date set to ${fmtDate(due)}.`);
                                            }} className="min-w-0 rounded-lg px-2 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset disabled:opacity-50" />
                                        </label>
                                        <Select label="Priority" aria-label="Task priority" selectedKey={t.priority} isDisabled={!canPlan} onSelectionChange={(key) => {
                                            const priority = String(key) as Task["priority"];
                                            updateTask(t.id, { priority }, `Priority ${t.priority} → ${priority}`);
                                            setToast(`Priority set to ${priority}.`);
                                        }} items={["High", "Medium", "Low"].map((priority) => ({ id: priority, label: priority }))}>
                                            {(item) => <Select.Item id={item.id} label={item.label} />}
                                        </Select>
                                        <Select label="Responsible" aria-label="Responsible person" selectedKey={t.responsible[0] ?? null} isDisabled={!canPlan} onSelectionChange={(key) => {
                                            const id = String(key);
                                            updateTask(t.id, { responsible: [id, ...t.responsible.slice(1).filter((personId) => personId !== id)] }, `Responsible changed to ${personById(id)?.name}`);
                                            setToast(`Responsible changed to ${personById(id)?.name}.`);
                                        }} items={PEOPLE.map((person) => ({ id: person.id, label: person.id === CURRENT_USER_ID ? "You" : person.name }))}>
                                            {(item) => <Select.Item id={item.id} label={item.label} />}
                                        </Select>
                                    </div>
                                    {t.blocked && (
                                        <div className="flex items-start gap-3 rounded-lg bg-warning-primary px-3 py-2.5 text-sm text-warning-primary">
                                            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                                            <p className="flex-1"><b>Blocked</b> since {fmtDate(t.blocked.at)} ({personById(t.blocked.by)?.name}): {t.blocked.reason}</p>
                                            {(isResponsible || isAccountable || isManager) && <Button size="sm" color="secondary" onClick={() => updateTask(t.id, { blocked: undefined }, "Unblocked")}>Clear block</Button>}
                                        </div>
                                    )}
                                    {(t.reviews ?? []).filter((r) => r.kind === "changes").slice(-1).map((r) => t.status !== "Done" && (
                                        <div key={r.at + r.text} className="rounded-lg bg-error-primary px-3 py-2.5 text-sm text-error-primary">
                                            <b>Changes requested</b> by {personById(r.by)?.name}, {fmtDate(r.at)}: {r.text}
                                        </div>
                                    ))}
                                    <div>
                                        <h3 className="mb-1 text-sm font-semibold text-primary">Done means</h3>
                                        <VoiceField><textarea aria-label="Acceptance criteria" rows={2} defaultValue={t.acceptance ?? ""} readOnly={!isAccountable && !isManager} onBlur={(e) => e.target.value !== (t.acceptance ?? "") && updateTask(t.id, { acceptance: e.target.value }, "Updated what done means")} placeholder={isAccountable || isManager ? "What must be true before you approve? One line each." : "Not written yet. Ask the Accountable person."} className="w-full rounded-lg bg-primary px-3 py-2 text-sm text-primary ring-1 ring-secondary outline-none ring-inset focus:ring-2 focus:ring-brand read-only:bg-secondary" /></VoiceField>
                                    </div>
                                    {t.blockedBy && <p className="flex items-center gap-2 rounded-lg bg-warning-primary px-3 py-2 text-sm text-warning-primary"><AlertTriangle className="size-4" /> Blocked: {t.blockedBy}</p>}
                                    <div>
                                        <h3 className="mb-1 text-sm font-semibold text-primary">RACI</h3>
                                        <div className="divide-y divide-secondary">
                                            <RaciRow label="Responsible" hint="Does the work" ids={t.responsible} />
                                            <RaciRow label="Accountable" hint="Signs off, marks done" ids={[t.accountable]} />
                                            <RaciRow label="Consulted" hint="Gives input" ids={t.consulted} />
                                            <RaciRow label="Informed" hint="Told when finished" ids={t.informed} />
                                        </div>
                                    </div>
                                    {(t.status === "Responsible sign-off" || t.status === "Locked") && (
                                        <div className="rounded-lg bg-secondary p-4">
                                            <p className="flex items-center gap-2 text-sm font-semibold text-primary">
                                                <Lock01 className="size-4" /> Sign-off {allApproved ? "complete, version locked" : `${approvals.length} of ${t.responsible.length} Responsible`}
                                            </p>
                                            <div className="mt-2 flex flex-wrap gap-2">
                                                {t.responsible.map((r) => (
                                                    <Badge key={r} size="sm" color={approvals.includes(r) ? "success" : "gray"}>
                                                        {personById(r)?.name} {approvals.includes(r) ? "approved" : "waiting"}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    <div>
                                        <h3 className="mb-2 text-sm font-semibold text-primary">Checklist</h3>
                                        <div className="flex flex-col gap-1">
                                            {t.subtasks.map((st) => (
                                                <label key={st.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-primary_hover">
                                                    <input type="checkbox" checked={st.done} onChange={() => updateTask(t.id, { subtasks: t.subtasks.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x)) })} className="size-4 accent-[var(--color-bg-brand-solid)]" />
                                                    <span className={cx("text-sm", st.done ? "text-quaternary line-through" : "text-secondary")}>{st.title}</span>
                                                    {st.ownerId && <span className="ml-auto"><PersonAvatar id={st.ownerId} size="xs" /></span>}
                                                </label>
                                            ))}
                                            {canEdit && <input aria-label="Add a checklist item" value={subtaskDraft} onChange={(event) => setSubtaskDraft(event.target.value)} onKeyDown={(event) => {
                                                if (event.key === "Enter") {
                                                    event.preventDefault();
                                                    addSubtask();
                                                }
                                            }} placeholder="Add a checklist item and press Enter" className="mt-1 w-full rounded-lg px-3 py-2 text-sm text-secondary ring-1 ring-secondary outline-none ring-inset focus:ring-2 focus:ring-brand" />}
                                        </div>
                                    </div>
                                </div>
                            )}
                            {tab === "activity" && (
                                <div className="flex flex-col gap-4">
                                    <Segmented size="sm" value={activityFilter} onChange={setActivityFilter} options={[{ id: "all", label: "All" }, { id: "comments", label: "Comments" }, { id: "history", label: "History" }]} />
                                    {activity.length === 0 ? (
                                        <p className="py-4 text-sm text-tertiary">No activity yet. Add a comment below.</p>
                                    ) : (
                                        <ol className="flex flex-col gap-4">
                                            {activity.map((item) => (
                                                <li key={item.key} className="flex items-start gap-3">
                                                    <PersonAvatar id={item.by} size="xs" />
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-xs text-tertiary">{personById(item.by)?.name} · {fmtDate(item.at)} · {item.type === "comment" ? "Comment" : "Update"}</p>
                                                        <p className="mt-1 whitespace-pre-wrap text-sm text-secondary">{item.text}</p>
                                                    </div>
                                                </li>
                                            ))}
                                        </ol>
                                    )}
                                    <div data-comment-composer className="relative mt-auto border-t border-secondary pt-4">
                                        {mentionMatches.length > 0 && (
                                            <div role="listbox" aria-label="People to mention" className="absolute bottom-full left-0 z-10 mb-2 max-h-48 w-64 overflow-auto rounded-lg bg-primary p-1 shadow-lg ring-1 ring-secondary">
                                                {mentionMatches.map((person) => (
                                                    <button key={person.id} type="button" role="option" aria-selected="false" onClick={() => {
                                                        const start = comment.lastIndexOf("@");
                                                        setComment(`${comment.slice(0, start)}@${person.name} `);
                                                    }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-secondary hover:bg-primary_hover">
                                                        <PersonAvatar id={person.id} size="xs" />{person.name}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                        <div className="flex items-end gap-2">
                                            <VoiceField className="flex-1">
                                                <textarea
                                                    aria-label="Comment"
                                                    rows={2}
                                                    placeholder="Write a comment. @ to mention, Enter to send."
                                                    value={comment}
                                                    onChange={(event) => setComment(event.target.value)}
                                                    onBlur={(event) => {
                                                        const composer = event.currentTarget.closest("[data-comment-composer]");
                                                        if (event.relatedTarget instanceof Node && composer?.contains(event.relatedTarget)) return;
                                                        sendComment();
                                                    }}
                                                    onKeyDown={(event) => {
                                                        if (event.key === "Enter" && !event.shiftKey) {
                                                            event.preventDefault();
                                                            if (mentionMatches.length > 0) {
                                                                const person = mentionMatches[0];
                                                                const start = comment.lastIndexOf("@");
                                                                setComment(`${comment.slice(0, start)}@${person.name} `);
                                                            } else {
                                                                sendComment();
                                                            }
                                                        }
                                                    }}
                                                    className="w-full resize-none rounded-lg px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand"
                                                />
                                            </VoiceField>
                                            <Button isDisabled={!comment.trim()} onClick={sendComment}>Send comment</Button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
        <AddTimeModal isOpen={logTimeOpen} onClose={() => setLogTimeOpen(false)} date={todayKey} taskId={t.id} />
        <MeetingModal isOpen={meetingOpen} onClose={() => setMeetingOpen(false)} date={todayKey} taskId={t.id} />
        </>
    );
};

const NewTaskModal = ({ isOpen, onClose, canEu }: { isOpen: boolean; onClose: () => void; canEu: boolean }) => {
    const { addTask, setToast, todayKey } = useStore();
    const [title, setTitle] = useState("");
    const [projectId, setProjectId] = useState<string>("website");
    const [resp, setResp] = useState<string>(CURRENT_USER_ID);
    const [acc, setAcc] = useState<string>("jose");
    const [due, setDue] = useState(toKey(addDays(new Date(), 7)));
    const allowed = PROJECTS.filter((p) => canEu || p.type === "internal");
    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable>
            <Modal className="max-w-lg">
                <Dialog aria-label="Assign a task">
                    <div className="flex flex-col gap-4 p-6">
                        <h2 className="text-lg font-semibold text-primary">Assign a task</h2>
                        {!canEu && <p className="text-sm text-tertiary">In EU projects, tasks are created by admins, PMs and project owners. You can create tasks in internal projects.</p>}
                        <Input label="Title" value={title} onChange={setTitle} placeholder="What needs to be done?" />
                        <Select label="Project" selectedKey={projectId} onSelectionChange={(k) => setProjectId(String(k))} items={allowed.map((p) => ({ id: p.id, label: p.name }))}>
                            {(i) => <Select.Item id={i.id} label={i.label} />}
                        </Select>
                        <div className="grid grid-cols-2 gap-3">
                            <Select label="Responsible" selectedKey={resp} onSelectionChange={(k) => setResp(String(k))} items={PEOPLE.map((p) => ({ id: p.id, label: p.name }))}>
                                {(i) => <Select.Item id={i.id} label={i.label} />}
                            </Select>
                            <Select label="Accountable (one person)" selectedKey={acc} onSelectionChange={(k) => setAcc(String(k))} items={PEOPLE.map((p) => ({ id: p.id, label: p.name }))}>
                                {(i) => <Select.Item id={i.id} label={i.label} />}
                            </Select>
                        </div>
                        <label className="flex flex-col gap-1.5">
                            <span className="text-sm font-medium text-secondary">Due date</span>
                            <input type="date" min={todayKey} value={due} onChange={(e) => setDue(e.target.value)} className="rounded-lg px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset" />
                        </label>
                    </div>
                    <div className="flex justify-end gap-2 border-t border-secondary px-6 py-4">
                        <Button color="secondary" onClick={onClose}>Cancel creation</Button>
                        <Button
                            isDisabled={!title}
                            onClick={() => {
                                addTask({ title, projectId, status: "To do", priority: "Medium", due, estimate: 4, responsible: [resp], accountable: acc, consulted: [], informed: [], description: "" });
                                setToast(`Task assigned to ${personById(resp)?.name}`);
                                setTitle("");
                                onClose();
                            }}
                        >
                            Assign task
                        </Button>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};

/** Simplest view: three groups by date, one row per task, Start on the right. */
export const FocusList = ({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) => {
    const { todayKey, startTask } = useStore();
    const weekEnd = toKey(addDays(new Date(), 7));
    const open = tasks.filter((t) => t.status !== "Done");
    const groups: [string, Task[]][] = [
        ["Late", open.filter((t) => t.due < todayKey)],
        ["This week", open.filter((t) => t.due >= todayKey && t.due <= weekEnd)],
        ["Later", open.filter((t) => t.due > weekEnd)],
        ["Done", tasks.filter((t) => t.status === "Done")],
    ];
    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-8">
            {tasks.length === 0 && <Empty>No tasks here. Press N to assign one.</Empty>}
            {groups.filter(([, ts]) => ts.length).map(([name, ts]) => (
                <section key={name}>
                    <h2 className={cx("mb-3 text-sm font-semibold", name === "Late" ? "text-error-primary" : "text-tertiary")}>{name} · {ts.length}</h2>
                    <ul className="flex flex-col gap-2">
                        {ts.map((t) => (
                            <li key={t.id} className={cx("flex items-center gap-4 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset", name === "Done" && "opacity-60")}>
                                <span className="h-10 w-1 rounded-full" style={{ background: projectById(t.projectId)?.color }} />
                                <button type="button" onClick={() => onOpen(t.id)} className="min-w-0 flex-1 text-left">
                                    <p className="truncate font-semibold text-primary">{t.title}</p>
                                    <p className="text-sm text-tertiary">
                                        {projectById(t.projectId)?.name} · due {fmtDate(t.due)} · {t.accountable === CURRENT_USER_ID ? "you sign off" : t.status}
                                    </p>
                                </button>
                                {name !== "Done" &&
                                    (t.status === "To do" ? <Button size="sm" color="secondary" iconLeading={PlayCircle} onClick={() => startTask(t.id)}>Start task</Button> : <Badge size="sm" color="brand">{t.status}</Badge>)}
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
};
