// Voice typing for note fields: tap the mic, speak, and the words are typed into the field.
// Uses the browser's own speech recognition (Chrome, Edge, Safari). Language can be English or Bangla.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Microphone01, StopSquare } from "@/icons";
import { cx } from "@/utils/cx";

type Field = HTMLInputElement | HTMLTextAreaElement;
type Rec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const SR = (): (new () => Rec) | undefined => (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition;
const LANG_KEY = "smartavatar-voice-lang";

/** Types text into a React-controlled or plain field the same way a keyboard would. */
const typeInto = (el: Field, text: string) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const cur = el.value;
    const next = (cur && !/\s$/.test(cur) ? cur + " " : cur) + text.trim();
    const max = el.maxLength > 0 ? el.maxLength : Infinity;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, next.slice(0, max));
    el.dispatchEvent(new Event("input", { bubbles: true }));
};

/** Wrap any note input or textarea. Adds a small mic and language switch at the right edge. */
export const VoiceField = ({ children, className, labeled }: { children: ReactNode; className?: string; labeled?: boolean }) => {
    const box = useRef<HTMLDivElement>(null);
    const rec = useRef<Rec | null>(null);
    const [on, setOn] = useState(false);
    const [lang, setLang] = useState<string>(() => localStorage.getItem(LANG_KEY) ?? "en-US");
    const [msg, setMsg] = useState<string | null>(null);
    useEffect(() => () => rec.current?.stop(), []);

    const field = () => box.current?.querySelector<Field>("textarea, input:not([type=hidden])") ?? null;
    const start = () => {
        const Ctor = SR();
        if (!Ctor) { setMsg("Voice typing works in Chrome, Edge or Safari."); return; }
        const el = field();
        if (!el || el.readOnly || el.disabled) return;
        const r = new Ctor();
        r.lang = lang; r.continuous = true; r.interimResults = false;
        r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) typeInto(el, e.results[i][0].transcript); };
        r.onerror = (e) => setMsg(e.error === "not-allowed" ? "Allow the microphone in your browser to use voice." : "Could not hear you. Try again.");
        r.onend = () => { setOn(false); el.focus(); };
        rec.current = r; setMsg(null); setOn(true); r.start();
    };
    const stop = () => rec.current?.stop();
    const flip = () => { const n = lang === "en-US" ? "bn-BD" : "en-US"; setLang(n); localStorage.setItem(LANG_KEY, n); };

    return (
        <div className={cx("relative", className)}>
            <div ref={box} className="[&_input]:pr-24 [&_textarea]:pr-24">{children}</div>
            <div className={cx("absolute right-1.5 flex", labeled ? "top-[31px]" : "top-1.5")}><div className="flex items-center gap-1">
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={flip} title="Voice language" className="rounded-md px-1.5 py-1 text-xs font-semibold text-tertiary hover:bg-primary_hover">{lang === "en-US" ? "EN" : "বাং"}</button>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={on ? stop : start} aria-label={on ? "Stop voice typing" : "Speak instead of typing"} title={on ? "Stop" : "Speak instead of typing"} className={cx("flex size-7 items-center justify-center rounded-md", on ? "animate-pulse bg-error-solid text-white" : "text-fg-quaternary hover:bg-primary_hover hover:text-fg-brand-primary")}>
                    {on ? <StopSquare className="size-4" /> : <Microphone01 className="size-4" />}
                </button>
            </div></div>
            {on && <p className="mt-1 text-xs font-medium text-error-primary">Listening… speak now, tap the red button to stop.</p>}
            {msg && !on && <p className="mt-1 text-xs text-tertiary">{msg}</p>}
        </div>
    );
};
