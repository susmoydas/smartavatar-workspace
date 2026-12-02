// Approvals: every decision an admin owes, in one queue, reviewed one item at a time.
// Pattern from Harvest/Factorial/Personio: open the queue, approve, the next one appears.
import { useMemo, useState } from "react";
import { ArrowLeft, Check, CheckCircle, XClose } from "@untitledui/icons";
import { Link, useSearchParams } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { PageHeader, PersonAvatar, Segmented } from "@/components/app/ui";
import { MONTHS, fmtDate, fmtMin, pad } from "@/data/dates";
import { CURRENT_USER_ID, PEOPLE, personById, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";

type Kind = "hours" | "leave" | "expenses";

export interface QueueItem {
    id: string;
    kind: Kind;
    personId: string;
    title: string;
    detail: string;
    approve: () => void;
    reject: () => void;
    body: React.ReactNode;
}

/** Builds the admin's queue. Exported so Home can show the counts. */
export const useApprovalQueue = () => {
    const s = useStore();
    const { entries, leaves, expenses, monthRecord, setMonth, setLeaveStatus, setExpenseStatus, todayKey, now } = s;
    const prev = new Date(new Date(now).getFullYear(), new Date(now).getMonth() - 1, 1);
    const monthKey = `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}`;
    const monthName = `${MONTHS[prev.getMonth()]} ${prev.getFullYear()}`;

    return useMemo(() => {
        const hours: QueueItem[] = PEOPLE.filter((p) => ["Sent", "Confirmed"].includes(monthRecord(p.id, monthKey).status)).map((p) => {
            const rec = monthRecord(p.id, monthKey);
            const mine = entries.filter((e) => e.personId === p.id && e.date.startsWith(monthKey));
            const total = mine.reduce((a, e) => a + e.minutes, 0);
            const byProject = new Map<string, number>();
            mine.forEach((e) => byProject.set(e.projectId, (byProject.get(e.projectId) ?? 0) + e.minutes));
            return {
                id: `h-${p.id}`,
                kind: "hours" as const,
                personId: p.id,
                title: `${p.name} · ${monthName}`,
                detail: `${fmtMin(total)} · ${rec.status === "Sent" ? "sent, waiting for confirmation" : `confirmed by ${personById(rec.confirmedBy)?.name ?? "approver"}`}`,
                approve: () => setMonth(p.id, monthKey, rec.status === "Sent" ? { status: "Approved", confirmedBy: CURRENT_USER_ID, approvedBy: CURRENT_USER_ID, approvedAt: todayKey } : { status: "Approved", approvedBy: CURRENT_USER_ID, approvedAt: todayKey }),
                reject: () => setMonth(p.id, monthKey, { status: "Open" }),
                body: (
                    <div className="flex flex-col gap-3">
                        <p className="text-sm text-tertiary">Hours per project</p>
                        {[...byProject.entries()].sort((a, b) => b[1] - a[1]).map(([pid, min]) => (
                            <div key={pid} className="flex items-center gap-3 text-sm">
                                <span className="size-2.5 rounded-full" style={{ background: projectById(pid)?.color }} />
                                <span className="text-secondary">{projectById(pid)?.name}</span>
                                <div className="mx-2 h-1.5 flex-1 rounded-full bg-secondary">
                                    <div className="h-1.5 rounded-full" style={{ width: `${(min / Math.max(1, total)) * 100}%`, background: projectById(pid)?.color }} />
                                </div>
                                <span className="w-16 text-right font-semibold text-primary">{fmtMin(min)}</span>
                            </div>
                        ))}
                    </div>
                ),
            };
        });
        const lv: QueueItem[] = leaves.filter((l) => l.status === "Waiting").map((l) => ({
            id: `l-${l.id}`,
            kind: "leave" as const,
            personId: l.personId,
            title: `${personById(l.personId)?.name} · ${l.type}`,
            detail: `${fmtDate(l.from)}${l.to !== l.from ? ` to ${fmtDate(l.to)}` : ""}`,
            approve: () => setLeaveStatus(l.id, "Approved"),
            reject: () => setLeaveStatus(l.id, "Declined"),
            body: (
                <div className="flex flex-col gap-2 text-sm">
                    <p className="text-secondary">Reason: {l.reason ?? "–"}</p>
                    <p className="text-tertiary">Approving fills their Time and the team calendar automatically.</p>
                </div>
            ),
        }));
        const ex: QueueItem[] = expenses.filter((x) => x.status === "Sent").map((x) => ({
            id: `x-${x.id}`,
            kind: "expenses" as const,
            personId: x.personId,
            title: `${personById(x.personId)?.name} · ${x.description}`,
            detail: `€${(x.amount * x.rate).toFixed(2)} · ${x.category} · ${projectById(x.projectId)?.name}`,
            approve: () => setExpenseStatus([x.id], "Approved"),
            reject: () => setExpenseStatus([x.id], "Draft"),
            body: (
                <div className="flex flex-col gap-2 text-sm">
                    <p className="text-secondary">{x.amount.toFixed(2)} {x.currency}{x.currency !== "EUR" ? ` at ECB rate ${x.rate}` : ""}</p>
                    <p className="text-tertiary">Receipt: {x.receipt}</p>
                </div>
            ),
        }));
        return { hours, leave: lv, expenses: ex, all: [...hours, ...lv, ...ex], monthName };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [entries, leaves, expenses, s.months, monthKey]);
};

const KIND_LABEL: Record<Kind, string> = { hours: "Hours", leave: "Leave", expenses: "Expenses" };

export const ApprovalsPage = () => {
    const q = useApprovalQueue();
    const { setToast } = useStore();
    const [params, setParams] = useSearchParams();
    const kind = (params.get("kind") as Kind | "all") || "all";
    const list = kind === "all" ? q.all : q[kind];
    const [index, setIndex] = useState(0);
    const [done, setDone] = useState(0);
    const item = list[Math.min(index, list.length - 1)];

    const decide = (ok: boolean) => {
        if (!item) return;
        if (ok) item.approve();
        else item.reject();
        setDone((d) => d + 1);
        setToast(ok ? "Approved" : "Sent back");
        // the list shrinks by one, so the same index now points at the next item
        setIndex((i) => Math.min(i, Math.max(0, list.length - 2)));
    };

    return (
        <>
            <PageHeader title="Approvals" subtitle="One at a time. Approve, and the next one appears." />
            <div className="mb-8">
                <Segmented
                    value={kind}
                    onChange={(v) => { setParams(v === "all" ? {} : { kind: v }); setIndex(0); }}
                    options={[
                        { id: "all", label: `All (${q.all.length})` },
                        { id: "hours", label: `Hours (${q.hours.length})` },
                        { id: "leave", label: `Leave (${q.leave.length})` },
                        { id: "expenses", label: `Expenses (${q.expenses.length})` },
                    ]}
                />
            </div>

            {!item ? (
                <div className="mx-auto max-w-md py-16 text-center">
                    <FeaturedIcon icon={CheckCircle} color="success" theme="light" size="xl" className="mx-auto" />
                    <h2 className="mt-5 text-xl font-semibold text-primary">All done</h2>
                    <p className="mt-1 text-md text-tertiary">{done ? `You handled ${done} ${done === 1 ? "item" : "items"}.` : "Nothing waits for you here."}</p>
                    <Link to="/inbox" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-secondary"><ArrowLeft className="size-4" /> Back to Inbox</Link>
                </div>
            ) : (
                <div className="mx-auto max-w-2xl">
                    <div className="mb-3 flex items-center text-sm text-tertiary">
                        <span>{Math.min(index, list.length - 1) + 1} of {list.length}</span>
                        <div className="ml-3 h-1.5 flex-1 rounded-full bg-secondary">
                            <div className="h-1.5 rounded-full bg-brand-solid transition-all" style={{ width: `${(done / (done + list.length)) * 100}%` }} />
                        </div>
                    </div>
                    <div className="rounded-2xl bg-primary p-8 shadow-md ring-1 ring-secondary ring-inset">
                        <div className="flex items-center gap-4">
                            <PersonAvatar id={item.personId} size="lg" />
                            <div className="min-w-0">
                                <Badge size="sm" color={item.kind === "hours" ? "brand" : item.kind === "leave" ? "warning" : "purple"}>{KIND_LABEL[item.kind]}</Badge>
                                <h2 className="mt-1 text-xl font-semibold text-primary">{item.title}</h2>
                                <p className="text-md text-tertiary">{item.detail}</p>
                            </div>
                        </div>
                        <div className="mt-6 border-t border-secondary pt-6">{item.body}</div>
                        <div className="mt-8 flex items-center gap-3">
                            <Button color="secondary" size="lg" iconLeading={XClose} onClick={() => decide(false)}>Send back</Button>
                            {list.length > 1 && <Button color="link-gray" onClick={() => setIndex((i) => (i + 1) % list.length)}>Skip</Button>}
                            <Button size="lg" className="ml-auto" iconLeading={Check} onClick={() => decide(true)}>Approve</Button>
                        </div>
                    </div>
                    <ul className="mt-6 flex flex-col gap-1">
                        {list.map((it, i) => (
                            <li key={it.id}>
                                <button type="button" onClick={() => setIndex(i)} className={cx("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-primary_hover", it.id === item.id && "bg-secondary")}>
                                    <PersonAvatar id={it.personId} size="xs" />
                                    <span className="font-medium text-secondary">{it.title}</span>
                                    <span className="ml-auto text-xs text-tertiary">{KIND_LABEL[it.kind]}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </>
    );
};
