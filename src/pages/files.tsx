// Files (PRD section 17): stored in SharePoint, one folder per project, searchable.
import { useState } from "react";
import { File04, Folder, SearchLg, Upload01 } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { Card, PageHeader, ProjectTag } from "@/components/app/ui";
import { fmtDate } from "@/data/dates";
import { FILES, PROJECTS, personById } from "@/data/mock";
import { useStore } from "@/store/app-store";

export const FilesPage = () => {
    const { setToast } = useStore();
    const [q, setQ] = useState("");
    const list = FILES.filter((f) => f.name.toLowerCase().includes(q.toLowerCase()));
    return (
        <>
            <PageHeader title="Files" subtitle="Every file sits in its project's SharePoint folder. Uploading a file with the same name makes a new version." actions={<Button iconLeading={Upload01} onClick={() => setToast("Upload to SharePoint")}>Upload</Button>} />
            <label className="mb-5 flex max-w-md items-center gap-2 rounded-lg bg-primary px-3 py-2 shadow-xs ring-1 ring-primary ring-inset">
                <SearchLg className="size-4 text-fg-quaternary" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search file names and contents" className="w-full bg-transparent text-sm outline-none" />
            </label>
            <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
                <Card title="Project folders">
                    <div className="flex flex-col gap-1">
                        {PROJECTS.filter((p) => p.id !== "internal").map((p) => (
                            <div key={p.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-secondary"><Folder className="size-4" style={{ color: p.color }} />{p.name}<span className="ml-auto text-xs text-tertiary">{FILES.filter((f) => f.projectId === p.id).length}</span></div>
                        ))}
                    </div>
                </Card>
                <Card padded={false} className="overflow-hidden">
                    <table className="w-full text-sm">
                        <thead className="bg-secondary text-left text-xs font-semibold text-tertiary"><tr><th className="px-5 py-3">Name</th><th className="px-4 py-3">Project</th><th className="px-4 py-3">Version</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3">Size</th></tr></thead>
                        <tbody>
                            {list.map((f) => (
                                <tr key={f.id} className="border-t border-secondary">
                                    <td className="px-5 py-3"><span className="flex items-center gap-2 font-semibold text-primary"><File04 className="size-4 text-fg-quaternary" />{f.name}</span><span className="text-xs text-tertiary">{f.folder}</span></td>
                                    <td className="px-4 py-3"><ProjectTag id={f.projectId} /></td>
                                    <td className="px-4 py-3 text-secondary">v{f.version}</td>
                                    <td className="px-4 py-3 text-secondary">{fmtDate(f.at)} · {personById(f.by)?.name}</td>
                                    <td className="px-4 py-3 text-tertiary">{f.size}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
            </div>
        </>
    );
};
