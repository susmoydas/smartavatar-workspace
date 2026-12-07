// Settings (PRD section 22) and Support (SUP-1).
import { useState } from "react";
import { Mail01, Shield01 } from "@/icons";
import { Button } from "@/components/base/buttons/button";
import { Select } from "@/components/base/select/select";
import { Toggle } from "@/components/base/toggle/toggle";
import { Table, TableCard } from "@/components/application/table/table";
import { AdminMark, Card, PageHeader, Segmented } from "@/components/app/ui";
import { useTheme } from "@/providers/theme-provider";
import { useStore } from "@/store/app-store";

const EVENTS: [string, boolean, boolean, boolean][] = [
    ["Task assigned to me", true, true, false],
    ["Mentioned in a comment", true, true, true],
    ["Decision or approval needed", true, true, true],
    ["Handover request", true, true, false],
    ["Task due tomorrow", true, false, false],
    ["Task late", true, true, false],
    ["Check my day (end of day)", true, false, false],
    ["Leave or expense decided", true, true, false],
];

export const SettingsPage = () => {
    const { settings, setSettings, isAdmin, setToast, reset } = useStore();
    const { theme, setTheme } = useTheme();
    const [tab, setTab] = useState<"personal" | "notifications" | "connections" | "security" | "admin">("personal");
    const [prefs, setPrefs] = useState(EVENTS.map((e) => [e[1], e[2], e[3]]));
    const times = ["15:00", "15:30", "16:00", "16:30"];
    return (
        <>
            <PageHeader title="Settings" />
            <div className="mb-6"><Segmented value={tab} onChange={setTab} options={[{ id: "personal", label: "Personal" }, { id: "notifications", label: "Notifications" }, { id: "connections", label: "Connections" }, { id: "security", label: "Security and privacy" }, ...(isAdmin ? [{ id: "admin" as const, label: <span className="inline-flex items-center gap-1.5 text-brand-secondary" title="Restricted: admins">Admin<Shield01 className="size-3.5" /></span> }] : [])]} /></div>
            {tab === "personal" && (
                <div className="grid gap-6 lg:grid-cols-2">
                    <Card title="Time">
                        <div className="flex flex-col gap-4">
                            <Select label="End-of-day check" hint="You can move it earlier than 16:30, not later." selectedKey={settings.reminderTime} onSelectionChange={(k) => setSettings({ reminderTime: String(k) })} items={times.map((t) => ({ id: t, label: t }))}>
                                {(i) => <Select.Item id={i.id} label={i.label} />}
                            </Select>
                            <Toggle label="Weekly digest on Monday 09:00" isSelected={settings.weeklyDigest} onChange={(v) => setSettings({ weeklyDigest: v })} />
                        </div>
                    </Card>
                    <Card title="Look">
                        <Select label="Theme" selectedKey={theme} onSelectionChange={(k) => { setTheme(k as "light"); setSettings({ theme: k as "light" }); }} items={[{ id: "light", label: "Light" }, { id: "dark", label: "Dark" }, { id: "system", label: "Match system" }]}>
                            {(i) => <Select.Item id={i.id} label={i.label} />}
                        </Select>
                        <div className="mt-4 flex gap-2"><Button color="secondary" onClick={() => setToast("The tour starts on Today.")}>Replay the tour</Button><Button color="secondary" onClick={reset}>Reset demo data</Button></div>
                    </Card>
                </div>
            )}
            {tab === "notifications" && (
                <TableCard.Root>
                    <TableCard.Header title="Notifications" description="Pick where each event reaches you. Month reminders cannot be switched off." />
                    <Table aria-label="Notification channels">
                        <Table.Header>
                            <Table.Head id="event" label="Event" isRowHeader className="w-full" />
                            <Table.Head id="app" label="In app" />
                            <Table.Head id="email" label="Email" />
                            <Table.Head id="teams" label="Teams" />
                        </Table.Header>
                        <Table.Body items={EVENTS.map((e, i) => ({ id: e[0], i }))}>
                            {(row) => (
                                <Table.Row id={row.id}>
                                    <Table.Cell className="font-medium text-primary">{row.id}</Table.Cell>
                                    {[0, 1, 2].map((c) => (
                                        <Table.Cell key={c}><Toggle aria-label={`${row.id} channel ${c}`} isSelected={prefs[row.i][c]} onChange={(v) => setPrefs(prefs.map((r, ri) => (ri === row.i ? r.map((x, ci) => (ci === c ? v : x)) : r)))} /></Table.Cell>
                                    ))}
                                </Table.Row>
                            )}
                        </Table.Body>
                    </Table>
                </TableCard.Root>
            )}
            {tab === "connections" && (
                <Card title="Your connections">
                    <ul className="divide-y divide-secondary text-sm">
                        {[["Microsoft 365 (company)", "Set up by admins", true], ["Outlook calendar", "Two-way sync", true], ["Teams", "Meetings and notifications", true], ["Google Drive", "Link files", false]].map(([n, d, on]) => (
                            <li key={n as string} className="flex items-center gap-3 py-3"><span className={`size-2.5 rounded-full ${on ? "bg-success-solid" : "bg-quaternary"}`} /><span className="font-medium text-primary">{n}</span><span className="text-tertiary">{d}</span><span className="ml-auto">{on ? <span className="text-xs text-tertiary">Connected</span> : <Button size="sm" color="secondary" onClick={() => setToast("Google Drive is not connected in this preview.")}>Connect Google Drive</Button>}</span></li>
                        ))}
                    </ul>
                    <p className="mt-3 text-xs text-tertiary">A demo or expired connection is never shown as connected.</p>
                </Card>
            )}
            {tab === "security" && (
                <div className="grid gap-6 lg:grid-cols-2">
                    <Card title="Sign-in"><p className="text-sm text-secondary">Two-step sign-in with Microsoft Authenticator is always on. Active session: this browser.</p></Card>
                    <Card title="Your data"><p className="text-sm text-secondary">Download all your data (hours, leave, expenses) or ask for deletion. Legal records are kept until retention ends.</p><div className="mt-3 flex gap-2"><Button size="sm" color="secondary" onClick={() => setToast("Your data download (JSON and CSV) is ready")}>Download my data</Button><Button size="sm" color="secondary" onClick={() => setToast("Deletion request sent to the admins")}>Request deletion</Button></div></Card>
                </div>
            )}
            {tab === "admin" && isAdmin && (
                <div className="grid gap-6 lg:grid-cols-2">
                    <Card title={<span className="flex items-center gap-2 text-md font-semibold text-primary"><Shield01 className="size-4 text-fg-brand-secondary" />Workspace <AdminMark /></span>}>
                        <div className="flex flex-col gap-4">
                            <Select label="Organisation" defaultSelectedKey="teams" items={[{ id: "none", label: "No teams" }, { id: "teams", label: "Teams" }, { id: "dept", label: "Teams and departments" }]}>{(i) => <Select.Item id={i.id} label={i.label} />}</Select>
                            <Select label="Person-month" defaultSelectedKey="143.3" items={[{ id: "143.3", label: "143.3 hours (EU standard)" }, { id: "140", label: "140 hours (grant override)" }]}>{(i) => <Select.Item id={i.id} label={i.label} />}</Select>
                        </div>
                    </Card>
                    <Card title="Connections">
                        <div className="flex flex-col gap-3 text-sm">
                            {["Microsoft sign-in (Entra)", "Outlook mail and calendar", "Teams", "SharePoint and OneDrive", "Google Drive"].map((c, i) => (
                                <div key={c} className="flex items-center"><span className="text-secondary">{c}</span><span className={`ml-auto size-2.5 rounded-full ${i < 4 ? "bg-success-solid" : "bg-quaternary"}`} /></div>
                            ))}
                        </div>
                    </Card>
                </div>
            )}
        </>
    );
};

export const SupportPage = () => (
    <>
        <PageHeader title="Support" subtitle="The Bangladesh team handles support requests." />
        <div className="grid gap-6 md:grid-cols-2">
            <Card title="Contact"><p className="text-sm text-secondary">Write to Info@SmartAvatar.nl. Add the error reference (SA-YYMMDD-XXXX) if you have one.</p><Button className="mt-4" color="secondary" iconLeading={Mail01} href="mailto:Info@SmartAvatar.nl">Email support</Button></Card>
            <Card title="Service status"><p className="flex items-center gap-2 text-sm text-secondary"><span className="size-2.5 rounded-full bg-success-solid" /> All systems working</p></Card>
        </div>
    </>
);
