import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

// Id único de cada build: o app compara com /version.json para se atualizar sozinho (src/lib/update.js)
const BUILD_ID = Date.now().toString(36);

const buildVersion = () => ({
  name: "fos-build-version",
  apply: "build",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: BUILD_ID }) });
  },
  writeBundle(opts) {
    const sw = resolve(opts.dir, "sw.js");
    if (existsSync(sw)) writeFileSync(sw, readFileSync(sw, "utf8").replaceAll("__BUILD_ID__", BUILD_ID));
  },
});

export default defineConfig({
  plugins: [react(), buildVersion()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  build: {
    rollupOptions: {
      output: {
        // Bibliotecas grandes em arquivos próprios: ficam em cache entre atualizações do app
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (/[\/]node_modules[\/](react|react-dom|scheduler)[\/]/.test(id)) return "react";
          if (/[\/]node_modules[\/](recharts|d3-[^\/]+|victory-vendor|lodash|react-smooth|recharts-scale|decimal\.js-light|eventemitter3|internmap|fast-equals|tiny-invariant|clsx|react-is|prop-types|react-transition-group|dom-helpers)[\/]/.test(id)) return "charts";
          if (id.includes("write-excel-file")) return "excel";
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
});
