import { DurableObject } from "cloudflare:workers";
import catalog from "./public/catalog.json";
import { valid } from "./rules.js";
const json = (body, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });
export class Poll extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = ctx.storage.sql;
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS votes (receipt TEXT PRIMARY KEY,a TEXT NOT NULL,b TEXT NOT NULL,choice TEXT NOT NULL)",
    );
  }
  async submit({ receipt, a, b, choice }) {
    const result = this.db.exec(
      "INSERT OR IGNORE INTO votes VALUES(?,?,?,?)",
      receipt,
      a,
      b,
      choice,
    );
    return result.rowsWritten === 1;
  }
  async counts() {
    return this.db
      .exec("SELECT a,b,choice,count(*) AS n FROM votes GROUP BY a,b,choice")
      .toArray();
  }
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const db = env.POLL.getByName("atlas-v1");
    if (req.method === "GET" && u.pathname === "/api/results")
      return json(await db.counts());
    if (req.method !== "POST" || u.pathname !== "/api/vote")
      return json({ error: "Unknown route" }, 404);
    if (
      req.headers.get("origin") !== u.origin ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      return json({ error: "Origin or format" }, 403);
    if (
      !(
        await env.LIMIT.limit({
          key: req.headers.get("CF-Connecting-IP") || "local",
        })
      ).success
    )
      return json({ error: "Slow down" }, 429);
    if (
      !req.headers.get("content-length") ||
      +req.headers.get("content-length") > 512
    )
      return json({ error: "Size" }, 413);
    const v = await req.json().catch(() => null);
    if (!valid(v, catalog.tasks)) return json({ error: "Invalid pair" }, 400);
    return json({ recorded: await db.submit(v) });
  },
};
