// Dashboard (SRS 8.1, FR-084 to FR-087): admins, PM and project owners only.
// Two layouts: All projects, and One project (pick it at the top). Panels sit on a 24-column grid.
// Edit layout: drag a panel by its handle to move it, drag the corner to resize it, remove it,
// or Add graph from the catalogue. Each person's layout is saved separately per layout.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { BarChart10, CheckSquare, ClockStopwatch, DotsGrid, Flag05, Plus, RefreshCw01, XClose } from "@/icons";
import { Link, Navigate, useNavigate } from "react-router";
import { BarsChart, DonutChart, STATUS_COLORS, TrendChart } from "@/components/app/charts";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Button } from "@/components/base/buttons/button";
import { ProgressBar } from "@/components/base/progress-indicators/progress-indicators";
import { Select } from "@/components/base/select/select";
import { AdminMark, Empty, PageHeader, PersonLine, ProjectDot, StatCard, StatusBadge } from "@/components/app/ui";
import { addDays, fmtDate, fmtMin, startOfWeek, toKey, weekNumber } from "@/data/dates";
import { CURRENT_USER_ID, DELIVERABLES, INTERNAL_ID, PEOPLE, PROJECTS, STATUSES, personById, projectById } from "@/data/mock";
import { type DashPanel, useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { useApprovalQueue } from "./approvals";
import { expectedMinutes } from "./time/time-utils";

interface PanelDef {
    title: string;
    sketch: string;
    defaultW: number;
    minW: number;
    allOnly?: boolean;
    render: (c: Ctx) => ReactNode;
}

type Ctx = ReturnType<typeof useCtx>;

const useCtx = (scope: string) => {
    const s = useStore();
    const nav = useNavigate();
    const queue = useApprovalQueue();
    const inScope = <T extends { projectId: string }>(xs: T[]) => (scope === "all" ? xs : xs.filter((x) => x.projectId === scope));
    const tasks = inScope(s.tasks);
    const entries = inScope(s.entries);
    const deliverables = inScope(DELIVERABLES);
    const open = tasks.filter((t) => t.status !== "Done");
    const late = open.filter((t) => t.due < s.todayKey);
    const monday = startOfWeek(new Date(s.now));
    return { ...s, nav, queue, scope, tasks, entries, deliverables, open, late, monday };
};

const PANELS: Record<string, PanelDef> = {
    status: {
        title: "Task health",
        sketch: "Donut of tasks by status, late ones called out",
        defaultW: 8,
        minW: 6,
        render: (c) => {
            const data = STATUSES.map((st) => ({ name: st, value: c.tasks.filter((t) => t.status === st).length, color: STATUS_COLORS[st] })).filter((d) => d.value);
            return <DonutChart data={data} centerLabel="Tasks" centerValue={String(c.tasks.length)} height={170} />;
        },
    },
    byproject: {
        title: "Hours by project, this month",
        sketch: "Bar per project",
        defaultW: 16,
        minW: 8,
        allOnly: true,
        render: (c) => {
            const m = c.todayKey.slice(0, 7);
            const data = PROJECTS.filter((p) => !p.parentId).map((p) => ({ project: p.name.split(" ")[0], hours: Math.round(c.entries.filter((e) => e.projectId === p.id && e.date.startsWith(m)).reduce((a, e) => a + e.minutes, 0) / 60) })).filter((d) => d.hours);
            return <BarsChart data={data} x="project" y="hours" />;
        },
    },
    numbers: {
        title: "Number cards",
        sketch: "Open tasks, hours this month, deliverables in 30 days, late tasks",
        defaultW: 24,
        minW: 12,
        render: (c) => {
            const monthHours = c.entries.filter((e) => e.date.startsWith(c.todayKey.slice(0, 7))).reduce((a, e) => a + e.minutes, 0);
            const in30 = c.deliverables.filter((d) => d.due >= c.todayKey && d.due <= toKey(addDays(new Date(c.now), 30)));
            return (
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                    <StatCard icon={CheckSquare} label="Open tasks" value={c.open.length} hint="Opens the task list" onClick={() => c.nav(c.scope === "all" ? "/tasks?view=list" : `/projects/${c.scope}`)} />
                    <StatCard icon={ClockStopwatch} label="Hours this month" value={fmtMin(monthHours)} hint="Opens Team time" onClick={() => c.nav("/time?tab=report")} />
                    <StatCard icon={Flag05} label="Deliverables in 30 days" value={in30.length} hint="Opens Coming up" onClick={() => c.nav(c.scope === "all" ? "/projects" : `/projects/${c.scope}`)} />
                    <StatCard icon={BarChart10} label="Late tasks" value={c.late.length} tone={c.late.length ? "error" : "success"} hint={`Lists exactly ${c.late.length}`} onClick={() => c.nav("/tasks?late=1")} />
                </div>
            );
        },
    },
    projects: {
        title: "Projects in progress",
        sketch: "Progress bar and On track or Off track per project",
        defaultW: 16,
        minW: 8,
        allOnly: true,
        render: (c) => (
            <div className="flex flex-col gap-5">
                {PROJECTS.filter((p) => p.id !== INTERNAL_ID && !p.parentId).map((p) => {
                    const pt = c.tasks.filter((t) => t.projectId === p.id);
                    const pl = pt.filter((t) => t.status !== "Done" && t.due < c.todayKey).length;
                    const pct = pt.length ? Math.round((pt.filter((t) => t.status === "Done").length / pt.length) * 100) : 0;
                    return (
                        <Link key={p.id} to={`/projects/${p.id}`} className="block">
                            <div className="mb-2 flex items-center gap-2">
                                <ProjectDot project={p} />
                                <span className="text-sm font-semibold text-primary">{p.name}</span>
                                <span className="truncate text-xs text-tertiary">Owner {personById(p.ownerId)?.name}</span>
                                <span className="ml-auto"><StatusBadge status={pl ? "Off track" : "On track"} /></span>
                            </div>
                            <ProgressBar value={pct} labelPosition="right" />
                        </Link>
                    );
                })}
            </div>
        ),
    },
    waiting: {
        title: "Waiting on you",
        sketch: "Approvals you owe: hours, leave and expenses",
        defaultW: 8,
        minW: 6,
        render: (c) =>
            c.queue.all.length === 0 ? (
                <Empty>No project decisions are waiting. Open Inbox to review updates.</Empty>
            ) : (
                <ul className="flex flex-col gap-1">
                    {c.queue.all.slice(0, 5).map((q) => (
                        <li key={q.id}><Link to="/approvals" className="flex rounded-lg p-2 hover:bg-primary_hover"><PersonLine id={q.personId} sub={q.title} /></Link></li>
                    ))}
                </ul>
            ),
    },
    hours: {
        title: "Hours logged per week",
        sketch: "Bar chart of the last 8 weeks",
        defaultW: 16,
        minW: 8,
        render: (c) => {
            const data = Array.from({ length: 8 }, (_, i) => addDays(c.monday, (i - 7) * 7)).map((w) => ({ week: `W${weekNumber(w)}`, hours: Math.round(c.entries.filter((e) => e.date >= toKey(w) && e.date < toKey(addDays(w, 7))).reduce((a, e) => a + e.minutes, 0) / 60) }));
            const people = new Set(c.entries.map((e) => e.personId)).size || 1;
            const rows = data.map((d) => ({ ...d, plan: Math.round(people * 36) }));
            return <TrendChart data={rows} x="week" series={[{ key: "hours", label: "Logged", color: "var(--color-utility-brand-600)" }, { key: "plan", label: "Capacity", color: "var(--color-utility-neutral-400)", dashed: true }]} />;
        },
    },
    timesheets: {
        title: "Timesheets missing",
        sketch: "People with gaps in last week's hours",
        defaultW: 8,
        minW: 6,
        render: (c) => {
            const lastWeek = addDays(c.monday, -7);
            const missing = PEOPLE.map((p) => {
                let n = 0;
                for (let i = 0; i < 5; i++) {
                    const d = addDays(lastWeek, i);
                    if (expectedMinutes(p, c.leaves, d) > 0 && !c.entries.some((e) => e.personId === p.id && e.date === toKey(d))) n++;
                }
                return { p, n };
            }).filter((x) => x.n > 0);
            return missing.length === 0 ? (
                <Empty>Everyone logged time last week.</Empty>
            ) : (
                <div className="flex flex-col gap-3">
                    {missing.map(({ p, n }) => (
                        <div key={p.id} className="flex items-center gap-3"><PersonLine id={p.id} sub={p.country} /><span className="ml-auto text-sm font-semibold text-warning-primary">{n}d</span></div>
                    ))}
                </div>
            );
        },
    },
    coming: {
        title: "Coming up",
        sketch: "Next deliverables and milestones",
        defaultW: 8,
        minW: 6,
        render: (c) => (
            <div className="flex flex-col gap-3">
                {[...c.deliverables].sort((a, b) => a.due.localeCompare(b.due)).map((d) => (
                    <div key={d.code} className="flex items-center gap-3">
                        <span className="rounded-lg bg-brand-primary px-2 py-1 text-xs font-bold text-brand-secondary">{fmtDate(d.due).slice(0, 5)}</span>
                        <div className="min-w-0"><p className="truncate text-sm font-semibold text-primary">{d.code} {d.title}</p><p className="text-xs text-tertiary">{projectById(d.projectId)?.name} · {d.stage}</p></div>
                    </div>
                ))}
                {c.deliverables.length === 0 && <Empty>No deliverables are due. Review project plans for upcoming dates.</Empty>}
            </div>
        ),
    },
    contracts: {
        title: "Contract dates, 6 months",
        sketch: "Grant Agreement dates on a timeline",
        defaultW: 12,
        minW: 8,
        render: (c) => {
            const end = addDays(new Date(c.now), 182);
            const pos = (k: string) => Math.min(100, Math.max(0, ((new Date(k).getTime() - c.now) / (end.getTime() - c.now)) * 100));
            return (
                <div className="relative h-24">
                    <div className="absolute inset-x-0 top-10 h-1 rounded-full bg-secondary" />
                    {c.deliverables.map((d) => (
                        <div key={d.code} className="absolute top-4 -translate-x-1/2 text-center" style={{ left: `${pos(d.due)}%` }} title={`${d.code} ${d.title}`}>
                            <p className="text-xs font-semibold text-brand-secondary">{d.code}</p>
                            <span className="mx-auto mt-1 block size-3 rounded-full bg-brand-solid ring-2 ring-bg-primary" />
                            <p className="mt-1 text-[11px] text-tertiary">{fmtDate(d.due).slice(0, 5)}</p>
                        </div>
                    ))}
                </div>
            );
        },
    },
    bdload: {
        title: "Bangladesh team workload",
        sketch: "Open, blocked and waiting tasks per person in the Bangladesh office",
        defaultW: 12,
        minW: 8,
        render: (c) => {
            const team = PEOPLE.filter((p) => p.country === "Bangladesh" && p.role !== "admin");
            const rows = team.map((p) => {
                const mine = c.open.filter((t) => t.responsible.includes(p.id));
                const blocked = mine.filter((t) => t.blocked).length;
                const review = mine.filter((t) => t.status === "Locked" || t.status === "In review" || t.status === "Responsible sign-off").length;
                return { p, active: mine.length - blocked - review, blocked, review, total: mine.length };
            });
            const max = Math.max(4, ...rows.map((r) => r.total));
            return (
                <div className="flex flex-col gap-2.5">
                    {rows.map(({ p, active, blocked, review, total }) => (
                        <div key={p.id} className="flex items-center gap-3 text-xs">
                            <span className="w-20 truncate text-secondary">{p.name.split(" ")[0]}</span>
                            <div className="flex h-5 flex-1 overflow-hidden rounded bg-secondary">
                                <div className="bg-brand-solid" style={{ width: `${(active / max) * 100}%` }} title={`${active} working`} />
                                <div className="bg-utility-blue-500" style={{ width: `${(review / max) * 100}%` }} title={`${review} with NL for review`} />
                                <div className="bg-utility-warning-500" style={{ width: `${(blocked / max) * 100}%` }} title={`${blocked} blocked`} />
                            </div>
                            <span className="w-6 text-right font-semibold text-primary tabular-nums">{total}</span>
                        </div>
                    ))}
                    <div className="mt-1 flex gap-4 text-xs text-tertiary">
                        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-brand-solid" />Working</span>
                        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-utility-blue-500" />Waiting for review</span>
                        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-utility-warning-500" />Blocked</span>
                    </div>
                </div>
            );
        },
    },
    teamload: {
        title: "Team load, 6 weeks",
        sketch: "Open tasks due per person per week",
        defaultW: 12,
        minW: 10,
        render: (c) => {
            const weeks = Array.from({ length: 6 }, (_, i) => addDays(c.monday, i * 7));
            return (
                <table className="w-full text-xs">
                    <tbody>
                        {PEOPLE.slice(0, 6).map((p) => (
                            <tr key={p.id}>
                                <td className="py-1 pr-2 text-secondary">{p.name.split(" ")[0]}</td>
                                {weeks.map((w) => {
                                    const n = c.open.filter((t) => t.responsible.includes(p.id) && t.due >= toKey(w) && t.due < toKey(addDays(w, 7))).length;
                                    return <td key={toKey(w)} className="p-0.5"><div className={cx("flex h-6 items-center justify-center rounded font-semibold", n === 0 ? "bg-secondary text-quaternary" : n > 1 ? "bg-warning-primary text-warning-primary" : "bg-brand-primary text-brand-secondary")}>{n || ""}</div></td>;
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            );
        },
    },
};

const DEFAULT: DashPanel[] = ["numbers", "projects", "status", "hours", "waiting", "bdload", "byproject", "timesheets", "coming"].map((id) => ({ id, w: PANELS[id].defaultW }));
const DEFAULT_ONE: DashPanel[] = ["numbers", "status", "hours", "coming", "contracts", "teamload"].map((id) => ({ id, w: PANELS[id].defaultW }));

export const DashboardPage = () => {
    const { isManager, todayKey, setToast, dashLayouts, setDashLayout } = useStore();
    const [scope, setScope] = useState(() => {
        const saved = localStorage.getItem(`smartavatar-dashboard-scope:${CURRENT_USER_ID}`);
        if (saved === "all" || (saved && PROJECTS.some((p) => p.id === saved))) return saved;
        return "all";
    });
    const [editing, setEditing] = useState(false);
    const [catalog, setCatalog] = useState(false);
    const [dragId, setDragId] = useState<string | null>(null);
    const gridRef = useRef<HTMLDivElement>(null);
    const resize = useRef<{ id: string; x: number; w: number; col: number } | null>(null);
    const ctx = useCtx(scope);

    useEffect(() => {
        localStorage.setItem(`smartavatar-dashboard-scope:${CURRENT_USER_ID}`, scope);
    }, [scope]);

    if (!isManager) return <Navigate to="/" replace />;

    const key = scope === "all" ? "all" : `project:${scope}`;
    const layout = (dashLayouts[key] ?? (scope === "all" ? DEFAULT : DEFAULT_ONE)).filter((p) => PANELS[p.id] && !(scope !== "all" && PANELS[p.id].allOnly));
    const save = (next: DashPanel[]) => setDashLayout(key, next);

    const move = (from: string, to: string) => {
        if (from === to) return;
        const next = [...layout];
        const a = next.findIndex((p) => p.id === from);
        const b = next.findIndex((p) => p.id === to);
        const [it] = next.splice(a, 1);
        next.splice(b, 0, it);
        save(next);
    };
    const onResizeDown = (e: React.PointerEvent, p: DashPanel) => {
        e.preventDefault();
        e.stopPropagation();
        const col = (gridRef.current?.clientWidth ?? 1200) / 24;
        resize.current = { id: p.id, x: e.clientX, w: p.w, col };
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
    };
    const onResizeMove = (e: React.PointerEvent) => {
        const r = resize.current;
        if (!r) return;
        const w = Math.max(PANELS[r.id].minW, Math.min(24, Math.round(r.w + (e.clientX - r.x) / r.col)));
        if (w !== layout.find((p) => p.id === r.id)?.w) save(layout.map((p) => (p.id === r.id ? { ...p, w } : p)));
    };

    return (
        <>
            <PageHeader
                title="Dashboard"
                badge={<AdminMark />}
                subtitle={`${scope === "all" ? "All projects" : projectById(scope)?.name} · ${fmtDate(todayKey)}`}
                actions={
                    <>
                        <div className="w-52">
                            <Select size="sm" aria-label="Layout" selectedKey={scope} onSelectionChange={(k) => setScope(String(k))} items={[{ id: "all", label: "All projects" }, ...PROJECTS.filter((p) => p.id !== INTERNAL_ID).map((p) => ({ id: p.id, label: `One project: ${p.name}` }))]}>
                                {(i) => <Select.Item id={i.id} label={i.label} />}
                            </Select>
                        </div>
                        {editing ? (
                            <>
                                <Button color="secondary" iconLeading={Plus} onClick={() => setCatalog(true)}>Add panel</Button>
                                <Button color="secondary" iconLeading={RefreshCw01} onClick={() => { save(scope === "all" ? DEFAULT : DEFAULT_ONE); setToast("Dashboard layout reset."); }}>Reset layout</Button>
                                <Button onClick={() => { setEditing(false); setToast("Dashboard layout saved."); }}>Save layout</Button>
                            </>
                        ) : (
                            <>
                                <Button color="secondary" onClick={() => setToast("Dashboard exported as CSV and Excel.")}>Export dashboard</Button>
                                <Button color="secondary" onClick={() => setEditing(true)}>Edit layout</Button>
                            </>
                        )}
                    </>
                }
            />
            {editing && <p className="-mt-4 mb-6 text-sm text-tertiary">Drag a panel by its handle to move it. Drag the bottom-right corner to make it wider or narrower. Changes save for you only.</p>}

            <div ref={gridRef} className="grid grid-cols-[repeat(24,minmax(0,1fr))] gap-6" onPointerMove={onResizeMove} onPointerUp={() => (resize.current = null)}>
                {layout.map((p) => {
                    const def = PANELS[p.id];
                    return (
                        <section
                            key={p.id}
                            style={{ gridColumn: `span ${p.w} / span ${p.w}` }}
                            onDragOver={(e) => editing && dragId && e.preventDefault()}
                            onDrop={(e) => { e.preventDefault(); const from = e.dataTransfer.getData("text/plain") || dragId; if (from) move(from, p.id); setDragId(null); }}
                            className={cx("relative min-w-0 rounded-xl bg-primary p-5 shadow-xs ring-1 ring-secondary ring-inset", editing && "ring-2 ring-brand", dragId === p.id && "opacity-40")}
                        >
                            <header className="mb-4 flex items-center gap-2">
                                {editing && (
                                    <span draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", p.id); setDragId(p.id); }} onDragEnd={() => setDragId(null)} className="cursor-grab rounded-md p-1 text-fg-quaternary hover:bg-secondary active:cursor-grabbing" title="Drag to move" aria-label="Drag to move">
                                        <DotsGrid className="size-4" />
                                    </span>
                                )}
                                <h2 className="text-md font-semibold text-primary">{def.title}</h2>
                                {editing && <span className="ml-auto text-xs text-tertiary">{p.w} of 24</span>}
                                {editing && (
                                    <button type="button" aria-label="Remove panel" onClick={() => save(layout.filter((x) => x.id !== p.id))} className="rounded-md p-1 text-fg-quaternary hover:bg-secondary hover:text-fg-error-primary">
                                        <XClose className="size-4" />
                                    </button>
                                )}
                            </header>
                            <div className={cx(editing && "pointer-events-none select-none")}>{def.render(ctx)}</div>
                            {editing && <span onPointerDown={(e) => onResizeDown(e, p)} className="absolute right-1 bottom-1 size-4 cursor-se-resize rounded-sm border-r-2 border-b-2 border-brand" title="Drag to resize" />}
                        </section>
                    );
                })}
                {layout.length === 0 && <div style={{ gridColumn: "span 24 / span 24" }}><Empty>No dashboard panels. Select Edit layout, then add a panel.</Empty></div>}
            </div>

            <ModalOverlay isOpen={catalog} onOpenChange={(o) => !o && setCatalog(false)} isDismissable>
                <Modal className="max-w-2xl">
                    <Dialog aria-label="Add a dashboard panel">
                        <div className="p-6">
                            <h2 className="text-lg font-semibold text-primary">Add a dashboard panel</h2>
                            <p className="mt-1 text-sm text-tertiary">Choose a panel to add to this layout.</p>
                            <div className="mt-5 grid gap-3 sm:grid-cols-2">
                                {Object.entries(PANELS).filter(([, d]) => scope === "all" || !d.allOnly).map(([id, d]) => {
                                    const added = layout.some((p) => p.id === id);
                                    return (
                                        <div key={id} className="flex flex-col gap-3 rounded-xl p-4 ring-1 ring-secondary ring-inset">
                                            <div className="flex h-14 items-end gap-1 rounded-lg bg-secondary p-2" aria-hidden>
                                                {[40, 70, 55, 90, 65, 80].map((h, i) => <span key={i} className="flex-1 rounded-sm bg-brand-secondary/60" style={{ height: `${id === "numbers" ? 60 : h}%` }} />)}
                                            </div>
                                            <div>
                                                <p className="text-sm font-semibold text-primary">{d.title}</p>
                                                <p className="text-xs text-tertiary">{d.sketch}</p>
                                            </div>
                                            <Button size="sm" color={added ? "secondary" : "primary"} isDisabled={added} onClick={() => { save([...layout, { id, w: d.defaultW }]); setToast(`${d.title} panel added.`); }}>
                                                {added ? "Added" : "Add panel"}
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="flex justify-end border-t border-secondary px-6 py-4"><Button color="secondary" onClick={() => setCatalog(false)}>Close panel selector</Button></div>
                    </Dialog>
                </Modal>
            </ModalOverlay>
        </>
    );
};
