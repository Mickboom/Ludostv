/**
 * Ludo TV - Hybrid API Proxy (SportSRC V3 + Streamed Fallback)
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

// 1. Vuta ratiba na matokeo kutoka SportSRC V3 (tayari inafanya kazi 100%)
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

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Ludo TV server running on port ${PORT}`);
});
