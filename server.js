/**
 * Ludo TV - Hybrid API Proxy (SportSRC V3 + Football RSS News)
 */
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.SPORTSRC_API_KEY;
const SPORTSRC_UPSTREAM = "https://api.sportsrc.org/v3/";

app.disable("x-powered-by");
app.use(express.static(path.join(__dirname, "public"), {
  etag: true,
  maxAge: "1h"
}));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "ludo-tv-hybrid-proxy" });
});

// 1. Vuta ratiba na matokeo kutoka SportSRC V3
app.get("/api/sportsrc", async (req, res) => {
  if (!API_KEY) {
    return res.status(503).json({
      error: "API key haijawekwa kwenye server. Weka SPORTSRC_API_KEY kwenye environment variables."
    });
  }

  const type = String(req.query.type || "matches").trim().toLowerCase();
  const params = new URLSearchParams();
  params.set("type", type);

  if (type === "matches") {
    params.set("category", "football");
  } else if (type === "detail") {
    const id = String(req.query.id || "").trim();
    if (!id) return res.status(400).json({ error: "Match ID si sahihi." });
    params.set("id", id);
  }

  params.set("api_key", API_KEY);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const upstream = await fetch(`${SPORTSRC_UPSTREAM}?${params.toString()}`, {
      method: "GET",
      headers: {
        "X-API-KEY": API_KEY,
        "Accept": "application/json"
      },
      signal: controller.signal
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: `SportSRC HTTP ${upstream.status}` });
    }

    const data = await upstream.json();
    res.set("Cache-Control", "no-store");
    return res.status(200).json(data);
  } catch (error) {
    return res.status(502).json({ error: "Hitilafu ya mtandao kwenye SportSRC API." });
  } finally {
    clearTimeout(timeout);
  }
});

// 2. Vuta Habari za Mpira kutoka RSS Feeds (BBC Sport, Sky Sports, ESPN FC)
let newsCache = { timestamp: 0, items: [] };
const NEWS_CACHE_TTL = 15 * 60 * 1000; // Dakika 15

const RSS_FEEDS = [
  { source: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/football/rss.xml" },
  { source: "Sky Sports", url: "https://www.skysports.com/rss/12040" },
  { source: "ESPN FC", url: "https://www.espn.com/espn/rss/soccer/news" }
];

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function parseRssItems(xmlText, sourceName) {
  const items = [];
  const itemMatches = xmlText.match(/<item[\s\S]*?<\/item>/gi) || [];

  for (const block of itemMatches.slice(0, 10)) {
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch = block.match(/<description[^>]*>([\s\S]*?)<\/description>/i);
    const pubDateMatch = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);

    // Tafuta picha kwenye media:thumbnail, media:content, au enclosure
    const thumbMatch =
      block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
      block.match(/<media:content[^>]+url=["']([^"']+)["']/i) ||
      block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);

    const title = decodeXmlEntities(titleMatch ? titleMatch[1] : "");
    const link = decodeXmlEntities(linkMatch ? linkMatch[1] : "");
    const description = decodeXmlEntities(descMatch ? descMatch[1] : "");
    const pubDate = pubDateMatch ? pubDateMatch[1].trim() : "";
    const image = thumbMatch ? thumbMatch[1].replace(/^http:\/\//i, "https://") : "";

    if (title && link) {
      items.push({
        source: sourceName,
        title,
        link,
        description: description.slice(0, 160) + (description.length > 160 ? "..." : ""),
        pubDate,
        timestamp: pubDate ? Date.parse(pubDate) || 0 : 0,
        image
      });
    }
  }
  return items;
}

app.get("/api/news", async (req, res) => {
  const forceRefresh = req.query.refresh === "1";
  const now = Date.now();

  if (!forceRefresh && newsCache.items.length > 0 && now - newsCache.timestamp < NEWS_CACHE_TTL) {
    return res.json({ data: newsCache.items, cached: true });
  }

  try {
    const results = await Promise.all(
      RSS_FEEDS.map(async (feed) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
          const response = await fetch(feed.url, {
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; LudoTVBot/1.0)",
              "Accept": "application/rss+xml, application/xml, text/xml"
            },
            signal: controller.signal
          });
          if (!response.ok) return [];
          const xml = await response.text();
          return parseRssItems(xml, feed.source);
        } catch {
          return [];
        } finally {
          clearTimeout(timer);
        }
      })
    );

    const merged = results
      .flat()
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 24);

    if (merged.length > 0) {
      newsCache = { timestamp: now, items: merged };
    }

    return res.json({ data: merged });
  } catch (err) {
    return res.status(502).json({ error: "Imeshindwa kupakia habari za mpira." });
  }
});

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Ludo TV server running on port ${PORT}`);
});
