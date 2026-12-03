// Files (PRD section 17): stored in SharePoint, one folder per project, searchable.
import { useState } from "react";
import { Folder, SearchLg, Upload01 } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { Badge } from "@/components/base/badges/badges";
import { Table, TableCard } from "@/components/application/table/table";
import { FileIcon } from "@untitledui/file-icons";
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
            <div className="grid gap-6 xl:grid-cols-[220px_minmax(0,1fr)]">
                <Card title="Project folders">
                    <div className="flex flex-col gap-1">
                        {PROJECTS.filter((p) => p.id !== "internal").map((p) => (
                            <div key={p.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-secondary"><Folder className="size-4" style={{ color: p.color }} />{p.name}<span className="ml-auto text-xs text-tertiary">{FILES.filter((f) => f.projectId === p.id).length}</span></div>
                        ))}
                    </div>
                </Card>
                <TableCard.Root>
                    <TableCard.Header title="All files" badge={`${list.length}`} description="Stored in SharePoint. Same name again = new version." />
                    <Table aria-label="Files">
                        <Table.Header>
                            <Table.Head id="name" label="Name" isRowHeader className="w-full" />
                            <Table.Head id="project" label="Project" />
                            <Table.Head id="version" label="Version" />
                            <Table.Head id="updated" label="Updated" />
                            <Table.Head id="size" label="Size" />
                        </Table.Header>
                        <Table.Body items={list}>
                            {(f) => (
                                <Table.Row id={f.id}>
                                    <Table.Cell><span className="flex items-center gap-3"><FileIcon type={f.name.split(".").pop() ?? "pdf"} variant="default" className="size-9 shrink-0" /><span><span className="block font-semibold text-primary">{f.name}</span><span className="text-xs text-tertiary">{f.folder}</span></span></span></Table.Cell>
                                    <Table.Cell><ProjectTag id={f.projectId} /></Table.Cell>
                                    <Table.Cell><Badge size="sm" type="modern" color="gray">v{f.version}</Badge></Table.Cell>
                                    <Table.Cell><span className="block whitespace-nowrap">{fmtDate(f.at)}</span><span className="text-xs text-tertiary">{personById(f.by)?.name}</span></Table.Cell>
                                    <Table.Cell className="whitespace-nowrap">{f.size}</Table.Cell>
                                </Table.Row>
                            )}
                        </Table.Body>
                    </Table>
                </TableCard.Root>
            </div>
        </>
    );
};
