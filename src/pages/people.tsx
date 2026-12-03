// People and roles (PRD section 16). Others see name, role, team, local time and projects; hours stay hidden.
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Table, TableCard } from "@/components/application/table/table";
import { Shield01 } from "@untitledui/icons";
import { Card, PageHeader, PersonAvatar, PersonLine, ProjectTag, Segmented } from "@/components/app/ui";
import { fmtDate, fmtMin } from "@/data/dates";
import { CURRENT_USER_ID, PEOPLE, PROJECTS, ROLE_LABEL, personById } from "@/data/mock";
import { useStore } from "@/store/app-store";

export const PeoplePage = () => {
    const [params, setParams] = useSearchParams();
    const [group, setGroup] = useState<"all" | "Europe" | "Bangladesh">("all");
    const { isAdmin, isManager, setToast } = useStore();
    const [ptab, setPtab] = useState<"people" | "access" | "teams">("people");
    const open = personById(params.get("open") ?? undefined);
    return (
        <>
            <PageHeader title="People and roles" subtitle="About 20 people in the Netherlands, Bangladesh and Denmark, one shared day on Amsterdam time." actions={<Segmented value={group} onChange={setGroup} options={[{ id: "all", label: "Everyone" }, { id: "Europe", label: "Europe" }, { id: "Bangladesh", label: "Bangladesh" }]} />} />
            <div className="mb-6"><Segmented value={ptab} onChange={setPtab} options={[{ id: "people", label: "People" }, ...(isAdmin ? [{ id: "access" as const, label: <span className="inline-flex items-center gap-1.5 text-brand-secondary" title="Restricted: admins">Access and audit<Shield01 className="size-3.5" /></span> }] : []), { id: "teams", label: "Teams" }]} /></div>
            {ptab === "access" && isAdmin && <AccessTab />}
            {ptab === "teams" && (
                <div className="grid gap-4 md:grid-cols-3">
                    {[...new Set(PEOPLE.map((p) => p.team))].map((t) => (
                        <Card key={t} title={t} action={isManager && <Button size="sm" color="secondary" onClick={() => setToast(`Update sent to ${t}`)}>Send update</Button>}>
                            <div className="flex -space-x-1.5">{PEOPLE.filter((p) => p.team === t).map((p) => <div key={p.id} className="rounded-full ring-2 ring-bg-primary"><PersonAvatar person={p} size="sm" /></div>)}</div>
                            <p className="mt-3 text-sm text-tertiary">{PEOPLE.filter((p) => p.team === t).length} people · teams never control access</p>
                        </Card>
                    ))}
                </div>
            )}
            {ptab === "people" && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {PEOPLE.filter((p) => group === "all" || p.office === group).map((p) => (
                    <button key={p.id} type="button" onClick={() => setParams({ open: p.id })} className="flex items-center gap-4 rounded-xl bg-primary p-5 text-left shadow-xs ring-1 ring-secondary ring-inset hover:ring-primary">
                        <PersonAvatar person={p} size="lg" />
                        <div className="min-w-0">
                            <p className="font-semibold text-primary">{p.name}{p.id === CURRENT_USER_ID && " (you)"}</p>
                            <p className="text-sm text-tertiary">{p.jobTitle} · {p.team}</p>
                            <div className="mt-2 flex flex-wrap gap-1">
                                <Badge size="sm" color={p.role === "admin" ? "brand" : "gray"}>{ROLE_LABEL[p.role]}</Badge>
                                <Badge size="sm" color="gray">{p.country}</Badge>
                            </div>
                        </div>
                    </button>
                ))}
            </div>}
            {open && <PersonModal id={open.id} onClose={() => setParams({})} />}
        </>
    );
};

const PersonModal = ({ id, onClose }: { id: string; onClose: () => void }) => {
    const { tasks, entries, role, todayKey } = useStore();
    const p = personById(id)!;
    const [tab, setTab] = useState<"overview" | "raci" | "admin">("overview");
    const canSeeHours = role !== "member" || id === CURRENT_USER_ID;
    const projects = PROJECTS.filter((pr) => pr.members.includes(id) && pr.id !== "internal");
    const held = tasks.filter((t) => t.status !== "Done" && (t.responsible.includes(id) || t.accountable === id));
    const monthMin = entries.filter((e) => e.personId === id && e.date.startsWith(todayKey.slice(0, 7))).reduce((a, e) => a + e.minutes, 0);
    const local = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: p.country === "Bangladesh" ? "Asia/Dhaka" : "Europe/Amsterdam" });
    return (
        <ModalOverlay isOpen onOpenChange={(o) => !o && onClose()} isDismissable>
            <Modal className="max-w-2xl">
                <Dialog aria-label={p.name}>
                    <div className="p-6">
                        <div className="flex items-center gap-4">
                            <PersonAvatar person={p} size="lg" />
                            <div>
                                <h2 className="text-xl font-semibold text-primary">{p.name}</h2>
                                <p className="text-sm text-tertiary">{p.jobTitle} · {p.team} · {p.country} · local time {local}</p>
                            </div>
                        </div>
                        <div className="mt-5"><Segmented size="sm" value={tab} onChange={setTab} options={[{ id: "overview", label: "Overview" }, { id: "raci", label: "Work and RACI" }, ...(canSeeHours ? [{ id: "admin" as const, label: "Admin view" }] : [])]} /></div>
                        <div className="mt-5">
                            {tab === "overview" && (
                                <div className="flex flex-col gap-4">
                                    <p className="text-sm text-secondary">{p.about ?? "No description yet."}</p>
                                    <div><p className="mb-2 text-sm font-semibold text-primary">Projects</p><div className="flex flex-wrap gap-2">{projects.map((pr) => <ProjectTag key={pr.id} id={pr.id} />)}</div></div>
                                    <p className="text-sm text-tertiary">Working hours {p.weeklyHours}h a week · Approver {personById(p.approverId)?.name ?? "any admin"}</p>
                                </div>
                            )}
                            {tab === "raci" && (
                                <div className="flex flex-col gap-2">
                                    {held.map((t) => (
                                        <div key={t.id} className="flex items-center gap-3 rounded-lg bg-secondary p-3">
                                            <Badge size="sm" color={t.accountable === id ? "brand" : "gray"}>{t.accountable === id ? "A" : "R"}</Badge>
                                            <span className="text-sm font-medium text-primary">{t.title}</span>
                                            <span className="ml-auto text-xs text-tertiary">due {fmtDate(t.due)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {tab === "admin" && canSeeHours && (
                                <Card>
                                    <p className="text-sm text-tertiary">Hours this month</p>
                                    <p className="text-display-xs font-semibold text-primary">{fmtMin(monthMin)}</p>
                                    <p className="mt-2 text-sm text-tertiary">Late work: {held.filter((t) => t.due < todayKey).length} task(s)</p>
                                </Card>
                            )}
                        </div>
                    </div>
                    <div className="flex justify-end border-t border-secondary px-6 py-4"><Button color="secondary" onClick={onClose}>Close</Button></div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};

/** Access and audit (SRS 8.3): organisation roles with consequences and a reason, custom roles, audit timeline. */
const AccessTab = () => {
    const { setToast, todayKey } = useStore();
    const [audit, setAudit] = useState<{ at: string; text: string }[]>([
        { at: todayKey, text: "Neeli changed Rafi Hasan from Member to Project manager. Reason: runs VITEIA day to day" },
        { at: todayKey, text: "Mahbubul gave Tania Akter the Finance right through the custom role “Finance helper”" },
    ]);
    const [who, setWho] = useState<string | null>(null);
    const [reason, setReason] = useState("");
    return (
        <div className="flex flex-col gap-6">
            <TableCard.Root>
                <TableCard.Header title="Organisation roles" badge={`${PEOPLE.length}`} description="Changing a role shows what changes first and needs a reason." />
                <Table aria-label="Organisation roles">
                    <Table.Header>
                        <Table.Head id="person" label="Person" isRowHeader className="w-full" />
                        <Table.Head id="role" label="Role" />
                        <Table.Head id="act" />
                    </Table.Header>
                    <Table.Body items={PEOPLE}>
                        {(p) => (
                            <Table.Row id={p.id}>
                                <Table.Cell><PersonLine id={p.id} sub={`${p.jobTitle} · ${p.country}`} /></Table.Cell>
                                <Table.Cell><Badge size="sm" color={p.role === "admin" ? "brand" : "gray"}>{ROLE_LABEL[p.role]}</Badge></Table.Cell>
                                <Table.Cell className="text-right"><Button size="sm" color="link-color" onClick={() => { setWho(p.id); setReason(""); }}>Change</Button></Table.Cell>
                            </Table.Row>
                        )}
                    </Table.Body>
                </Table>
            </TableCard.Root>
            {who && (
                <Card title={`Make ${personById(who)?.name} an Administrator?`}>
                    <ul className="mb-3 list-disc pl-5 text-sm text-secondary"><li>Gains company settings</li><li>Gains adding people</li><li>Keeps project roles</li></ul>
                    <Input label="Reason (required)" value={reason} onChange={setReason} />
                    <div className="mt-3 flex gap-2">
                        <Button color="secondary" onClick={() => setWho(null)}>Cancel</Button>
                        <Button isDisabled={!reason} onClick={() => { setAudit([{ at: todayKey, text: `You changed ${personById(who)?.name} to Administrator. Reason: ${reason}` }, ...audit]); setToast("Role changed and added to the audit timeline"); setWho(null); }}>Save change</Button>
                    </div>
                </Card>
            )}
            <Card title="Custom roles" action={<span className="text-xs text-tertiary">Up to 30</span>}>
                <ul className="text-sm text-secondary"><li><b className="text-primary">Finance helper</b> · Finance · held by Tania Akter</li></ul>
            </Card>
            <Card title="Audit timeline" action={<span className="text-xs text-tertiary">Kept 2 years · admins only</span>}>
                <ol className="divide-y divide-secondary text-sm">
                    {audit.map((a, i) => <li key={i} className="py-2.5 text-secondary">{a.text}</li>)}
                </ol>
            </Card>
        </div>
    );
};
