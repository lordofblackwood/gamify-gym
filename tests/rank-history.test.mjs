import test from "node:test";
import assert from "node:assert/strict";
import { shiftDate } from "../public/shared/history.mjs";
import { consistency, rankHistory } from "../src/lib/scoring.mjs";

const first = "2025-12-22"; // Monday
const day = (offset) => shiftDate(first, offset);
const event = (offset) => ({ date: day(offset), countsDay: true });
const replay = (events, offset, target) =>
  rankHistory(consistency(events, day(offset), target));

test("empty, skipped, future and unfinished weeks do not create a weekly rank", () => {
  for (const events of [
    [],
    [{ ...event(-7), countsDay: false }],
    [event(8)],
    [event(0), event(6)],
  ]) {
    assert.deepEqual(replay(events, 6), { points: [], best: null });
  }
  const { points, best } = replay([event(6), event(7)], 7);
  assert.equal(points.length, 1);
  assert.equal(best.date, day(7));
  assert.equal(best.change, null);
  assert.equal(best.score, (0.25 / 12) * 100);
});

test("every Monday matches the dashboard across targets, year and DST boundaries", () => {
  const events = Array.from({ length: 380 }, (_, i) => event(i)).filter(
    (_, i) => i % 5 < 3 && (i < 90 || i > 150),
  );
  events.push(
    { ...event(0), source: "smolov" },
    { ...event(3), countsDay: false },
    { ...event(4), success: false },
  );
  for (let target = 2; target <= 7; target++) {
    const { points } = replay(events, 365, target);
    assert.equal(points.length, 52);
    points.forEach((point, i) => {
      assert.equal(point.date, day((i + 1) * 7));
      const expected = consistency(events, point.date, target);
      for (const key of ["rank", "division", "lp", "score", "progress"])
        assert.equal(point[key], expected[key]);
    });
  }
});

test("first tied best, promotions and inactivity demotions survive long gaps", () => {
  const events = Array.from({ length: 13 }, (_, i) => [
    event(7 * i),
    event(7 * i + 1),
  ]).flat();
  const { points, best } = replay(events, 7 * 26, 2);
  assert.equal(best.rank.name, "Challenger");
  assert.equal(best.date, day(7 * 12));
  assert.equal(best.change, "Promotion");
  assert.equal(points[12].change, null);
  assert.equal(points[13].change, "Demotion");
  assert.equal(points[24].rank.name, "Iron");
  assert.equal(points[24].score, 0);
  assert.equal(points[25].change, null);
});

test("division changes count, LP alone does not, and corrections update the peak", () => {
  const events = [event(0), event(7), event(14), event(21)];
  const { points, best } = replay(events, 28, 4);
  assert.equal(points[0].division, "IV");
  assert.equal(points[1].division, "III");
  assert.equal(points[1].change, "Promotion");
  assert.equal(points[2].change, null);
  assert.notEqual(points[1].lp, points[2].lp);
  assert.equal(best.date, day(28));
  const corrected = replay(events.slice(0, -1), 28, 4);
  assert.equal(corrected.best.date, day(21));
  assert.equal(corrected.points[3].change, null);
});
