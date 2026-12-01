// Videos for /videos, read from the channel's public YouTube feed (no API
// key, no admin work): every new Short the daily run posts shows up here on
// its own within the hour. The feed lists the latest ~15 uploads.

export const youtubeChannelId = "UCH2BLazYq6BAfZiGxDbO07g";
export const youtubeChannelUrl = `https://www.youtube.com/channel/${youtubeChannelId}`;
const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${youtubeChannelId}`;

export type VideoTopic = "React Native" | "JavaScript" | "TypeScript" | "EzySplit" | "FitPrep" | "Titen";

export type Video = {
  id: string;
  title: string;
  description: string;
  published: string; // ISO date
  url: string;
  isShort: boolean;
  views: number | null;
  topics: VideoTopic[];
};

// Topic chips come from the title, description and hashtags the daily run
// already writes, so nothing has to be tagged by hand.
const topicRules: [VideoTopic, RegExp][] = [
  ["React Native", /react native|#reactnative|\bexpo\b|#expo|hermes|flatlist|useeffect|usecallback|react\.memo/i],
  ["TypeScript", /typescript|#typescript|\btype vs interface\b|generics|\bunknown\b/i],
  ["JavaScript", /javascript|#javascript|#js\b|closures?|event loop|promise|debounce/i],
  ["EzySplit", /ezysplit|split(ting)? (bills|rent|trip)|#splitbills/i],
  ["FitPrep", /fitprep|protein|meal prep|#mealprep/i],
  ["Titen", /titen|jarvis|#aiassistant/i],
];

export const allTopics: VideoTopic[] = topicRules.map(([t]) => t);

function decode(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

function pick(block: string, re: RegExp): string {
  const m = block.match(re);
  return m ? decode(m[1]) : "";
}

export function parseFeed(xml: string): Video[] {
  const entries = xml.split("<entry>").slice(1);
  return entries
    .map((raw) => {
      const block = raw.split("</entry>")[0];
      const id = pick(block, /<yt:videoId>([^<]+)<\/yt:videoId>/);
      const title = pick(block, /<title>([\s\S]*?)<\/title>/);
      const description = pick(block, /<media:description>([\s\S]*?)<\/media:description>/);
      const published = pick(block, /<published>([^<]+)<\/published>/);
      const link = (block.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || "";
      const viewsText = (block.match(/<media:statistics views="(\d+)"/) || [])[1];
      const text = `${title} ${description}`;
      return {
        id,
        title,
        description,
        published,
        url: link || `https://www.youtube.com/watch?v=${id}`,
        isShort: link.includes("/shorts/") || /#shorts/i.test(text),
        views: viewsText ? Number(viewsText) : null,
        topics: topicRules.filter(([, re]) => re.test(text)).map(([t]) => t),
      } satisfies Video;
    })
    .filter((v) => v.id && v.title);
}

// Best-effort: if YouTube is slow or down, the page still renders with a
// link to the channel instead of failing.
export async function getChannelVideos(): Promise<Video[]> {
  try {
    const res = await fetch(feedUrl, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    return parseFeed(await res.text());
  } catch {
    return [];
  }
}
