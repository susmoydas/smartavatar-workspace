// Todoist-style task list: Today / Upcoming / All, quick add in one line, a round checkbox per task.
// Quick add understands: "#viteia" (project), "today", "tomorrow", "mon".."sun", "dd-mm", and "p1/p2/p3" (priority).
import { useMemo, useState } from "react";
import { Calendar, CheckCircle, Hash01, PlayCircle, Plus } from "@/icons";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { addDays, dayName, fmtDate, toKey } from "@/data/dates";
import { CURRENT_USER_ID, PROJECTS, type Task, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

type View = "today" | "upcoming" | "all" | `project:${string}`;

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const parseQuick = (text: string, today: Date) => {
    let title = text;
    let projectId: string | undefined;
    let due: string | undefined;
    let priority: Task["priority"] = "Medium";
    const proj = text.match(/#(\w+)/);
    if (proj) {
        const p = PROJECTS.find((x) => x.name.toLowerCase().replace(/\s/g, "").startsWith(proj[1].toLowerCase()) || x.id.startsWith(proj[1].toLowerCase()));
        if (p) projectId = p.id;
        title = title.replace(proj[0], "");
    }
    const pr = text.match(/\bp([123])\b/i);
    if (pr) {
        priority = pr[1] === "1" ? "High" : pr[1] === "2" ? "Medium" : "Low";
        title = title.replace(pr[0], "");
    }
    const lower = text.toLowerCase();
    if (/\btoday\b/.test(lower)) { due = toKey(today); title = title.replace(/\btoday\b/i, ""); }
    else if (/\btomorrow\b/.test(lower)) { due = toKey(addDays(today, 1)); title = title.replace(/\btomorrow\b/i, ""); }
    else {
        const wd = lower.match(/\b(mon|tue|wed|thu|fri|sat|sun)\w*\b/);
        if (wd) {
            const target = DAYS.indexOf(wd[1]);
            let n = (target - today.getDay() + 7) % 7;
            if (n === 0) n = 7;
            due = toKey(addDays(today, n));
            title = title.replace(new RegExp(wd[0], "i"), "");
        }
        const dm = text.match(/\b(\d{1,2})-(\d{1,2})\b/);
        if (dm) {
            due = `${today.getFullYear()}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`;
            title = title.replace(dm[0], "");
        }
    }
    return { title: title.replace(/\s+/g, " ").trim(), projectId, due, priority };
};

const PRIORITY_RING: Record<Task["priority"], string> = { High: "ring-[#F04438]", Medium: "ring-[#F79009]", Low: "ring-border-primary" };

export const TodoView = ({ onOpen }: { onOpen: (id: string) => void }) => {
    const { tasks, todayKey, addTask, updateTask, startTask, setToast, now } = useStore();
    const [view, setView] = useState<View>("today");
    const [text, setText] = useState("");
    const today = new Date(now);
    const mine = useMemo(() => tasks.filter((t) => t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID), [tasks]);
    const open = mine.filter((t) => t.status !== "Done");
    const preview = text ? parseQuick(text, today) : null;

    const add = () => {
        if (!preview?.title) return;
        const due = preview.due ?? (view === "today" ? todayKey : toKey(addDays(today, 7)));
        const projectId = preview.projectId ?? (view.startsWith("project:") ? view.slice(8) : "internal");
        addTask({ title: preview.title, projectId, status: "To do", priority: preview.priority, due, estimate: 2, responsible: [CURRENT_USER_ID], accountable: CURRENT_USER_ID, consulted: [], informed: [], description: "" });
        setToast(`Added to ${projectById(projectId)?.name}, due ${fmtDate(due)}`);
        setText("");
    };
    const complete = (t: Task) => {
        if (t.accountable === CURRENT_USER_ID) {
            updateTask(t.id, { status: "Done" }, `Status ${t.status} → Done`);
            setToast(`${t.title} marked done.`);
        } else {
            updateTask(t.id, { status: "Responsible sign-off", approvals: [...(t.approvals ?? []), CURRENT_USER_ID] }, "Marked ready for sign-off");
            setToast(`Sent ${t.title} to the Accountable person for sign-off.`);
        }
    };

    const nav: { id: View; label: string; count: number; icon?: React.FC<{ className?: string }>; color?: string }[] = [
        { id: "today", label: "Today", count: open.filter((t) => t.due <= todayKey).length, icon: CheckCircle },
        { id: "upcoming", label: "Upcoming", count: open.filter((t) => t.due > todayKey && t.due <= toKey(addDays(today, 7))).length, icon: Calendar },
        { id: "all", label: "All my tasks", count: open.length, icon: Hash01 },
    ];
    const projectNav = PROJECTS.filter((p) => mine.some((t) => t.projectId === p.id));

    let sections: [string, Task[], boolean?][] = [];
    if (view === "today") {
        sections = [
            ["Overdue", open.filter((t) => t.due < todayKey), true],
            [`Today · ${dayName(today)} ${fmtDate(today).slice(0, 5)}`, open.filter((t) => t.due === todayKey)],
        ];
    } else if (view === "upcoming") {
        sections = Array.from({ length: 7 }, (_, i) => addDays(today, i + 1)).map((d) => [`${i0(d, today)} · ${fmtDate(d).slice(0, 5)}`, open.filter((t) => t.due === toKey(d))] as [string, Task[]]);
    } else if (view === "all") {
        sections = [["Open", open.slice().sort((a, b) => a.due.localeCompare(b.due))], ["Done", mine.filter((t) => t.status === "Done")]];
    } else {
        const pid = view.slice(8);
        sections = [["Open", open.filter((t) => t.projectId === pid).sort((a, b) => a.due.localeCompare(b.due))], ["Done", mine.filter((t) => t.projectId === pid && t.status === "Done")]];
    }
    const title = view === "today" ? "Today" : view === "upcoming" ? "Upcoming" : view === "all" ? "All my tasks" : projectById(view.slice(8))?.name;

    return (
        <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
            <nav className="flex flex-col gap-0.5">
                {nav.map((n) => (
                    <button key={n.id} type="button" onClick={() => setView(n.id)} className={cx("flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold", view === n.id ? "bg-brand-primary text-brand-secondary" : "text-secondary hover:bg-primary_hover")}>
                        {n.icon && <n.icon className="size-5" />}
                        {n.label}
                        <span className="ml-auto text-xs font-medium text-tertiary">{n.count || ""}</span>
                    </button>
                ))}
                <p className="mt-5 mb-1 px-3 text-xs font-semibold text-quaternary uppercase">Projects</p>
                {projectNav.map((p) => (
                    <button key={p.id} type="button" onClick={() => setView(`project:${p.id}`)} className={cx("flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium", view === `project:${p.id}` ? "bg-secondary text-primary" : "text-secondary hover:bg-primary_hover")}>
                        <span className="flex size-5 items-center justify-center"><span className="size-2.5 rounded-full" style={{ background: p.color }} /></span>
                        <span className="truncate">{p.name}</span>
                        <span className="ml-auto text-xs text-tertiary">{open.filter((t) => t.projectId === p.id).length || ""}</span>
                    </button>
                ))}
            </nav>

            <div className="min-w-0 max-w-3xl">
                <h2 className="text-xl font-semibold text-primary">{title}</h2>

                {/* quick add */}
                <div className="mt-4 rounded-xl bg-primary p-1.5 shadow-xs ring-1 ring-secondary ring-inset focus-within:ring-2 focus-within:ring-brand">
                    <div className="flex items-center gap-2">
                        <Plus className="ml-2 size-5 text-fg-brand-primary" />
                        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a task, e.g. “Write minutes tomorrow #ideal p1”" className="flex-1 bg-transparent px-1 py-2 text-md text-primary outline-none placeholder:text-placeholder" />
                        <Button size="sm" isDisabled={!preview?.title} onClick={add}>Add task</Button>
                    </div>
                    {preview && (preview.projectId || preview.due || preview.priority !== "Medium") && (
                        <div className="flex flex-wrap gap-2 px-3 pt-1 pb-1.5">
                            {preview.projectId && <Badge size="sm" color="gray">#{projectById(preview.projectId)?.name}</Badge>}
                            {preview.due && <Badge size="sm" color="brand">{fmtDate(preview.due)}</Badge>}
                            {preview.priority !== "Medium" && <Badge size="sm" color={preview.priority === "High" ? "error" : "gray"}>{preview.priority} priority</Badge>}
                        </div>
                    )}
                </div>

                <div className="mt-6 flex flex-col gap-6">
                    {sections.map(([name, list, danger]) =>
                        list.length === 0 && view !== "upcoming" && name !== `Today · ${dayName(today)} ${fmtDate(today).slice(0, 5)}` ? null : (
                            <section key={name}>
                                <h3 className={cx("border-b border-secondary pb-2 text-sm font-semibold", danger ? "text-error-primary" : "text-primary")}>
                                    {name} <span className="ml-1 font-normal text-tertiary">{list.length || ""}</span>
                                </h3>
                                <ul>
                                    {list.map((t) => (
                                        <li key={t.id} className="group flex items-start gap-3 border-b border-secondary py-3">
                                            <button
                                                type="button"
                                                aria-label={`Mark ${t.title} done`}
                                                disabled={t.status === "Done"}
                                                onClick={() => complete(t)}
                                                className={cx("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ring-2 ring-inset transition", t.status === "Done" ? "bg-success-solid ring-transparent" : `${PRIORITY_RING[t.priority]} hover:bg-secondary`)}
                                            >
                                                {t.status === "Done" && <CheckCircle className="size-4 text-white" />}
                                            </button>
                                            <button type="button" onClick={() => onOpen(t.id)} className="min-w-0 flex-1 text-left">
                                                <p className={cx("text-sm", t.status === "Done" ? "text-quaternary line-through" : "text-primary")}>{t.title}</p>
                                                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-tertiary">
                                                    <span className={cx(t.due < todayKey && t.status !== "Done" && "font-semibold text-error-primary")}>
                                                        <Calendar className="mr-1 inline size-3.5" />
                                                        {t.due === todayKey ? "Today" : fmtDate(t.due)}
                                                    </span>
                                                    {t.status !== "To do" && t.status !== "Done" && <span>{t.status}</span>}
                                                    {t.accountable === CURRENT_USER_ID && t.status !== "Done" && <span>You sign off</span>}
                                                </p>
                                            </button>
                                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-tertiary">
                                                {projectById(t.projectId)?.name}
                                                <span className="size-2 rounded-full" style={{ background: projectById(t.projectId)?.color }} />
                                            </span>
                                            {t.status !== "Done" &&
                                                (t.status !== "To do" ? (
                                                    <Badge size="sm" color="brand">{t.status}</Badge>
                                                ) : (
                                                    <button type="button" title="Start this task" aria-label="Start this task" onClick={() => startTask(t.id)} className="rounded-md p-1 text-fg-quaternary opacity-0 group-hover:opacity-100 hover:text-fg-brand-primary">
                                                        <PlayCircle className="size-5" />
                                                    </button>
                                                ))}
                                        </li>
                                    ))}
                                    {list.length === 0 && <li className="py-3 text-sm text-quaternary">No tasks due in this group. Press N to assign one.</li>}
                                </ul>
                            </section>
                        ),
                    )}
                </div>
            </div>
        </div>
    );
};

const i0 = (d: Date, today: Date) => (toKey(d) === toKey(addDays(today, 1)) ? "Tomorrow" : dayName(d));
