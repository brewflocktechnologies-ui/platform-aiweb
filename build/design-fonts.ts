import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fontFaceRule, type DesignSystemFont } from '@brewflocktechnologies-ui/design-tokens';
import type { Plugin } from 'vite';

/**
 * Loads the Default design system's web font from the design-tokens package.
 * The tokens CSS names the family but has no `@font-face`, and the files are not under any public folder, so this
 * adds the rules (from the packaged manifest) to the page and serves the files at `/fonts/default/<sha256>.woff2`,
 * the path the manifest names. Nothing is copied into the repository.
 */
export function designFonts(systemId = 'default'): Plugin {
  const dist = dirname(fileURLToPath(import.meta.resolve('@brewflocktechnologies-ui/design-tokens')));
  const { version } = JSON.parse(readFileSync(join(dist, 'ds', systemId, 'current.json'), 'utf8')) as {
    version: string;
  };
  const manifest = JSON.parse(readFileSync(join(dist, 'ds', systemId, version, 'manifest.json'), 'utf8')) as {
    fonts?: DesignSystemFont[];
  };
  const fonts = manifest.fonts ?? [];
  const fontDir = join(dist, 'fonts', systemId);
  const files = fonts.length > 0 ? readdirSync(fontDir) : [];
  return {
    name: 'design-fonts',
    transformIndexHtml: () => [
      {
        tag: 'style',
        children: fonts.map((font) => fontFaceRule(systemId, font)).join('\n'),
        injectTo: 'head',
      },
    ],
    configureServer(server) {
      server.middlewares.use(`/fonts/${systemId}/`, (req, res, next) => {
        const name = (req.url ?? '').replace(/^\//, '').split('?')[0] ?? '';
        if (!files.includes(name)) return next();
        res.setHeader('Content-Type', 'font/woff2');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.end(readFileSync(join(fontDir, name)));
      });
    },
    generateBundle() {
      for (const name of files) {
        this.emitFile({
          type: 'asset',
          fileName: `fonts/${systemId}/${name}`,
          source: readFileSync(join(fontDir, name)),
        });
      }
    },
  };
}
