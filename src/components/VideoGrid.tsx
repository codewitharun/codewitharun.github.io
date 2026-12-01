"use client";

// The /videos grid: topic chips + cards. A card shows only a thumbnail until
// it's tapped, then swaps in the YouTube player (youtube-nocookie), so the
// page stays light: no player scripts load until someone actually plays.
import { Play } from "lucide-react";
import { useMemo, useState } from "react";
import type { Video, VideoTopic } from "@/lib/youtube";

function timeAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

function VideoCard({ video }: { video: Video }) {
  const [playing, setPlaying] = useState(false);
  // Shorts have a tall thumbnail (oardefault); fall back to the usual one.
  const [thumb, setThumb] = useState(
    video.isShort ? `https://i.ytimg.com/vi/${video.id}/oardefault.jpg` : `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
  );
  const aspect = video.isShort ? "aspect-[9/16]" : "aspect-video";

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-bg-card transition-colors hover:border-mint/60">
      <div className={`relative w-full ${aspect} bg-bg-raised`}>
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 h-full w-full"
            aria-label={`Play: ${video.title}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnails, no need for the image optimizer */}
            <img
              src={thumb}
              alt=""
              loading="lazy"
              onError={() => setThumb(`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`)}
              className="h-full w-full object-cover"
            />
            <span className="absolute inset-0 grid place-items-center bg-black/10 transition-colors group-hover:bg-black/30">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-mint text-bg shadow-lg transition-transform group-hover:scale-110">
                <Play size={24} fill="currentColor" />
              </span>
            </span>
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h2 className="font-display text-base font-bold leading-snug text-ink">{video.title}</h2>
        <p className="mono-label text-[10.5px] text-ink-faint">
          {timeAgo(video.published)}
          {video.views !== null ? ` · ${video.views.toLocaleString("en-IN")} views` : ""}
        </p>
        {video.topics.length ? (
          <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
            {video.topics.map((t) => (
              <span key={t} className="rounded-full border border-border px-2.5 py-0.5 text-[11px] text-ink-soft">
                {t}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export default function VideoGrid({ videos, topics }: { videos: Video[]; topics: VideoTopic[] }) {
  const [topic, setTopic] = useState<VideoTopic | "All">("All");
  // Only show chips that actually have videos.
  const chips = useMemo(() => topics.filter((t) => videos.some((v) => v.topics.includes(t))), [topics, videos]);
  const shown = topic === "All" ? videos : videos.filter((v) => v.topics.includes(topic));

  return (
    <div>
      {chips.length ? (
        <div className="mb-8 flex flex-wrap gap-2">
          {(["All", ...chips] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                topic === t ? "bg-mint text-bg" : "border border-border text-ink-soft hover:text-mint"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {shown.map((v) => (
          <VideoCard key={v.id} video={v} />
        ))}
      </div>
    </div>
  );
}
