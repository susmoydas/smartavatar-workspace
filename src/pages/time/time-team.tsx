// Team time (TIM-16), Work hours breakdown (TIM-17) and Workload (TIM-18): for people who may see others' hours.
import { useState } from "react";
import { ChevronLeft, ChevronRight, Download01, Mail01 } from "@untitledui/icons";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Card, PersonLine, Segmented, StatCard } from "@/components/app/ui";
import { MONTHS, addDays, fmtMin, isWeekend, pad, startOfWeek, toKey } from "@/data/dates";
import { CURRENT_USER_ID, PEOPLE, PROJECTS, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { expectedMinutes } from "./time-utils";

const useMonth = () => {
    const { now } = useStore();
    const [offset, setOffset] = useState(-1);
    const d = new Date(new Date(now).getFullYear(), new Date(now).getMonth() + offset, 1);
    return { offset, setOffset, y: d.getFullYear(), m: d.getMonth(), key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}` };
};

const MonthNav = ({ mm }: { mm: ReturnType<typeof useMonth> }) => (
    <div className="flex items-center gap-2">
        <Button size="sm" color="secondary" iconLeading={ChevronLeft} aria-label="Previous month" onClick={() => mm.setOffset(mm.offset - 1)} />
        <Button size="sm" color="secondary" iconLeading={ChevronRight} aria-label="Next month" isDisabled={mm.offset >= 0} onClick={() => mm.setOffset(mm.offset + 1)} />
        <h2 className="ml-1 text-lg font-semibold text-primary">
            {MONTHS[mm.m]} {mm.y}
        </h2>
    </div>
);

export const TimeTeam = () => {
    const { entries, leaves, monthRecord, setMonth, role, setToast, todayKey } = useStore();
    const mm = useMonth();
    const [group, setGroup] = useState<"office" | "team" | "project">("office");

    const days: Date[] = [];
    for (let d = new Date(mm.y, mm.m, 1); d.getMonth() === mm.m; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(d);

    const rows = PEOPLE.map((p) => {
        const mine = entries.filter((e) => e.personId === p.id && e.date.startsWith(mm.key));
        const total = mine.reduce((a, e) => a + e.minutes, 0);
        const split = PROJECTS.map((pr) => ({ id: pr.id, min: mine.filter((e) => e.projectId === pr.id).reduce((a, e) => a + e.minutes, 0) })).filter((x) => x.min > 0);
        const missing = days.filter((d) => toKey(d) < todayKey && expectedMinutes(p, leaves, d) > 0 && !mine.some((e) => e.date === toKey(d))).length;
        const rec = monthRecord(p.id, mm.key);
        return { p, total, split, missing, rec };
    });

    const groups: [string, typeof rows][] =
        group === "office"
            ? (["Europe", "Bangladesh"] as const).map((o) => [o, rows.filter((r) => r.p.office === o)])
            : group === "team"
              ? [...new Set(PEOPLE.map((p) => p.team))].map((t) => [t, rows.filter((r) => r.p.team === t)])
              : PROJECTS.map((pr) => [pr.name, rows.filter((r) => r.split.some((s) => s.id === pr.id))]);

    const approved = rows.filter((r) => r.rec.status === "Approved").length;
    const waiting = rows.filter((r) => r.rec.status === "Confirmed").length;
    const toConfirm = rows.filter((r) => r.rec.status === "Sent").length;
    const missingPeople = rows.filter((r) => r.missing > 0).length;

    const act = (r: (typeof rows)[number]) => {
        if (r.rec.status === "Confirmed" && role === "admin")
            return (
                <Button size="sm" onClick={() => { setMonth(r.p.id, mm.key, { status: "Approved", approvedBy: CURRENT_USER_ID, approvedAt: todayKey }); setToast(`${r.p.name}'s month approved`); }}>
                    Approve
                </Button>
            );
        if (r.rec.status === "Sent")
            return (
                <Button size="sm" onClick={() => { setMonth(r.p.id, mm.key, { status: "Confirmed", confirmedBy: CURRENT_USER_ID, confirmedAt: todayKey }); setToast(`${r.p.name}'s month confirmed`); }}>
                    Confirm
                </Button>
            );
        if (r.missing > 0 || r.rec.status === "Open")
            return (
                <Button size="sm" color="secondary" iconLeading={Mail01} onClick={() => setToast(`Time inquiry sent to ${r.p.name}`)}>
                    Ask
                </Button>
            );
        return <span className="text-xs text-tertiary">{r.rec.status === "Approved" ? "Approved" : "Waiting for admin"}</span>;
    };

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-3">
                <MonthNav mm={mm} />
                <div className="ml-auto flex items-center gap-3">
                    <span className="text-sm text-tertiary">Group by</span>
                    <Segmented value={group} onChange={setGroup} options={[{ id: "office", label: "Office" }, { id: "team", label: "Team" }, { id: "project", label: "Project" }]} />
                    <Button size="sm" color="secondary" iconLeading={Download01} onClick={() => setToast("Exported for the accountant (Excel, all people)")}>
                        Export
                    </Button>
                    {role === "admin" && waiting > 0 && (
                        <Button
                            size="sm"
                            onClick={() => {
                                rows.filter((r) => r.rec.status === "Confirmed").forEach((r) => setMonth(r.p.id, mm.key, { status: "Approved", approvedBy: CURRENT_USER_ID, approvedAt: todayKey }));
                                setToast(`${waiting} months approved`);
                            }}
                        >
                            Approve all confirmed
                        </Button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard label="Approved" value={approved} hint="Official EU time record" tone="success" />
                <StatCard label="Waiting for an admin" value={waiting} hint="Confirmed by the approver" tone="brand" />
                <StatCard label="To confirm" value={toConfirm} hint="Sent by the person" />
                <StatCard label="Days without hours" value={missingPeople} hint="People with gaps" tone={missingPeople ? "error" : "default"} />
            </div>

            <Card padded={false} className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[920px] text-sm">
                        <thead className="bg-secondary text-left text-xs font-semibold text-tertiary">
                            <tr>
                                <th className="px-5 py-3">Person</th>
                                <th className="px-4 py-3">Hours</th>
                                <th className="px-4 py-3">Split by project</th>
                                <th className="px-4 py-3">Days missing</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3" />
                            </tr>
                        </thead>
                        <tbody>
                            {groups.filter(([, rs]) => rs.length).map(([name, rs]) => (
                                <FragmentRows key={name} name={name} rows={rs} act={act} />
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};

const FragmentRows = ({ name, rows, act }: { name: string; rows: { p: (typeof PEOPLE)[number]; total: number; split: { id: string; min: number }[]; missing: number; rec: { status: string } }[]; act: (r: never) => React.ReactNode }) => (
    <>
        <tr className="border-t border-secondary bg-secondary_alt">
            <td colSpan={6} className="px-5 py-2 text-xs font-semibold text-secondary">
                {name} · {rows.length} {rows.length === 1 ? "person" : "people"}
            </td>
        </tr>
        {rows.map((r) => (
            <tr key={name + r.p.id} className="border-t border-secondary">
                <td className="px-5 py-3">
                    <PersonLine id={r.p.id} sub={`${r.p.jobTitle} · ${r.p.country}`} />
                </td>
                <td className="px-4 py-3 font-semibold text-primary">{fmtMin(r.total)}</td>
                <td className="px-4 py-3">
                    <div className="flex h-2 w-52 overflow-hidden rounded-full bg-secondary">
                        {r.split.map((s) => (
                            <div key={s.id} style={{ width: `${(s.min / Math.max(1, r.total)) * 100}%`, background: projectById(s.id)?.color }} title={`${projectById(s.id)?.name}: ${fmtMin(s.min)}`} />
                        ))}
                    </div>
                </td>
                <td className="px-4 py-3">
                    {r.missing ? (
                        <Badge size="sm" color="warning">
                            {r.missing} {r.missing === 1 ? "day" : "days"}
                        </Badge>
                    ) : (
                        <span className="text-quaternary">–</span>
                    )}
                </td>
                <td className="px-4 py-3">
                    <Badge size="sm" color={r.rec.status === "Approved" ? "success" : r.rec.status === "Confirmed" ? "brand" : r.rec.status === "Sent" ? "warning" : "gray"}>
                        {r.rec.status === "Open" ? "Not sent" : r.rec.status}
                    </Badge>
                </td>
                <td className="px-4 py-3 text-right">{act(r as never)}</td>
            </tr>
        ))}
    </>
);

export const TimeBreakdown = () => {
    const { entries, setToast } = useStore();
    const mm = useMonth();
    const [by, setBy] = useState<"project" | "person">("project");
    const inMonth = entries.filter((e) => e.date.startsWith(mm.key));
    const outer = by === "project" ? PROJECTS.map((p) => ({ id: p.id, name: p.name, color: p.color })) : PEOPLE.map((p) => ({ id: p.id, name: p.name, color: "#98A2B3" }));
    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-3">
                <MonthNav mm={mm} />
                <div className="ml-auto flex items-center gap-3">
                    <Segmented value={by} onChange={setBy} options={[{ id: "project", label: "Project, then person" }, { id: "person", label: "Person, then project" }]} />
                    <Button size="sm" color="secondary" iconLeading={Download01} onClick={() => setToast("Breakdown exported (CSV)")}>
                        Export
                    </Button>
                </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                {outer.map((o) => {
                    const es = inMonth.filter((e) => (by === "project" ? e.projectId === o.id : e.personId === o.id));
                    const tot = es.reduce((a, e) => a + e.minutes, 0);
                    if (!tot) return null;
                    const inner = by === "project" ? PEOPLE.map((p) => ({ id: p.id, name: p.name, min: es.filter((e) => e.personId === p.id).reduce((a, e) => a + e.minutes, 0) })) : PROJECTS.map((p) => ({ id: p.id, name: p.name, min: es.filter((e) => e.projectId === p.id).reduce((a, e) => a + e.minutes, 0) }));
                    return (
                        <Card key={o.id} title={<span className="flex items-center gap-2 text-md font-semibold text-primary"><span className="size-2.5 rounded-full" style={{ background: o.color }} />{o.name}</span>} action={<span className="font-semibold text-primary">{fmtMin(tot)}</span>}>
                            <div className="flex flex-col gap-2">
                                {inner.filter((i) => i.min).sort((a, b) => b.min - a.min).map((i) => (
                                    <div key={i.id} className="flex items-center gap-3 text-sm">
                                        <span className="w-40 truncate text-secondary">{i.name}</span>
                                        <div className="h-2 flex-1 rounded-full bg-secondary">
                                            <div className="h-2 rounded-full bg-brand-solid" style={{ width: `${(i.min / tot) * 100}%` }} />
                                        </div>
                                        <span className="w-16 text-right font-medium text-primary">{fmtMin(i.min)}</span>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
};

export const TimeWorkload = () => {
    const { tasks, now } = useStore();
    const monday = startOfWeek(new Date(now));
    const weeks = Array.from({ length: 6 }, (_, i) => addDays(monday, i * 7));
    return (
        <Card title="Open tasks due per week" action={<span className="text-sm text-tertiary">Next 6 weeks</span>}>
            <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                    <thead className="text-left text-xs font-semibold text-tertiary">
                        <tr>
                            <th className="py-2">Person</th>
                            {weeks.map((w) => (
                                <th key={toKey(w)} className="py-2 text-center">
                                    {toKey(w).slice(8)}-{toKey(w).slice(5, 7)}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {PEOPLE.map((p) => (
                            <tr key={p.id} className="border-t border-secondary">
                                <td className="py-2.5">
                                    <PersonLine id={p.id} />
                                </td>
                                {weeks.map((w) => {
                                    const end = toKey(addDays(w, 7));
                                    const n = tasks.filter((t) => t.status !== "Done" && t.responsible.includes(p.id) && t.due >= toKey(w) && t.due < end).length;
                                    return (
                                        <td key={toKey(w)} className="py-2.5 text-center">
                                            <span className={cx("inline-flex size-8 items-center justify-center rounded-lg text-sm font-semibold", n === 0 ? "text-quaternary" : n >= 2 ? "bg-warning-primary text-warning-primary" : "bg-brand-primary text-brand-secondary")}>{n || "–"}</span>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="mt-3 text-xs text-tertiary">{isWeekend(new Date(now)) ? "" : "Counts open tasks where the person is Responsible."}</p>
        </Card>
    );
};
