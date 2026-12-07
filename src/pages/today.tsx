// Today (SRS 6.1, FR-012 to FR-014). The same page for everyone (TOD-4).
// Layout: header with Log hours / New task, then Start here (one next step), Needs you,
// My tasks in tabs (Late, Today, This week, Later). Side: hours this week, meetings, handover, away.
import { useState } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Calendar03Icon, Notification01Icon, Time04Icon } from "@hugeicons/core-free-icons";
import { AlertCircle, AlertTriangle, ArrowRight, Calendar, CheckCircle, ClockStopwatch, Eye, Pin01, PlayCircle } from "@/icons";
import { Link, useNavigate } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Card, Empty, PersonAvatar } from "@/components/app/ui";
import { AddTimeModal } from "@/components/app/time-widgets";
import { addDays, dayName, fmtBothZones, fmtDate, fmtMin, hhmm, startOfWeek, toKey } from "@/data/dates";
import { CURRENT_USER_ID, type Task, personById, projectById } from "@/data/mock";
import { Tab, TabList, Tabs } from "@/components/application/tabs/tabs";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { ProgressBarCircle } from "@/components/base/progress-indicators/progress-circles";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltipContent } from "@/components/application/charts/charts-base";
import { resolve } from "@/components/app/charts";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { expectedMinutes, leaveOn } from "./time/time-utils";

export const TodayPage = () => {
    const s = useStore();
    const { tasks, inbox, startTask, todayKey, me, entriesFor, leaves, meetings: allMeetings, settings, monthRecord, handovers } = s;
    const nav = useNavigate();
    const [log, setLog] = useState(false);
    const [more, setMore] = useState(false);
    const [tab, setTab] = useState<string | null>(null);
    const now = new Date(s.now);

    const mine = tasks.filter((t) => t.status !== "Done" && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID));
    const decisions = inbox.filter((i) => i.kind === "decide" && !i.done && !i.archived);
    const todayMin = entriesFor(todayKey).reduce((a, e) => a + e.minutes, 0);
    const [rh, rm] = settings.reminderTime.split(":").map(Number);
    const logMode = now.getHours() * 60 + now.getMinutes() >= rh * 60 + rm && todayMin === 0;
    const ordered = [...mine].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || a.due.localeCompare(b.due));
    const nowTask = ordered.find((t) => t.status === "In progress") ?? ordered[0];

    const monday = startOfWeek(now);
    const sunday = toKey(addDays(monday, 6));
    const nextSunday = toKey(addDays(monday, 13));
    const monthEnd = toKey(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    const bucket = (t: Task) => (t.due < todayKey ? "Late" : t.due === todayKey ? "Today" : t.due <= sunday ? "This week" : t.due <= nextSunday ? "Next week" : t.due <= monthEnd ? "This month" : "Later");

    const week = Array.from({ length: 5 }, (_, i) => addDays(monday, i));
    const meetings = allMeetings.filter((m) => m.date === todayKey && m.attendees.includes(CURRENT_USER_ID)).sort((a, b) => a.start.localeCompare(b.start));
    const away = leaves.filter((l) => l.status === "Approved" && l.to >= toKey(monday) && l.from <= toKey(addDays(monday, 4)));
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, "0")}`;
    const monthOpen = monthRecord(CURRENT_USER_ID, prevKey).status === "Open" && now.getDate() > 5;
    const weekMin = week.reduce((a, d) => a + entriesFor(toKey(d)).reduce((x, e) => x + e.minutes, 0), 0);
    const todayExpected = expectedMinutes(me, leaves, now);
    const weekExpected = week.reduce((a, d) => a + expectedMinutes(me, leaves, d), 0);
    // Cross-office: what needs me now. Sent back to me, waiting for my review, blocked on my tasks.
    const lastReview = (t: Task) => (t.reviews ?? []).at(-1);
    const needsMe = [
        ...tasks.filter((t) => t.status === "In progress" && t.responsible.includes(CURRENT_USER_ID) && lastReview(t)?.kind === "changes").map((t) => ({ t, tag: "Changes requested", color: "error" as const, why: lastReview(t)!.text })),
        ...tasks.filter((t) => t.accountable === CURRENT_USER_ID && (t.status === "Locked" || t.status === "In review")).map((t) => ({ t, tag: "Waiting for your review", color: "brand" as const, why: `From ${t.responsible.map((r) => personById(r)?.name).join(", ")}` })),
        ...tasks.filter((t) => t.blocked && t.status !== "Done" && (t.accountable === CURRENT_USER_ID || t.responsible.includes(CURRENT_USER_ID))).map((t) => ({ t, tag: "Blocked", color: "warning" as const, why: t.blocked!.reason })),
    ];
    const latestDay = handovers.filter((h) => h.by !== CURRENT_USER_ID).map((h) => h.date).sort().at(-1);
    const latestHandovers = handovers.filter((h) => h.by !== CURRENT_USER_ID && h.date === latestDay);
    const byProject = new Map<string, number>();
    entriesFor(todayKey).forEach((e) => byProject.set(e.projectId, (byProject.get(e.projectId) ?? 0) + e.minutes));

    const tabsDef = [
        { id: "late", label: "Late", items: ordered.filter((t) => t.due < todayKey) },
        { id: "today", label: "Today", items: ordered.filter((t) => t.due === todayKey) },
        { id: "week", label: "This week", items: ordered.filter((t) => t.due > todayKey && t.due <= sunday) },
        { id: "later", label: "Later", items: ordered.filter((t) => t.due > sunday) },
    ];
    const activeTab = tab ?? (tabsDef.find((x) => x.items.length)?.id ?? "today");
    const list = tabsDef.find((x) => x.id === activeTab)!.items;
    const attention = [
        ...needsMe.map((n) => ({ key: n.t.id + n.tag, tag: n.tag, color: n.color, title: n.t.title, sub: `${projectById(n.t.projectId)?.name} · ${n.why}`, go: `/tasks?open=${n.t.id}` })),
        ...decisions.map((d) => ({ key: d.id, tag: "Decision", color: "warning" as const, title: d.title, sub: "Approve or send back", go: "/inbox?filter=decide" })),
    ];
    const ICON = { error: AlertCircle, warning: AlertTriangle, brand: Eye } as const;

    return (
        <div className="flex flex-col gap-6">
            {/* Page header (Untitled pattern): greeting left, the two daily actions right */}
            <div className="flex flex-wrap items-end gap-4 border-b border-secondary pb-5">
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-tertiary">{dayName(now)} {fmtDate(now)} · {hhmm(now)} NL</p>
                    <h1 className="mt-1 text-display-xs font-semibold text-primary">Good {now.getHours() < 12 ? "morning" : now.getHours() < 18 ? "afternoon" : "evening"}, {me.name.split(" ")[0]}</h1>
                    <p className="mt-1 text-md text-tertiary">
                        {attention.length ? `${attention.length} ${attention.length === 1 ? "thing needs" : "things need"} you` : "Nothing waiting on you"} · {mine.length} open {mine.length === 1 ? "task" : "tasks"}
                    </p>
                </div>
            </div>

            {/* At a glance (Untitled metric cards): number left, chart right, one action in the footer */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Glance icon={Time04Icon} color="brand" label="Hours today" value={fmtMin(todayMin)} hint={todayExpected ? (todayMin >= todayExpected ? "Day complete" : `${fmtMin(todayExpected - todayMin)} left of ${fmtMin(todayExpected)}`) : "Not a working day"} footer="Log hours" onFooter={() => setLog(true)}>
                    <ProgressBarCircle size="xxs" value={todayExpected ? Math.min(100, Math.round((todayMin / todayExpected) * 100)) : 0} />
                </Glance>
                <Glance icon={Calendar03Icon} color="brand" label="Hours this week" value={fmtMin(weekMin)} hint={`of ${fmtMin(weekExpected)} expected`} footer="Open week" onFooter={() => nav("/time?tab=week")}>
                    <WeekBars data={week.map((d) => { const k = toKey(d); const lv = leaveOn(leaves, CURRENT_USER_ID, k); return { day: dayName(d).slice(0, 1), full: dayName(d), h: lv ? 0 : entriesFor(k).reduce((x, e) => x + e.minutes, 0) / 60, today: k === todayKey, leave: !!lv }; })} />
                </Glance>
                <Glance icon={Notification01Icon} color={attention.length ? "warning" : "success"} label="Needs you" value={String(attention.length)} hint={attention.length ? "Waiting for your action" : "Nothing waiting on you"} footer="See the list" onFooter={() => document.getElementById("needs-you")?.scrollIntoView({ behavior: "smooth" })}>
                    <ul className="flex flex-col gap-1 text-sm">
                        {([["Changes requested", "Changes", "bg-error-solid"], ["Waiting for your review", "To review", "bg-brand-solid"], ["Blocked", "Blocked", "bg-warning-solid"], ["Decision", "Decisions", "bg-warning-solid"]] as const).map(([tag, label, dot]) => {
                            const n = attention.filter((x) => x.tag === tag).length;
                            return n ? <li key={tag} className="flex items-center gap-2 whitespace-nowrap text-tertiary"><span className={cx("size-2 rounded-full", dot)} />{label}<span className="font-semibold text-primary">{n}</span></li> : null;
                        })}
                    </ul>
                </Glance>
            </div>

            {monthOpen && (
                <Link to="/time?tab=month" className="flex items-center gap-3 rounded-xl bg-warning-primary p-4 ring-1 ring-inset ring-[#FEDF89]">
                    <FeaturedIcon icon={ClockStopwatch} color="warning" theme="light" size="sm" />
                    <span className="flex-1 text-sm font-semibold text-warning-primary">Confirm last month’s hours in Time → Month.</span>
                    <ArrowRight className="size-4 text-fg-warning-primary" />
                </Link>
            )}

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
                <div className="flex min-w-0 flex-col gap-6">
                    {/* 1. Start here: one clear next step */}
                    <section className="flex flex-wrap items-center gap-4 rounded-xl bg-primary p-5 shadow-xs ring-1 ring-secondary ring-inset">
                        <FeaturedIcon icon={logMode ? ClockStopwatch : PlayCircle} color="brand" theme="light" size="lg" />
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-brand-secondary">{logMode ? "End of the day" : nowTask?.status === "In progress" ? "Continue where you left off" : "Start here"}</p>
                            <p className="mt-0.5 truncate text-lg font-semibold text-primary">{logMode ? "You have not logged hours today" : nowTask?.title ?? "Nothing to start"}</p>
                            <p className="mt-0.5 truncate text-sm text-tertiary">
                                {logMode ? "Choose a task and log the hours you worked." : nowTask ? `${projectById(nowTask.projectId)?.name} · due ${fmtDate(nowTask.due)}, 17:00 NL` : "Ask your project manager to add you to a project."}
                            </p>
                        </div>
                        {logMode ? (
                            <Button size="lg" iconLeading={ClockStopwatch} onClick={() => setLog(true)}>Log hours</Button>
                        ) : nowTask && (
                            <div className="flex gap-3">
                                <Button size="lg" color="secondary" onClick={() => nav(`/tasks?open=${nowTask.id}`)}>Open task</Button>
                                {nowTask.status === "To do" && <Button size="lg" iconLeading={PlayCircle} onClick={() => startTask(nowTask.id)}>Start task</Button>}
                            </div>
                        )}
                    </section>

                    {/* 2. Needs you: reviews, changes, blocked, decisions */}
                    {attention.length > 0 && (
                        <div id="needs-you" className="scroll-mt-24"><Card title={<SectionTitle title="Needs you" desc="Reviews, changes and decisions waiting on you." badge={attention.length} />} padded={false}>
                            <ul className="divide-y divide-secondary">
                                {attention.map((a) => (
                                    <li key={a.key}>
                                        <button type="button" onClick={() => nav(a.go)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-primary_hover">
                                            <FeaturedIcon icon={ICON[a.color]} color={a.color === "brand" ? "brand" : a.color} theme="light" size="sm" />
                                            <span className="min-w-0 flex-1">
                                                <span className="flex items-center gap-2"><span className="truncate text-sm font-semibold text-primary">{a.title}</span><Badge size="sm" color={a.color}>{a.tag}</Badge></span>
                                                <span className="block truncate text-sm text-tertiary">{a.sub}</span>
                                            </span>
                                            <ArrowRight className="size-4 shrink-0 text-fg-quaternary" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </Card></div>
                    )}

                    {/* 3. My tasks, split by when they are due */}
                    <div className="rounded-xl bg-primary shadow-xs ring-1 ring-secondary ring-inset">
                        <div className="flex items-center gap-3 px-5 pt-5">
                            <div className="flex-1"><SectionTitle title="My tasks" desc="Tasks you do or approve, grouped by due date." /></div>
                            <Button size="sm" color="link-color" href="/tasks">All tasks</Button>
                        </div>
                        <Tabs selectedKey={activeTab} onSelectionChange={(k) => setTab(String(k))} className="mt-3">
                            <div className="border-b border-secondary px-5">
                                <TabList type="underline" size="sm" items={tabsDef.map((x) => ({ id: x.id, label: x.label, badge: x.items.length || undefined }))}>
                                    {(it) => <Tab id={it.id} label={it.label} badge={it.badge} />}
                                </TabList>
                            </div>
                        </Tabs>
                        {list.length === 0 ? (
                            <div className="px-5 py-10 text-center">
                                <FeaturedIcon icon={CheckCircle} color="success" theme="light" size="md" className="mx-auto" />
                                <p className="mt-3 text-sm font-semibold text-primary">Nothing here</p>
                                <p className="text-sm text-tertiary">{activeTab === "late" ? "No late tasks." : activeTab === "today" ? "Nothing due today." : `No tasks due ${tabsDef.find((x) => x.id === activeTab)!.label.toLowerCase()}.`}</p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-secondary">
                                {list.slice(0, more ? 30 : 6).map((t) => (
                                    <li key={t.id}>
                                        <button type="button" onClick={() => nav(`/tasks?open=${t.id}`)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-primary_hover">
                                            <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: projectById(t.projectId)?.color }} />
                                            <span className="min-w-0 flex-1">
                                                <span className="flex items-center gap-1.5 truncate text-sm font-semibold text-primary">{t.pinned && <Pin01 className="size-3.5 shrink-0 text-fg-brand-secondary" />}{t.title}</span>
                                                <span className="block truncate text-sm text-tertiary">{projectById(t.projectId)?.name} · {t.accountable === CURRENT_USER_ID ? "You approve" : "You do it"}</span>
                                            </span>
                                            <span className={cx("hidden shrink-0 text-sm sm:block", t.due < todayKey ? "font-semibold text-error-primary" : "text-tertiary")}>{bucket(t) === "Today" ? "Today" : fmtDate(t.due).slice(0, 5)}</span>
                                            <Badge size="sm" color={t.status === "In progress" ? "brand" : t.status === "In review" ? "blue" : "gray"}>{t.status}</Badge>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {list.length > 6 && <div className="border-t border-secondary px-5 py-3"><Button size="sm" color="link-gray" onClick={() => setMore(!more)}>{more ? "Show less" : `Show ${list.length - 6} more`}</Button></div>}
                    </div>
                </div>

                {/* Side column: my week, meetings, the other office, who is away */}
                <div className="flex min-w-0 flex-col gap-6">
                    <Card title={<SectionTitle title="Meetings today" desc="Times shown for both offices." />}>
                        {meetings.length === 0 ? <Empty>No meetings today. Check Calendar for upcoming dates.</Empty> : (
                            <ul className="flex flex-col gap-3">
                                {meetings.map((m) => (
                                    <li key={m.id} className="flex items-center gap-3">
                                        <FeaturedIcon icon={Calendar} color="gray" theme="modern" size="sm" />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-primary">{m.title}</p>
                                            <p className="text-xs text-tertiary tabular-nums">{fmtBothZones(m.start)} · {fmtMin(m.minutes)}</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>

                    <Card title={<SectionTitle title="Handover from the team" desc="Yesterday’s notes from colleagues." />}>
                        {latestHandovers.length === 0 ? <Empty>No handover notes yet. Send one from Time → Day.</Empty> : (
                            <ul className="flex flex-col gap-4">
                                {latestHandovers.map((h) => {
                                    const p = personById(h.by);
                                    return (
                                        <li key={h.id} className="flex gap-3">
                                            <PersonAvatar id={h.by} size="sm" />
                                            <div className="min-w-0 flex-1 text-sm">
                                                <p className="flex items-center gap-1.5"><span className="truncate font-semibold text-primary">{p?.name}</span><Badge size="sm" color={p?.country === "Bangladesh" ? "success" : "blue"}>{p?.country === "Bangladesh" ? "BD" : "NL"}</Badge></p>
                                                {h.done && <p className="mt-0.5 text-secondary">{h.done}</p>}
                                                {h.blocked && <p className="mt-0.5 text-warning-primary">Blocked: {h.blocked}</p>}
                                                {h.question && <p className="mt-0.5 font-medium text-brand-secondary">Question: {h.question}</p>}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </Card>

                    <Card title={<SectionTitle title="Away this week" desc="Approved leave this week." />}>
                        {away.length === 0 ? <Empty>No one is away this week. Check Calendar to plan future dates.</Empty> : (
                            <ul className="flex flex-col gap-3">
                                {away.map((l) => (
                                    <li key={l.id} className="flex items-center gap-3">
                                        <PersonAvatar id={l.personId} size="xs" />
                                        <span className="min-w-0 flex-1 truncate text-sm text-primary">{l.personId === CURRENT_USER_ID ? "You" : personById(l.personId)?.name}</span>
                                        <span className="shrink-0 text-xs text-tertiary">{fmtDate(l.from).slice(0, 5)}{l.to !== l.from ? ` – ${fmtDate(l.to).slice(0, 5)}` : ""}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>
                </div>
            </div>

            <AddTimeModal isOpen={log} onClose={() => setLog(false)} date={todayKey} />
        </div>
    );
};

const SectionTitle = ({ title, desc, badge }: { title: string; desc: string; badge?: number }) => (
    <span className="block">
        <span className="flex items-center gap-2 text-md font-semibold text-primary">{title}{badge ? <Badge size="sm" color="error">{badge}</Badge> : null}</span>
        <span className="mt-0.5 block text-sm font-normal text-tertiary">{desc}</span>
    </span>
);

/** Untitled-style metric card: icon and label, big number with meaning, a small chart beside it, and one action in the footer. */
const Glance = ({ icon, color, label, value, hint, footer, onFooter, children }: { icon: IconSvgElement; color: "brand" | "warning" | "success"; label: string; value: string; hint: string; footer: string; onFooter: () => void; children: React.ReactNode }) => (
    <div className="flex min-w-0 flex-col rounded-xl bg-primary shadow-xs ring-1 ring-secondary ring-inset">
        <div className="flex flex-1 flex-col gap-4 p-5">
            <div className="flex items-center gap-3">
                <span className={cx("flex size-10 shrink-0 items-center justify-center rounded-lg", color === "warning" ? "bg-warning-secondary text-fg-warning-primary" : color === "success" ? "bg-success-secondary text-fg-success-primary" : "bg-brand-secondary text-fg-brand-primary")}>
                    <HugeiconsIcon icon={icon} size={22} strokeWidth={1.6} />
                </span>
                <p className="min-w-0 truncate text-md font-semibold text-primary">{label}</p>
            </div>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
                <div className="min-w-36 flex-1">
                    <p className="whitespace-nowrap text-display-sm font-semibold text-primary tabular-nums">{value}</p>
                    <p className="mt-1 text-sm text-tertiary">{hint}</p>
                </div>
                <div className="shrink-0">{children}</div>
            </div>
        </div>
        <div className="flex justify-end border-t border-secondary px-5 py-3">
            <Button size="sm" color="link-color" iconTrailing={ArrowRight} onClick={onFooter}>{footer}</Button>
        </div>
    </div>
);

/** Five small bars, Monday to Friday, today in brand green. */
const WeekBars = ({ data }: { data: { day: string; full: string; h: number; today: boolean; leave: boolean }[] }) => (
    <div className="h-16 w-32">
        <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
                <YAxis hide domain={[0, 8]} allowDataOverflow />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: resolve("var(--color-text-tertiary)") }} height={16} interval={0} />
                <Tooltip cursor={false} content={<ChartTooltipContent formatter={(v) => `${v}h`} />} labelFormatter={(_, p) => p?.[0]?.payload?.full ?? ""} />
                <Bar dataKey="h" radius={[4, 4, 4, 4]} maxBarSize={14} background={{ fill: "#F2F4F7", radius: 4 }}>
                    {data.map((d) => <Cell key={d.full} fill={resolve(d.today ? "var(--color-utility-brand-600)" : "var(--color-utility-brand-300)")} />)}
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    </div>
);
