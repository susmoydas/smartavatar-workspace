import { Card, PageHeader, PersonAvatar, ProjectTag } from "@/components/app/ui";
import { fmtDate } from "@/data/dates";
import { ACTIVITY, personById } from "@/data/mock";

export const ActivityPage = () => (
    <>
        <PageHeader title="Activity" subtitle="What changed across the projects you can open." />
        <Card>
            <ol className="flex flex-col divide-y divide-secondary">
                {ACTIVITY.map((a, i) => (
                    <li key={i} className="flex items-center gap-3 py-3">
                        <PersonAvatar id={a.by} />
                        <p className="text-sm text-secondary"><b className="text-primary">{personById(a.by)?.name}</b> {a.text}</p>
                        <span className="ml-auto flex items-center gap-3"><ProjectTag id={a.projectId} /><span className="text-xs text-tertiary">{fmtDate(a.at)}</span></span>
                    </li>
                ))}
            </ol>
        </Card>
    </>
);
