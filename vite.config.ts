import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV_THEME_DIR = path.resolve(__dirname, '../../site-handoff/rhysj-theme');

const SITE_TOKENS_LINK = '<link rel="stylesheet" href="/tokens.css" />';
const SITE_TOKENS_RE = /\s*<link\s+[^>]*href=["'](?:\.?\/)?tokens\.css["'][^>]*>\s*/gi;

function rhysjSiteIntegration(): Plugin[] {
  return [
    {
      name: 'rhysj-site-dev-assets',
      configureServer(server) {
        if (!fs.existsSync(DEV_THEME_DIR)) return;

        server.middlewares.use((req, res, next) => {
          const rawUrl = req.url?.split('?')[0];
          if (!rawUrl) {
            next();
            return;
          }

          let targetPath: string | null = null;
          let contentType = 'application/octet-stream';

          if (rawUrl === '/tokens.css') {
            targetPath = path.join(DEV_THEME_DIR, 'tokens.css');
            contentType = 'text/css; charset=utf-8';
          } else if (rawUrl === '/logo.svg') {
            targetPath = path.join(DEV_THEME_DIR, 'logo.svg');
            contentType = 'image/svg+xml; charset=utf-8';
          } else if (rawUrl.startsWith('/fonts/')) {
            const fileName = path.basename(rawUrl);
            if (fileName.endsWith('.woff2')) {
              targetPath = path.join(DEV_THEME_DIR, 'fonts', fileName);
              contentType = 'font/woff2';
            }
          }

          if (targetPath && fs.existsSync(targetPath)) {
            res.statusCode = 200;
            res.setHeader('Content-Type', contentType);
            fs.createReadStream(targetPath).pipe(res);
            return;
          }

          next();
        });
      },
    },
    {
      name: 'rhysj-site-tokens-strip-pre',
      apply: 'build',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          // Strip /tokens.css before Vite's HTML parser processes stylesheet links
          // so Vite does not try to bundle or emit a JS import for the host site file.
          return html.replace(SITE_TOKENS_RE, '\n    ');
        },
      },
    },
    {
      name: 'rhysj-site-tokens-inject-post',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          // Re-insert /tokens.css with an exact root-relative URL before bundled game CSS.
          const cleaned = html.replace(SITE_TOKENS_RE, '\n');
          const firstStylesheet = cleaned.match(/<link\s+rel=["']stylesheet["'][^>]*>/i);
          if (firstStylesheet && firstStylesheet.index !== undefined) {
            return (
              cleaned.slice(0, firstStylesheet.index) +
              `${SITE_TOKENS_LINK}\n    ` +
              cleaned.slice(firstStylesheet.index)
            );
          }
          return cleaned.replace('</head>', `    ${SITE_TOKENS_LINK}\n  </head>`);
        },
      },
    },
  ];
}

export default defineConfig({
  base: './',
  plugins: rhysjSiteIntegration(),
});
