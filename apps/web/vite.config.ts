import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const proxyBase = process.env.PLUME_PROXY_BASE ?? "./";
const proxyBasePath = proxyBase.startsWith("/") ? proxyBase.replace(/\/?$/, "/") : "";
const proxyBaseNoSlash = proxyBasePath.replace(/\/$/, "");

function stripProxyBaseFromPath(pathname: string): string | undefined {
  if (!proxyBasePath || (pathname !== proxyBaseNoSlash && !pathname.startsWith(proxyBasePath))) {
    return undefined;
  }
  return pathname === proxyBaseNoSlash ? "/" : `/${pathname.slice(proxyBasePath.length)}`;
}

function shouldRewriteStrippedViteUrl(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/src/") ||
    pathname.startsWith("/node_modules/") ||
    pathname.startsWith("/@fs/") ||
    pathname.startsWith("/@id/")
  );
}

function isViteSpecialModule(pathname: string): boolean {
  return pathname === "/@vite/client" || pathname === "/@react-refresh";
}

function prefixViteModuleUrls(code: string): string {
  if (!proxyBasePath) return code;
  return code.replace(
    /(["'`])\/(@vite\/|@react-refresh|@fs\/|@id\/|node_modules\/|src\/)/g,
    `$1${proxyBaseNoSlash}/$2`
  );
}

function resolvePdfjsRoot(viteRoot: string): string | undefined {
  const candidates = [
    path.resolve(viteRoot, "node_modules/pdfjs-dist"),
    path.resolve(viteRoot, "../../node_modules/pdfjs-dist")
  ];
  return candidates.find((dir) => fs.existsSync(dir));
}

const PDFJS_ASSET_DIRS = ["cmaps", "standard_fonts"] as const;

function pdfjsAssetMimeType(filename: string): string {
  if (filename.endsWith(".bcmap")) return "application/octet-stream";
  if (filename.endsWith(".pfb")) return "application/octet-stream";
  return "application/octet-stream";
}

function pdfjsAssetsPlugin(): Plugin {
  let pdfjsRoot: string | undefined;
  return {
    name: "plume-pdfjs-assets",
    configResolved(config) {
      pdfjsRoot = resolvePdfjsRoot(config.root);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!pdfjsRoot) return next();
        const url = (req.url ?? "/").split("?")[0];
        const stripped = stripProxyBaseFromPath(url) ?? url;
        const match = stripped.match(/^\/(cmaps|standard_fonts)\/(.+)$/);
        if (!match) return next();
        const subdir = match[1];
        const filename = path.normalize(match[2]);
        if (filename.startsWith("..") || path.isAbsolute(filename)) return next();
        const filePath = path.join(pdfjsRoot, subdir, filename);
        fs.readFile(filePath, (err, data) => {
          if (err) return next();
          res.statusCode = 200;
          res.setHeader("Content-Type", pdfjsAssetMimeType(filename));
          res.setHeader("Cache-Control", "public, max-age=86400");
          res.end(data);
        });
      });
    },
    generateBundle() {
      if (!pdfjsRoot) return;
      for (const subdir of PDFJS_ASSET_DIRS) {
        const dir = path.join(pdfjsRoot, subdir);
        if (!fs.existsSync(dir)) continue;
        for (const f of fs.readdirSync(dir)) {
          this.emitFile({
            type: "asset",
            fileName: `${subdir}/${f}`,
            source: fs.readFileSync(path.join(dir, f))
          });
        }
      }
    }
  };
}

function vscodeProxyHost(): string | undefined {
  const template = process.env.VSCODE_PROXY_URI;
  if (!template) return undefined;
  try {
    return new URL(template.replace("{{port}}", "5173")).hostname;
  } catch {
    return undefined;
  }
}

export default defineConfig({
  base: proxyBase,
  plugins: [
    {
      name: "plume-proxy-prefix-middleware",
      configureServer(server) {
        if (!proxyBasePath) return;
        server.middlewares.use((req, _res, next) => {
          const url = req.url ?? "/";
          const [pathname, query = ""] = url.split("?");
          const strippedPath = stripProxyBaseFromPath(pathname) ?? pathname;

          if (isViteSpecialModule(strippedPath)) {
            void server
              .transformRequest(strippedPath)
              .then((result) => {
                if (!result) {
                  next();
                  return;
                }
                _res.statusCode = 200;
                _res.setHeader("Content-Type", "text/javascript");
                _res.end(prefixViteModuleUrls(result.code));
              })
              .catch(next);
            return;
          }

          if (!pathname.startsWith(proxyBasePath) && shouldRewriteStrippedViteUrl(pathname)) {
            req.url = `${proxyBaseNoSlash}${pathname}${query ? `?${query}` : ""}`;
          }
          next();
        });
      }
    },
    pdfjsAssetsPlugin(),
    react(),
    {
      name: "plume-proxy-relative-dev-html",
      transformIndexHtml: {
        order: "post",
        handler(html) {
          if (!proxyBasePath) return html;
          return html
            .replaceAll('from "/@react-refresh"', 'from "./@react-refresh"')
            .replaceAll('src="/@vite/client"', 'src="./@vite/client"')
            .replaceAll('src="/src/main.tsx"', 'src="./src/main.tsx"')
            .replaceAll(`from "${proxyBaseNoSlash}/@react-refresh"`, 'from "./@react-refresh"')
            .replaceAll(`src="${proxyBaseNoSlash}/@vite/client"`, 'src="./@vite/client"')
            .replaceAll(`src="${proxyBaseNoSlash}/src/main.tsx"`, 'src="./src/main.tsx"');
        }
      }
    }
  ],
  server: {
    allowedHosts: Array.from(new Set(["nat-notebook-inspire.sii.edu.cn", vscodeProxyHost()].filter(Boolean) as string[])),
    watch: {
      usePolling: true,
      interval: 700,
      ignored: ["**/node_modules/**", "**/dist/**"]
    },
    proxy: {
      "/api": "http://127.0.0.1:43210",
      "^/ws$": {
        target: "ws://127.0.0.1:43210",
        ws: true
      },
      ...(proxyBasePath
        ? {
            [`${proxyBasePath}api`]: {
              target: "http://127.0.0.1:43210",
              rewrite: (path: string) => `/${path.slice(proxyBasePath.length)}`
            },
            [`${proxyBasePath}ws`]: {
              target: "ws://127.0.0.1:43210",
              ws: true,
              rewrite: () => "/ws"
            }
          }
        : {})
    }
  }
});
