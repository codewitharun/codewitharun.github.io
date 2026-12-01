"use client";

import { useEffect, useRef } from "react";
import { startFace, type Face, type FaceEvent } from "./faceRenderer";
import type { TitenMood } from "./useTiten";

/** Titen's animated face in the board core. `subscribe` gets Titen's live events (wake, mic level, …). */
export default function TitenFace({ mood, subscribe }: { mood: TitenMood; subscribe?: (fn: (ev: FaceEvent) => void) => () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const face = useRef<Face | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    face.current = startFace(ref.current);
    return () => { face.current?.stop(); face.current = null; };
  }, []);

  useEffect(() => { face.current?.setMood(mood); }, [mood]);

  useEffect(() => subscribe?.((ev) => face.current?.event(ev)), [subscribe]);

  return <canvas ref={ref} className="tc-face" aria-hidden />;
}
