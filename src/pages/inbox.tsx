// Inbox (PRD section 6): list with a preview pane, To decide and Unread, quick actions in the row.
import { AlertCircle, Archive, CheckCircle } from "@/icons";
import { Link, useSearchParams } from "react-router";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Card, Empty, PageHeader, PersonAvatar, Segmented } from "@/components/app/ui";
import { fmtDate } from "@/data/dates";
import { personById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { useApprovalQueue } from "./approvals";
import { cx } from "@/utils/cx";

export const InboxPage = () => {
    const { inbox, updateInbox, setToast } = useStore();
    const queue = useApprovalQueue();
    const [params, setParams] = useSearchParams();
    const requestedFilter = params.get("filter");
    const filter = requestedFilter === "decide" || requestedFilter === "unread" || requestedFilter === "archived" ? requestedFilter : "all";
    const list = inbox.filter((i) => (filter === "archived" ? i.archived : !i.archived) && (filter === "decide" ? i.kind === "decide" && !i.done : filter === "unread" ? i.kind === "info" && !i.read : true));
    const selected = list.find((i) => i.id === params.get("open")) ?? list[0];
    const decideCount = inbox.filter((i) => i.kind === "decide" && !i.done && !i.archived).length;
    const unreadCount = inbox.filter((i) => i.kind === "info" && !i.read && !i.archived).length;

    const changeFilter = (nextFilter: "all" | "decide" | "unread" | "archived") => {
        const nextParams = new URLSearchParams(params);
        nextParams.delete("open");
        if (nextFilter === "all") nextParams.delete("filter");
        else nextParams.set("filter", nextFilter);
        setParams(nextParams);
    };

    const openItem = (id: string) => {
        const nextParams = new URLSearchParams(params);
        nextParams.set("open", id);
        setParams(nextParams);
    };

    const act = (id: string, a: string) => {
        updateInbox(id, { done: true });
        setToast(a === "Approve" ? "Request approved." : a === "Accept" ? "Handover accepted." : "Request declined. The sender was notified.");
    };
    const actionLabel = (action: string) => action === "Approve" ? "Approve request" : action === "Accept" ? "Accept handover" : "Decline request";

    return (
        <>
            <PageHeader title="Inbox" />
            <div className="mb-5">
                <Segmented value={filter} onChange={changeFilter} options={[{ id: "all", label: "All" }, { id: "decide", label: `To decide (${decideCount})` }, { id: "unread", label: `Unread (${unreadCount})` }, { id: "archived", label: "Archived" }]} />
            </div>
            {(filter === "all" || filter === "decide") && queue.all.length > 0 && (
                <div className="mb-6 flex flex-wrap items-center gap-4 rounded-xl bg-primary p-4 shadow-xs ring-1 ring-secondary ring-inset">
                    <span aria-hidden="true" className="flex size-5 items-center justify-center rounded-full bg-error-solid text-white"><AlertCircle className="size-3.5" /></span>
                    <div className="flex-1">
                        <p className="text-sm font-semibold text-primary">{queue.all.length} approvals: {queue.hours.length} months of hours, {queue.leave.length} leave, {queue.expenses.length} expenses</p>
                        <p className="text-xs text-tertiary">You decide as approver or backup. Never your own.</p>
                    </div>
                    <Link to="/approvals" className="rounded-lg bg-brand-solid px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-solid_hover">Review approvals</Link>
                </div>
            )}
            <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
                <Card padded={false} className="overflow-hidden">
                    {list.length === 0 ? (
                        <div className="p-5"><Empty>No items match this filter. Choose another filter.</Empty></div>
                    ) : (
                        <ul className="divide-y divide-secondary">
                            {list.map((i) => (
                                <li key={i.id} className={cx("px-4 py-3.5 hover:bg-primary_hover", selected?.id === i.id && "bg-secondary", i.done && "opacity-60")}>
                                    <div>
                                        <button type="button" onClick={() => { openItem(i.id); if (i.kind === "info") updateInbox(i.id, { read: true }); }} className="flex w-full gap-3 text-left">
                                            {i.from === "system" ? <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-warning-primary text-warning-primary"><AlertCircle className="size-4" /></span> : <PersonAvatar id={i.from} />}
                                            <span className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                {i.kind === "decide" && !i.done && <span aria-hidden="true" className="flex size-4 items-center justify-center rounded-full bg-error-solid text-white"><AlertCircle className="size-3" /></span>}
                                                {i.kind === "info" && !i.read && <span className="size-2 rounded-full bg-brand-solid" />}
                                                <p className="truncate text-sm font-semibold text-primary">{i.title}</p>
                                            </div>
                                            <p className="mt-0.5 truncate text-xs text-tertiary">{i.type} · {fmtDate(i.at)}</p>
                                            </span>
                                        </button>
                                        {i.actions && !i.done && (
                                            <div className="mt-2 flex gap-2 pl-11">
                                                {i.actions.map((a) => (
                                                    <Button key={a} size="sm" color={a === "Decline" ? "secondary" : "primary"} onClick={() => act(i.id, a)}>{actionLabel(a)}</Button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
                <Card>
                    {selected ? (
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge size="sm" color={selected.kind === "decide" ? "error" : "brand"}>{selected.kind === "decide" ? "To decide" : selected.type}</Badge>
                                {selected.done && <Badge size="sm" color="success">Done</Badge>}
                                <span className="text-sm text-tertiary">{personById(selected.from)?.name ?? "Workspace"} · {fmtDate(selected.at)}</span>
                            </div>
                            <h2 className="mt-3 text-xl font-semibold text-primary">{selected.title}</h2>
                            <p className="mt-2 text-md text-secondary">{selected.body}</p>
                            {selected.taskId && <Link to={`/tasks?open=${selected.taskId}`} className="mt-3 inline-block text-sm font-semibold text-brand-secondary">Open task details →</Link>}
                            <div className="mt-6 flex flex-wrap gap-2">
                                {selected.actions && !selected.done && selected.actions.map((a) => <Button key={a} color={a === "Decline" ? "secondary" : "primary"} onClick={() => act(selected.id, a)}>{actionLabel(a)}</Button>)}
                                {!selected.done && <Button color="secondary" iconLeading={CheckCircle} onClick={() => updateInbox(selected.id, { done: true, read: true })}>Mark done</Button>}
                                {!selected.archived && <Button color="tertiary" iconLeading={Archive} onClick={() => { updateInbox(selected.id, { archived: true }); setToast("Archived. You can still find it."); }}>Archive item</Button>}
                            </div>
                        </div>
                    ) : (
                        <Empty><AlertCircle className="mx-auto mb-2 size-6" />No item selected. Choose an inbox item to review.</Empty>
                    )}
                </Card>
            </div>
        </>
    );
};
