// Today (SRS 6.1, FR-012 to FR-014). The same page for everyone (TOD-4).
// Order, top to bottom: Late and Decisions cards, Now (Start this task / Log hours after 16:30),
// Next (Late, Today, This week, Next week, This month, Undated; pinned first; 5 rows + Show 5 more),
// then This week's hours, today's meetings and who is away.
import { useState } from "react";
import { ArrowRight, Calendar, ClockStopwatch, Pin01, PlayCircle } from "@untitledui/icons";
import { Link, useNavigate } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Card, Empty, PersonAvatar } from "@/components/app/ui";
import { AddTimeModal } from "@/components/app/time-widgets";
import { addDays, dayName, fmtBothZones, fmtDate, fmtMin, hhmm, startOfWeek, toKey } from "@/data/dates";
import { CURRENT_USER_ID, MEETINGS, type Task, personById, projectById } from "@/data/mock";
import { Table, TableCard } from "@/components/application/table/table";
import { MetricCard, MiniDonut, Sparkline, STATUS_COLORS } from "@/components/app/charts";
import { STATUSES } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { expectedMinutes, leaveOn } from "./time/time-utils";

export const TodayPage = () => {
    const s = useStore();
    const { tasks, inbox, startTask, todayKey, me, entriesFor, leaves, settings, monthRecord, handovers } = s;
    const nav = useNavigate();
    const [log, setLog] = useState(false);
    const [more, setMore] = useState(false);
    const now = new Date(s.now);

    const mine = tasks.filter((t) => t.status !== "Done" && (t.responsible.includes(CURRENT_USER_ID) || t.accountable === CURRENT_USER_ID));
    const late = mine.filter((t) => t.due < todayKey);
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
    const meetings = MEETINGS.filter((m) => m.date === todayKey && m.attendees.includes(CURRENT_USER_ID)).sort((a, b) => a.start.localeCompare(b.start));
    const away = leaves.filter((l) => l.status === "Approved" && l.to >= toKey(monday) && l.from <= toKey(addDays(monday, 4)));
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, "0")}`;
    const monthOpen = monthRecord(CURRENT_USER_ID, prevKey).status === "Open" && now.getDate() > 5;
    const weekMin = week.reduce((a, d) => a + entriesFor(toKey(d)).reduce((x, e) => x + e.minutes, 0), 0);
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

    return (
        <div className="flex flex-col gap-8">
            <div className="flex flex-wrap items-end gap-4">
                <div>
                    <p className="text-sm font-medium text-tertiary">{dayName(now)} {fmtDate(now)} · {hhmm(now)}</p>
                    <h1 className="mt-1 text-display-sm font-semibold text-primary">Welcome, {me.name.split(" ")[0]}</h1>
                </div>
            </div>

            {mine.length === 0 && (
                <Card>
                    <p className="font-semibold text-primary">No tasks yet</p>
                    <p className="mt-1 text-sm text-tertiary">Ask your project manager to add you to a project.</p>
                </Card>
            )}

            {monthOpen && (
                <Link to="/time?tab=month" className="flex items-center gap-3 rounded-xl bg-warning-primary p-4 ring-1 ring-inset ring-[#FEDF89]">
                    <ClockStopwatch className="size-5 text-fg-warning-primary" />
                    <span className="flex-1 text-sm font-semibold text-warning-primary">Last month is not confirmed yet. Confirm it in Time, Month.</span>
                    <ArrowRight className="size-4 text-fg-warning-primary" />
                </Link>
            )}

            {/* At a glance: Untitled-style metric cards, each opens the page behind it (TOD-9) */}
            {needsMe.length > 0 && (
                <Card title={`Needs you (${needsMe.length})`}>
                    <ul className="flex flex-col divide-y divide-secondary">
                        {needsMe.map(({ t, tag, color, why }) => (
                            <li key={t.id + tag}>
                                <button type="button" onClick={() => nav(`/tasks?open=${t.id}`)} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-primary_hover">
                                    <Badge size="sm" color={color}>{tag}</Badge>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-semibold text-primary">{t.title}</span>
                                        <span className="block truncate text-xs text-tertiary">{projectById(t.projectId)?.name} · {why}</span>
                                    </span>
                                    <ArrowRight className="size-4 shrink-0 text-fg-quaternary" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}

            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                <MetricCard label="Late" value={late.length} tone={late.length ? "error" : "default"} hint={late[0]?.title ?? "Nothing late"} onClick={() => nav(late[0] ? `/tasks?open=${late[0].id}` : "/tasks")} />
                <MetricCard label="Decisions" value={decisions.length} tone={decisions.length ? "warning" : "default"} hint={decisions[0]?.title ?? "Nothing to decide"} onClick={() => nav("/inbox?filter=decide")} />
                <MetricCard label="Hours this week" value={fmtMin(weekMin)} hint={`of ${fmtMin(weekExpected)}`} onClick={() => nav("/time")} chart={<Sparkline data={week.map((d) => entriesFor(toKey(d)).reduce((a, e) => a + e.minutes, 0) / 60)} />} />
                <MetricCard label="My open tasks" value={mine.length} hint={`${mine.filter((t) => t.status === "In progress").length} in progress`} onClick={() => nav("/tasks")} chart={<MiniDonut data={STATUSES.filter((st) => st !== "Done").map((st) => ({ value: mine.filter((t) => t.status === st).length, color: STATUS_COLORS[st] }))} />} />
            </div>

            {/* Now (TOD-3) */}
            <section className="flex flex-wrap items-center gap-5 rounded-2xl bg-brand-section p-6 text-white shadow-md">
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold tracking-wide text-white/70 uppercase">{logMode ? "End of the day" : "Now"}</p>
                    <p className="mt-1 truncate text-display-xs font-semibold">{logMode ? "You have not logged hours today" : nowTask?.title ?? "Nothing to start"}</p>
                    <p className="mt-1 text-sm text-white/75">
                        {logMode ? "It takes a minute: pick the task, type the hours." : nowTask ? `${projectById(nowTask.projectId)?.name} · due ${fmtDate(nowTask.due)} · ${nowTask.status}` : ""}
                    </p>
                </div>
                {logMode ? (
                    <Button size="lg" color="secondary" iconLeading={ClockStopwatch} onClick={() => setLog(true)}>Log hours</Button>
                ) : (
                    nowTask && (
                        <Button size="lg" color="secondary" iconLeading={PlayCircle} onClick={() => (nowTask.status === "To do" ? startTask(nowTask.id) : nav(`/tasks?open=${nowTask.id}`))}>
                            {nowTask.status === "To do" ? "Start this task" : "Open task"}
                        </Button>
                    )
                )}
            </section>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
                <TableCard.Root>
                    <TableCard.Header title="Next" badge={`${ordered.length}`} description="Late first, then pinned, then by due date." contentTrailing={<Button size="sm" color="link-color" href="/tasks">All tasks</Button>} />
                    <Table aria-label="Next tasks" onRowAction={(k) => nav(`/tasks?open=${k}`)}>
                        <Table.Header>
                            <Table.Head id="task" label="Task" isRowHeader className="w-full" />
                            <Table.Head id="status" label="Status" />
                        </Table.Header>
                        <Table.Body items={ordered.slice(0, more ? 20 : 5)}>
                            {(t) => (
                                <Table.Row id={t.id} className="cursor-pointer">
                                    <Table.Cell>
                                        <div className="flex items-center gap-3">
                                            {t.pinned ? <Pin01 className="size-4 shrink-0 text-fg-brand-secondary" /> : <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: projectById(t.projectId)?.color }} />}
                                            <div className="min-w-0"><p className="truncate font-semibold text-primary">{t.title}</p><p className="truncate text-xs text-tertiary">{projectById(t.projectId)?.name} · <span className={cx(t.due < todayKey && "font-semibold text-error-primary")}>{bucket(t)} {fmtDate(t.due).slice(0, 5)}</span> · {t.accountable === CURRENT_USER_ID ? "you sign off" : "you do it"}</p></div>
                                        </div>
                                    </Table.Cell>
                                    <Table.Cell><Badge size="sm" color={t.status === "In progress" ? "brand" : "gray"}>{t.status}</Badge></Table.Cell>
                                </Table.Row>
                            )}
                        </Table.Body>
                    </Table>
                    {ordered.length > 5 && <div className="border-t border-secondary px-5 py-3"><Button size="sm" color="link-gray" onClick={() => setMore(!more)}>{more ? "Show less" : "Show 5 more"}</Button></div>}
                </TableCard.Root>

                <div className="flex flex-col gap-6">
                    <Card title="This week" action={<Link to="/time" className="text-sm font-semibold text-brand-secondary">Time</Link>}>
                        <div className="grid grid-cols-5 gap-2">
                            {week.map((d) => {
                                const k = toKey(d);
                                const min = entriesFor(k).reduce((a, e) => a + e.minutes, 0);
                                const exp = expectedMinutes(me, leaves, d) || 480;
                                const lv = leaveOn(leaves, CURRENT_USER_ID, k);
                                return (
                                    <button key={k} type="button" onClick={() => nav(`/time?tab=day`)} className="flex flex-col items-center gap-1.5 rounded-lg py-2 hover:bg-primary_hover">
                                        <div className="flex h-14 w-5 items-end overflow-hidden rounded-md bg-secondary">
                                            <div className={cx("w-full rounded-md", lv ? "bg-quaternary" : "bg-brand-solid")} style={{ height: lv ? "100%" : `${Math.min(100, (min / exp) * 100)}%` }} />
                                        </div>
                                        <span className={cx("text-xs font-semibold", k === todayKey ? "text-brand-secondary" : "text-secondary")}>{dayName(d)}</span>
                                        <span className="text-xs text-tertiary">{lv ? "Leave" : k > todayKey ? "–" : fmtMin(min)}</span>
                                    </button>
                                );
                            })}
                        </div>
                        {byProject.size > 0 && (
                            <div className="mt-4 flex h-2 overflow-hidden rounded-full">
                                {[...byProject.entries()].map(([pid, m]) => <div key={pid} style={{ flex: m, background: projectById(pid)?.color }} title={`${projectById(pid)?.name} ${fmtMin(m)}`} />)}
                            </div>
                        )}
                    </Card>

                    <Card title="Meetings today" action={<Calendar className="size-4 text-fg-quaternary" />}>
                        {meetings.length === 0 ? <Empty>No meetings today.</Empty> : (
                            <ul className="flex flex-col gap-2">
                                {meetings.map((m) => (
                                    <li key={m.id} className="flex items-center gap-3 text-sm">
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-primary">{m.title}</p>
                                            <p className="text-xs font-medium text-tertiary tabular-nums">{fmtBothZones(m.start)}</p>
                                        </div>
                                        <span className="text-xs text-tertiary">{fmtMin(m.minutes)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>

                    <Card title="Handover from the team">
                        {latestHandovers.length === 0 ? <Empty>No handover notes yet.</Empty> : (
                            <ul className="flex flex-col gap-3">
                                {latestHandovers.map((h) => {
                                    const p = personById(h.by);
                                    return (
                                        <li key={h.id} className="flex gap-2.5 text-sm">
                                            <PersonAvatar id={h.by} size="xs" />
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold text-primary">{p?.name} <span className="font-normal text-tertiary">· {p?.country === "Bangladesh" ? "BD" : "NL"} · {fmtDate(h.date)}</span></p>
                                                {h.done && <p className="text-secondary">Done: {h.done}</p>}
                                                {h.doing && <p className="text-tertiary">Next: {h.doing}</p>}
                                                {h.blocked && <p className="text-warning-primary">Stuck: {h.blocked}</p>}
                                                {h.question && <p className="font-medium text-brand-secondary">Asks: {h.question}</p>}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </Card>

                    <Card title="Away this week">
                        {away.length === 0 ? <Empty>Everyone is in.</Empty> : (
                            <ul className="flex flex-col gap-3">
                                {away.map((l) => (
                                    <li key={l.id} className="flex items-center gap-3">
                                        <PersonAvatar id={l.personId} size="xs" />
                                        <span className="text-sm text-primary">{l.personId === CURRENT_USER_ID ? "You" : personById(l.personId)?.name}</span>
                                        <span className="ml-auto text-xs text-tertiary">{l.personId === CURRENT_USER_ID && l.type !== "Holiday" ? l.type : l.type === "Holiday" ? "Paid time off" : "Away"} · {fmtDate(l.from).slice(0, 5)}</span>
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
