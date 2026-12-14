import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboard } from '../src/lib/scoring.mjs';
import { validateSnapshot, normalizeHistory } from '../public/shared/history.mjs';
import { newCode, encryptSnapshot, decryptSnapshot } from '../public/shared/sync.mjs';

const bench = (reps, weight = 22500, date = '2026-12-14') => [{
  id:'sbd-bench', unit:'lb', sets:[{ date, week:date, reps, weight }],
}];
const sampleSingles = { bulgarian: {events: [
  { id:'s', source:'bulgarian', exercise:'backSquat', singleCompleted:true, weight:315, date:'2026-12-14' },
  { id:'b', source:'bulgarian', exercise:'benchPress', singleCompleted:true, weight:265, date:'2026-12-14' },
  { id:'d', source:'bulgarian', exercise:'deadlift', singleCompleted:true, weight:365, date:'2026-12-14' },
]} };
function scored(reps, weight, date) {
  const amrap = normalizeHistory('amrap', bench(reps, weight, date));
  const data = dashboard({ ...sampleSingles, amrap }, '2026-12-14');
  return { amrap, data, lift:data.strength.potential.lifts.find(e => e.id === 'benchPress') };
}
test('225 x 12 gives 315 estimated only; all actual singles and earned power stay unchanged', () => {
  const { data, lift } = scored(12);
  const baseline = dashboard(sampleSingles, '2026-12-14');
  assert.equal(lift.evidence.estimated, 315);
  assert.equal(lift.projected, 315);
  assert.equal(data.strength.records.benchPress.weight, 265);
  assert.deepEqual(data.strength.progression, baseline.strength.progression);
  assert.equal(data.strength.potential.total, 995);
});
test('zero, one, high, future and corrected evidence', () => {
  assert.equal(scored(0).lift.evidence, null);
  assert.equal(scored(1).lift.evidence.estimated, 225);
  assert.equal(scored(19).lift.evidence.estimated, 315);
  assert.equal(scored(19).lift.evidence.reps, 19);
  assert.equal(scored(12, 22500, '2026-12-21').lift.evidence, null);
  assert.equal(scored(12).amrap.events[0].id, scored(6, 20000).amrap.events[0].id);
  assert.equal(scored(6, 20000).lift.evidence.estimated, 240);
});
test('ignores local accessories and rejects forged singles, duplicates and invalid weeks', () => {
  const data = [...bench(12), { id: 'curl', unit: 'kg', sets:[] }];
  const snapshot = normalizeHistory('amrap', data);
  assert.equal(snapshot.events.length, 1);
  assert.throws(() => validateSnapshot({ ...snapshot, events: [{...snapshot.events[0], singleCompleted:true}] }, 'amrap'));
  assert.throws(() => validateSnapshot({ ...snapshot, events: [...snapshot.events, ...snapshot.events] }, 'amrap'));
  data[0].sets[0].week = '2026-12-07';
  assert.throws(() => normalizeHistory('amrap', data));
});
test('encrypted AMRAP snapshots round trip without altering other source contracts', async () => {
  const snapshot = scored(12).amrap;
  const code = newCode(), cipher = await encryptSnapshot(code, snapshot);
  assert.deepEqual(await decryptSnapshot(code, cipher, 'amrap'), snapshot);
  await assert.rejects(decryptSnapshot(code, cipher, 'smolov'));
});
