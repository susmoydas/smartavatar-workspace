// Tasks (PRD sections 7 and 8): board, list and timeline views, a task drawer with RACI,
// the sign-off flow, subtasks, comments and history. Start this task moves it to In progress.
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, LayoutAlt01, Lock01, MessageChatCircle, PlayCircle, Plus, SwitchHorizontal01, XClose } from "@/icons";
import { useSearchParams } from "react-router";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { AvatarStack, Card, PageHeader, PersonAvatar, ProjectTag, Segmented, StatusBadge } from "@/components/app/ui";
import { addDays, fmtBothZones, fmtDate, fromKey, toKey } from "@/data/dates";
import { CURRENT_USER_ID, PEOPLE, PROJECTS, STATUSES, type Task, type TaskStatus, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { TodoView } from "./todo-view";
import { BulkList, TemplatesModal } from "./tasks-bulk";
import { cx } from "@/utils/cx";
import { VoiceField } from "@/components/app/voice";

const isLate = (t: Task, today: string) => t.status !== "Done" && t.due < today;

export const TasksPage = () => {
    const { tasks, todayKey, isManager } = useStore();
    const [params, setParams] = useSearchParams();
    const [view, setView] = useState<"focus" | "board" | "list" | "timeline">("board");
    const [scope, setScope] = useState<"mine" | "all">(params.get("late") ? "all" : "mine");
    const onlyLate = params.get("late") === "1";
    const [project, setProject] = useState<string>("all");
    const openId = params.get("open");
    const [newOpen, setNewOpen] = useState(params.get("new") === "1");
    useEffect(() => { if (params.get("new") === "1") setNewOpen(true); }, [params]);
    const [tplOpen, setTplOpen] = useState(false);

    const visible = useMemo(
        () =>
            tasks
                .filter((t) => (scope === "mine" ? t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID || t.consulted.includes(CURRENT_USER_ID) : true))
                .filter((t) => project === "all" || t.projectId === project)
                .filter((t) => !onlyLate || isLate(t, todayKey))
                .sort((a, b) => Number(isLate(b, todayKey)) - Number(isLate(a, todayKey)) || Number(!!b.pinned) - Number(!!a.pinned) || a.due.localeCompare(b.due)),
        [tasks, scope, project, todayKey, onlyLate],
    );
    const open = tasks.find((t) => t.id === openId);
    const openTask = (id: string) => setParams({ open: id });

    return (
        <>
            <PageHeader
                title="Tasks"
                subtitle={view === "focus" ? "Plan your day like a to-do list. Tick a task when it is done." : "Every task, like a Jira or ClickUp board."}
                actions={
                    <>
                        <Segmented value={view} onChange={setView} options={[{ id: "board", label: "By status" }, { id: "list", label: "List" }, { id: "timeline", label: "Timeline" }, { id: "focus", label: "To-do" }]} />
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
                    <Segmented size="sm" value={scope} onChange={setScope} options={[{ id: "mine", label: "My tasks" }, { id: "all", label: "Everyone's" }]} />
                    <div className="w-48">
                        <Select size="sm" aria-label="Project" selectedKey={project} onSelectionChange={(k) => setProject(String(k))} items={[{ id: "all", label: "All projects" }, ...PROJECTS.map((p) => ({ id: p.id, label: p.name }))]}>
                            {(i) => <Select.Item id={i.id} label={i.label} />}
                        </Select>
                    </div>
                </div>
            )}

            {view === "focus" && <TodoView onOpen={openTask} />}

            {view === "board" && <Board tasks={visible} onOpen={openTask} />}

            {view === "list" && (
                <>
                    <p className="-mt-2 mb-4 text-sm text-tertiary">Tick tasks to change several at once.</p>
                    <BulkList tasks={visible} onOpen={openTask} />
                </>
            )}

            {view === "timeline" && <Timeline tasks={visible} onOpen={openTask} />}

            {open && <TaskDrawer task={open} onClose={() => setParams({})} />}
            <TemplatesModal isOpen={tplOpen} onClose={() => setTplOpen(false)} canEu={isManager} />
            <NewTaskModal isOpen={newOpen} onClose={() => setNewOpen(false)} canEu={isManager} />
        </>
    );
};

/** Todoist-style board: drag a card to another column to change its status. RACI still applies. */
const Board = ({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) => {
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
            <p className="-mt-2 mb-4 text-sm text-tertiary">Drag a card to another column to change its status.</p>
            <div className="grid grid-cols-2 gap-4 pb-4 lg:grid-cols-3">
                {STATUSES.map((st) => {
                    const col = tasks.filter((t) => t.status === st);
                    const active = over === st && dragId !== null;
                    return (
                        <div
                            key={st}
                            onDragOver={(e) => { e.preventDefault(); setOver(st); }}
                            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
                            onDrop={(e) => { e.preventDefault(); drop(st, e.dataTransfer.getData("text/plain") || dragId); }}
                            className={cx("flex min-h-40 min-w-0 flex-col gap-3 rounded-xl p-3 transition", active ? "bg-brand-primary ring-2 ring-brand-solid ring-inset" : "bg-secondary")}
                        >
                            <div className="flex items-center gap-2 px-1">
                                <p className="text-sm font-semibold text-secondary">{st}</p>
                                <Badge size="sm" color="gray">{col.length}</Badge>
                            </div>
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

const TaskDrawer = ({ task: t, onClose }: { task: Task; onClose: () => void }) => {
    const { updateTask, todayKey, startTask, setToast, isManager } = useStore();
    const [comment, setComment] = useState("");
    const [tab, setTab] = useState<"details" | "comments" | "history">("details");
    const [ask, setAsk] = useState<null | "changes" | "blocked">(null);
    const [askText, setAskText] = useState("");
    const isAccountable = t.accountable === CURRENT_USER_ID;
    const isResponsible = t.responsible.includes(CURRENT_USER_ID);
    const approvals = t.approvals ?? [];
    const iApproved = approvals.includes(CURRENT_USER_ID);
    const allApproved = t.responsible.every((r) => approvals.includes(r));
    const p = projectById(t.projectId);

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
        <ModalOverlay isOpen onOpenChange={(o) => !o && onClose()} isDismissable className="justify-end p-0 sm:items-stretch sm:justify-end sm:p-0">
            <Modal className="h-dvh max-h-dvh w-full max-w-2xl rounded-none sm:rounded-none">
                <Dialog aria-label={t.title} className="h-full">
                    <div className="flex h-full flex-col">
                        <div className="flex items-start gap-3 border-b border-secondary p-6">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <ProjectTag id={t.projectId} label={`${p?.name}${t.wp ? ` · ${t.wp}` : ""}`} />
                                    <StatusBadge status={isLate(t, todayKey) ? "Late" : t.status} />
                                    {t.kind && <Badge size="sm" color="purple">{t.kind}</Badge>}
                {t.recurrence && <Badge size="sm" color="blue">Repeats {t.recurrence}</Badge>}
                                </div>
                                <h2 className="mt-2 text-xl font-semibold text-primary">{t.title}</h2>
                                <p className="mt-1 text-sm text-tertiary">Due {fmtDate(t.due)}, {fmtBothZones("17:00", fromKey(t.due))} · Estimate {t.estimate}h · Priority {t.priority}</p>
                            </div>
                            <button type="button" onClick={onClose} className="rounded-md p-1.5 text-fg-quaternary hover:bg-primary_hover" aria-label="Close">
                                <XClose className="size-5" />
                            </button>
                        </div>

                        <div className="flex flex-wrap gap-2 border-b border-secondary px-6 py-3">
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
                                    I'm blocked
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
                                    <Button size="sm" color="secondary" onClick={() => { setAsk(null); setAskText(""); }}>Cancel</Button>
                                    <Button size="sm" isDisabled={!askText.trim()} onClick={sendAsk}>{ask === "changes" ? "Send back" : "Mark blocked"}</Button>
                                </div>
                            </div>
                        )}

                        <div className="px-6 pt-4">
                            <Segmented size="sm" value={tab} onChange={setTab} options={[{ id: "details", label: "Details" }, { id: "comments", label: `Comments (${t.comments.length})` }, { id: "history", label: "History" }]} />
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            {tab === "details" && (
                                <div className="flex flex-col gap-6">
                                    <p className="text-sm text-secondary">{t.description}</p>
                                    {t.blocked && (
                                        <div className="flex items-start gap-3 rounded-lg bg-warning-primary px-3 py-2.5 text-sm text-warning-primary">
                                            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                                            <p className="flex-1"><b>Blocked</b> since {fmtDate(t.blocked.at)} ({personById(t.blocked.by)?.name}): {t.blocked.reason}</p>
                                            {(isResponsible || isAccountable || isManager) && <Button size="sm" color="secondary" onClick={() => updateTask(t.id, { blocked: undefined }, "Unblocked")}>Unblock</Button>}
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
                                            <button type="button" className="mt-1 inline-flex items-center gap-1 px-2 text-sm font-semibold text-brand-secondary" onClick={() => updateTask(t.id, { subtasks: [...t.subtasks, { id: `s${Date.now()}`, title: "New subtask", done: false, ownerId: CURRENT_USER_ID }] })}>
                                                <Plus className="size-4" /> Add subtask
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {tab === "comments" && (
                                <div className="flex flex-col gap-4">
                                    {t.comments.map((c) => (
                                        <div key={c.id} className="flex gap-3">
                                            <PersonAvatar id={c.by} />
                                            <div className="rounded-lg bg-secondary px-3 py-2">
                                                <p className="text-xs text-tertiary">{personById(c.by)?.name} · {fmtDate(c.at)}</p>
                                                <p className="text-sm text-secondary">{c.text}</p>
                                            </div>
                                        </div>
                                    ))}
                                    <div className="flex gap-2">
                                        <VoiceField className="flex-1"><Input aria-label="Comment" placeholder="Write a comment, @ to mention" value={comment} onChange={setComment} icon={MessageChatCircle} /></VoiceField>
                                        <Button isDisabled={!comment} onClick={() => { updateTask(t.id, { comments: [...t.comments, { id: `c${Date.now()}`, by: CURRENT_USER_ID, at: todayKey, text: comment }] }, "Commented"); setComment(""); }}>Send</Button>
                                    </div>
                                </div>
                            )}
                            {tab === "history" && (
                                <ol className="flex flex-col gap-3">
                                    {[...t.history].reverse().map((h, i) => (
                                        <li key={i} className="flex gap-3 text-sm">
                                            <PersonAvatar id={h.by} size="xs" />
                                            <span className="text-secondary"><b className="text-primary">{personById(h.by)?.name}</b> {h.text.charAt(0).toLowerCase() + h.text.slice(1)}</span>
                                            <span className="ml-auto text-xs text-tertiary">{fmtDate(h.at)}</span>
                                        </li>
                                    ))}
                                    {t.history.length === 0 && <p className="text-sm text-tertiary">No changes recorded yet.</p>}
                                </ol>
                            )}
                        </div>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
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
                        <Button color="secondary" onClick={onClose}>Cancel</Button>
                        <Button
                            isDisabled={!title}
                            onClick={() => {
                                addTask({ title, projectId, status: "To do", priority: "Medium", due, estimate: 4, responsible: [resp], accountable: acc, consulted: [], informed: [], description: "" });
                                setToast(`Task assigned to ${personById(resp)?.name}`);
                                setTitle("");
                                onClose();
                            }}
                        >
                            Assign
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
                                    (t.status === "To do" ? <Button size="sm" color="secondary" iconLeading={PlayCircle} onClick={() => startTask(t.id)}>Start</Button> : <Badge size="sm" color="brand">{t.status}</Badge>)}
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
};
