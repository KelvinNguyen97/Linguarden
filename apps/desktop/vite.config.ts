import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Browser development only: serves offline dictionary packs from LINGUARDEN_DICT_DIR
 * (files named <lang>.sqlite or real-<lang>.sqlite, plus dictionaries.json) so the look-up UI can be
 * tried without the desktop app. Read-only SELECTs; never part of a build.
 */
function dictDev(): Plugin {
  const dir = process.env.LINGUARDEN_DICT_DIR;
  return {
    name: "dict-dev",
    apply: "serve",
    configureServer(server) {
      if (!dir) return;
      const file = (lang: string) => [join(dir, `${lang}.sqlite`), join(dir, `real-${lang}.sqlite`)].find((f) => existsSync(f));
      const dbs = new Map<string, import("node:sqlite").DatabaseSync>();
      server.middlewares.use("/__dict", async (req, res) => {
        const url = req.url ?? "/";
        const send = (code: number, body: unknown) => {
          res.statusCode = code;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify(body));
        };
        if (url === "/list") return send(200, readdirSync(dir).map((f) => /^(?:real-)?([a-z]{2,3})\.sqlite$/.exec(f)?.[1]).filter(Boolean));
        if (url === "/remote") return send(200, existsSync(join(dir, "dictionaries.json")) ? JSON.parse(readFileSync(join(dir, "dictionaries.json"), "utf8")) : { packs: [] });
        const lang = /^\/([a-z]{2,3})$/.exec(url)?.[1];
        const path = lang && file(lang);
        if (!lang || !path || req.method !== "POST") return send(404, "no pack");
        let body = "";
        for await (const chunk of req) body += chunk;
        const { sql, params } = JSON.parse(body) as { sql: string; params: unknown[] };
        if (!/^\s*SELECT\b/i.test(sql)) return send(400, "read only");
        const { DatabaseSync } = await import("node:sqlite");
        if (!dbs.has(lang)) dbs.set(lang, new DatabaseSync(path, { readOnly: true }));
        send(200, dbs.get(lang)!.prepare(sql).all(...(params as (string | number)[])));
      });
    },
  };
}

// Tauri expects a fixed port and no clearing of its console output.
export default defineConfig({
  plugins: [react(), dictDev()],
  clearScreen: false,
  server: { port: 1420, strictPort: true, watch: { ignored: ["**/src-tauri/**"] } },
  envPrefix: ["VITE_", "TAURI_ENV_"],
  build: { target: "es2022" },
});
