import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

import { lessonHtml } from '../src/exportHtml.js';

const paragraph = (md) => lessonHtml({ title: 'Sample', story: [{ t: 'p', md }] });

test('renders existing wiki link, alias, escaping and inline markup semantics', () => {
  assert.ok(
    paragraph('[[term]] and [[target|alias]]').includes('<p>term and <mark>alias</mark></p>'),
  );
  assert.ok(paragraph('[[<term>|**alias**]]').includes('<p><mark><b>alias</b></mark></p>'));
  assert.ok(paragraph('[[open] xx [[closed]]').includes('<p>[[open] xx closed</p>'));
  assert.ok(paragraph('[[|]] [[a|b|c]]').includes('<p>| <mark>b|c</mark></p>'));
  assert.ok(paragraph('[[x[[y]]').includes('<p>x[[y</p>'));
  assert.ok(paragraph('[[a|x[[y]]]]').includes('<p><mark>xy</mark></p>'));
});

test('exports a long unmatched bracket paragraph without repeatedly scanning its suffix', () => {
  const moduleUrl = new URL('../src/exportHtml.js', import.meta.url).href;
  const program = `
    import assert from 'node:assert/strict';
    import { lessonHtml } from ${JSON.stringify(moduleUrl)};
    const md = '['.repeat(120000);
    const html = lessonHtml({title: 'Sample', story: [{t: 'p', md}]});
    assert.ok(html.includes('<p>' + md + '</p>'));
    const closed = lessonHtml({title: 'Sample', story: [{t: 'p', md: md + ']]'}]});
    assert.ok(closed.includes('<p>' + md.slice(2) + '</p>'));
  `;
  execFileSync(process.execPath, ['--input-type=module', '-e', program], { timeout: 5000 });
});

test('preserves the legacy two-pass wiki markup on seeded bracket layouts', () => {
  let seed = 1;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0);
  const atoms = ['[', ']', '|', 'a', ' ', '한', '[[', ']]', '|x', '[[alpha|beta]]'];
  for (let i = 0; i < 3000; i++) {
    const md = Array.from({ length: rand() % 67 }, () => atoms[rand() % atoms.length]).join('');
    const expected = md
      .replace(/\[\[[^|\]]*\|([^\]]+)\]\]/g, '<mark>$1</mark>')
      .replace(/\[\[([^\]]+)\]\]/g, '$1');
    assert.ok(paragraph(md).includes('<p>' + expected + '</p>'), JSON.stringify(md));
  }
});
