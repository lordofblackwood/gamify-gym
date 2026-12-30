import { useState } from "react";
import { ActivityList, weight } from "./Dashboard";
import { SOURCE_NAMES } from "../../public/shared/history.mjs";

function csvCell(value) {
  let text = String(value ?? "");
  if (typeof value === "string" && /^(?:[\t\r\n]|\s*[=+@-])/.test(text)) {
    text = "'" + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}

function downloadHistory(events, unit) {
  const rows = [
    [
      "Date",
      "Tracker",
      "Exercise",
      "Variation",
      "Set type",
      "Load",
      "Unit",
      "Sets",
      "Reps per set",
      "Outcome",
    ],
  ];
  for (const e of events) {
    const convert = e.weight != null && e.unit === "lb" && unit === "kg";
    const load = convert
      ? Number((e.weight / 2.2046226218).toFixed(1))
      : e.weight;
    rows.push([
      e.date,
      SOURCE_NAMES[e.source],
      e.name,
      e.variant,
      e.kind,
      load ?? e.weightLabel,
      load == null ? "" : convert ? "kg" : e.unit,
      e.sets,
      e.actualReps?.join(" + ") ?? e.reps,
      e.outcome ?? (e.success ? "completed" : "failed"),
    ]);
  }
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "powerlevel-training-history.csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function History({ data, unit, onUnit }) {
  const [source, setSource] = useState("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(30);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const events = data.events.filter(
    (e) =>
      (source === "all" || e.source === source) &&
      terms.every((term) =>
        `${e.name} ${e.variant || ""}`.toLowerCase().includes(term),
      ),
  );
  return (
    <>
      <div className="page-heading">
        <h1>Your training story.</h1>
        <p>
          {data.consistency.totalDays} training{" "}
          {data.consistency.totalDays === 1 ? "day" : "days"}. Every effort
          accounted for.
        </p>
      </div>
      <div className="history-controls">
        <div className="filter-rail">
          {[
            ["all", "All training"],
            ["bulgarian", "Main lifts"],
            ["smolov", "Smolov SBD"],
            ["amrap", "Weekly AMRAP"],
            ["accessory", "Accessories"],
            ["bodyweight", "Bodyweight"],
          ].map(([id, label]) => (
            <button
              key={id}
              className={source === id ? "active" : ""}
              onClick={() => {
                setSource(id);
                setLimit(30);
              }}
              aria-pressed={source === id}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="unit-label">
          Units
          <select
            aria-label="Display weight units"
            value={unit}
            onChange={(e) => onUnit(e.target.value)}
          >
            <option value="lb">lb</option>
            <option value="kg">kg</option>
          </select>
        </label>
      </div>
      <section className="panel history-panel">
        <div className="button-row">
          <input
            type="search"
            aria-label="Search training history by exercise or variation"
            placeholder="Find exercise or variation"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(30);
            }}
          />
          {query && (
            <button
              className="text-button"
              onClick={() => {
                setQuery("");
                setLimit(30);
              }}
            >
              Clear search
            </button>
          )}
        </div>
        {data.events.length > 0 && (
          <div className="button-row">
            <p className="small muted" role="status">
              {events.length} matching{" "}
              {events.length === 1 ? "entry" : "entries"}
            </p>
            <button
              className="text-button"
              disabled={!events.length}
              onClick={() => downloadHistory(events, unit)}
            >
              Download CSV
            </button>
          </div>
        )}
        {data.events.length && !events.length ? (
          <p className="empty-copy">
            No entries match. Try another exercise or tracker.
          </p>
        ) : (
          <ActivityList events={events} unit={unit} limit={limit} />
        )}
        {events.length > limit ? (
          <button className="text-button" onClick={() => setLimit(limit + 30)}>
            Show 30 more
          </button>
        ) : null}
      </section>
      {data.bodyweight.length > 0 ? (
        <section className="panel accessories">
          <div className="section-heading">
            <h2>BODYWEIGHT BEST SESSIONS</h2>
          </div>
          {data.bodyweight.map((e) => (
            <div className="accessory-row" key={`${e.exercise}:${e.variant}`}>
              <span>
                {e.name}
                <small> · {e.variant}</small>
              </span>
              <strong>
                {e.totalReps} reps<small> · {e.actualReps.join(" + ")}</small>
              </strong>
            </div>
          ))}
          <p className="small muted">
            Most completed reps in one session per variation. Bodyweight work
            contributes to consistency and stays separate from your barbell
            strength total.
          </p>
        </section>
      ) : null}
      {data.accessories.length > 0 ? (
        <section className="panel accessories">
          <div className="section-heading">
            <h2>ACCESSORY PERSONAL BESTS</h2>
          </div>
          {data.accessories.map((e) => (
            <div className="accessory-row" key={`${e.exercise}:${e.unit}`}>
              <span>{e.name}</span>
              <strong>
                {e.unit === "lb"
                  ? `${weight(e.weight, unit)} ${unit}`
                  : e.weight != null
                    ? `${e.weight} ${e.unit}`
                    : e.weightLabel}
                {e.sets && e.reps ? (
                  <small>
                    {" "}
                    · {e.sets} × {e.reps}
                  </small>
                ) : null}
              </strong>
            </div>
          ))}
          <p className="small muted">
            Accessories contribute to consistency. Machine, dumbbell and timed
            records remain separate from the three-lift strength total.
          </p>
        </section>
      ) : null}
    </>
  );
}
