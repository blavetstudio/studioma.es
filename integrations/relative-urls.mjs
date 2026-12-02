// @ts-check
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Astro has no built-in option for relative asset URLs (`base` must be an
 * absolute path), so this rewrites root-relative URLs ("/_astro/x.css",
 * "/fonts/x.woff2"…) into paths relative to each built file once the build
 * is done. Absolute URLs (https://…) and protocol-relative ones (//…) are
 * left untouched, so canonical and Open Graph URLs keep working.
 *
 * Only affects `astro build`; the dev server keeps serving from "/".
 *
 * @returns {import('astro').AstroIntegration}
 */
export default function relativeUrls() {
  return {
    name: 'relative-urls',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const outDir = fileURLToPath(dir);
        const files = await listFiles(outDir);
        let rewritten = 0;

        for (const file of files) {
          const ext = path.extname(file);
          if (ext !== '.html' && ext !== '.css') continue;

          const prefix = toPosix(path.relative(path.dirname(file), outDir)) || '.';
          const source = await readFile(file, 'utf8');
          const output = ext === '.html' ? rewriteHtml(source, prefix) : rewriteCss(source, prefix);

          if (output !== source) {
            await writeFile(file, output);
            rewritten++;
          }
        }

        logger.info(`Rewrote root-relative URLs in ${rewritten} file(s).`);
      },
    },
  };
}

/** Matches a root-relative URL start: "/" not followed by another "/". */
const ROOT = /^\/(?!\/)/;

/**
 * @param {string} url
 * @param {string} prefix
 */
function toRelative(url, prefix) {
  return ROOT.test(url) ? `${prefix}${url}` : url;
}

/**
 * @param {string} html
 * @param {string} prefix
 */
function rewriteHtml(html, prefix) {
  return rewriteCss(
    html
      // src, href, poster, action, data…
      .replace(
        /(\s(?:src|href|poster|action|data)=)(["'])(\/(?!\/)[^"']*)\2/g,
        (_, attr, quote, url) => `${attr}${quote}${toRelative(url, prefix)}${quote}`,
      )
      // srcset / imagesrcset: comma-separated "url descriptor" pairs.
      .replace(/(\s(?:srcset|imagesrcset)=)(["'])([^"']*)\2/g, (_, attr, quote, value) => {
        const candidates = value
          .split(',')
          .map((/** @type {string} */ candidate) =>
            candidate.replace(/^(\s*)(\S+)/, (_m, space, url) => `${space}${toRelative(url, prefix)}`),
          );
        return `${attr}${quote}${candidates.join(',')}${quote}`;
      }),
    prefix,
  );
}

/**
 * Rewrites url(...) in stylesheets and in inline <style> / style="" in HTML.
 *
 * @param {string} css
 * @param {string} prefix
 */
function rewriteCss(css, prefix) {
  return css.replace(
    /url\(\s*(["']?)(\/(?!\/)[^"')]*)\1\s*\)/g,
    (_, quote, url) => `url(${quote}${toRelative(url, prefix)}${quote})`,
  );
}

/** @param {string} dir */
async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name));
}

/** @param {string} p */
function toPosix(p) {
  return p.split(path.sep).join('/');
}
