/**
 * Ludo TV - SportSRC same-origin API proxy
 * Run with: npm install && npm start
 * Set SPORTSRC_API_KEY in your hosting environment.
 */
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.SPORTSRC_API_KEY;
const UPSTREAM = "https://api.sportsrc.org/v3/";

app.disable("x-powered-by");
app.use(express.static(path.join(__dirname, "public"), {
  etag: true,
  maxAge: "1h"
}));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "ludo-tv-api-proxy" });
});

app.get("/api/sportsrc", async (req, res) => {
  if (!API_KEY) {
    return res.status(503).json({
      error: "API key haijawekwa kwenye server. Weka SPORTSRC_API_KEY kwenye environment variables."
    });
  }

  // Chaguo-msingi ni "matches" kama hakuna type iliyotumwa
  const type = String(req.query.type || "matches").trim().toLowerCase();
  if (!["matches", "detail"].includes(type)) {
    return res.status(400).json({ error: "Aina ya ombi hairuhusiwi. Tumia matches au detail." });
  }

  const params = new URLSearchParams();
  params.set("type", type);

  if (type === "matches") {
    const category = String(req.query.category || "football").trim().toLowerCase() || "football";
    params.set("category", category);
  }

  if (type === "detail") {
    const id = String(req.query.id || "").trim();
    if (!id || id.length > 160) {
      return res.status(400).json({ error: "Match ID si sahihi." });
    }
    params.set("id", id);
  }

  params.set("api_key", API_KEY);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const upstream = await fetch(`${UPSTREAM}?${params.toString()}`, {
      method: "GET",
      headers: {
        "X-API-KEY": API_KEY,
        "Accept": "application/json"
      },
      signal: controller.signal
    });

    const bodyText = await upstream.text();
    if (!upstream.ok) {
      return res.status(502).json({
        error: `SportSRC API imerudisha HTTP ${upstream.status}.`,
        upstreamStatus: upstream.status,
        details: bodyText.slice(0, 300)
      });
    }

    let data;
    try {
      data = JSON.parse(bodyText);
    } catch {
      return res.status(502).json({
        error: "Majibu kutoka SportSRC si JSON halali."
      });
    }

    res.set("Cache-Control", "no-store");
    return res.status(200).json(data);
  } catch (error) {
    const timedOut = error && error.name === "AbortError";
    return res.status(502).json({
      error: timedOut
        ? "SportSRC API imechelewa kujibu (timeout)."
        : "Server imeshindwa kuwasiliana na SportSRC API."
    });
  } finally {
    clearTimeout(timeout);
  }
});

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Ludo TV server running on port ${PORT}`);
});
