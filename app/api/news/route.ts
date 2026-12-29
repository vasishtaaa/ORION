import { XMLParser } from "fast-xml-parser";
import { sources, trustedStory, type Story } from "@/components/desk/market";

function plain(raw: unknown) {
  return typeof raw === "string"
    ? raw
        .replace(/<[^>]*>/g, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&nbsp;|\s+/gi, " ")
        .trim()
    : "";
}

async function read(source: string, url: string): Promise<Story[]> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(7000),
    redirect: "error",
    next: { revalidate: 300 },
  });
  if (!response.ok) return [];
  const xml = await response.text();
  if (xml.length > 2_000_000 || /<!DOCTYPE|<!ENTITY/i.test(xml)) return [];
  const items = new XMLParser({ parseTagValue: false }).parse(xml).rss.channel
    .item;
  const stories: Story[] = [];
  for (const item of items.slice(0, 40)) {
    const story = {
      source,
      title: plain(item.title),
      link: plain(item.link),
      date: Date.parse(item.pubDate),
      summary: plain(item.description).slice(0, 450),
    };
    if (trustedStory(story) && story.date <= Date.now() + 60000)
      stories.push(story);
  }
  return stories;
}

export async function GET() {
  const stories = (
    await Promise.all(
      Object.entries(sources).map(([source, url]) =>
        read(source, url).catch(() => []),
      ),
    )
  ).flat();
  return Response.json(stories, {
    headers: { "Cache-Control": "public, max-age=60" },
  });
}
