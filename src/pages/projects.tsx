// Projects (PRD sections 12 to 15): portfolio list and a project page with tabs.
// EU projects show work packages, deliverables and partners; internal projects use phases.
import { useEffect, useState } from "react";
import { File04, Plus, Shield01 } from "@/icons";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { ProgressBar } from "@/components/base/progress-indicators/progress-indicators";
import { AvatarStack, Card, Empty, PageHeader, PersonLine, Segmented, StatCard, StatusBadge } from "@/components/app/ui";
import { PERSON_MONTH_HOURS, addDays, fmtDate, fmtMin, startOfWeek, toKey } from "@/data/dates";
import { BarsChart, DonutChart, STATUS_COLORS, StackedBarsChart } from "@/components/app/charts";
import { CURRENT_USER_ID, DELIVERABLES, FILES, INTERNAL_ID, type Project, RISKS, STATUSES, personById, projectById } from "@/data/mock";
import { type FreezeBlock, useStore } from "@/store/app-store";
import { Table, TableCard } from "@/components/application/table/table";
import { Checkbox } from "@/components/base/checkbox/checkbox";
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
    const { tasks, entries, todayKey, isManager, isAdmin, allProjects, projectTeamsChannels, setProjectTeamsChannel, setToast } = useStore();
    const [params, setParams] = useSearchParams();
    const [teamLinkDraft, setTeamLinkDraft] = useState("");
    const p = allProjects.find((x) => x.id === id) ?? projectById(id);
    const nav = useNavigate();
    useEffect(() => {
        setTeamLinkDraft(projectTeamsChannels[id ?? ""] ?? "");
    }, [id, projectTeamsChannels]);
    if (!p) return <Empty>Project not found. Return to Projects and choose another project.</Empty>;
    const parent = p.parentId ? allProjects.find((x) => x.id === p.parentId) : undefined;
    const isMember = isAdmin || p.members.includes(CURRENT_USER_ID);
    const teamsChannel = projectTeamsChannels[p.id];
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
    const tab = tabs.find((item) => item.id === params.get("tab"))?.id ?? "overview";
    const more = moreTabs.find((item) => item.id === params.get("more"))?.id ?? "partners";
    const setTab = (nextTab: PTab) => {
        const nextParams = new URLSearchParams(params);
        if (nextTab === "overview") nextParams.delete("tab");
        else nextParams.set("tab", nextTab);
        if (nextTab !== "more") nextParams.delete("more");
        setParams(nextParams);
    };
    const setMore = (nextMore: MoreTab) => {
        const nextParams = new URLSearchParams(params);
        nextParams.set("more", nextMore);
        setParams(nextParams);
    };
    const saveTeamsChannel = () => {
        const value = teamLinkDraft.trim();
        if (!value) {
            setProjectTeamsChannel(p.id, "");
            setToast("Teams channel removed.");
            return;
        }
        try {
            const url = new URL(value);
            if (url.protocol !== "https:" || url.hostname !== "teams.microsoft.com") throw new Error("Use a Teams channel URL starting with https://teams.microsoft.com/.");
            setProjectTeamsChannel(p.id, url.toString());
            setTeamLinkDraft(url.toString());
            setToast("Teams channel saved.");
        } catch (error) {
            const reason = error instanceof Error ? error.message : "Enter a valid Teams channel URL.";
            setToast(reason);
            setTeamLinkDraft(teamsChannel ?? "");
        }
    };

    return (
        <>
            <div className="mb-2 text-sm text-tertiary"><Link to="/projects" className="hover:text-secondary">Projects</Link>{parent && <> › <Link to={`/projects/${parent.id}`} className="hover:text-secondary">{parent.name}</Link></>} › {p.name}{parent && <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 text-xs">Subproject</span>}</div>
            <PageHeader
                title={p.name}
                badge={<Badge size="sm" color={p.type === "eu" ? "blue" : "gray"}>{p.type === "eu" ? p.funder : "Internal"}</Badge>}
                subtitle={`Owner ${personById(p.ownerId)?.name} · PM ${personById(p.pmId)?.name} · ${p.size} · ${p.code} · ${fmtDate(p.start)} to ${fmtDate(p.end)}`}
                actions={teamsChannel ? <a href={teamsChannel} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-secondary shadow-xs ring-1 ring-primary ring-inset hover:bg-primary_hover">Open in Teams</a> : undefined}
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
                        <Card title="Task health"><DonutChart data={STATUSES.map((st) => ({ name: st, value: pt.filter((t) => t.status === st).length, color: STATUS_COLORS[st] })).filter((d) => d.value)} centerLabel="Tasks" centerValue={String(pt.length)} height={160} /></Card>
                        <Card title="Hours per week"><BarsChart height={180} x="week" y="hours" data={Array.from({ length: 8 }, (_, i) => { const w = addDays(startOfWeek(new Date()), (i - 7) * 7); return { week: fmtDate(w).slice(0, 5), hours: Math.round(entries.filter((e) => e.projectId === p.id && e.date >= toKey(w) && e.date < toKey(addDays(w, 7))).reduce((a, e) => a + e.minutes, 0) / 60) }; })} /></Card>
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
                <TableCard.Root>
                    <TableCard.Header title="Tasks" badge={`${pt.length}`} />
                    <Table aria-label="Project tasks" onRowAction={(k) => nav(`/tasks?open=${k}`)}>
                        <Table.Header>
                            <Table.Head id="title" label="Task" isRowHeader className="w-full" />
                            <Table.Head id="wp" label="WP" />
                            <Table.Head id="status" label="Status" />
                            <Table.Head id="due" label="Due" />
                            <Table.Head id="r" label="Responsible" />
                        </Table.Header>
                        <Table.Body items={pt}>
                            {(t) => (
                                <Table.Row id={t.id} className="cursor-pointer">
                                    <Table.Cell className="font-semibold text-primary">{t.title}</Table.Cell>
                                    <Table.Cell>{t.wp ?? "–"}</Table.Cell>
                                    <Table.Cell><StatusBadge status={t.status !== "Done" && t.due < todayKey ? "Late" : t.status} /></Table.Cell>
                                    <Table.Cell className="whitespace-nowrap">{fmtDate(t.due)}</Table.Cell>
                                    <Table.Cell><AvatarStack ids={t.responsible} /></Table.Cell>
                                </Table.Row>
                            )}
                        </Table.Body>
                    </Table>
                </TableCard.Root>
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
                            {FILES.filter((f) => f.projectId === p.id).length === 0 && <Empty>No files in this project. Upload them to its SharePoint folder.</Empty>}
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
                <TableCard.Root>
                    <TableCard.Header title="Deliverables" badge={`${DELIVERABLES.filter((d) => d.projectId === p.id).length}`} />
                    <Table aria-label="Deliverables">
                        <Table.Header>
                            <Table.Head id="code" label="Code" isRowHeader />
                            <Table.Head id="title" label="Title" className="w-full" />
                            <Table.Head id="wp" label="WP" />
                            <Table.Head id="type" label="Type" />
                            <Table.Head id="level" label="Level" />
                            <Table.Head id="due" label="Due" />
                            <Table.Head id="stage" label="Stage" />
                        </Table.Header>
                        <Table.Body items={DELIVERABLES.filter((d) => d.projectId === p.id).map((d) => ({ ...d, id: d.code }))}>
                            {(d) => (
                                <Table.Row id={d.id}>
                                    <Table.Cell className="font-semibold text-primary">{d.code}</Table.Cell>
                                    <Table.Cell>{d.title}</Table.Cell>
                                    <Table.Cell>{d.wp}</Table.Cell>
                                    <Table.Cell>{d.type}</Table.Cell>
                                    <Table.Cell>{d.level}</Table.Cell>
                                    <Table.Cell className="whitespace-nowrap">{fmtDate(d.due)}</Table.Cell>
                                    <Table.Cell><StatusBadge status={d.stage} /></Table.Cell>
                                </Table.Row>
                            )}
                        </Table.Body>
                    </Table>
                </TableCard.Root>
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
                    <label className="mt-4 flex flex-col gap-1.5">
                        <span className="text-sm font-medium text-secondary">Teams channel URL</span>
                        <input
                            type="url"
                            aria-label="Teams channel URL"
                            value={teamLinkDraft}
                            disabled={!isManager}
                            onChange={(event) => setTeamLinkDraft(event.target.value)}
                            onBlur={() => isManager && teamLinkDraft !== (teamsChannel ?? "") && saveTeamsChannel()}
                            onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                    event.preventDefault();
                                    event.currentTarget.blur();
                                }
                            }}
                            placeholder={isManager ? "https://teams.microsoft.com/l/channel/…" : "Not set"}
                            className="rounded-lg px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand disabled:bg-secondary disabled:opacity-70"
                        />
                    </label>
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
                        {RISKS.filter((r) => r.projectId === p.id).length === 0 && <Empty>No risks recorded. Add one when an issue needs tracking.</Empty>}
                    </div>
                </Card>
            )}
        </>
    );
};

const PlanTab = ({ p }: { p: Project }) => {
    const { entries, tasks, freezes, setFreeze, isManager, todayKey, setToast } = useStore();
    const [freezeFor, setFreezeFor] = useState<string | null>(null);
    const [blocks, setBlocks] = useState<FreezeBlock[]>([]);
    const [reason, setReason] = useState("");
    const [from, setFrom] = useState(todayKey);
    if (p.type !== "eu")
        return (
            <div className="grid gap-4 md:grid-cols-3">
                {(p.phases ?? []).map((ph, i) => (
                    <Card key={ph}><p className="text-xs font-semibold text-tertiary">Phase {i + 1}</p><p className="mt-1 text-lg font-semibold text-primary">{ph}</p><StatusBadge status={i === 0 ? "Done" : i === 1 ? "In progress" : "To do"} /></Card>
                ))}
            </div>
        );
    const actualOf = (code: string) => {
        const ids = new Set(tasks.filter((t) => t.projectId === p.id && t.wp === code).map((t) => t.id));
        return Math.round((entries.filter((e) => e.taskId && ids.has(e.taskId)).reduce((a, e) => a + e.minutes, 0) / 60 / PERSON_MONTH_HOURS) * 100) / 100;
    };
    const editing = freezeFor ? p.workPackages.find((w) => w.code === freezeFor) : undefined;
    const current = freezeFor ? freezes[`${p.id}|${freezeFor}`] : undefined;
    return (
        <div className="flex flex-col gap-6">
            <Card title="Plan against actual, person-months">
                <StackedBarsChart
                    unit=" PM"
                    height={220}
                    x="wp"
                    data={p.workPackages.map((w) => ({ wp: w.code, actual: actualOf(w.code), left: Math.max(0, Math.round((w.personMonths - actualOf(w.code)) * 100) / 100) }))}
                    series={[{ key: "actual", label: "Used", color: "var(--color-utility-brand-600)" }, { key: "left", label: "Planned, not used yet", color: "var(--color-utility-neutral-300)" }]}
                />
            </Card>
            <TableCard.Root>
                <TableCard.Header title="Work packages" badge={`${p.workPackages.length}`} description="Freeze shows a Frozen label and blocks only what you tick." />
                <Table aria-label="Work packages">
                    <Table.Header>
                        <Table.Head id="wp" label="WP" isRowHeader />
                        <Table.Head id="title" label="Title" className="w-full" />
                        <Table.Head id="lead" label="Lead" />
                        <Table.Head id="dates" label="Dates" />
                        <Table.Head id="freeze" label="" />
                    </Table.Header>
                    <Table.Body items={p.workPackages.map((w) => ({ ...w, id: w.code }))}>
                        {(w) => {
                            const f = freezes[`${p.id}|${w.code}`];
                            return (
                                <Table.Row id={w.id}>
                                    <Table.Cell className="font-semibold text-primary">{w.code}</Table.Cell>
                                    <Table.Cell>
                                        <p className="font-medium text-secondary" title={w.title}>{w.shortName} {f?.active && <Badge size="sm" color="blue">Frozen{f.blocks.length ? `: ${f.blocks.join(", ")}` : ""}</Badge>}</p>
                                        <p className="text-xs text-tertiary">{w.title}</p>
                                    </Table.Cell>
                                    <Table.Cell><PersonLine id={w.lead} sub={`${w.personMonths} person-months`} /></Table.Cell>
                                    <Table.Cell className="whitespace-nowrap text-tertiary">{fmtDate(w.start)} to {fmtDate(w.end)}</Table.Cell>
                                    <Table.Cell className="text-right">{isManager && <Button size="sm" color="secondary" onClick={() => { setFreezeFor(w.code); setBlocks(f?.blocks ?? []); setReason(""); setFrom(todayKey); }}>{f?.active ? "Unfreeze package" : "Freeze package"}</Button>}</Table.Cell>
                                </Table.Row>
                            );
                        }}
                    </Table.Body>
                </Table>
            </TableCard.Root>

            {editing && (
                <Card title={`${current?.active ? "Unfreeze" : "Freeze"} ${editing.code} · ${editing.shortName}`}>
                    {!current?.active && (
                        <>
                            <p className="text-sm text-tertiary">Tick what to block. With nothing ticked only the Frozen label shows.</p>
                            <div className="mt-3 flex flex-wrap gap-4">
                                {(["new tasks", "date changes", "scope changes", "hours", "file uploads"] as FreezeBlock[]).map((b) => (
                                    <Checkbox key={b} label={b.charAt(0).toUpperCase() + b.slice(1)} isSelected={blocks.includes(b)} onChange={(v) => setBlocks(v ? [...blocks, b] : blocks.filter((x) => x !== b))} />
                                ))}
                            </div>
                            <label className="mt-4 flex w-56 flex-col gap-1.5"><span className="text-sm font-medium text-secondary">Effective date</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg px-3 py-2 text-sm shadow-xs ring-1 ring-primary ring-inset" /></label>
                        </>
                    )}
                    <div className="mt-4"><Input label="Reason (required)" value={reason} onChange={setReason} /></div>
                    <div className="mt-4 flex gap-2">
                        <Button color="secondary" onClick={() => setFreezeFor(null)}>Cancel freeze</Button>
                        <Button
                            isDisabled={!reason}
                            onClick={() => {
                                const hist = [...(current?.history ?? []), { at: todayKey, by: CURRENT_USER_ID, text: current?.active ? `Unfrozen: ${reason}` : `Frozen from ${fmtDate(from)}${blocks.length ? `, blocking ${blocks.join(", ")}` : ", label only"}: ${reason}` }];
                                setFreeze(`${p.id}|${editing.code}`, current?.active ? { ...current, active: false, history: hist } : { active: true, blocks, reason, from, history: hist });
                                setToast(current?.active ? `${editing.code} unfrozen` : `${editing.code} frozen`);
                                setFreezeFor(null);
                            }}
                        >
                            {current?.active ? "Unfreeze package" : "Freeze package"}
                        </Button>
                    </div>
                    {current?.history.length ? (
                        <ol className="mt-5 border-t border-secondary pt-3 text-sm text-tertiary">
                            {current.history.map((h, i) => <li key={i}>{fmtDate(h.at)} · {personById(h.by)?.name}: {h.text}</li>)}
                        </ol>
                    ) : null}
                </Card>
            )}
        </div>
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
                {subs.length === 0 && <li className="py-3 text-sm text-tertiary">No subprojects yet. Add one to divide this project into smaller parts.</li>}
            </ul>
            {isManager && !adding && (
                <Button size="sm" color="link-color" className="mt-3" isDisabled={!allowed} onClick={() => setAdding(true)}>
                    {allowed ? "Add subproject" : "Small projects have no subprojects. Change the size in More, Details."}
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
                        <Button color="secondary" onClick={() => setAdding(false)}>Cancel creation</Button>
                        <Button
                            isDisabled={!name}
                            onClick={() => {
                                addProject({ ...p, id: `${p.id}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, parentId: p.id, name, code: `${p.code}-${String.fromCharCode(65 + subs.length)}`, ownerId: owner, size: "Small", start: p.start, end: due, workPackages: [], description: "" });
                                setToast(`Subproject ${name} added under ${p.name}`);
                                setName("");
                                setAdding(false);
                            }}
                        >
                            Add subproject
                        </Button>
                    </div>
                </div>
            )}
        </Card>
    );
};
