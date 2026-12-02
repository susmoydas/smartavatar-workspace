// Projects (PRD sections 12 to 15): portfolio list and a project page with tabs.
// EU projects show work packages, deliverables and partners; internal projects use phases.
import { useState } from "react";
import { File04, Plus, Shield01 } from "@untitledui/icons";
import { Link, useNavigate, useParams } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { ProgressBar } from "@/components/base/progress-indicators/progress-indicators";
import { AvatarStack, Card, Empty, PageHeader, PersonLine, Segmented, StatCard, StatusBadge } from "@/components/app/ui";
import { PERSON_MONTH_HOURS, fmtDate, fmtMin } from "@/data/dates";
import { CURRENT_USER_ID, DELIVERABLES, FILES, INTERNAL_ID, type Project, RISKS, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

const progress = (tasks: { status: string }[]) => (tasks.length ? Math.round((tasks.filter((t) => t.status === "Done").length / tasks.length) * 100) : 0);

export const ProjectsPage = () => {
    const { tasks, todayKey, isManager, allProjects } = useStore();
    const nav = useNavigate();
    const [kind, setKind] = useState<"all" | "eu" | "internal">("all");
    const top = allProjects.filter((p) => p.id !== INTERNAL_ID && !p.parentId && (kind === "all" || p.type === kind));
    // SRS 7.9: subprojects sit indented under their parent.
    const list = top.flatMap((p) => [p, ...allProjects.filter((c) => c.parentId === p.id)]);
    return (
        <>
            <PageHeader
                title="Projects"
                subtitle="Green is on plan. Red means at least one task is late."
                actions={
                    <>
                        <Segmented value={kind} onChange={setKind} options={[{ id: "all", label: "All" }, { id: "eu", label: "EU funded" }, { id: "internal", label: "Internal" }]} />
                        {isManager && <Button iconLeading={Plus} onClick={() => nav("/projects/new")}>New project</Button>}
                    </>
                }
            />
            <Card padded={false}>
                <ul className="divide-y divide-secondary">
                    {list.map((p) => {
                        const pt = tasks.filter((t) => t.projectId === p.id);
                        const late = pt.filter((t) => t.status !== "Done" && t.due < todayKey).length;
                        const next = pt.filter((t) => t.status !== "Done" && t.due >= todayKey).sort((a, b) => a.due.localeCompare(b.due))[0];
                        const pct = progress(pt);
                        return (
                            <li key={p.id}>
                                <Link to={`/projects/${p.id}`} className={cx("flex items-center gap-5 py-4 pr-5 hover:bg-primary_hover", p.parentId ? "pl-14" : "pl-5")}>
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold" style={{ background: p.tint, color: p.ink }}>{p.name.slice(0, 2).toUpperCase()}</span>
                                    <div className="min-w-0 flex-1">
                                        <p className="flex items-center gap-2 font-semibold text-primary">{p.name}<Badge size="sm" color={p.type === "eu" ? "blue" : "gray"}>{p.type === "eu" ? p.funder : "Internal"}</Badge></p>
                                        <p className="truncate text-sm text-tertiary">Owner {personById(p.ownerId)?.name} · {next ? `next: ${next.title}, ${fmtDate(next.due).slice(0, 5)}` : "no upcoming deadline"}</p>
                                    </div>
                                    <div className="hidden w-40 md:block"><ProgressBar value={pct} labelPosition="right" /></div>
                                    <AvatarStack ids={p.members} max={3} />
                                    <StatusBadge status={late ? "Off track" : p.status === "Draft" ? "Draft" : "On track"} />
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </Card>
        </>
    );
};

// SRS 7.2: six tabs. Internal projects have no Book content from a proposal, no Delivery, Partners or KPIs.
type PTab = "overview" | "work" | "book" | "delivery" | "people" | "more";
type MoreTab = "partners" | "kpis" | "history" | "risks" | "automations" | "details";

export const ProjectDetailPage = () => {
    const { id } = useParams();
    const { tasks, entries, todayKey, isManager, isAdmin, allProjects } = useStore();
    const p = allProjects.find((x) => x.id === id) ?? projectById(id);
    const [tab, setTab] = useState<PTab>("overview");
    const [more, setMore] = useState<MoreTab>("partners");
    if (!p) return <Empty>Project not found.</Empty>;
    const parent = p.parentId ? allProjects.find((x) => x.id === p.parentId) : undefined;
    const isMember = isAdmin || p.members.includes(CURRENT_USER_ID);
    const pt = tasks.filter((t) => t.projectId === p.id);
    const late = pt.filter((t) => t.status !== "Done" && t.due < todayKey);
    const hours = entries.filter((e) => e.projectId === p.id).reduce((a, e) => a + e.minutes, 0);
    const shield = (label: string) => <span className="inline-flex items-center gap-1.5 text-brand-secondary" title="Restricted: admins, project managers and project owners">{label}<Shield01 className="size-3.5" /></span>;
    const tabs: { id: PTab; label: string }[] = isMember
        ? [
              { id: "overview", label: "Overview" },
              { id: "work", label: "Work" },
              ...(p.parentId ? [] : [{ id: "book" as const, label: "Book" }]),
              ...(p.type === "eu" && !p.parentId ? [{ id: "delivery" as const, label: "Delivery" }] : []),
              { id: "people", label: "People" },
              { id: "more", label: "More" },
          ]
        : [{ id: "overview", label: "Overview" }];
    const moreTabs: { id: MoreTab; label: React.ReactNode }[] = [
        { id: "partners", label: p.type === "eu" ? "Partners" : "Outside dependencies" },
        ...(p.type === "eu" ? [{ id: "kpis" as const, label: "KPIs" }] : []),
        { id: "history", label: "History" },
        ...(isManager ? [{ id: "risks" as const, label: shield("Risks") }] : []),
        ...(isAdmin ? [{ id: "automations" as const, label: shield("Automations") }] : []),
        { id: "details", label: shield("Details") },
    ];

    return (
        <>
            <div className="mb-2 text-sm text-tertiary"><Link to="/projects" className="hover:text-secondary">Projects</Link>{parent && <> › <Link to={`/projects/${parent.id}`} className="hover:text-secondary">{parent.name}</Link></>} › {p.name}{parent && <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 text-xs">Subproject</span>}</div>
            <PageHeader
                title={p.name}
                badge={<Badge size="sm" color={p.type === "eu" ? "blue" : "gray"}>{p.type === "eu" ? p.funder : "Internal"}</Badge>}
                subtitle={`Owner ${personById(p.ownerId)?.name} · PM ${personById(p.pmId)?.name} · ${p.size} · ${p.code} · ${fmtDate(p.start)} to ${fmtDate(p.end)}`}
            />
            <div className="mb-6 overflow-x-auto"><Segmented value={tab} onChange={setTab} options={tabs} /></div>

            {tab === "overview" && (
                <div className="flex flex-col gap-6">
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <StatCard label="Open tasks" value={pt.filter((t) => t.status !== "Done").length} />
                        <StatCard label="Late" value={late.length} tone={late.length ? "error" : "success"} hint={late.length ? "Project is off track" : "On track"} />
                        <StatCard label="Hours logged" value={fmtMin(hours)} hint={`${(hours / 60 / PERSON_MONTH_HOURS).toFixed(1)} person-months`} />
                        <StatCard label="Progress" value={`${progress(pt)}%`} />
                    </div>
                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card title="About"><p className="text-sm text-secondary">{p.description}</p>{p.chargeableFrom && <p className="mt-3 text-sm text-tertiary">Chargeable from {fmtDate(p.chargeableFrom)}. Hours logged before that are kept but not chargeable.</p>}</Card>
                        {!parent && <SubprojectsCard p={p} />}
                        <Card title="Coming up">
                            <div className="flex flex-col gap-2">
                                {pt.filter((t) => t.status !== "Done").sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5).map((t) => (
                                    <Link key={t.id} to={`/tasks?open=${t.id}`} className="flex items-center gap-3 rounded-lg p-2 hover:bg-primary_hover">
                                        <span className="w-14 text-sm font-semibold text-brand-secondary">{fmtDate(t.due).slice(0, 5)}</span>
                                        <span className="truncate text-sm font-medium text-primary">{t.title}</span>
                                        <span className="ml-auto"><StatusBadge status={t.due < todayKey ? "Late" : t.status} /></span>
                                    </Link>
                                ))}
                            </div>
                        </Card>
                    </div>
                </div>
            )}

            {!isMember && <p className="mt-6 text-sm text-tertiary">You are not a member of this project, so you see the Overview only.</p>}

            {tab === "work" && (
                <div className="flex flex-col gap-6">
                <Card padded={false} className="overflow-hidden">
                    <table className="w-full text-sm">
                        <tbody>
                            {pt.map((t) => (
                                <tr key={t.id} className="border-t border-secondary first:border-0">
                                    <td className="px-5 py-3"><Link to={`/tasks?open=${t.id}`} className="font-semibold text-primary hover:underline">{t.title}</Link></td>
                                    <td className="px-4 py-3 text-tertiary">{t.wp ?? "–"}</td>
                                    <td className="px-4 py-3"><StatusBadge status={t.status !== "Done" && t.due < todayKey ? "Late" : t.status} /></td>
                                    <td className="px-4 py-3 text-secondary">{fmtDate(t.due)}</td>
                                    <td className="px-4 py-3"><AvatarStack ids={t.responsible} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
                <h3 className="text-md font-semibold text-primary">Plan</h3>
                <PlanTab p={p} />
                </div>
            )}

            {tab === "book" && (
                <div className="flex flex-col gap-6">
                    {p.type === "eu" ? (
                        <Card title="Work packages" action={<span className="text-xs text-tertiary">From the proposal (Part B)</span>}>
                            <ul className="divide-y divide-secondary">
                                {p.workPackages.map((w) => (
                                    <li key={w.code} className="py-3">
                                        <p className="font-semibold text-primary" title={w.title}>{w.code} · {w.shortName}</p>
                                        <p className="text-sm text-tertiary">{w.title} · lead {personById(w.lead)?.name} · {w.personMonths} person-months · Proposal p. {20 + p.workPackages.indexOf(w) * 6}</p>
                                        <p className="mt-1 text-xs text-tertiary">{pt.filter((t) => t.wp === w.code).length} live tasks</p>
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    ) : (
                        <Card title="Brief"><p className="text-sm text-secondary">{p.description || "No brief yet."}</p><p className="mt-3 text-sm text-tertiary">Phases: {(p.phases ?? []).join(", ")}</p></Card>
                    )}
                    <Card title="Files of this project">
                        <div className="flex flex-col divide-y divide-secondary">
                            {FILES.filter((f) => f.projectId === p.id).map((f) => (
                                <div key={f.id} className="flex items-center gap-3 py-3"><File04 className="size-5 text-fg-quaternary" /><div><p className="text-sm font-semibold text-primary">{f.name}</p><p className="text-xs text-tertiary">{f.folder} · v{f.version} · {personById(f.by)?.name} · {fmtDate(f.at)}</p></div><span className="ml-auto text-xs text-tertiary">{f.size}</span></div>
                            ))}
                            {FILES.filter((f) => f.projectId === p.id).length === 0 && <Empty>No files yet.</Empty>}
                        </div>
                    </Card>
                </div>
            )}

            {tab === "delivery" && (
                <div className="flex flex-col gap-6">
                <Card title="Gates" action={<span className="text-xs text-tertiary">8 checkpoints on the EU timeline</span>}>
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                        {Array.from({ length: 8 }, (_, i) => (
                            <div key={i} className="rounded-lg bg-secondary p-3"><p className="text-xs font-semibold text-tertiary">Gate {i + 1}</p><p className="text-sm font-medium text-primary">{["Kick-off", "Requirements", "Design", "Prototype", "Pilot", "Mid-term", "Validation", "Final"][i]}</p><StatusBadge status={i === 0 ? "In progress" : "To do"} /></div>
                        ))}
                    </div>
                </Card>
                <p className="text-sm text-tertiary">Flow: every Responsible approves, the version locks, the Accountable approves and marks it sent, and the PM records EC acceptance. A deliverable without a file cannot be sent.</p>
                <Card padded={false} className="overflow-hidden">
                    <table className="w-full text-sm">
                        <thead className="bg-secondary text-left text-xs font-semibold text-tertiary"><tr><th className="px-5 py-3">Code</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">WP</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Level</th><th className="px-4 py-3">Due</th><th className="px-4 py-3">Stage</th></tr></thead>
                        <tbody>
                            {DELIVERABLES.filter((d) => d.projectId === p.id).map((d) => (
                                <tr key={d.code} className="border-t border-secondary"><td className="px-5 py-3 font-semibold text-primary">{d.code}</td><td className="px-4 py-3 text-secondary">{d.title}</td><td className="px-4 py-3 text-tertiary">{d.wp}</td><td className="px-4 py-3 text-tertiary">{d.type}</td><td className="px-4 py-3 text-tertiary">{d.level}</td><td className="px-4 py-3 text-secondary">{fmtDate(d.due)}</td><td className="px-4 py-3"><StatusBadge status={d.stage} /></td></tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
                </div>
            )}

            {tab === "people" && (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {p.members.map((m) => (
                        <Card key={m}><PersonLine id={m} sub={`${m === p.ownerId ? "Owner" : m === p.pmId ? "Project manager" : "Member"} · ${personById(m)?.jobTitle}`} /></Card>
                    ))}
                </div>
            )}

            {tab === "more" && (
                <div className="mb-6">
                    <Segmented size="sm" value={more} onChange={setMore} options={moreTabs} />
                </div>
            )}
            {tab === "more" && more === "partners" && (
                <Card>
                    {p.type === "eu" ? (
                        <ul className="divide-y divide-secondary text-sm">
                            {[["TU Delft", "Netherlands", "Leads WP4"], ["Aalborg University", "Denmark", "Leads WP3 pilots"], ["Fundación Cibervoluntarios", "Spain", "Leads WP5 outreach"]].map(([n, c, r]) => (
                                <li key={n} className="flex items-center gap-3 py-3"><span className="font-semibold text-primary">{n}</span><span className="text-tertiary">{c}</span><span className="ml-auto text-tertiary">{r}</span></li>
                            ))}
                        </ul>
                    ) : (
                        <ul className="divide-y divide-secondary text-sm">
                            <li className="flex items-center gap-3 py-3"><span className="font-semibold text-primary">Final copy from client</span><span className="text-tertiary">from Acme BV</span><span className="ml-auto text-tertiary">by {fmtDate(todayKey)} · unblocks Homepage design sign-off</span></li>
                        </ul>
                    )}
                    <p className="mt-3 text-xs text-tertiary">Partner contacts are records, never users. The Workspace never emails partners.</p>
                </Card>
            )}
            {tab === "more" && more === "kpis" && (
                <Card>
                    <ul className="flex flex-col gap-4">
                        {[["KPI-1", "Teachers trained", 40, 300], ["KPI-2", "Pilot schools", 2, 12], ["KPI-3", "Publications", 1, 6]].map(([k, n, now, target]) => (
                            <li key={k as string}><div className="flex text-sm"><span className="font-semibold text-primary">{k} {n}</span><span className="ml-auto text-tertiary">{now} of {target}</span></div><ProgressBar value={Math.round(((now as number) / (target as number)) * 100)} /></li>
                        ))}
                    </ul>
                </Card>
            )}
            {tab === "more" && more === "history" && (
                <Card>
                    <ol className="divide-y divide-secondary text-sm">
                        {pt.flatMap((t) => t.history.map((h) => ({ ...h, task: t.title }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 15).map((h, i) => (
                            <li key={i} className="flex gap-3 py-2.5"><span className="w-20 text-tertiary">{fmtDate(h.at).slice(0, 5)}</span><span className="text-secondary"><b className="text-primary">{personById(h.by)?.name}</b> {h.text.toLowerCase()} · {h.task}</span></li>
                        ))}
                    </ol>
                </Card>
            )}
            {tab === "more" && more === "automations" && isAdmin && (
                <Card><p className="text-sm text-secondary">Remind Responsible people 3 working days before a deliverable is due. <StatusBadge status="Active" /></p><p className="mt-2 text-xs text-tertiary">Only holders of Change automations can edit rules.</p></Card>
            )}
            {tab === "more" && more === "details" && (
                <Card>
                    <dl className="grid grid-cols-[160px_1fr] gap-y-2 text-sm">
                        <dt className="text-tertiary">Owner</dt><dd className="text-primary">{personById(p.ownerId)?.name}</dd>
                        <dt className="text-tertiary">Project manager</dt><dd className="text-primary">{personById(p.pmId)?.name}</dd>
                        <dt className="text-tertiary">Start and end</dt><dd className="text-primary">{fmtDate(p.start)} to {fmtDate(p.end)}</dd>
                        <dt className="text-tertiary">Status</dt><dd><StatusBadge status={p.status} /></dd>
                        <dt className="text-tertiary">Size</dt><dd className="text-primary">{p.size}</dd>
                        <dt className="text-tertiary">Code</dt><dd className="text-primary">{p.code}</dd>
                    </dl>
                    <p className="mt-4 text-xs text-tertiary">{isManager ? "You can change these as owner or PM." : "Read only."}</p>
                </Card>
            )}
            {tab === "more" && more === "risks" && isManager && (
                <Card title={<span className="flex items-center gap-2 text-md font-semibold text-primary"><Shield01 className="size-4 text-fg-brand-secondary" />Risks</span>} action={<span className="text-xs text-tertiary">Admins, PM and owners only</span>}>
                    <div className="flex flex-col gap-3">
                        {RISKS.filter((r) => r.projectId === p.id).map((r) => {
                            const score = r.likelihood * r.impact;
                            return (
                                <div key={r.id} className="flex items-start gap-4 rounded-lg bg-secondary p-4">
                                    <span className={cx("flex size-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white", score >= 6 ? "bg-[#912018]" : score >= 3 ? "bg-warning-solid" : "bg-success-solid")}>{score}</span>
                                    <div><p className="text-sm font-semibold text-primary">{r.title}</p><p className="mt-1 text-sm text-tertiary">{r.mitigation}</p><p className="mt-1 text-xs text-tertiary">Owner {personById(r.owner)?.name} · {r.status}</p></div>
                                </div>
                            );
                        })}
                        {RISKS.filter((r) => r.projectId === p.id).length === 0 && <Empty>No risks recorded.</Empty>}
                    </div>
                </Card>
            )}
        </>
    );
};

const PlanTab = ({ p }: { p: Project }) => {
    const { entries } = useStore();
    if (p.type !== "eu")
        return (
            <div className="grid gap-4 md:grid-cols-3">
                {(p.phases ?? []).map((ph, i) => (
                    <Card key={ph}><p className="text-xs font-semibold text-tertiary">Phase {i + 1}</p><p className="mt-1 text-lg font-semibold text-primary">{ph}</p><StatusBadge status={i === 0 ? "Done" : i === 1 ? "In progress" : "To do"} /></Card>
                ))}
            </div>
        );
    return (
        <Card padded={false} className="overflow-hidden">
            <table className="w-full text-sm">
                <thead className="bg-secondary text-left text-xs font-semibold text-tertiary"><tr><th className="px-5 py-3">WP</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Lead</th><th className="px-4 py-3">Dates</th><th className="px-4 py-3">Plan vs actual (person-months)</th></tr></thead>
                <tbody>
                    {p.workPackages.map((w) => {
                        const actual = entries.filter((e) => e.projectId === p.id && (e.taskId ? true : false)).reduce((a, e) => a + e.minutes, 0) / 60 / PERSON_MONTH_HOURS / Math.max(1, p.workPackages.length);
                        return (
                            <tr key={w.code} className="border-t border-secondary">
                                <td className="px-5 py-3 font-semibold text-primary">{w.code}</td>
                                <td className="px-4 py-3"><p className="font-medium text-secondary" title={w.title}>{w.shortName}</p><p className="text-xs text-tertiary">{w.title}</p></td>
                                <td className="px-4 py-3 text-secondary">{personById(w.lead)?.name}</td>
                                <td className="px-4 py-3 text-tertiary">{fmtDate(w.start)} to {fmtDate(w.end)}</td>
                                <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="h-2 w-32 rounded-full bg-secondary"><div className="h-2 rounded-full" style={{ width: `${Math.min(100, (actual / w.personMonths) * 100)}%`, background: p.color }} /></div><span className="text-xs text-tertiary">{actual.toFixed(1)} / {w.personMonths}</span></div></td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </Card>
    );
};

/** SRS 7.9 / PRJ-8: Size and subprojects, the last card on Overview. Subprojects are one level deep, allowed from Medium size. */
const SubprojectsCard = ({ p }: { p: Project }) => {
    const { allProjects, tasks, isManager, addProject, setToast, todayKey } = useStore();
    const [adding, setAdding] = useState(false);
    const [name, setName] = useState("");
    const [owner, setOwner] = useState(p.ownerId);
    const [due, setDue] = useState(p.end);
    const subs = allProjects.filter((x) => x.parentId === p.id);
    const allowed = p.size !== "Small";
    return (
        <Card title="Size and subprojects" action={<span className="text-sm text-tertiary">{p.size} · {subs.length} {subs.length === 1 ? "subproject" : "subprojects"}</span>} className="lg:col-span-2">
            <ul className="divide-y divide-secondary">
                {subs.map((s) => {
                    const st = tasks.filter((t) => t.projectId === s.id);
                    const pct = st.length ? Math.round((st.filter((t) => t.status === "Done").length / st.length) * 100) : 0;
                    return (
                        <li key={s.id}>
                            <Link to={`/projects/${s.id}`} className="flex items-center gap-4 py-3 hover:bg-primary_hover">
                                <span className="size-2.5 rounded-full" style={{ background: s.color }} />
                                <div className="min-w-0 flex-1"><p className="font-semibold text-primary">{s.name}</p><p className="text-xs text-tertiary">Owner {personById(s.ownerId)?.name} · deadline {fmtDate(s.end)}</p></div>
                                <div className="w-36"><ProgressBar value={pct} labelPosition="right" /></div>
                                <StatusBadge status={st.some((t) => t.status !== "Done" && t.due < todayKey) ? "Off track" : "On track"} />
                            </Link>
                        </li>
                    );
                })}
                {subs.length === 0 && <li className="py-3 text-sm text-tertiary">No subprojects yet.</li>}
            </ul>
            {isManager && !adding && (
                <Button size="sm" color="link-color" className="mt-3" isDisabled={!allowed} onClick={() => setAdding(true)}>
                    {allowed ? "+ Add subproject" : "Small projects have no subprojects. Change the size in More, Details."}
                </Button>
            )}
            {adding && (
                <div className="mt-4 grid gap-3 rounded-lg bg-secondary p-4 md:grid-cols-[1fr_180px_160px_auto] md:items-end">
                    <Input label="Name" value={name} onChange={setName} placeholder="e.g. Pilot Denmark" />
                    <Select label="Owner" selectedKey={owner} onSelectionChange={(k) => setOwner(String(k))} items={p.members.map((m) => ({ id: m, label: personById(m)?.name ?? m }))}>
                        {(i) => <Select.Item id={i.id} label={i.label} />}
                    </Select>
                    <label className="flex flex-col gap-1.5"><span className="text-sm font-medium text-secondary">Deadline</span><input type="date" value={due} min={p.start} max={p.end} onChange={(e) => setDue(e.target.value)} className="rounded-lg bg-primary px-3 py-2 text-sm shadow-xs ring-1 ring-primary ring-inset" /></label>
                    <div className="flex gap-2">
                        <Button color="secondary" onClick={() => setAdding(false)}>Cancel</Button>
                        <Button
                            isDisabled={!name}
                            onClick={() => {
                                addProject({ ...p, id: `${p.id}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, parentId: p.id, name, code: `${p.code}-${String.fromCharCode(65 + subs.length)}`, ownerId: owner, size: "Small", start: p.start, end: due, workPackages: [], description: "" });
                                setToast(`Subproject ${name} added under ${p.name}`);
                                setName("");
                                setAdding(false);
                            }}
                        >
                            Add
                        </Button>
                    </div>
                </div>
            )}
        </Card>
    );
};
