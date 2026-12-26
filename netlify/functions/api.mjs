import { getStore } from "@netlify/blobs";
export const config = { path: "/api" };
export default async (req) => {
  const db = getStore({ name: "rtd", consistency: "strong" });
  const read = async () => {
    const { blobs } = await db.list({ prefix: "s/" });
    const all = await Promise.all(blobs.map((b) => db.get(b.key, { type: "json" })));
    return { cfg: (await db.get("cfg", { type: "json" })) || {}, top: all.filter(Boolean).sort((a, b) => b.p - a.p).slice(0, 20) };
  };
  if (req.method === "GET") return Response.json(await read());
  if (req.method !== "POST") return new Response("", { status: 405 });
  let d;
  try { d = await req.json(); } catch { return new Response("", { status: 400 }); }
  const key = "s/" + encodeURIComponent(String(d.n || "").toLowerCase().slice(0, 31));
  if (d.a === "score") {
    const p = Math.floor(Number(d.p));
    if (key === "s/" || !(p > 0 && p < 100000)) return new Response("", { status: 400 });
    const old = await db.get(key, { type: "json" });
    if (!old || p > old.p) await db.setJSON(key, { n: String(d.n).slice(0, 31), p });
  } else {
    if (!process.env.ADMIN_CODE || d.code !== process.env.ADMIN_CODE) return new Response("", { status: 401 });
    if (d.a === "cfg") await db.setJSON("cfg", d.cfg);
    if (d.a === "del") await db.delete(key);
  }
  return Response.json(await read());
};
