import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { UI_PAGE } from '../dist/ui-page.js';

// Exercise the actual self-contained scripts. Neither host can import the other's runtime.
const client = fs.readFileSync(new URL('../dsh-plugin/client.js', import.meta.url), 'utf8');
test('the two standalone panel runtimes keep the chart and diff helpers identical', () => {
  for (const pattern of [/function graphic\b[\s\S]*?\/\/ End chart helpers/, /function diffTokens\b[\s\S]*?return previous;\s*}/]) {
    const extract = source => source.match(pattern)[0].split(/\r?\n/).map(s => s.trim()).join('\n');
    assert.equal(extract(UI_PAGE), extract(client));
  }
});

for (const [host, script] of [['Web/MCP', UI_PAGE], ['DSH', client]]) {
  test(host + ' mixed tokens, ordered LCS segments, whitespace, escaping and bounded fallback', () => {
    const source = script.match(/function diffTokens\b[\s\S]*?\/\/ End profile diff/);
    assert.ok(source);
    const { diffTokens, profileDiff } = vm.runInNewContext(source[0] + '\n({diffTokens, profileDiff})');
    assert.deepEqual([...diffTokens('中文 API_v1.2-rc\n😀!')], ['中', '文', ' ', 'API_v1.2-rc', '\n', '😀', '!']);
    const diff = (a, b) => JSON.parse(JSON.stringify(profileDiff(a, b)));
    assert.deepEqual(diff('用 v1.0 版', '用 v2.0 版'), [
      ['equal', '用 '], ['del', 'v1.0'], ['add', 'v2.0'], ['equal', ' 版'],
    ]);
    assert.deepEqual(diff('一二三四', '一甲三乙'), [['equal', '一'], ['del', '二'], ['add', '甲'], ['equal', '三'], ['del', '四'], ['add', '乙']]);
    assert.deepEqual(diff('one two', 'one two more'), [['equal', 'one two'], ['add', ' more']]);
    assert.deepEqual(diff('a b', 'a'), [['equal', 'a'], ['del', ' b']]);
    assert.deepEqual(diff('', '<script>'), [['add', '<script>']]);
    assert.deepEqual(diff('同文', '同文'), [['equal', '同文']]);
    assert.equal(diff('!'.repeat(400), '?'.repeat(301)), null);
    assert.deepEqual(diff('!'.repeat(400), '?'.repeat(300)), [['del', '!'.repeat(400)], ['add', '?'.repeat(300)]]);
    assert.equal(diff('!'.repeat(500) + 'x', '!'.repeat(500) + 'y').length, 3);
  });
}
