// Today (SRS 6.1, FR-012 to FR-014). The same page for everyone (TOD-4).
// Order, top to bottom: Late and Decisions cards, Now (Start this task / Log hours after 16:30),
// Next (Late, Today, This week, Next week, This month, Undated; pinned first; 5 rows + Show 5 more),
// then This week's hours, today's meetings and who is away.
import { useState } from "react";
import { AlertTriangle, ArrowRight, Calendar, ClockStopwatch, Inbox01, Pin01, PlayCircle } from "@untitledui/icons";
import { Link, useNavigate } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { Card, Empty, PersonAvatar } from "@/components/app/ui";
import { AddTimeModal } from "@/components/app/time-widgets";
import { addDays, dayName, fmtDate, fmtMin, hhmm, startOfWeek, toKey } from "@/data/dates";
import { CURRENT_USER_ID, MEETINGS, type Task, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { expectedMinutes, leaveOn } from "./time/time-utils";

export const TodayPage = () => {
    const s = useStore();
    const { tasks, inbox, startTask, todayKey, me, entriesFor, leaves, settings, monthRecord } = s;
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
    const groups = ["Late", "Today", "This week", "Next week", "This month", "Later"].map((g) => [g, ordered.filter((t) => bucket(t) === g)] as const).filter(([, l]) => l.length);
    let shown = 0;
    const limit = more ? 99 : 5;

    const week = Array.from({ length: 5 }, (_, i) => addDays(monday, i));
    const meetings = MEETINGS.filter((m) => m.date === todayKey && m.attendees.includes(CURRENT_USER_ID)).sort((a, b) => a.start.localeCompare(b.start));
    const away = leaves.filter((l) => l.status === "Approved" && l.to >= toKey(monday) && l.from <= toKey(addDays(monday, 4)));
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, "0")}`;
    const monthOpen = monthRecord(CURRENT_USER_ID, prevKey).status === "Open" && now.getDate() > 5;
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

            {/* Late and Decisions: whole cards clickable (TOD-9) */}
            <div className="grid gap-4 md:grid-cols-2">
                <button type="button" onClick={() => nav(late[0] ? `/tasks?open=${late[0].id}` : "/tasks")} className="flex items-center gap-4 rounded-xl bg-primary p-5 text-left shadow-xs ring-1 ring-secondary ring-inset hover:ring-primary">
                    <FeaturedIcon icon={AlertTriangle} color={late.length ? "error" : "gray"} theme="light" size="lg" />
                    <div className="flex-1">
                        <p className="text-sm font-medium text-tertiary">Late</p>
                        <p className={cx("text-display-xs font-semibold", late.length ? "text-error-primary" : "text-primary")}>{late.length}</p>
                    </div>
                    <span className="max-w-48 truncate text-sm text-tertiary">{late[0]?.title ?? "Nothing late"}</span>
                </button>
                <button type="button" onClick={() => nav("/inbox?filter=decide")} className="flex items-center gap-4 rounded-xl bg-primary p-5 text-left shadow-xs ring-1 ring-secondary ring-inset hover:ring-primary">
                    <FeaturedIcon icon={Inbox01} color={decisions.length ? "warning" : "gray"} theme="light" size="lg" />
                    <div className="flex-1">
                        <p className="text-sm font-medium text-tertiary">Decisions</p>
                        <p className="text-display-xs font-semibold text-primary">{decisions.length}</p>
                    </div>
                    <span className="max-w-48 truncate text-sm text-tertiary">{decisions[0]?.title ?? "Nothing to decide"}</span>
                </button>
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

            <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
                <Card title="Next" action={<Link to="/tasks" className="text-sm font-semibold text-brand-secondary">All tasks</Link>}>
                    <div className="flex flex-col gap-5">
                        {groups.map(([g, list]) => {
                            const rows = list.filter(() => shown++ < limit);
                            if (!rows.length) return null;
                            return (
                                <div key={g}>
                                    <p className={cx("mb-1 text-xs font-semibold uppercase", g === "Late" ? "text-error-primary" : "text-quaternary")}>{g}</p>
                                    <ul className="divide-y divide-secondary">
                                        {rows.map((t) => (
                                            <li key={t.id} className="flex items-center gap-3 py-2.5">
                                                {t.pinned ? <Pin01 className="size-4 shrink-0 text-fg-brand-secondary" /> : <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: projectById(t.projectId)?.color }} />}
                                                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => nav(`/tasks?open=${t.id}`)}>
                                                    <p className="truncate text-sm font-semibold text-primary">{t.title}</p>
                                                    <p className="text-xs text-tertiary">{projectById(t.projectId)?.name} · {fmtDate(t.due)} · {t.accountable === CURRENT_USER_ID ? "A" : "R"}</p>
                                                </button>
                                                <Badge size="sm" color={t.status === "In progress" ? "brand" : "gray"}>{t.status}</Badge>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            );
                        })}
                        {ordered.length > 5 && (
                            <Button size="sm" color="link-color" className="self-start" onClick={() => setMore(!more)}>{more ? "Show less" : "Show 5 more"}</Button>
                        )}
                    </div>
                </Card>

                <div className="flex flex-col gap-6">
                    <Card title="This week" action={<Link to="/time" className="text-sm font-semibold text-brand-secondary">Time</Link>}>
                        <div className="grid grid-cols-5 gap-2">
                            {week.map((d) => {
                                const k = toKey(d);
                                const min = entriesFor(k).reduce((a, e) => a + e.minutes, 0);
                                const exp = expectedMinutes(me, leaves, d) || 480;
                                const lv = leaveOn(leaves, CURRENT_USER_ID, k);
                                return (
                                    <button key={k} type="button" onClick={() => nav(`/time?tab=week&day=${k}`)} className="flex flex-col items-center gap-1.5 rounded-lg py-2 hover:bg-primary_hover">
                                        <div className="flex h-20 w-6 items-end overflow-hidden rounded-md bg-secondary">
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
                                        <span className="w-12 font-semibold text-secondary">{m.start}</span>
                                        <span className="truncate text-primary">{m.title}</span>
                                        <span className="ml-auto text-xs text-tertiary">{fmtMin(m.minutes)}</span>
                                    </li>
                                ))}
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
