// Titen's face for the board core: the same face as Titen's own /face page, drawn on one square canvas.
// It reads the board's state colour (--tc-acc), follows the board mood, and reacts to Titen's live events:
// "wake" (eyes pop open + ripple), "level" (your voice moves the ring), "window" (how long it keeps
// listening), "say" (Titen's voice moves the mouth) and "mood" (the reply's mood tints it while talking).
import type { TitenMood } from "./useTiten";

export type FaceEvent = { type?: string; [k: string]: unknown };
export type Face = { setMood: (m: TitenMood) => void; event: (ev: FaceEvent) => void; stop: () => void };

type Spring = { v: number; t: number; vel: number; k: number };
const spring = (v: number, k: number): Spring => ({ v, t: v, vel: 0, k });
function step(s: Spring, dt: number) {
  const d = 2 * Math.sqrt(s.k) * 0.9;
  s.vel += (s.k * (s.t - s.v) - d * s.vel) * dt;
  s.v += s.vel * dt;
}

type RGB = [number, number, number];
const MOOD_TINT: Record<string, RGB> = {
  happy: [255, 200, 107], excited: [255, 140, 190], playful: [134, 239, 172],
  concerned: [165, 180, 252], sorry: [147, 197, 253],
};
const rgba = (c: RGB | number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const hex = (v: string): RGB | null => {
  const m = v.trim().match(/^#([0-9a-f]{6})$/i);
  return m ? ([0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) as RGB) : null;
};

export function startFace(canvas: HTMLCanvasElement): Face {
  const ctx = canvas.getContext("2d");
  const noop: Face = { setMood: () => {}, event: () => {}, stop: () => {} };
  if (!ctx) return noop;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const S = {
    open: spring(1, 90), happy: spring(0.04, 40), worry: spring(0, 40), px: spring(0, 60), py: spring(0, 60),
    pupil: spring(0.42, 60), glow: spring(0.6, 30), mouthOpen: spring(0, 260), smile: spring(0.35, 40),
    ring: spring(0.2, 30), scale: spring(1, 120), r: spring(94, 12), g: spring(234, 12), b: spring(212, 12),
  };
  const f = {
    mood: "idle" as TitenMood, feel: "" as string, feelUntil: 0,
    level: 0, levelAt: 0, window: null as null | { start: number; secs: number }, ripple: -1,
    env: null as number[] | null, envAt: 0, envHop: 0.04,
    blinkAt: 0, nextBlink: 2, nextLook: 1, lookX: 0, lookY: 0, glanceAt: 0,
    acc: [94, 234, 212] as RGB, accAt: 0,
  };

  const wake = () => {
    f.ripple = performance.now();
    S.scale.vel += 1.6; S.open.v = Math.min(S.open.v, 0.2); S.pupil.v = 0.25;
  };

  const voiceNow = (now: number) => {
    if (f.mood !== "talk") return 0;
    if (f.env) {
      const i = Math.floor((now - f.envAt) / 1000 / f.envHop);
      if (i < f.env.length) return f.env[i];
      f.env = null;
    }
    const t = now / 1000; // no envelope (the reply is only being written): a gentle made-up rhythm
    return 0.3 + 0.25 * Math.sin(t * 13) * Math.sin(t * 3.1 + 1) + 0.12 * Math.sin(t * 21);
  };

  function behave(now: number, dt: number) {
    const m = f.mood, feel = now < f.feelUntil ? f.feel : "";
    const heard = now - f.levelAt < 400 ? f.level : 0;
    const resting = m === "sleep" || m === "offline";
    let open = ({ sleep: 0, offline: 0.32, idle: 0.92, listen: 1, think: 0.72, talk: 0.95, alert: 1 } as Record<TitenMood, number>)[m];
    if (!resting && now / 1000 > f.nextBlink) { f.blinkAt = now; f.nextBlink = now / 1000 + 2.5 + Math.random() * 4; }
    const b = (now - f.blinkAt) / 140;
    if (!resting && b < 1) open *= Math.abs(1 - 2 * b) * 0.9 + 0.05;
    S.open.t = open;
    if (now / 1000 > f.nextLook) {
      f.nextLook = now / 1000 + 1.2 + Math.random() * 3;
      f.lookX = (Math.random() * 2 - 1) * (m === "idle" ? 0.6 : 0.15);
      f.lookY = (Math.random() * 2 - 1) * (m === "idle" ? 0.3 : 0.1);
    }
    let lx = f.lookX, ly = f.lookY;
    if (m === "think") { lx = 0.45 + 0.15 * Math.sin(now / 900); ly = -0.55; }
    if (m === "listen" || now - f.glanceAt < 1500) { lx *= 0.3; ly = 0.05; }
    if (resting) { lx = 0; ly = 0.35; }
    S.px.t = lx; S.py.t = ly;
    S.pupil.t = m === "listen" ? 0.5 + heard * 0.12 : m === "think" ? 0.36 : m === "alert" ? 0.3 : 0.42;
    const happy = feel === "happy" || feel === "excited" || feel === "playful";
    const sad = feel === "concerned" || feel === "sorry" || m === "alert";
    S.happy.t = m === "talk" && happy ? 0.55 : m === "idle" ? 0.04 : happy ? 0.3 : 0;
    S.worry.t = sad ? 1 : m === "think" ? 0.25 : m === "offline" ? 0.4 : 0;
    S.smile.t = m === "sleep" ? 0.15 : m === "offline" ? 0 : m === "think" ? -0.05 : sad ? -0.25 : happy ? 0.75 : 0.35;
    S.mouthOpen.t = m === "talk" ? voiceNow(now) : m === "listen" ? 0.06 + heard * 0.08 : 0;
    S.glow.t = m === "sleep" ? 0.2 : m === "offline" ? 0.1 : m === "listen" ? 0.95 : 0.65;
    S.ring.t = m === "listen" ? 1 : m === "think" ? 0.75 : m === "talk" ? 0.5 : m === "alert" ? 0.8 : resting ? 0.06 : 0.22;
    S.scale.t = 1;
    // colour: the board's state colour; the reply's mood tints it while Titen talks
    if (now - f.accAt > 400) {
      f.accAt = now;
      const c = hex(getComputedStyle(canvas).getPropertyValue("--tc-acc"));
      if (c) f.acc = c;
    }
    const c = m === "talk" && feel && MOOD_TINT[feel] ? MOOD_TINT[feel] : f.acc;
    S.r.t = c[0]; S.g.t = c[1]; S.b.t = c[2];
    // small steps, so the face moves the same at 8 or 30 frames a second
    for (let rem = Math.min(Math.max(dt, 0), 0.25); rem > 0; rem -= 0.033) {
      for (const k of Object.keys(S) as (keyof typeof S)[]) step(S[k], Math.min(rem, 0.033));
    }
  }

  function eye(cx: number, cy: number, R: number, side: number, col: RGB) {
    const open = Math.max(0, Math.min(1.05, S.open.v)), happy = S.happy.v, worry = S.worry.v;
    const ew = R * 0.86, eh = R * 1.06;
    const top = cy - eh + (1 - open) * eh * 1.02;
    const bot = cy + eh - (1 - open) * eh * 0.98 - happy * eh * 0.85;
    const inner = -side, tilt = worry * eh * 0.42;
    if (!ctx) return;
    if (bot - top < eh * 0.12) { // closed: a soft lash line
      ctx.save();
      ctx.strokeStyle = rgba(col, 0.55 + 0.3 * S.glow.v); ctx.lineWidth = R * 0.1; ctx.lineCap = "round";
      ctx.shadowColor = rgba(col, 0.6); ctx.shadowBlur = R * 0.5;
      ctx.beginPath(); ctx.moveTo(cx - ew * 0.85, cy); ctx.quadraticCurveTo(cx, cy + eh * 0.42, cx + ew * 0.85, cy); ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy, ew, eh, 0, 0, Math.PI * 2); ctx.clip();
    ctx.beginPath();
    const xi = cx + inner * ew * 1.1, xo = cx - inner * ew * 1.1;
    ctx.moveTo(xi, top - tilt); ctx.quadraticCurveTo(cx, top - eh * 0.25 - tilt * 0.2, xo, top + tilt * 0.6);
    ctx.lineTo(xo, bot); ctx.quadraticCurveTo(cx, bot - happy * eh * 0.9, xi, bot);
    ctx.closePath(); ctx.clip();
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, eh * 1.05);
    g.addColorStop(0, rgba(col, 0.95)); g.addColorStop(0.55, rgba(col.map((v) => v * 0.75), 0.9)); g.addColorStop(1, rgba(col.map((v) => v * 0.25), 0.95));
    ctx.fillStyle = g; ctx.fillRect(cx - ew * 1.2, cy - eh * 1.2, ew * 2.4, eh * 2.4);
    const px = cx + S.px.v * ew * 0.42, py = cy + S.py.v * eh * 0.38, pr = R * S.pupil.v;
    const pg = ctx.createRadialGradient(px, py, pr * 0.2, px, py, pr * 1.15);
    pg.addColorStop(0, "rgba(5,8,14,0.96)"); pg.addColorStop(0.8, "rgba(5,8,14,0.9)"); pg.addColorStop(1, "rgba(5,8,14,0)");
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr * 1.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath(); ctx.ellipse(px - pr * 0.38 + ew * 0.05, py - pr * 0.42, pr * 0.3, pr * 0.24, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath(); ctx.arc(px + pr * 0.42, py + pr * 0.4, pr * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function mouth(cx: number, cy: number, R: number, col: RGB) {
    if (!ctx) return;
    const w = R * 0.62, open = Math.max(0, S.mouthOpen.v), smile = S.smile.v;
    ctx.save(); ctx.shadowColor = rgba(col, 0.7); ctx.shadowBlur = R * 0.4;
    if (open > 0.04) {
      const h = R * (0.05 + open * 0.42), ww = w * (0.9 - open * 0.25), lip = cy - smile * R * 0.08;
      ctx.fillStyle = rgba(col, 0.9);
      ctx.beginPath();
      ctx.moveTo(cx - ww, lip);
      ctx.bezierCurveTo(cx - ww * 0.6, cy - h * 0.55, cx + ww * 0.6, cy - h * 0.55, cx + ww, lip);
      ctx.bezierCurveTo(cx + ww * 0.6, cy + h * 1.1 + smile * R * 0.1, cx - ww * 0.6, cy + h * 1.1 + smile * R * 0.1, cx - ww, lip);
      ctx.fill();
      ctx.fillStyle = "rgba(5,8,14,0.55)";
      ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.32, ww * 0.55, h * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = rgba(col, 0.85); ctx.lineWidth = R * 0.11; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx - w, cy - smile * R * 0.12); ctx.quadraticCurveTo(cx, cy + smile * R * 0.42, cx + w, cy - smile * R * 0.12); ctx.stroke();
    }
    ctx.restore();
  }

  function ring(cx: number, cy: number, R: number, col: RGB, now: number) {
    if (!ctx) return;
    const strength = S.ring.v;
    if (strength < 0.02) return;
    const rad = R * 2.7, n = 96, t = now / 1000;
    const heard = now - f.levelAt < 400 ? f.level : 0;
    const voice = voiceNow(now);
    ctx.save(); ctx.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      let len = R * 0.06, alpha = 0.16;
      if (f.mood === "listen") { // ticks stretch with your voice
        const wave = 0.5 + 0.5 * Math.sin(a * 5 + t * 4) * Math.sin(a * 3 - t * 2.3);
        len += R * (0.05 + heard * 0.75 * (0.35 + wave)); alpha = 0.3 + heard * 0.6;
      } else if (f.mood === "think") { // a comet goes round
        const head = (t * 1.6) % (Math.PI * 2);
        const d = (((a + Math.PI / 2 - head) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const tail = Math.max(0, 1 - d / 2.2); len += R * 0.14 * tail; alpha = 0.1 + 0.8 * tail;
      } else if (f.mood === "talk") {
        len += R * 0.22 * voice * (0.6 + 0.4 * Math.sin(a * 7 + t * 6)); alpha = 0.18 + 0.4 * voice;
      } else if (f.mood === "alert") {
        len += R * 0.1 * (0.5 + 0.5 * Math.sin(t * 8)); alpha = 0.5;
      } else {
        alpha *= 0.6 + 0.4 * Math.sin(t * 0.8 + i * 0.3);
      }
      ctx.strokeStyle = rgba(col, Math.min(1, alpha * strength));
      ctx.lineWidth = Math.max(1.2, R * 0.03);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      ctx.lineTo(cx + Math.cos(a) * (rad + len), cy + Math.sin(a) * (rad + len));
      ctx.stroke();
    }
    if (f.window && f.mood === "listen") { // how long it keeps listening: an arc that drains
      const left = 1 - (now - f.window.start) / 1000 / f.window.secs;
      if (left > 0) {
        ctx.strokeStyle = rgba(col, 0.75); ctx.lineWidth = Math.max(2, R * 0.045);
        ctx.shadowColor = rgba(col, 0.8); ctx.shadowBlur = R * 0.3;
        ctx.beginPath(); ctx.arc(cx, cy, rad - R * 0.16, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); ctx.stroke();
      } else f.window = null;
    }
    const r = (now - f.ripple) / 900; // "I heard you"
    if (f.ripple > 0 && r < 1) {
      ctx.shadowBlur = 0; ctx.strokeStyle = rgba(col, 0.8 * (1 - r)); ctx.lineWidth = R * 0.08 * (1 - r) + 1;
      ctx.beginPath(); ctx.arc(cx, cy, rad * (0.55 + r * 0.75), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // Frame rate: the board is often a desktop wallpaper (Plash), visible all day, so never 60 fps.
  // 30 while Titen listens/thinks/talks, 20 when someone's using the board, 8 when it just sits there
  // ("calm", set by the board after a minute without a mouse or key).
  let raf = 0, wait: ReturnType<typeof setTimeout> | undefined, last = performance.now(), calm = false, calmAt = 0;
  const fps = (now: number) => {
    if (now - calmAt > 1000) { calmAt = now; calm = !!canvas.closest('[data-calm="true"]'); }
    if (f.mood === "listen" || f.mood === "think" || f.mood === "talk" || f.mood === "alert" || now - f.ripple < 900) return 30;
    return calm ? 8 : 20;
  };
  const next = (now: number) => {
    wait = setTimeout(() => { raf = requestAnimationFrame(frame); }, Math.max(0, 1000 / fps(now) - 4));
  };
  const frame = (now: number) => {
    const dt = (now - last) / 1000;
    last = now;
    behave(now, dt);
    const dpr = Math.min(window.devicePixelRatio || 1, 2), size = canvas.clientWidth;
    if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const col: RGB = [S.r.v, S.g.v, S.b.v];
    const R = size * 0.118, rc = size / 2; // ring centre = canvas centre; the eyes sit a little above it
    const breathe = still ? 0 : Math.sin((now / 1000) * (f.mood === "sleep" ? 0.9 : 1.4)) * R * 0.04;
    const cx = rc, cy = rc - R * 0.45 + breathe;
    ctx.save();
    ctx.translate(rc, rc); ctx.scale(S.scale.v, S.scale.v); ctx.translate(-rc, -rc);
    ring(rc, rc + breathe, R, col, now);
    for (const ex of [cx - R * 1.45, cx + R * 1.45]) { // soft light under each eye
      const g = ctx.createRadialGradient(ex, cy, R * 0.2, ex, cy, R * 2.2);
      g.addColorStop(0, rgba(col, 0.2 * S.glow.v)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, cy, R * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save(); ctx.shadowColor = rgba(col, 0.55 * S.glow.v); ctx.shadowBlur = R * 0.9;
    eye(cx - R * 1.45, cy, R, -1, col); eye(cx + R * 1.45, cy, R, 1, col);
    ctx.restore();
    mouth(cx, cy + R * 1.75, R, col);
    ctx.restore();
    next(now);
  };
  raf = requestAnimationFrame(frame);
  const kick = () => { // a state change shouldn't wait for the next slow frame
    clearTimeout(wait); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  };
  const onVis = () => {
    clearTimeout(wait); cancelAnimationFrame(raf);
    if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  document.addEventListener("visibilitychange", onVis);

  return {
    setMood(m) {
      if (m === f.mood) return;
      if ((f.mood === "sleep" || f.mood === "offline") && m !== "sleep" && m !== "offline") S.open.v = 0.05;
      if (m !== "listen") f.window = null;
      f.mood = m;
      kick();
    },
    event(ev) {
      const now = performance.now();
      switch (ev.type) {
        case "wake": wake(); kick(); break;
        case "status":
          if (ev.state === "awake") wake();
          else if (ev.state === "detecting") f.glanceAt = now; // a sound: glance over, nothing more
          break;
        case "level": f.level = Number(ev.v) || 0; f.levelAt = now; break;
        case "window": f.window = Number(ev.seconds) > 0 ? { start: now, secs: Number(ev.seconds) } : null; break;
        case "voice": f.window = null; break;
        case "say":
          if (Array.isArray(ev.env) && ev.env.length) { f.env = ev.env as number[]; f.envHop = Number(ev.hop) || 0.04; f.envAt = now; }
          break;
        case "mood": f.feel = String(ev.mood || ""); f.feelUntil = now + 30000; break;
        case "stop_audio": f.env = null; break;
      }
    },
    stop() { clearTimeout(wait); cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onVis); },
  };
}
