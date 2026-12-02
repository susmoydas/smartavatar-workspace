// Time (SRS 6.5): tabs Week, Month, Workload, Report. Log hours is always visible.
// Workload and Report carry the admin cue for people who see everyone.
import { useState } from "react";
import { Shield01 } from "@untitledui/icons";
import { useSearchParams } from "react-router";
import { Card, PageHeader, Segmented } from "@/components/app/ui";
import { fmtMin } from "@/data/dates";
import { CURRENT_USER_ID, projectById } from "@/data/mock";
import { useStore } from "@/store/app-store";
import { TimeMonth } from "./time-month";
import { TimeBreakdown, TimeTeam, TimeWorkload } from "./time-team";
import { PROJECT_SHARES } from "./time-utils";
import { TimeWeek } from "./time-week";

type Tab = "week" | "month" | "workload" | "report";

const Cue = ({ label }: { label: string }) => (
    <span className="inline-flex items-center gap-1.5 text-brand-secondary" title="Restricted: admins, project managers, project owners and people who may see others' hours">
        {label} <Shield01 className="size-3.5" />
    </span>
);

const MyReport = () => {
    const { entries, todayKey } = useStore();
    const month = entries.filter((e) => e.personId === CURRENT_USER_ID && e.date.startsWith(todayKey.slice(0, 7)));
    const total = month.reduce((a, e) => a + e.minutes, 0);
    return (
        <Card title="Where your time went this month" action={<span className="font-semibold text-primary">{fmtMin(total)}</span>}>
            <div className="flex flex-col gap-3">
                {PROJECT_SHARES(month).map(([pid, min]) => (
                    <div key={pid} className="flex items-center gap-3 text-sm">
                        <span className="w-48 truncate text-secondary">{projectById(pid)?.name}</span>
                        <div className="h-2.5 flex-1 rounded-full bg-secondary"><div className="h-2.5 rounded-full" style={{ width: `${(min / Math.max(1, total)) * 100}%`, background: projectById(pid)?.color }} /></div>
                        <span className="w-16 text-right font-semibold text-primary">{fmtMin(min)}</span>
                    </div>
                ))}
            </div>
        </Card>
    );
};

export const TimePage = () => {
    const { isManager } = useStore();
    const [params, setParams] = useSearchParams();
    const [sub, setSub] = useState<"team" | "byproject">("team");
    const tab = (params.get("tab") as Tab) || "week";
    const current: Tab = ["week", "month", "workload", "report"].includes(tab) ? tab : "week";
    return (
        <>
            <PageHeader title="Time" subtitle="Log hours per day and project in 30-minute steps. Confirm your month at the end." />
            <div className="mb-8 overflow-x-auto">
                <Segmented
                    value={current}
                    onChange={(v) => setParams({ tab: v })}
                    options={[
                        { id: "week", label: "Week" },
                        { id: "month", label: "Month" },
                        { id: "workload", label: isManager ? <Cue label="Workload" /> : "Workload" },
                        { id: "report", label: isManager ? <Cue label="Report" /> : "Report" },
                    ]}
                />
            </div>
            {current === "week" && <TimeWeek />}
            {current === "month" && <TimeMonth />}
            {current === "workload" && <TimeWorkload />}
            {current === "report" &&
                (isManager ? (
                    <div className="flex flex-col gap-6">
                        <Segmented size="sm" value={sub} onChange={setSub} options={[{ id: "team", label: "Team time" }, { id: "byproject", label: "Hours by project" }]} />
                        {sub === "team" ? <TimeTeam /> : <TimeBreakdown />}
                    </div>
                ) : (
                    <MyReport />
                ))}
        </>
    );
};
