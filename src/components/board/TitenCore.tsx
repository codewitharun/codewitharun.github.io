"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp } from "lucide-react";
import TitenFace from "./TitenFace";
import type { FaceEvent } from "./faceRenderer";
import type { TitenMood, TitenStep } from "./useTiten";

const LABEL: Record<TitenMood, string> = {
  offline: "offline", sleep: "asleep", idle: "ready", listen: "listening", think: "thinking", talk: "speaking", alert: "heads up",
};
const SUGGEST = ["Check pipelines", "Brief me", "How is FitPrep doing?"];

type Props = {
  mood: TitenMood;
  configured: boolean;
  heard: string;
  reply: string;
  steps: TitenStep[];
  privateMode?: boolean;
  onAsk: (text: string) => void;
  idleLine: string;
  titenUrl?: string;
  why?: string;
  /** Titen's live events for the face (wake, mic level, listening window, voice envelope). */
  subscribe?: (fn: (ev: FaceEvent) => void) => () => void;
};

export default function TitenCore({ mood, configured, heard, reply, steps, privateMode, onAsk, idleLine, titenUrl, why, subscribe }: Props) {
  const [draft, setDraft] = useState("");
  const offline = mood === "offline" || mood === "sleep";
  const line = mood === "sleep"
    ? "I'm asleep. Mic off, nothing running. Wake me from Titen's page."
    : mood === "offline"
      ? configured ? "I'm offline. The Mac is asleep, Titen is stopped, or this device isn't on Tailscale." : "Add Titen's Tailscale address in settings to bring me here."
      : reply || idleLine;

  const send = (text: string) => {
    if (!text.trim() || offline) return;
    onAsk(text);
    setDraft("");
  };

  return (
    <section className="tc relative flex flex-col items-center gap-4" aria-label={`Titen, ${LABEL[mood]}`}>
      <a href={titenUrl || undefined} target="_blank" rel="noreferrer" className="tc-core" title={titenUrl ? "Open Titen" : undefined}>
        <span className="tc-orbit" />
        <span className="tc-halo" />
        <TitenFace mood={mood} subscribe={subscribe} />
      </a>

      <div className="tc-wave" aria-hidden>
        {Array.from({ length: 20 }, (_, i) => <span key={i} style={{ animationDelay: `${(i % 5) * 0.07}s` }} />)}
      </div>

      <div className="min-h-[64px] max-w-[460px] text-center">
        <p className="mono-label text-[11px]" style={{ color: "var(--tc-acc)" }}>
          Titen · {LABEL[mood]}{privateMode && !offline ? " · private" : ""}
        </p>
        <AnimatePresence mode="wait">
          <motion.p
            key={heard + (reply ? "r" : "") + mood}
            initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={`mt-2 font-display text-[clamp(17px,1.45vw,22px)] font-medium leading-snug text-ink line-clamp-4 ${mood === "talk" ? "tc-caret" : ""}`}
          >
            {mood === "listen" || (mood === "think" && !reply) ? (heard ? `“${heard}”` : "Listening…") : line}
          </motion.p>
        </AnimatePresence>
        {mood === "offline" && configured && (
          <p className="mono-label mt-2 text-[10px] text-ink-faint/70">
            {why ? `Last check: ${why}` : "Checking…"}
            {titenUrl && <> · <a href={`${titenUrl}/api/status`} target="_blank" rel="noreferrer" className="underline">test link</a></>}
          </p>
        )}
      </div>

      <AnimatePresence>
        {steps.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex min-w-[280px] flex-col gap-2 rounded-2xl border border-white/[0.07] bg-black/30 px-4 py-3"
          >
            {steps.slice(-4).map((s) => (
              <li key={s.id} className="flex items-center gap-2.5 text-[13px] text-ink-soft">
                {s.done ? <span className="tc-okdot" /> : <span className="tc-spin" />}
                {s.text}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      <form
        onSubmit={(e) => { e.preventDefault(); send(draft); }}
        className="tc-ask mt-1 w-full max-w-[520px]"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={mood === "sleep" ? "Titen is asleep" : offline ? "Titen is offline" : "Ask Titen anything…"}
          disabled={offline}
          aria-label="Ask Titen"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint disabled:opacity-60"
        />
        <span className="mono-label hidden text-[10px] text-ink-faint/70 sm:inline">or say “Hey Titen”</span>
        <button type="submit" disabled={offline || !draft.trim()} aria-label="Send to Titen" className="tc-send">
          <ArrowUp size={16} strokeWidth={2.6} />
        </button>
      </form>
      {!offline && (
        <div className="flex flex-wrap justify-center gap-2">
          {SUGGEST.map((s) => (
            <button key={s} onClick={() => send(s)} className="tc-chip">{s}</button>
          ))}
        </div>
      )}
    </section>
  );
}
