import { useEffect, useState } from "react";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Button } from "@/components/base/buttons/button";
import { Select } from "@/components/base/select/select";
import { PersonAvatar } from "@/components/app/ui";
import { CURRENT_USER_ID, INTERNAL_ID, PEOPLE, PROJECTS, type Meeting, personById } from "@/data/mock";
import { useStore } from "@/store/app-store";

type Props = {
    isOpen: boolean;
    onClose: () => void;
    date: string;
    taskId?: string;
};

const MEETING_TYPES: { id: Meeting["where"]; label: string }[] = [
    { id: "SmartAvatar", label: "SmartAvatar only" },
    { id: "Outlook", label: "Outlook event" },
    { id: "Teams", label: "Outlook with a Teams link" },
];

export const MeetingModal = ({ isOpen, onClose, date: initialDate, taskId }: Props) => {
    const { tasks, addMeeting, setToast } = useStore();
    const task = tasks.find((item) => item.id === taskId);
    const [title, setTitle] = useState("");
    const [date, setDate] = useState(initialDate);
    const [start, setStart] = useState("10:00");
    const [minutes, setMinutes] = useState("30");
    const [projectId, setProjectId] = useState(INTERNAL_ID);
    const [attendees, setAttendees] = useState<string[]>([CURRENT_USER_ID]);
    const [where, setWhere] = useState<Meeting["where"]>("SmartAvatar");

    useEffect(() => {
        if (!isOpen) return;
        const selectedTask = tasks.find((item) => item.id === taskId);
        setTitle(selectedTask?.title ?? "");
        setDate(initialDate);
        setStart("10:00");
        setMinutes("30");
        setProjectId(selectedTask?.projectId ?? INTERNAL_ID);
        setAttendees(selectedTask?.responsible.length ? [...new Set([...selectedTask.responsible, CURRENT_USER_ID])] : [CURRENT_USER_ID]);
        setWhere("SmartAvatar");
    }, [isOpen, initialDate, taskId, tasks]);

    const toggleAttendee = (id: string) => {
        setAttendees((selected) => selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
    };

    const createMeeting = () => {
        const meeting = addMeeting({
            title: title.trim(),
            date,
            start,
            minutes: Number(minutes),
            projectId,
            attendees,
            where,
        });
        if (where === "Teams") {
            const url = `https://teams.microsoft.com/l/meeting/new?subject=${encodeURIComponent(meeting.title)}`;
            window.open(url, "_blank", "noopener,noreferrer");
            setToast("Meeting added. Finish setting it up in Teams.");
        } else {
            setToast(where === "Outlook" ? "Outlook event added to your calendar." : "Meeting added to your calendar.");
        }
        onClose();
    };

    return (
        <ModalOverlay isOpen={isOpen} onOpenChange={(open) => !open && onClose()} isDismissable>
            <Modal className="max-w-lg">
                <Dialog aria-label="New meeting">
                    <div className="flex flex-col gap-4 p-6">
                        <div>
                            <h2 className="text-lg font-semibold text-primary">New meeting</h2>
                            {task && <p className="mt-1 text-sm text-tertiary">For {task.title}</p>}
                        </div>
                        <label className="flex flex-col gap-1.5">
                            <span className="text-sm font-medium text-secondary">Subject</span>
                            <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} className="rounded-lg px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset focus:ring-2 focus:ring-brand" />
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <label className="flex flex-col gap-1.5">
                                <span className="text-sm font-medium text-secondary">Date</span>
                                <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="rounded-lg px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset" />
                            </label>
                            <label className="flex flex-col gap-1.5">
                                <span className="text-sm font-medium text-secondary">Start time</span>
                                <input type="time" value={start} onChange={(event) => setStart(event.target.value)} className="rounded-lg px-3 py-2 text-sm text-primary shadow-xs ring-1 ring-primary outline-none ring-inset" />
                            </label>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <Select label="Project" selectedKey={projectId} onSelectionChange={(key) => setProjectId(String(key))} items={PROJECTS.map((project) => ({ id: project.id, label: project.name }))}>
                                {(item) => <Select.Item id={item.id} label={item.label} />}
                            </Select>
                            <Select label="Length" selectedKey={minutes} onSelectionChange={(key) => setMinutes(String(key))} items={[30, 60, 90, 120].map((value) => ({ id: String(value), label: `${value} minutes` }))}>
                                {(item) => <Select.Item id={item.id} label={item.label} />}
                            </Select>
                        </div>
                        <fieldset className="flex flex-col gap-2">
                            <legend className="mb-1 text-sm font-medium text-secondary">Attendees</legend>
                            <div className="grid grid-cols-2 gap-2">
                                {PEOPLE.map((person) => (
                                    <label key={person.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-secondary hover:bg-primary_hover">
                                        <input type="checkbox" checked={attendees.includes(person.id)} onChange={() => toggleAttendee(person.id)} className="size-4 accent-[var(--color-bg-brand-solid)]" />
                                        <PersonAvatar id={person.id} size="xs" />
                                        <span>{person.id === CURRENT_USER_ID ? "You" : personById(person.id)?.name}</span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                        <Select label="Meeting type" selectedKey={where} onSelectionChange={(key) => setWhere(key as Meeting["where"])} items={MEETING_TYPES}>
                            {(item) => <Select.Item id={item.id} label={item.label} />}
                        </Select>
                    </div>
                    <div className="flex justify-end gap-2 border-t border-secondary px-6 py-4">
                        <Button color="secondary" onClick={onClose}>Cancel meeting</Button>
                        <Button isDisabled={!title.trim() || !date || !attendees.length} onClick={createMeeting}>Create meeting</Button>
                    </div>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};
