import { XMLParser } from "fast-xml-parser";
import { sources, trustedStory, type Story } from "@/components/desk/market";

const entities: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  nbsp: " ",
  lt: "<",
  gt: ">",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
};

function decodeEntity(
  match: string,
  name?: string,
  dec?: string,
  hex?: string,
) {
  if (name) return entities[name.toLowerCase()] ?? match;
  const code = dec ? Number.parseInt(dec, 10) : Number.parseInt(hex!, 16);
  if (code === 9 || code === 10 || code === 13) return " ";
  if (
    !Number.isFinite(code) ||
    code < 0x20 ||
    code > 0x10ffff ||
    (code >= 0xd800 && code <= 0xdfff)
  )
    return "";
  return String.fromCodePoint(code);
}

function plain(raw: unknown) {
  return typeof raw === "string"
    ? raw
        .replace(/<[^>]*>/g, " ")
        .replace(/&(?:([a-z]+)|#(\d+)|#x([0-9a-f]+));/gi, decodeEntity)
        .replace(/\s+/g, " ")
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
  const raw = new XMLParser({ parseTagValue: false }).parse(xml)?.rss?.channel
    ?.item;
  const items = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const stories: Story[] = [];
  for (const item of items.slice(0, 40)) {
    if (!item || typeof item !== "object") continue;
    const story = {
      source,
      title: plain(item.title),
      link: plain(item.link),
      date: Date.parse(typeof item.pubDate === "string" ? item.pubDate : ""),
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
