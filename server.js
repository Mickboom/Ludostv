/**
 * Ludo TV - Streamed.pk same-origin API proxy
 * Run with: npm install && npm start
 */
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const UPSTREAM = "https://streamed.pk/api";

app.disable("x-powered-by");
app.use(express.static(path.join(__dirname, "public"), {
  etag: true,
  maxAge: "1h"
}));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "ludo-tv-streamed-proxy" });
});

// 1. Kuvuta orodha ya mechi za mpira kutoka streamed.pk
app.get("/api/matches", async (_req, res) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const upstream = await fetch(`${UPSTREAM}/matches/football`, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0"
      },
      signal: controller.signal
    });

    if (!upstream.ok) {
      return res.status(502).json({
        error: `Streamed API imerudisha HTTP ${upstream.status}.`
      });
    }

    const data = await upstream.json();
    res.set("Cache-Control", "no-store");
    return res.status(200).json(data);
  } catch (error) {
    const timedOut = error && error.name === "AbortError";
    return res.status(502).json({
      error: timedOut
        ? "Streamed API imechelewa kujibu (timeout)."
        : "Server imeshindwa kuwasiliana na Streamed API."
    });
  } finally {
    clearTimeout(timeout);
  }
});

// 2. Kuvuta embedUrl za stream kwa kutumia source na id
app.get("/api/stream/:source/:id", async (req, res) => {
  const source = String(req.params.source || "").trim();
  const id = String(req.params.id || "").trim();

  if (!source || !id || source.length > 50 || id.length > 160) {
    return res.status(400).json({ error: "Vigezo vya stream si sahihi." });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const upstream = await fetch(`${UPSTREAM}/stream/${encodeURIComponent(source)}/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0"
      },
      signal: controller.signal
    });

    if (!upstream.ok) {
      return res.status(502).json({
        error: `Imeshindwa kupata stream (HTTP ${upstream.status}).`
      });
    }

    const data = await upstream.json();
    res.set("Cache-Control", "no-store");
    return res.status(200).json(data);
  } catch (error) {
    return res.status(502).json({
      error: "Hitilafu wakati wa kuvuta link ya video."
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
