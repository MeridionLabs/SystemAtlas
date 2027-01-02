import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

function attributesIn(html) {
  const attributes = [];
  // Match opening tags, ignoring comments and respecting quoted attribute values.
  const markup = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const [tag] of markup.matchAll(/<[a-z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
    for (const [, name, doubleQuoted, singleQuoted, unquoted] of tag.matchAll(
      /\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
    )) {
      const value = doubleQuoted ?? singleQuoted ?? unquoted;
      if (value !== undefined) attributes.push([name.toLowerCase(), value]);
    }
  }
  return attributes;
}

test('root HTML pages have valid local links', async (t) => {
  const entries = await readdir(root, { withFileTypes: true });
  const pages = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) => entry.name)
    .sort();

  assert.ok(pages.length > 0, 'Expected at least one HTML page');

  for (const page of pages) {
    await t.test(page, async () => {
      const pageUrl = new URL(page, root);
      const html = await readFile(pageUrl, 'utf8');
      const attributes = attributesIn(html);
      const ids = new Set(attributes.filter(([name]) => name === 'id').map(([, value]) => value));
      const links = attributes.filter(([name]) => name === 'href' || name === 'src');

      for (const [, link] of links) {
        const message = `${page}: broken link "${link}"`;
        if (link.startsWith('./')) {
          const target = await stat(new URL(link, pageUrl)).catch((error) => {
            assert.fail(`${message} (${error.code ?? error.message})`);
          });
          assert.ok(target.isFile(), message);
        } else if (link.startsWith('#')) {
          assert.ok(ids.has(link.slice(1)), message);
        }
      }
    });
  }
});
