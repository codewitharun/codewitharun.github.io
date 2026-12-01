import type { Metadata } from "next";
import { FaInstagram, FaYoutube } from "react-icons/fa";
import Reveal from "@/components/Reveal";
import VideoGrid from "@/components/VideoGrid";
import { socials } from "@/data/site";
import { allTopics, getChannelVideos, youtubeChannelUrl } from "@/lib/youtube";

export const metadata: Metadata = {
  title: "Videos",
  description:
    "Short videos by Arun Kumar: React Native, JavaScript and TypeScript tips in under a minute, plus how EzySplit, FitPrep and Titen work.",
  alternates: { canonical: "/videos" },
};

// New Shorts go out daily at 2 PM; an hourly refresh picks them up.
export const revalidate = 3600;

export default async function VideosPage() {
  const videos = await getChannelVideos();
  const instagram = socials.find((s) => s.label === "Instagram")?.href;

  return (
    <div className="mx-auto max-w-6xl px-6 py-20">
      <Reveal>
        <p className="mono-label mb-3 text-xs text-mint">Videos</p>
        <h1 className="font-display text-4xl font-bold text-ink md:text-5xl">Learn it in a minute</h1>
        <p className="mt-4 max-w-2xl text-ink-soft">
          A new short every day: React Native, JavaScript and TypeScript tips, and a look at how my apps work.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={youtubeChannelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-xs font-bold text-bg"
          >
            <FaYoutube size={15} /> Subscribe on YouTube
          </a>
          {instagram ? (
            <a
              href={instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-semibold text-ink-soft hover:text-mint"
            >
              <FaInstagram size={15} /> Follow on Instagram
            </a>
          ) : null}
        </div>
      </Reveal>

      <div className="mt-12">
        {videos.length ? (
          <VideoGrid videos={videos} topics={allTopics} />
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="mono-label text-xs text-ink-faint">$ ls videos</p>
            <p className="mt-3 text-ink-soft">
              The latest videos couldn&apos;t load right now. Watch them on{" "}
              <a href={youtubeChannelUrl} target="_blank" rel="noopener noreferrer" className="text-mint underline">
                YouTube
              </a>
              .
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
