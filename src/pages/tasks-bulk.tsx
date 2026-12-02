// FR-027: bulk edit, templates and bulk create.
// Bulk edit follows the same rules as one edit: a task the person may not change is skipped, and the
// result says how many and why (SRS 9.2).
import { useState } from "react";
import { Check, Copy01, LayoutAlt01, XClose } from "@untitledui/icons";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Button } from "@/components/base/buttons/button";
import { Select } from "@/components/base/select/select";
import { AvatarStack, Card, ProjectTag, Segmented, StatusBadge } from "@/components/app/ui";
import { addDays, fmtDate, fromKey, toKey } from "@/data/dates";
import { CURRENT_USER_ID, PEOPLE, PROJECTS, STATUSES, type Task, type TaskStatus, personById, projectById } from "@/data/mock";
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

export const BulkList = ({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) => {
    const { todayKey, isManager, updateTask, setToast } = useStore();
    const [sel, setSel] = useState<string[]>([]);
    const [action, setAction] = useState<Action>("status");
    const [value, setValue] = useState<string | null>(null);
    const [result, setResult] = useState<string | null>(null);
    const all = tasks.length > 0 && sel.length === tasks.length;
    const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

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
                    <Button size="sm" iconLeading={Check} isDisabled={!value} onClick={apply}>Apply</Button>
                    <button type="button" className="ml-auto rounded-md p-1.5 hover:bg-white/10" aria-label="Clear selection" onClick={() => setSel([])}><XClose className="size-4" /></button>
                </div>
            )}
            {result && (
                <div className="flex items-start gap-3 rounded-xl bg-warning-primary p-4 text-sm text-warning-primary ring-1 ring-inset ring-[#FEDF89]">
                    <span className="flex-1">{result}</span>
                    <button type="button" aria-label="Close" onClick={() => setResult(null)}><XClose className="size-4" /></button>
                </div>
            )}
            <Card padded={false} className="overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-secondary text-left text-xs font-semibold text-tertiary">
                        <tr>
                            <th className="w-10 pl-5"><input type="checkbox" aria-label="Select all" checked={all} onChange={() => setSel(all ? [] : tasks.map((t) => t.id))} className="size-4 accent-[var(--color-bg-brand-solid)]" /></th>
                            <th className="px-3 py-3">Task</th>
                            <th className="px-4 py-3">Project</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Priority</th>
                            <th className="px-4 py-3">Due</th>
                            <th className="px-4 py-3">RACI</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tasks.map((t) => {
                            const late = t.status !== "Done" && t.due < todayKey;
                            return (
                                <tr key={t.id} className={cx("cursor-pointer border-t border-secondary hover:bg-primary_hover", sel.includes(t.id) && "bg-brand-primary")} onClick={() => onOpen(t.id)}>
                                    <td className="pl-5" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${t.title}`} checked={sel.includes(t.id)} onChange={() => toggle(t.id)} className="size-4 accent-[var(--color-bg-brand-solid)]" /></td>
                                    <td className="px-3 py-3 font-semibold text-primary">{t.title}{t.recurrence ? " ↻" : ""}</td>
                                    <td className="px-4 py-3"><ProjectTag id={t.projectId} label={`${projectById(t.projectId)?.name}${t.wp ? ` · ${t.wp}` : ""}`} /></td>
                                    <td className="px-4 py-3"><StatusBadge status={late ? "Late" : t.status} /></td>
                                    <td className="px-4 py-3 text-secondary">{t.priority}</td>
                                    <td className={cx("px-4 py-3", late ? "font-semibold text-error-primary" : "text-secondary")}>{fmtDate(t.due)}</td>
                                    <td className="px-4 py-3"><AvatarStack ids={[t.accountable, ...t.responsible.filter((r) => r !== t.accountable)]} /></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </Card>
        </div>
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
                        <Button color="secondary" onClick={onClose}>Cancel</Button>
                        <Button isDisabled={mode === "template" ? !fits : titles.length === 0} onClick={create}>
                            Create {mode === "template" ? template.tasks.length : titles.length} tasks
                        </Button>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};
