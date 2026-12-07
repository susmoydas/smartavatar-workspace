// FR-027: bulk edit, templates and bulk create.
// Bulk edit follows the same rules as one edit: a task the person may not change is skipped, and the
// result says how many and why (SRS 9.2).
import { useEffect, useState } from "react";
import { Check, Copy01, LayoutAlt01, Plus, XClose } from "@/icons";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Table, TableCard } from "@/components/application/table/table";
import { Select } from "@/components/base/select/select";
import { AvatarStack, ProjectTag, Segmented, StatusBadge } from "@/components/app/ui";
import { addDays, fmtDate, fromKey, toKey } from "@/data/dates";
import { CURRENT_USER_ID, INTERNAL_ID, PEOPLE, PROJECTS, STATUSES, type Task, type TaskStatus, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

/** Who may change what (SRS 6.3): task managers change plan fields; R moves status up to In review; only A marks Done. */
const rights = (t: Task, isManager: boolean) => {
    const isA = t.accountable === CURRENT_USER_ID;
    const isR = t.responsible.includes(CURRENT_USER_ID);
    const manager = isManager || isA;
    return {
        plan: manager,
        status: (s: TaskStatus) => (s === "Done" ? isA || isManager : manager || isR),
    };
};

type Action = "status" | "priority" | "due" | "assign";
export type GroupBy = "status" | "project" | "due" | "person";

export const QuickAddTask = ({ status, defaultProjectId }: { status: TaskStatus; defaultProjectId?: string }) => {
    const { addTask, isManager, todayKey, setToast, allProjects } = useStore();
    const allowed = allProjects.filter((project) => isManager || project.type === "internal");
    const projectUnavailable = defaultProjectId && !allowed.some((project) => project.id === defaultProjectId);
    const initialProject = allowed.some((project) => project.id === defaultProjectId) ? defaultProjectId! : allowed.find((project) => project.id === INTERNAL_ID)?.id ?? allowed[0]?.id;
    const [title, setTitle] = useState("");
    const [projectId, setProjectId] = useState(initialProject ?? "");
    useEffect(() => setProjectId(initialProject ?? ""), [initialProject]);
    if (!allowed.length || projectUnavailable || status === "Done") return null;
    const create = () => {
        const cleanTitle = title.trim();
        if (!cleanTitle || !allowed.some((project) => project.id === projectId)) return;
        addTask({ title: cleanTitle, projectId, status, priority: "Medium", due: todayKey, estimate: 2, responsible: [CURRENT_USER_ID], accountable: "jose", consulted: [], informed: [], description: "" });
        setToast(`Assigned “${cleanTitle}” for ${fmtDate(todayKey)}.`);
        setTitle("");
    };
    return (
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-secondary px-3 py-2">
            <Plus className="size-4 shrink-0 text-fg-quaternary" />
            <input aria-label={`Add a task in ${status}`} value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    create();
                }
            }} placeholder="Add a task and press Enter" className="min-w-0 flex-1 bg-transparent text-sm text-primary outline-none placeholder:text-placeholder" />
            <Select size="sm" aria-label="Project for new task" selectedKey={projectId} onSelectionChange={(key) => setProjectId(String(key))} items={allowed.map((project) => ({ id: project.id, label: project.name }))}>
                {(item) => <Select.Item id={item.id} label={item.label} />}
            </Select>
            <Button size="sm" color="tertiary" isDisabled={!title.trim()} onClick={create}>Assign</Button>
        </div>
    );
};

export const BulkList = ({ tasks, onOpen, groupBy = "status", defaultProjectId }: { tasks: Task[]; onOpen: (id: string) => void; groupBy?: GroupBy; defaultProjectId?: string }) => {
    const { todayKey, isManager, updateTask, setToast, isBlocked, allProjects } = useStore();
    const [sel, setSel] = useState<string[]>([]);
    const [action, setAction] = useState<Action>("status");
    const [value, setValue] = useState<string | null>(null);
    const [result, setResult] = useState<string | null>(null);

    const options: Record<Action, { id: string; label: string }[]> = {
        status: STATUSES.map((s) => ({ id: s, label: s })),
        priority: ["High", "Medium", "Low"].map((p) => ({ id: p, label: p })),
        due: [{ id: "1", label: "One day later" }, { id: "7", label: "One week later" }, { id: "-7", label: "One week earlier" }],
        assign: PEOPLE.map((p) => ({ id: p.id, label: `Add ${p.name} as Responsible` })),
    };

    const apply = () => {
        if (!value) return;
        const chosen = tasks.filter((t) => sel.includes(t.id));
        const skipped: string[] = [];
        let done = 0;
        for (const t of chosen) {
            const r = rights(t, isManager);
            if (action === "status") {
                if (!r.status(value as TaskStatus)) { skipped.push(`${t.title} (${value === "Done" ? "only the Accountable person marks Done" : "you are not on this task"})`); continue; }
                updateTask(t.id, { status: value as TaskStatus }, `Status ${t.status} → ${value} (bulk)`);
            } else if (!r.plan) {
                skipped.push(`${t.title} (only task managers change this)`);
                continue;
            } else if (action === "priority") updateTask(t.id, { priority: value as Task["priority"] }, `Priority ${t.priority} → ${value} (bulk)`);
            else if (action === "due") {
                if (isBlocked(t.id, "date changes")) { skipped.push(`${t.title} (work package frozen for date changes)`); continue; }
                const due = toKey(addDays(fromKey(t.due), Number(value)));
                updateTask(t.id, { due }, `Due date ${fmtDate(t.due)} → ${fmtDate(due)} (bulk)`);
            } else if (action === "assign") {
                if (t.responsible.includes(value)) continue;
                updateTask(t.id, { responsible: [...t.responsible, value] }, `Added ${personById(value)?.name} as Responsible (bulk)`);
            }
            done++;
        }
        setResult(skipped.length ? `Changed ${done}. Skipped ${skipped.length}: ${skipped.join("; ")}` : null);
        if (done) setToast(`Changed ${done} ${done === 1 ? "task" : "tasks"}`);
        setSel([]);
    };

    return (
        <div className="flex flex-col gap-4">
            {sel.length > 0 && (
                <div className="sticky top-16 z-10 flex flex-wrap items-center gap-3 rounded-xl bg-primary-solid p-3 text-white shadow-lg">
                    <span className="px-2 text-sm font-semibold">{sel.length} selected</span>
                    <Segmented size="sm" value={action} onChange={(a) => { setAction(a); setValue(null); }} options={[{ id: "status", label: "Status" }, { id: "priority", label: "Priority" }, { id: "due", label: "Due date" }, { id: "assign", label: "Assign" }]} />
                    <div className="w-60">
                        <Select size="sm" aria-label="New value" placeholder="Choose" selectedKey={value} onSelectionChange={(k) => setValue(String(k))} items={options[action]}>
                            {(i) => <Select.Item id={i.id} label={i.label} />}
                        </Select>
                    </div>
                    <Button size="sm" iconLeading={Check} isDisabled={!value} onClick={apply}>Apply change</Button>
                    <button type="button" className="ml-auto rounded-md p-1.5 hover:bg-white/10" aria-label="Clear selection" onClick={() => setSel([])}><XClose className="size-4" /></button>
                </div>
            )}
            {result && (
                <div className="flex items-start gap-3 rounded-xl bg-warning-primary p-4 text-sm text-warning-primary ring-1 ring-inset ring-[#FEDF89]">
                    <span className="flex-1">{result}</span>
                    <button type="button" aria-label="Close message" onClick={() => setResult(null)}><XClose className="size-4" /></button>
                </div>
            )}
            {groupTasks(tasks, groupBy, todayKey, allProjects).map((group) => (
                <TableCard.Root key={group.id}>
                    <TableCard.Header title={group.label} badge={`${group.tasks.length}`} />
                    <Table
                        aria-label={`Tasks grouped by ${group.label}`}
                        selectionMode="multiple"
                        selectionBehavior="toggle"
                        selectedKeys={new Set(sel)}
                        onSelectionChange={(keys) => {
                            const selectedGroup = keys === "all" ? group.tasks.map((task) => task.id) : [...keys] as string[];
                            setSel((current) => [...new Set([...current.filter((id) => !group.tasks.some((task) => task.id === id)), ...selectedGroup])]);
                        }}
                        onRowAction={(key) => onOpen(String(key))}
                    >
                        <Table.Header>
                            <Table.Head id="title" label="Task" isRowHeader className="w-full" />
                            <Table.Head id="project" label="Project" />
                            <Table.Head id="status" label="Status" />
                            <Table.Head id="priority" label="Priority" />
                            <Table.Head id="due" label="Due" />
                            <Table.Head id="raci" label="RACI" />
                        </Table.Header>
                        <Table.Body items={group.tasks}>
                            {(task) => <InlineTaskRow task={task} todayKey={todayKey} onOpen={() => onOpen(task.id)} />}
                        </Table.Body>
                    </Table>
                    {groupBy === "status" && group.status && group.status !== "Done" && <div className="border-t border-secondary p-3"><QuickAddTask status={group.status} defaultProjectId={defaultProjectId} /></div>}
                </TableCard.Root>
            ))}
        </div>
    );
};

type TaskGroup = { id: string; label: string; status?: TaskStatus; tasks: Task[] };

const groupTasks = (tasks: Task[], groupBy: GroupBy, todayKey: string, projects: typeof PROJECTS): TaskGroup[] => {
    if (groupBy === "status") return STATUSES.map((status) => ({ id: status, label: status, status, tasks: tasks.filter((task) => task.status === status) }));
    const groups = new Map<string, Task[]>();
    for (const task of tasks) {
        let key = "";
        if (groupBy === "project") key = task.projectId;
        if (groupBy === "person") key = task.responsible[0] ?? "unassigned";
        if (groupBy === "due") key = task.status === "Done" ? "Done" : task.due < todayKey ? "Late" : task.due === todayKey ? "Today" : task.due <= toKey(addDays(fromKey(todayKey), 6)) ? "This week" : "Later";
        groups.set(key, [...(groups.get(key) ?? []), task]);
    }
    return [...groups.entries()].map(([id, grouped]) => ({
        id,
        label: groupBy === "project" ? projects.find((project) => project.id === id)?.name ?? "Other project" : groupBy === "person" ? personById(id)?.name ?? (id === "unassigned" ? "Unassigned" : "Other people") : id,
        tasks: grouped,
    })).sort((a, b) => a.label.localeCompare(b.label));
};

const InlineTaskRow = ({ task, todayKey, onOpen }: { task: Task; todayKey: string; onOpen: () => void }) => {
    const { isManager, updateTask, setToast, isBlocked } = useStore();
    const can = rights(task, isManager);
    const late = task.status !== "Done" && task.due < todayKey;
    return (
        <Table.Row id={task.id} className="cursor-pointer">
            <Table.Cell className="font-semibold text-primary">
                <button type="button" onClick={onOpen} className="max-w-80 truncate text-left hover:underline">{task.title}{task.recurrence ? " ↻" : ""}</button>
            </Table.Cell>
            <Table.Cell><ProjectTag id={task.projectId} label={`${projectById(task.projectId)?.name}${task.wp ? ` · ${task.wp}` : ""}`} /></Table.Cell>
            <Table.Cell>
                <div className="flex items-center gap-1">
                    {can.status(task.status) ? (
                        <Select size="sm" aria-label={`Status for ${task.title}`} selectedKey={task.status} onSelectionChange={(key) => {
                            const status = String(key) as TaskStatus;
                            if (!can.status(status)) {
                                setToast("Only the Accountable person can mark this done.");
                                return;
                            }
                            updateTask(task.id, { status }, `Status ${task.status} → ${status}`);
                            setToast(`Moved to ${status}.`);
                        }} items={STATUSES.map((status) => ({ id: status, label: status, isDisabled: !can.status(status) }))}>
                            {(item) => <Select.Item id={item.id} label={item.label} isDisabled={item.isDisabled} />}
                        </Select>
                    ) : <StatusBadge status={task.status} />}
                    {late && <Badge size="sm" color="error">Late</Badge>}
                </div>
            </Table.Cell>
            <Table.Cell>
                {can.plan ? (
                    <Select size="sm" aria-label={`Priority for ${task.title}`} selectedKey={task.priority} onSelectionChange={(key) => {
                        const priority = String(key) as Task["priority"];
                        updateTask(task.id, { priority }, `Priority ${task.priority} → ${priority}`);
                        setToast(`Priority set to ${priority}.`);
                    }} items={["High", "Medium", "Low"].map((priority) => ({ id: priority, label: priority }))}>
                        {(item) => <Select.Item id={item.id} label={item.label} />}
                    </Select>
                ) : <span>{task.priority}</span>}
            </Table.Cell>
            <Table.Cell className={cx("whitespace-nowrap", late && "font-semibold text-error-primary")}>
                {can.plan ? (
                    <input type="date" aria-label={`Due date for ${task.title}`} value={task.due} disabled={isBlocked(task.id, "date changes")} onChange={(event) => {
                        const due = event.currentTarget.value;
                        if (!due) return;
                        updateTask(task.id, { due }, `Due date ${fmtDate(task.due)} → ${fmtDate(due)}`);
                        setToast(`Due date set to ${fmtDate(due)}.`);
                    }} className="w-32 rounded-md bg-transparent px-1 py-1 text-sm text-secondary outline-none focus:ring-2 focus:ring-brand disabled:opacity-50" />
                ) : fmtDate(task.due)}
            </Table.Cell>
            <Table.Cell>
                <div className="flex items-center gap-2">
                    <AvatarStack ids={[task.accountable, ...task.responsible.filter((personId) => personId !== task.accountable)]} />
                    {can.plan && <Select size="sm" aria-label={`Responsible for ${task.title}`} selectedKey={task.responsible[0] ?? null} onSelectionChange={(key) => {
                        const id = String(key);
                        updateTask(task.id, { responsible: [id, ...task.responsible.slice(1).filter((personId) => personId !== id)] }, `Responsible changed to ${personById(id)?.name}`);
                        setToast(`Responsible changed to ${personById(id)?.name}.`);
                    }} items={PEOPLE.map((person) => ({ id: person.id, label: person.id === CURRENT_USER_ID ? "You" : person.name }))}>
                        {(item) => <Select.Item id={item.id} label={item.label} />}
                    </Select>}
                </div>
            </Table.Cell>
        </Table.Row>
    );
};

/* ------------------------------------------------------------------ */

interface Template {
    id: string;
    name: string;
    forType: "any" | "eu" | "internal";
    tasks: { title: string; offset: number; subtasks?: string[] }[];
}

export const TEMPLATES: Template[] = [
    { id: "deliverable", name: "Prepare an EU deliverable", forType: "eu", tasks: [{ title: "Draft the deliverable", offset: 14, subtasks: ["Outline", "First draft", "Figures and tables"] }, { title: "Internal review by Consulted", offset: 21 }, { title: "Responsible sign-off and lock", offset: 25 }, { title: "Send to the coordinator", offset: 28 }] },
    { id: "monthly", name: "Monthly project reporting", forType: "any", tasks: [{ title: "Collect hours and progress", offset: 3 }, { title: "Write the monthly update", offset: 5 }, { title: "Share with the project owner", offset: 6 }] },
    { id: "launch", name: "Website launch checklist", forType: "internal", tasks: [{ title: "Content freeze", offset: 5 }, { title: "Design QA on staging", offset: 7, subtasks: ["Desktop", "Mobile", "Accessibility check"] }, { title: "Go live", offset: 10 }, { title: "Post-launch check", offset: 12 }] },
];

export const TemplatesModal = ({ isOpen, onClose, canEu }: { isOpen: boolean; onClose: () => void; canEu: boolean }) => {
    const { addTask, setToast, toastUndo } = useStore();
    const [mode, setMode] = useState<"template" | "bulk">("template");
    const [tpl, setTpl] = useState<string>("monthly");
    const [projectId, setProjectId] = useState<string>("website");
    const [acc, setAcc] = useState<string>("jose");
    const [lines, setLines] = useState("");
    const allowed = PROJECTS.filter((p) => canEu || p.type === "internal");
    const project = projectById(projectId);
    const template = TEMPLATES.find((t) => t.id === tpl)!;
    const fits = template.forType === "any" || template.forType === project?.type;
    const titles = lines.split("\n").map((l) => l.trim()).filter(Boolean);
    const base = new Date();

    const create = () => {
        const list = mode === "template" ? template.tasks : titles.map((title) => ({ title, offset: 7, subtasks: undefined as string[] | undefined }));
        toastUndo(`${list.length} tasks created in ${project?.name}`);
        list.forEach((t) =>
            addTask({ title: t.title, projectId, status: "To do", priority: "Medium", due: toKey(addDays(base, t.offset)), estimate: 4, responsible: [CURRENT_USER_ID], accountable: acc, consulted: [], informed: [], description: mode === "template" ? `From the template “${template.name}”.` : "" }),
        );
        if (!list.length) setToast("Nothing to create");
        setLines("");
        onClose();
    };

    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable>
            <Modal className="max-w-xl">
                <Dialog aria-label="Create several tasks">
                    <div className="flex flex-col gap-5 p-6">
                        <h2 className="text-lg font-semibold text-primary">Create several tasks</h2>
                        <Segmented value={mode} onChange={setMode} options={[{ id: "template", label: <span className="inline-flex items-center gap-1.5"><LayoutAlt01 className="size-4" />From a template</span> }, { id: "bulk", label: <span className="inline-flex items-center gap-1.5"><Copy01 className="size-4" />One per line</span> }]} />
                        <div className="grid grid-cols-2 gap-3">
                            <Select label="Project" selectedKey={projectId} onSelectionChange={(k) => setProjectId(String(k))} items={allowed.map((p) => ({ id: p.id, label: p.name }))}>
                                {(i) => <Select.Item id={i.id} label={i.label} />}
                            </Select>
                            <Select label="Accountable" selectedKey={acc} onSelectionChange={(k) => setAcc(String(k))} items={PEOPLE.map((p) => ({ id: p.id, label: p.name }))}>
                                {(i) => <Select.Item id={i.id} label={i.label} />}
                            </Select>
                        </div>
                        {mode === "template" ? (
                            <>
                                <div className="flex flex-col gap-2">
                                    {TEMPLATES.map((t) => (
                                        <button key={t.id} type="button" onClick={() => setTpl(t.id)} className={cx("rounded-xl p-4 text-left ring-1 ring-inset", tpl === t.id ? "bg-brand-primary ring-2 ring-brand" : "ring-secondary hover:bg-primary_hover")}>
                                            <p className="text-sm font-semibold text-primary">{t.name}</p>
                                            <p className="mt-0.5 text-xs text-tertiary">{t.tasks.map((x) => x.title).join(" → ")}</p>
                                        </button>
                                    ))}
                                </div>
                                {!fits && <p className="text-sm text-warning-primary">This template is meant for {template.forType === "eu" ? "EU" : "internal"} projects.</p>}
                            </>
                        ) : (
                            <label className="flex flex-col gap-1.5">
                                <span className="text-sm font-medium text-secondary">Task titles, one per line</span>
                                <textarea rows={6} value={lines} onChange={(e) => setLines(e.target.value)} placeholder={"Collect partner input\nUpdate the risk register\nBook the review meeting"} className="rounded-lg px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand" />
                                <span className="text-xs text-tertiary">{titles.length} tasks · you are Responsible · due in one week · priority Medium</span>
                            </label>
                        )}
                    </div>
                    <div className="flex justify-end gap-2 border-t border-secondary px-6 py-4">
                        <Button color="secondary" onClick={onClose}>Cancel creation</Button>
                        <Button isDisabled={mode === "template" ? !fits : titles.length === 0} onClick={create}>
                            Create {mode === "template" ? template.tasks.length : titles.length} tasks
                        </Button>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};
