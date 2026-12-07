// "My month": PRD section 10. Your approver confirms, an admin approves; nothing to fill in here.
import { useState } from "react";
import { AlertTriangle, CheckCircle, ChevronLeft, ChevronRight, Download01, Send01 } from "@/icons";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Card, StatCard } from "@/components/app/ui";
import { AddTimeModal } from "@/components/app/time-widgets";
import { MONTHS, PERSON_MONTH_HOURS, fmtDate, fmtMin, isWeekend, pad, toKey } from "@/data/dates";
import { CURRENT_USER_ID, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { PROJECT_SHARES, expectedMinutes, holidayOn, leaveOn } from "./time-utils";

export const TimeMonth = () => {
    const s = useStore();
    const { entries, leaves, me, todayKey, monthRecord, setMonth, setToast, timer, timerMinutes } = s;
    const now = new Date(s.now);
    const [offset, setOffset] = useState(-1); // previous month is the one to send
    const [addDate, setAddDate] = useState<string | null>(null);
    const ref = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const y = ref.getFullYear();
    const m = ref.getMonth();
    const monthKey = `${y}-${pad(m + 1)}`;
    const rec = monthRecord(CURRENT_USER_ID, monthKey);
    const mine = entries.filter((e) => e.personId === CURRENT_USER_ID && e.date.startsWith(monthKey));
    const total = mine.reduce((a, e) => a + e.minutes, 0) + (timer && todayKey.startsWith(monthKey) ? timerMinutes : 0);

    const allDays: Date[] = [];
    for (let d = new Date(y, m, 1); d.getMonth() === m; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) allDays.push(d);
    const workdays = allDays.filter((d) => !isWeekend(d));
    const expected = workdays.reduce((a, d) => a + expectedMinutes(me, leaves, d), 0);
    const missingDays = workdays.filter((d) => {
        const k = toKey(d);
        if (k >= todayKey) return false;
        const exp = expectedMinutes(me, leaves, d);
        return exp > 0 && mine.filter((e) => e.date === k).reduce((a, e) => a + e.minutes, 0) === 0;
    });
    const leaveDays = workdays.filter((d) => leaveOn(leaves, CURRENT_USER_ID, toKey(d))).length;
    const ended = new Date(y, m + 1, 1) <= now;
    const deadline = new Date(y, m + 1, 5);
    const notChargeable = mine.filter((e) => {
        const p = projectById(e.projectId);
        return p?.chargeableFrom && e.date < p.chargeableFrom;
    });

    const steps = [
        { label: "You confirm your month", done: rec.status !== "Open", sub: rec.sentAt ? `Sent ${fmtDate(rec.sentAt)}` : ended ? `Deadline ${fmtDate(deadline)}` : "When the month ends" },
        { label: "Approver confirms", done: rec.status === "Confirmed" || rec.status === "Approved", sub: rec.confirmedBy ? `${personById(rec.confirmedBy)?.name}` : personById(me.approverId)?.name ?? "Any admin" },
        { label: "Admin approves", done: rec.status === "Approved", sub: rec.status === "Approved" ? "Official EU time record" : "Neeli or Mahbubul" },
    ];

    // grid
    const firstCol = (new Date(y, m, 1).getDay() + 6) % 7;
    const cells: (Date | null)[] = [...Array(firstCol).fill(null), ...allDays];

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1">
                    <Button size="sm" color="secondary" iconLeading={ChevronLeft} aria-label="Previous month" onClick={() => setOffset((o) => o - 1)} />
                    <Button size="sm" color="secondary" iconLeading={ChevronRight} aria-label="Next month" isDisabled={offset >= 0} onClick={() => setOffset((o) => o + 1)} />
                </div>
                <h2 className="text-lg font-semibold text-primary">
                    {MONTHS[m]} {y}
                </h2>
                <Badge size="md" color={rec.status === "Approved" ? "success" : rec.status === "Open" ? "gray" : "brand"}>
                    {rec.status === "Open" ? (ended ? "Not sent" : "In progress") : rec.status}
                </Badge>
                <div className="ml-auto flex gap-2">
                    <Button size="sm" color="secondary" iconLeading={Download01} onClick={() => setToast("Timesheet exported (Horizon Europe layout, PDF and Excel)")}>
                        Timesheet
                    </Button>
                    {rec.status === "Sent" && (
                        <Button size="sm" color="secondary" onClick={() => { setMonth(CURRENT_USER_ID, monthKey, { status: "Open", sentAt: undefined }); setToast("Withdrawn. You can edit your hours again."); }}>Withdraw</Button>
                    )}
                    {rec.status === "Open" && (
                        <Button
                            size="sm"
                            iconLeading={Send01}
                            isDisabled={!ended}
                            onClick={() => {
                                setMonth(CURRENT_USER_ID, monthKey, { status: "Sent", sentAt: todayKey });
                                setToast(`${MONTHS[m]} confirmed and sent to ${personById(me.approverId)?.name ?? "your approver"}. Hours are now locked.`);
                            }}
                        >
                            Confirm month
                        </Button>
                    )}
                </div>
            </div>

            <Card>
                <div className="flex flex-wrap items-center gap-6">
                    {steps.map((st, i) => (
                        <div key={st.label} className="flex items-center gap-3">
                            {i > 0 && <span className="hidden h-px w-10 bg-border-secondary md:block" />}
                            <span className={cx("flex size-8 items-center justify-center rounded-full text-sm font-semibold", st.done ? "bg-success-solid text-white" : "bg-secondary text-tertiary ring-1 ring-secondary")}>
                                {st.done ? <CheckCircle className="size-5" /> : i + 1}
                            </span>
                            <div>
                                <p className="text-sm font-semibold text-primary">{st.label}</p>
                                <p className="text-xs text-tertiary">{st.sub}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </Card>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard label="Total hours" value={fmtMin(total)} hint={`of ${fmtMin(expected)} expected`} />
                <StatCard label="Person-months" value={(total / 60 / PERSON_MONTH_HOURS).toFixed(2)} hint={`1 person-month = ${PERSON_MONTH_HOURS}h`} />
                <StatCard label="Days without hours" value={missingDays.length} tone={missingDays.length ? "error" : "success"} hint={missingDays.length ? "Fix before sending" : "All days have hours"} />
                <StatCard label="Leave" value={`${leaveDays} day${leaveDays === 1 ? "" : "s"}`} hint="Filled in for you" />
            </div>

            {missingDays.length > 0 && rec.status === "Open" && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-error-primary px-4 py-3 ring-1 ring-error_subtle ring-inset">
                    <AlertTriangle className="size-5 text-fg-error-primary" />
                    <p className="text-sm font-medium text-error-primary">{missingDays.map((d) => fmtDate(d)).join(", ")} {missingDays.length === 1 ? "has" : "have"} no hours.</p>
                    <Button size="sm" color="secondary" className="ml-auto" onClick={() => setAddDate(toKey(missingDays[0]))}>
                        Fix {fmtDate(missingDays[0]).slice(0, 5)}
                    </Button>
                </div>
            )}

            <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
                <Card title="Your month">
                    <div className="grid grid-cols-7 gap-2 text-xs font-semibold text-quaternary">
                        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                            <span key={d} className="px-1">
                                {d}
                            </span>
                        ))}
                    </div>
                    <div className="mt-2 grid grid-cols-7 gap-1.5">
                        {cells.map((d, i) => {
                            if (!d) return <span key={`x${i}`} />;
                            const k = toKey(d);
                            const min = mine.filter((e) => e.date === k).reduce((a, e) => a + e.minutes, 0);
                            const lv = leaveOn(leaves, CURRENT_USER_ID, k);
                            const hol = holidayOn(me, k);
                            const we = isWeekend(d);
                            const miss = missingDays.some((x) => toKey(x) === k);
                            return (
                                <button
                                    key={k}
                                    type="button"
                                    disabled={we || k > todayKey}
                                    onClick={() => setAddDate(k)}
                                    className={cx(
                                        "flex h-16 min-w-0 flex-col items-start rounded-lg p-2 text-left",
                                        we ? "bg-transparent" : miss ? "bg-error-primary ring-1 ring-error_subtle" : lv || hol ? "bg-secondary" : k > todayKey ? "bg-primary ring-1 ring-secondary" : "bg-brand-primary hover:bg-brand-secondary",
                                    )}
                                >
                                    <span className="text-xs font-medium text-tertiary">{d.getDate()}</span>
                                    <span className={cx("mt-auto w-full truncate whitespace-nowrap text-sm font-semibold tabular-nums", miss ? "text-error-primary" : lv || hol ? "text-tertiary" : "text-primary")}>
                                        {we ? "" : lv ? "Leave" : hol ? hol.name.split(" ")[0] : miss ? "0h" : k > todayKey ? "" : `${Math.round((min / 60) * 10) / 10}h`}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </Card>

                <div className="flex flex-col gap-6">
                    <Card title="By project">
                        <div className="flex flex-col gap-4">
                            {PROJECT_SHARES(mine).map(([pid, min]) => {
                                const p = projectById(pid);
                                return (
                                    <div key={pid}>
                                        <div className="flex items-center gap-2 text-sm">
                                            <span className="size-2.5 rounded-full" style={{ background: p?.color }} />
                                            <span className="font-medium text-secondary">{p?.name}</span>
                                            <span className="ml-auto font-semibold text-primary">{fmtMin(min)}</span>
                                        </div>
                                        <div className="mt-1.5 h-2 rounded-full bg-secondary">
                                            <div className="h-2 rounded-full" style={{ width: `${(min / Math.max(1, total)) * 100}%`, background: p?.color }} />
                                        </div>
                                        <p className="mt-1 text-xs text-tertiary">{(min / 60 / PERSON_MONTH_HOURS).toFixed(2)} person-months</p>
                                    </div>
                                );
                            })}
                        </div>
                    </Card>
                    {notChargeable.length > 0 && (
                        <Card>
                            <p className="text-sm font-semibold text-primary">Not chargeable yet</p>
                            <p className="mt-1 text-sm text-tertiary">
                                {fmtMin(notChargeable.reduce((a, e) => a + e.minutes, 0))} on EU projects before their chargeable start (01-01-2027). The hours are kept, but marked not chargeable on the timesheet.
                            </p>
                        </Card>
                    )}
                </div>
            </div>

            <AddTimeModal isOpen={!!addDate} onClose={() => setAddDate(null)} date={addDate ?? todayKey} />
        </div>
    );
};
