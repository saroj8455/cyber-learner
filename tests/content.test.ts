import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { tracks, lessons, levels } from '../src/app/data/lessons';
import { incidents } from '../src/app/data/incidents';
import { drawScene, describe } from '../src/app/core/scene';
import { icons } from '../src/app/core/icons';
import { sha256, caesar, modpow, flippedBits, humanTime, bruteForceSeconds } from '../src/app/core/lib';

test('lesson data is well formed', () => {
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length, 'duplicate lesson id');
  for (const l of lessons) {
    const has = (id: string) => assert.ok(l.nodes[id], `${l.id}: unknown node ${id}`);
    for (const [x, y, icon] of Object.values(l.nodes)) {
      assert.ok(icons[icon], `${l.id}: unknown icon ${icon}`);
      assert.ok(x >= 60 && x <= 740 && y >= 80 && y <= 340, `${l.id}: node outside canvas`);
    }
    assert.ok(levels.includes(l.level), `${l.id}: level ${l.level}`);
    l.links.flat().forEach(has);
    const linked = new Set(l.links.map((p) => [...p].sort().join()));
    for (const s of l.steps) {
      assert.ok(s.title && s.body, l.id);
      for (const id of Object.keys(l.nodes)) assert.match(describe(l, s, id), /connects to .+\.$/, `${l.id}: ${id} has no link`);
      if (s.out || s.file || s.script) assert.ok(s.code, `${l.id}: out, file and script need code`);
      if (s.script) assert.ok(existsSync(`public/scripts/${s.script}`), `${l.id}: no script ${s.script}`);
      for (const k of ['hot', 'bad', 'ok', 'off'] as const) (s[k] || []).forEach(has);
      Object.keys(s.note || {}).forEach(has);
      for (const [a, b, text, kind] of s.send || []) {
        assert.ok(linked.has([a, b].sort().join()), `${l.id}: no link ${a}-${b}`);
        assert.ok(text.length <= 14, `${l.id}: packet text too long: ${text}`);
        assert.ok(['plain', 'safe', 'bad', 'key'].includes(kind), `${l.id}: kind ${kind}`);
      }
      assert.doesNotMatch(drawScene(l, s, false, false) + drawScene(l, s, true, true), /undefined|NaN/);
    }
    assert.equal(l.quiz.length, 5, `${l.id}: quiz needs 5 items`);
    assert.equal(new Set(l.quiz.slice(1, 4)).size, 3, `${l.id}: duplicate answers`);
  }
});

test('Angular stays on version 17, as the owner decided', () => {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages;
  const found = Object.entries<any>(lock).filter(([k]) => /^node_modules\/@angular\/[a-z-]+$/.test(k));
  assert.ok(found.length >= 10);
  for (const [name, p] of found) assert.match(p.version, /^17\./, name);
});

test('incidents point at real lessons', () => incidents.forEach((i) => assert.ok(lessons.some((l) => l.id === i[4]) && icons[i[5]], i[1])));
test('a line has at most four stations (map grid width)', () => tracks.forEach((t) => assert.ok(t.lessons.length <= 4, t.id)));

test('sha256 matches Node', () => {
  for (const s of ['', 'abc', 'é€😀', ...[55, 56, 63, 64, 65, 1000].map((n) => 'a'.repeat(n))]) assert.equal(sha256(s), createHash('sha256').update(s).digest('hex'));
});
test('other lab maths', () => {
  assert.equal(caesar('Xyz!', 3), 'Abc!'); assert.equal(caesar(caesar('Hello', 7), -7), 'Hello');
  assert.equal(modpow(modpow(2, 57, 467), 113, 467), modpow(modpow(2, 113, 467), 57, 467));
  assert.equal(flippedBits('0f', '01').map(Number).join(''), '00001110');
  assert.equal(humanTime(bruteForceSeconds('sunny42')), 'about 8 seconds');
  assert.equal(humanTime(bruteForceSeconds('x'.repeat(300) + 'A1!')), 'longer than the universe has existed');
});
