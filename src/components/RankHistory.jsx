import { useMemo, useState } from "react";
import { rankHistory, RANKS } from "../lib/scoring.mjs";
import { Icon } from "./Icons";
import "./RankHistory.css";

const formatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});
function dateLabel(date) {
  return formatter.format(new Date(date + "T12:00:00"));
}
function standing(point) {
  return (
    [point.rank.name, point.division].filter(Boolean).join(" ") +
    " · " +
    point.lp +
    " LP"
  );
}

// Equal vertical space per tier, including fractional progress through divisions.
// LP resets at promotion, so plotting LP alone would show a drop.
function y(point) {
  const top = RANKS.length - 1;
  const level = point.rank.index + (point.next ? point.progress / 100 : 0);
  return 100 * (1 - level / top);
}

function RankChart({ points }) {
  const [date, select] = useState(null);
  const last = points.length - 1;
  if (last === 0) {
    return (
      <p className="small muted rank-start">
        Your chart will start with the next weekly update.
      </p>
    );
  }
  const selected = points.findIndex((p) => p.date === date);
  const index = selected < 0 ? last : selected;
  const current = points[index];
  const x = (i) => (100 * i) / last;
  const path = points.map((p, i) => x(i) + "," + y(p)).join(" ");
  const choose = (i) => select(i === last ? null : points[i].date);
  return (
    <>
      <div className="rank-plot">
        <div className="rank-axis small muted" aria-hidden="true">
          {[9, 6, 3, 0].map((i) => (
            <span key={i}>{RANKS[i].name}</span>
          ))}
        </div>
        <div className="rank-trace">
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="rank-fill" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="currentColor" stopOpacity=".28" />
                <stop offset="1" stopColor="currentColor" stopOpacity=".03" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3].map((i) => (
              <line
                key={i}
                x1="0"
                x2="100"
                y1={(i * 100) / 3}
                y2={(i * 100) / 3}
                stroke="var(--border)"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <polygon
              fill="url(#rank-fill)"
              points={"0,100 " + path + " 100,100"}
            />
            <polyline
              points={path}
              vectorEffect="non-scaling-stroke"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </svg>
          <div
            aria-hidden="true"
            className="rank-cursor"
            style={{ left: x(index) + "%" }}
          >
            <span style={{ top: y(current) + "%" }} />
          </div>
          <input
            type="range"
            aria-label="Browse weekly ranks"
            aria-valuetext={dateLabel(current.date) + ", " + standing(current)}
            min="0"
            max={last}
            value={index}
            onChange={(e) => choose(Number(e.target.value))}
          />
        </div>
        <div className="rank-dates small muted" aria-hidden="true">
          <span>{dateLabel(points[0].date)}</span>
          <span>{dateLabel(points[last].date)}</span>
        </div>
      </div>
      <div className="rank-selection">
        <button
          className="icon-button"
          aria-label="Previous week"
          disabled={index === 0}
          onClick={() => choose(index - 1)}
        >
          <Icon name="arrow" size={18} />
        </button>
        <div aria-live="polite" aria-atomic="true">
          <time className="small muted" dateTime={current.date}>
            {dateLabel(current.date)}
          </time>
          <strong style={{ color: current.rank.color }}>
            {standing(current)}
          </strong>
        </div>
        <button
          className="icon-button"
          aria-label="Next week"
          disabled={index === last}
          onClick={() => choose(index + 1)}
        >
          <Icon name="arrow" size={18} />
        </button>
      </div>
    </>
  );
}

export function RankHistory({ data }) {
  const { points, best } = useMemo(() => rankHistory(data), [data]);
  const changes = points.filter((p) => p.change).reverse();
  return (
    <section aria-labelledby="rank-history-heading" className="rank-history">
      <div className="section-heading">
        <h2 id="rank-history-heading">RANK HISTORY</h2>
        <span className="small muted">
          {points.length === 1 ? "1 week" : points.length + " weeks"}
        </span>
      </div>
      <div className="panel">
        {!best ? (
          <p className="muted">
            Your first weekly rank will appear the Monday after your first
            training day.
          </p>
        ) : (
          <>
            <div className="rank-peak">
              <span className="eyebrow">Personal best</span>
              <strong style={{ color: best.rank.color }}>
                {standing(best)}
              </strong>
              <time className="small muted" dateTime={best.date}>
                First reached {dateLabel(best.date)}
              </time>
            </div>
            <RankChart points={points} />
            <p className="small muted">
              Each Monday shows the previous 12 weeks. All ranks use your
              current target of {data.target} days per week.
            </p>
            {changes.length ? (
              <details>
                <summary>Rank changes ({changes.length})</summary>
                <ol>
                  {changes.map((point) => (
                    <li key={point.date}>
                      <div>
                        <strong>{point.change}</strong>
                        <time className="small muted" dateTime={point.date}>
                          {dateLabel(point.date)}
                        </time>
                      </div>
                      <span style={{ color: point.rank.color }}>
                        {standing(point)}
                      </span>
                    </li>
                  ))}
                </ol>
              </details>
            ) : (
              <p className="small muted">No promotions or demotions yet.</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
