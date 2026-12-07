// Leave and expenses (PRD section 19): My summary, Leave, Expenses and Finance (admins).
import { useEffect, useState } from "react";
import { Plus, Receipt, Shield01, Umbrella03 } from "@/icons";
import { useSearchParams } from "react-router";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { Card, Empty, PageHeader, PersonLine, ProjectTag, Segmented, StatCard, StatusBadge } from "@/components/app/ui";
import { MONTHS, fmtDate, toKey } from "@/data/dates";
import { CURRENT_USER_ID, EXPENSE_CATEGORIES, HOLIDAYS, LEAVE_BALANCE, type Leave, PROJECTS, personById } from "@/data/mock";
import { DonutChart } from "@/components/app/charts";
import { Table } from "@/components/application/table/table";
import { useStore } from "@/store/app-store";
import { cx } from "@/utils/cx";
import { VoiceField } from "@/components/app/voice";

type Tab = "summary" | "leave" | "expenses" | "finance" | "setup";
const eur = (n: number) => `€${n.toFixed(2)}`;

export const LeavePage = () => {
    const { isAdmin, leaves, expenses, me, setLeaveStatus, setExpenseStatus, setToast, isManager } = useStore();
    const [params, setParams] = useSearchParams();
    const tab = (params.get("tab") as Tab) || "summary";
    const [req, setReq] = useState(params.get("request") === "1");
    const [exp, setExp] = useState(params.get("new") === "1");
    // The + New menu can link here while this page is already open, so react to the URL, not just first load.
    useEffect(() => { if (params.get("request") === "1") setReq(true); if (params.get("new") === "1") setExp(true); }, [params]);
    const myLeave = leaves.filter((l) => l.personId === CURRENT_USER_ID);
    const myExp = expenses.filter((x) => x.personId === CURRENT_USER_ID);
    const drafts = myExp.filter((x) => x.status === "Draft");
    const left = LEAVE_BALANCE.allowance - LEAVE_BALANCE.taken - LEAVE_BALANCE.planned;
    const tabs: { id: Tab; label: React.ReactNode }[] = [{ id: "summary", label: "My summary" }, { id: "leave", label: "Leave" }, { id: "expenses", label: "Expenses" }, ...(isAdmin ? [{ id: "finance" as Tab, label: <span className="inline-flex items-center gap-1.5 text-brand-secondary" title="Restricted: Finance right holders">Finance<Shield01 className="size-3.5" /></span> }] : []), { id: "setup", label: "Setup" }];

    return (
        <>
            <PageHeader title="Leave and expenses" subtitle="Approved leave appears in Time and Calendar." actions={<><Button color="secondary" iconLeading={Receipt} onClick={() => setExp(true)}>Add expense</Button><Button iconLeading={Umbrella03} onClick={() => setReq(true)}>Request leave</Button></>} />
            <div className="mb-6"><Segmented value={tab} onChange={(v) => setParams({ tab: v })} options={tabs} /></div>

            {tab === "summary" && (
                <div className="flex flex-col gap-6">
                    <div className="grid gap-4 md:grid-cols-2">
                        <button type="button" onClick={() => setReq(true)} className="flex items-center gap-4 rounded-xl bg-primary p-6 text-left shadow-xs ring-1 ring-secondary ring-inset hover:ring-primary">
                            <Umbrella03 className="size-8 text-fg-brand-primary" />
                            <div><p className="text-lg font-semibold text-primary">Request leave</p><p className="text-sm text-tertiary">{left} days left this year · goes to {personById(me.approverId)?.name}</p></div>
                        </button>
                        <button type="button" onClick={() => setExp(true)} className="flex items-center gap-4 rounded-xl bg-primary p-6 text-left shadow-xs ring-1 ring-secondary ring-inset hover:ring-primary">
                            <Receipt className="size-8 text-fg-brand-primary" />
                            <div><p className="text-lg font-semibold text-primary">Claim an expense</p><p className="text-sm text-tertiary">{drafts.length} in this month's draft · receipt required</p></div>
                        </button>
                    </div>
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <StatCard label="Allowance" value={`${LEAVE_BALANCE.allowance} days`} hint="From your contract" />
                        <StatCard label="Taken" value={`${LEAVE_BALANCE.taken} days`} />
                        <StatCard label="Planned" value={`${LEAVE_BALANCE.planned} day`} />
                        <StatCard label="Left" value={`${left} days`} tone="brand" hint="Statutory days expire 1 July next year" />
                    </div>
                    <Card title="Next public holidays">
                        <div className="flex flex-col gap-2">{HOLIDAYS.filter((h) => h.country === me.country).slice(0, 4).map((h) => <div key={h.date} className="flex items-center gap-3 text-sm"><span className="w-24 font-semibold text-secondary">{fmtDate(h.date)}</span><span className="text-primary">{h.name}</span></div>)}</div>
                    </Card>
                </div>
            )}

            {tab === "leave" && (
                <div className="flex flex-col gap-6">
                    <Card title="Your year">
                        <div className="grid grid-cols-6 gap-2 lg:grid-cols-12">
                            {MONTHS.map((mo, i) => {
                                const taken = myLeave.filter((l) => Number(l.from.slice(5, 7)) === i + 1);
                                return (
                                    <div key={mo} className="flex flex-col items-center gap-1 rounded-lg bg-secondary p-2">
                                        <span className="text-xs font-semibold text-tertiary">{mo.slice(0, 3)}</span>
                                        <div className="flex h-16 w-full flex-col justify-end gap-0.5">
                                            {taken.map((l) => <div key={l.id} className={cx("h-3 rounded", l.status === "Approved" ? "bg-quaternary" : "bg-warning-solid")} title={`${fmtDate(l.from)} ${l.status}`} />)}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <p className="mt-3 text-xs text-tertiary">Grey: taken or approved · Yellow: waiting</p>
                    </Card>
                    <Card title="Your requests" padded>
                        <div className="divide-y divide-secondary">
                            {myLeave.map((l) => <LeaveRow key={l.id} l={l} />)}
                        </div>
                    </Card>
                    {isManager && (
                        <Card title="Waiting for you">
                            {leaves.filter((l) => l.status === "Waiting" && l.personId !== CURRENT_USER_ID).length === 0 ? <Empty>No leave requests need your decision. Request leave to add your dates.</Empty> : leaves.filter((l) => l.status === "Waiting" && l.personId !== CURRENT_USER_ID).map((l) => (
                                <div key={l.id} className="flex items-center gap-3 py-2">
                                    <PersonLine id={l.personId} sub={`${l.type} · ${fmtDate(l.from)} to ${fmtDate(l.to)} · ${l.reason ?? ""}`} />
                                    <div className="ml-auto flex gap-2"><Button size="sm" color="secondary" onClick={() => setLeaveStatus(l.id, "Declined")}>Decline request</Button><Button size="sm" onClick={() => { setLeaveStatus(l.id, "Approved"); setToast("Leave approved. It now appears in Time."); }}>Approve leave</Button></div>
                                </div>
                            ))}
                        </Card>
                    )}
                </div>
            )}

            {tab === "expenses" && (
                <div className="flex flex-col gap-6">
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <StatCard label="This month's draft" value={eur(drafts.reduce((a, x) => a + x.amount * x.rate, 0))} hint={`${drafts.length} lines`} />
                        <StatCard label="Sent" value={myExp.filter((x) => x.status === "Sent").length} />
                        <StatCard label="Approved" value={myExp.filter((x) => x.status === "Approved").length} />
                        <StatCard label="Paid" value={myExp.filter((x) => x.status === "Paid").length} tone="success" />
                    </div>
                    <Card title="By category, all your claims">
                        <DonutChart unit=" EUR" centerLabel="Total" centerValue={eur(myExp.reduce((a, x) => a + x.amount * x.rate, 0))} data={EXPENSE_CATEGORIES.map((c, i) => ({ name: c, value: Math.round(myExp.filter((x) => x.category === c).reduce((a, x) => a + x.amount * x.rate, 0)), color: ["var(--color-utility-brand-600)", "var(--color-utility-blue-500)", "var(--color-utility-orange-400)", "var(--color-utility-purple-500)", "var(--color-utility-pink-400)", "var(--color-utility-neutral-400)"][i] })).filter((d) => d.value)} />
                    </Card>
                    <Card title={`Draft for ${MONTHS[new Date().getMonth()]}`} action={<Button size="sm" isDisabled={!drafts.length} onClick={() => { setExpenseStatus(drafts.map((x) => x.id), "Sent"); setToast("Expenses sent to Finance."); }}>Send expenses</Button>}>
                        <ExpenseTable rows={myExp} />
                    </Card>
                </div>
            )}

            {tab === "finance" && isAdmin && <FinanceTab />}

            {tab === "setup" && (
                <div className="flex flex-col gap-6">
                    <Card title="Your work setup">
                        <dl className="grid grid-cols-[160px_1fr] gap-y-2 text-sm">
                            <dt className="text-tertiary">Approver</dt><dd className="text-primary">{personById(me.approverId)?.name ?? "Any admin"}</dd>
                            <dt className="text-tertiary">Backup</dt><dd className="text-primary">Neeli</dd>
                            <dt className="text-tertiary">Legal entity</dt><dd className="text-primary">SmartAvatar</dd>
                            <dt className="text-tertiary">Office</dt><dd className="text-primary">{me.office} ({me.country})</dd>
                            <dt className="text-tertiary">Contract</dt><dd className="text-primary">{me.weeklyHours} hours a week</dd>
                        </dl>
                        <p className="mt-3 text-xs text-tertiary">HR (Add people right) and admins change this.</p>
                    </Card>
                    <Card title="Leave balance" action={isManager && <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-secondary" title="Restricted: HR and admins can adjust balances"><Shield01 className="size-3.5" />Adjust with a reason</span>}>
                        <p className="text-sm text-secondary">{LEAVE_BALANCE.allowance} days a year from your contract · {left} left. Changes are kept in a ledger and never edited, only reversed.</p>
                    </Card>
                    {isAdmin && (
                        <Card title={<span className="inline-flex items-center gap-2 text-md font-semibold text-brand-secondary"><Shield01 className="size-4" />Rates and categories</span>}>
                            <p className="text-sm text-secondary">EUR rates from the ECB file by receipt date (last earlier rate within 7 days). Categories: {EXPENSE_CATEGORIES.join(", ")}.</p>
                        </Card>
                    )}
                </div>
            )}

            <LeaveModal isOpen={req} onClose={() => setReq(false)} from={params.get("from") ?? undefined} />
            <ExpenseModal isOpen={exp} onClose={() => setExp(false)} />
        </>
    );
};

const LeaveRow = ({ l }: { l: Leave }) => (
    <div className="flex items-center gap-3 py-3">
        <div><p className="text-sm font-semibold text-primary">{l.type}</p><p className="text-xs text-tertiary">{fmtDate(l.from)}{l.to !== l.from ? ` to ${fmtDate(l.to)}` : ""}{l.reason ? ` · ${l.reason}` : ""}</p></div>
        <span className="ml-auto"><StatusBadge status={l.status} /></span>
    </div>
);

const ExpenseTable = ({ rows, finance }: { rows: ReturnType<typeof useStore>["expenses"]; finance?: boolean }) => {
    const { setExpenseStatus, setToast } = useStore();
    if (!rows.length) return <Empty>No expenses to show. Add an expense with its receipt.</Empty>;
    return (
        <Table aria-label="Expenses" size="sm">
            <Table.Header>
                {finance ? <Table.Head id="person" label="Person" /> : null}
                <Table.Head id="date" label="Date" />
                <Table.Head id="desc" label="Description" isRowHeader className="w-full" />
                <Table.Head id="project" label="Project" />
                <Table.Head id="amount" label="Amount" />
                <Table.Head id="eur" label="EUR (ECB rate)" />
                <Table.Head id="status" label="Status" />
                <Table.Head id="act" />
            </Table.Header>
            <Table.Body items={rows}>
                {(x) => (
                    <Table.Row id={x.id}>
                        {finance ? <Table.Cell><PersonLine id={x.personId} sub={personById(x.personId)?.country} /></Table.Cell> : null}
                        <Table.Cell className="whitespace-nowrap">{fmtDate(x.date)}</Table.Cell>
                        <Table.Cell><p className="font-medium text-primary">{x.description}</p><p className="text-xs text-tertiary">{x.category} · {x.receipt}</p></Table.Cell>
                        <Table.Cell><ProjectTag id={x.projectId} /></Table.Cell>
                        <Table.Cell className="whitespace-nowrap">{x.amount.toFixed(2)} {x.currency}</Table.Cell>
                        <Table.Cell className="whitespace-nowrap font-semibold text-primary">{eur(x.amount * x.rate)}{x.currency !== "EUR" && <span className="block text-xs font-normal text-tertiary">rate {x.rate}</span>}</Table.Cell>
                        <Table.Cell><StatusBadge status={x.status} /></Table.Cell>
                        <Table.Cell className="text-right">
                            {finance && x.status === "Sent" && <Button size="sm" onClick={() => { setExpenseStatus([x.id], "Approved"); setToast("Expense approved."); }}>Approve expense</Button>}
                            {finance && x.status === "Approved" && <Button size="sm" color="secondary" onClick={() => { setExpenseStatus([x.id], "Paid"); setToast("Expense marked as paid."); }}>Mark as paid</Button>}
                        </Table.Cell>
                    </Table.Row>
                )}
            </Table.Body>
        </Table>
    );
};

const LeaveModal = ({ isOpen, onClose, from: initFrom }: { isOpen: boolean; onClose: () => void; from?: string }) => {
    const { addLeave, setToast, me, tasks } = useStore();
    const [type, setType] = useState<Leave["type"]>("Holiday");
    const [from, setFrom] = useState(initFrom ?? toKey(new Date()));
    const [to, setTo] = useState(initFrom ?? toKey(new Date()));
    const [reason, setReason] = useState("");
    const clash = tasks.filter((t) => t.status !== "Done" && t.responsible.includes(CURRENT_USER_ID) && t.due >= from && t.due <= to);
    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable>
            <Modal className="max-w-md">
                <Dialog aria-label="Request leave">
                    <div className="flex flex-col gap-4 p-6">
                        <h2 className="text-lg font-semibold text-primary">Request leave</h2>
                        <Select label="Type" selectedKey={type} onSelectionChange={(k) => setType(k as Leave["type"])} items={["Holiday", "Sick day", "Special leave", "Unpaid leave"].map((t) => ({ id: t, label: t }))}>{(i) => <Select.Item id={i.id} label={i.label} />}</Select>
                        <div className="grid grid-cols-2 gap-3">
                            <label className="flex flex-col gap-1.5"><span className="text-sm font-medium text-secondary">First day</span><input type="date" value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} className="rounded-lg px-3 py-2 text-sm shadow-xs ring-1 ring-primary ring-inset" /></label>
                            <label className="flex flex-col gap-1.5"><span className="text-sm font-medium text-secondary">Last day</span><input type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg px-3 py-2 text-sm shadow-xs ring-1 ring-primary ring-inset" /></label>
                        </div>
                        <VoiceField labeled><Input label="Reason" value={reason} onChange={setReason} placeholder="Only your approver sees this" /></VoiceField>
                        {type === "Sick day" ? <p className="rounded-lg bg-secondary p-3 text-sm text-tertiary">Sick days need no approval and fill your Time at once.</p> : <p className="text-sm text-tertiary">Goes to {personById(me.approverId)?.name}, then the backup.</p>}
                        {clash.length > 0 && <p className="rounded-lg bg-warning-primary p-3 text-sm text-warning-primary">Heads up: {clash.map((t) => t.title).join(", ")} is due in this period. Nothing is blocked.</p>}
                    </div>
                    <div className="flex justify-end gap-2 border-t border-secondary px-6 py-4">
                        <Button color="secondary" onClick={onClose}>Cancel request</Button>
                        <Button onClick={() => { addLeave({ type, from, to, reason: reason || undefined }); setToast(type === "Sick day" ? "Sick day recorded." : "Leave request sent."); onClose(); }}>Send request</Button>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};

const ExpenseModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
    const { addExpense, setToast } = useStore();
    const [amount, setAmount] = useState("");
    const [currency, setCurrency] = useState<"EUR" | "BDT" | "DKK">("EUR");
    const [category, setCategory] = useState("Travel");
    const [projectId, setProjectId] = useState("internal");
    const [desc, setDesc] = useState("");
    const [receipt, setReceipt] = useState<string | null>(null);
    const rate = currency === "EUR" ? 1 : currency === "BDT" ? 0.0077 : 0.134;
    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(o) => !o && onClose()} isDismissable>
            <Modal className="max-w-md">
                <Dialog aria-label="Add expense">
                    <div className="flex flex-col gap-4 p-6">
                        <h2 className="text-lg font-semibold text-primary">Add expense</h2>
                        <div className="grid grid-cols-[1fr_120px] gap-3">
                            <Input label="Amount" value={amount} onChange={setAmount} placeholder="0.00" inputMode="decimal" />
                            <Select label="Currency" selectedKey={currency} onSelectionChange={(k) => setCurrency(k as "EUR")} items={["EUR", "BDT", "DKK"].map((c) => ({ id: c, label: c }))}>{(i) => <Select.Item id={i.id} label={i.label} />}</Select>
                        </div>
                        {currency !== "EUR" && amount && <p className="text-sm text-tertiary">≈ €{(Number(amount) * rate).toFixed(2)} at the ECB rate of the receipt date</p>}
                        <VoiceField labeled><Input label="Description" value={desc} onChange={setDesc} /></VoiceField>
                        <div className="grid grid-cols-2 gap-3">
                            <Select label="Category" selectedKey={category} onSelectionChange={(k) => setCategory(String(k))} items={EXPENSE_CATEGORIES.map((c) => ({ id: c, label: c }))}>{(i) => <Select.Item id={i.id} label={i.label} />}</Select>
                            <Select label="Project" selectedKey={projectId} onSelectionChange={(k) => setProjectId(String(k))} items={PROJECTS.map((p) => ({ id: p.id, label: p.name }))}>{(i) => <Select.Item id={i.id} label={i.label} />}</Select>
                        </div>
                        <label className={cx("flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed p-4 text-sm", receipt ? "border-brand text-brand-secondary" : "border-primary text-tertiary")}>
                            <Plus className="size-5" />
                            {receipt ?? "Add the receipt (required)"}
                            <input type="file" className="hidden" onChange={(e) => setReceipt(e.target.files?.[0]?.name ?? null)} />
                        </label>
                    </div>
                    <div className="flex justify-end gap-2 border-t border-secondary px-6 py-4">
                        <Button color="secondary" onClick={onClose}>Cancel expense</Button>
                        <Button isDisabled={!amount || !receipt || !desc} onClick={() => { addExpense({ date: toKey(new Date()), amount: Number(amount), currency, rate, category, projectId, description: desc, receipt: receipt! }); setToast("Expense added to this month’s draft."); setAmount(""); setDesc(""); setReceipt(null); onClose(); }}>Add expense</Button>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};

export { Badge };

/** Finance (SRS 6.6): 1 Check approved months, 2 Pay, 3 Tax filing and exports. */
const FinanceTab = () => {
    const { expenses, setExpenseStatus, setToast, toastUndo } = useStore();
    const [step, setStep] = useState<"check" | "pay" | "tax">("check");
    const toCheck = expenses.filter((x) => x.status === "Sent");
    const toPay = expenses.filter((x) => x.status === "Approved");
    return (
        <div className="flex flex-col gap-6">
            <Segmented value={step} onChange={setStep} options={[{ id: "check", label: `1 Check (${toCheck.length})` }, { id: "pay", label: `2 Pay (${toPay.length})` }, { id: "tax", label: "3 Tax filing" }]} />
            {step === "check" && <Card title="Approved by the approver, waiting for Finance"><ExpenseTable rows={toCheck} finance /></Card>}
            {step === "pay" && (
                <Card title="Ready to pay" action={toPay.length > 0 && <Button size="sm" onClick={() => { toastUndo(`${toPay.length} lines marked paid today`); setExpenseStatus(toPay.map((x) => x.id), "Paid"); }}>Mark all paid today</Button>}>
                    <ExpenseTable rows={toPay} finance />
                </Card>
            )}
            {step === "tax" && (
                <Card title="Exports">
                    <div className="flex flex-wrap gap-2">
                        {["CSV by year", "CSV by quarter", "CSV by office", "ZIP with receipts and approval history", "Accountant export"].map((x) => (
                            <Button key={x} size="sm" color="secondary" onClick={() => setToast(`${x} exported`)}>{x}</Button>
                        ))}
                    </div>
                </Card>
            )}
        </div>
    );
};
