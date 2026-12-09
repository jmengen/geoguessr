import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});

const TZ = "America/Argentina/Buenos_Aires";
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD

export default async function handler(req, res) {
  if (req.method === "GET") {
    const all = (await redis.hgetall("scores")) || {};
    const list = Object.values(all)
      .map((v) => (typeof v === "string" ? JSON.parse(v) : v))
      .sort((a, b) => b.date.localeCompare(a.date) || b.score - a.score);
    return res.status(200).json(list);
  }

  if (req.method === "POST") {
    const name = String(req.body?.name || "").trim().slice(0, 30);
    const score = Number(req.body?.score);
    if (!name) return res.status(400).json({ error: "Falta el nombre" });
    if (!Number.isInteger(score) || score < 0 || score > 25000)
      return res.status(400).json({ error: "Puntuación entre 0 y 25000" });

    const date = today();
    const key = `${date}|${name.toLowerCase()}`;
    const ok = await redis.hsetnx("scores", key, JSON.stringify({ name, date, score }));
    if (!ok) return res.status(409).json({ error: `${name} ya cargó su puntuación hoy` });
    const all = Object.values((await redis.hgetall("scores")) || {})
      .map((v) => (typeof v === "string" ? JSON.parse(v) : v));
    const rank = all.filter((s) => s.date === date && s.score > score).length + 1;
    return res.status(201).json({ name, date, score, rank });
  }

  res.status(405).end();
}
