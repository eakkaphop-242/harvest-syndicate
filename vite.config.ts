import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

const repositoryRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: "src/client",
  publicDir: "../../public", // runtime assets อยู่ที่ public/game/ (ดู README ในโฟลเดอร์)
  plugins: [
    preact(),
    {
      name: "dev-character-base-preview",
      configureServer(server) {
        server.middlewares.use("/__dev-art/character-base-wip.png", async (request, response, next) => {
          if (request.method !== "GET") {
            next();
            return;
          }

          try {
            const image = await readFile(`${repositoryRoot}/art/inbox/character-base-wip.png`);
            response.statusCode = 200;
            response.setHeader("Content-Type", "image/png");
            response.setHeader("Cache-Control", "no-store");
            response.end(image);
          } catch (error) {
            next(error);
          }
        });
      },
    },
  ],
  build: { outDir: "../../dist/client", emptyOutDir: true },
  // คง Host เดิม (localhost:5173) → server เลือก redirect URI ของ Google Login เป็นที่อยู่ที่ผู้เล่นเปิดอยู่ (#37)
  server: { proxy: { "/api": { target: "http://localhost:2567", changeOrigin: false } } },
});
