import { useEffect, useMemo, useState } from "react";
import { DOCX_TYPE, docxName } from "../lib/docx";
import { downloadBytes } from "../lib/download";
import { NAME_MAX } from "../lib/limits";
import { dayCount, DAYS, DAYS_SHORT, fmtDuration, kidIndex, LENGTHS, MAX_KIDS, weekTotals } from "../lib/schedule/calc";
import { clear, emptyData, hasContent, load, newBlock, newKid, newSubject, nextBlock, save } from "../lib/schedule/store";
import type { Block, ScheduleData, ScheduleKind, SubjectRow } from "../lib/schedule/types";
import { check, scheduleFilename, type Problem } from "../lib/schedule/validate";
import { Segmented } from "./Segmented";
import { UndoNote } from "./UndoNote";
import { useUndo } from "./useUndo";

type SetData = (patch: Partial<ScheduleData>) => void;
type ErrorFor = (field: string) => string | undefined;

const focusField = (field: string) => requestAnimationFrame(() => document.getElementById(`f-${field}`)?.focus());

export function ScheduleMaker() {
  // localStorage is read once, before the first render (this is a client-only app).
  const [initial] = useState(() => {
    const saved = load();
    return saved && hasContent(saved) ? saved : null;
  });
  const [data, setData] = useState<ScheduleData>(() => initial ?? emptyData());
  const [returning, setReturning] = useState(Boolean(initial));
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => save(data), [data]);

  const problems = useMemo(() => check(data), [data]);
  const set: SetData = (patch) => setData((d) => ({ ...d, ...patch }));
  const touch = (field: string) => setTouched((t) => (t.has(field) ? t : new Set(t).add(field)));
  const errorFor: ErrorFor = (field) => (attempted || touched.has(field) ? problems.find((p) => p.field === field)?.message : undefined);

  const make = async (kind: "pdf" | "word" | "blank") => {
    if (kind !== "blank" && problems.length) {
      setAttempted(true);
      focusField(problems[0].field);
      return;
    }
    setBusy(kind);
    setNote("");
    try {
      if (kind === "word") {
        const { scheduleDocx } = await import("../lib/schedule/docx");
        downloadBytes(scheduleDocx(data), docxName(scheduleFilename(data)), DOCX_TYPE);
        return;
      }
      const { buildSchedulePdf } = await import("../lib/schedule/pdf");
      const built = kind === "blank" ? await buildSchedulePdf(emptyData(), { blank: true }) : await buildSchedulePdf(data);
      downloadBytes(built.bytes, kind === "blank" ? "Blank-Homeschool-Schedule.pdf" : scheduleFilename(data), "application/pdf");
      const notes = [];
      if (kind !== "blank" && built.missing.length) notes.push(`These characters can’t be printed and show as “?”: ${built.missing.join(" ")}`);
      if (kind !== "blank" && built.layout.pages.length > 1) notes.push(`It runs to ${built.layout.pages.length} pages. Fewer or shorter blocks keep it on one.`);
      setNote(notes.join(" "));
    } catch {
      setNote("Something went wrong making the file. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const onClear = () => {
    if (!window.confirm("Clear this schedule from this browser?")) return;
    clear();
    setData(emptyData());
    setReturning(false);
    setAttempted(false);
    setTouched(new Set());
    setNote("");
  };

  const totals = weekTotals(data);

  return (
    <main className="wrap">
      <header className="hero">
        <h1>Free homeschool schedule template</h1>
        <p className="lead">Type your week, by time or by subject, for one child or several. Print it, or download it as Word to change it later.</p>
        {returning && <p className="welcome">Welcome back. Your schedule is saved in this browser.</p>}
      </header>

      <section className="card" aria-labelledby="setup-h">
        <h2 id="setup-h">
          <span className="num">1</span> Set up
        </h2>
        <SetupStep data={data} set={set} errorFor={errorFor} touch={touch} />
      </section>

      <section className="card" aria-labelledby="week-h">
        <h2 id="week-h">
          <span className="num">2</span> Your week
        </h2>
        <WeekStep data={data} set={set} errorFor={errorFor} touch={touch} />
      </section>

      <section className="card actions" aria-labelledby="get-h">
        <h2 id="get-h">
          <span className="num">3</span> Print it
        </h2>
        <p className="meta">
          {data.kind === "time" ? "By time" : "By subject"} · {dayCount(data)} days ·{" "}
          {totals.map((t) => (t.name ? `${t.name.split(/\s+/)[0]} ${fmtDuration(t.minutes)}` : `${fmtDuration(t.minutes)} a week`)).join(" · ")}
        </p>
        {attempted && problems.length > 0 && <ProblemList problems={problems} />}
        <div className="row">
          <button type="button" className="btn primary" onClick={() => make("pdf")} disabled={busy !== null}>
            {busy === "pdf" ? "Making your schedule…" : "Download PDF"}
          </button>
          <button type="button" className="btn" onClick={() => make("word")} disabled={busy !== null}>
            Download Word
          </button>
          <button type="button" className="btn ghost" onClick={() => make("blank")} disabled={busy !== null}>
            Blank printable PDF
          </button>
        </div>
        <p className={note ? "meta" : "sr-only"} role="status" aria-live="polite">
          {note}
        </p>
        <p className="meta">US Letter, landscape. {data.kind === "subject" ? "Tick each box as it’s done." : "Blocks print in time order."} Your schedule is saved in this browser only.</p>
        {hasContent(data) && (
          <button type="button" className="link danger" onClick={onClear}>
            Clear schedule
          </button>
        )}
      </section>
    </main>
  );
}

function ProblemList({ problems }: { problems: Problem[] }) {
  return (
    <div className="problems" role="alert">
      <p>Before you print:</p>
      <ul>
        {problems.map((p) => (
          <li key={p.field + p.hint}>
            <button type="button" className="link" onClick={() => focusField(p.field)}>
              {p.hint}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type StepProps = { data: ScheduleData; set: SetData; errorFor: ErrorFor; touch: (field: string) => void };

function SetupStep({ data: d, set, errorFor, touch }: StepProps) {
  const undo = useUndo();
  const addKid = () => {
    const k = newKid();
    set({ kids: [...d.kids, k] });
    focusField(`kid-${k.id}`);
  };
  const removeKid = (id: string, name: string) => {
    const before = d;
    // Rows that were this child's go back to everyone.
    set({
      kids: d.kids.filter((k) => k.id !== id),
      blocks: d.blocks.map((b) => (b.who === id ? { ...b, who: "all" } : b)),
      subjects: d.subjects.map((s) => (s.who === id ? { ...s, who: "all" } : s)),
    });
    undo.push(name || "the child", () => set(before));
  };
  return (
    <div className="stack">
      <div className="grid2">
        <Segmented<ScheduleKind>
          legend="Lay it out"
          value={d.kind}
          options={[
            { value: "time", label: "By time" },
            { value: "subject", label: "By subject" },
          ]}
          onChange={(kind) => set({ kind })}
        />
        <Segmented<"5" | "6">
          legend="Days"
          value={d.saturday ? "6" : "5"}
          options={[
            { value: "5", label: "Monday to Friday" },
            { value: "6", label: "Add Saturday" },
          ]}
          onChange={(v) => set({ saturday: v === "6" })}
        />
      </div>
      <p className="meta">
        {d.kind === "time" ? "By time: rows are time blocks, and you type a subject into each day." : "By subject: rows are subjects, and you pick the days. It prints as a checklist to tick off."}
      </p>

      <Segmented<"shared" | "kids">
        legend="Children"
        value={d.perChild ? "kids" : "shared"}
        options={[
          { value: "shared", label: "One shared schedule" },
          { value: "kids", label: "A colour per child" },
        ]}
        onChange={(v) => set({ perChild: v === "kids" })}
      />
      {d.perChild && (
        <>
          <ul className="kids">
            {d.kids.map((k, i) => {
              const field = `kid-${k.id}`;
              const err = errorFor(field);
              return (
                <li key={k.id}>
                  <label htmlFor={`f-${field}`}>Child {i + 1}</label>
                  <div className="kid-row">
                    <span className={`dot c${i % 6}`} aria-hidden />
                    <input
                      id={`f-${field}`}
                      maxLength={NAME_MAX}
                      placeholder="Name"
                      value={k.name}
                      aria-invalid={err ? true : undefined}
                      aria-describedby={err ? `e-${field}` : undefined}
                      onChange={(e) => set({ kids: d.kids.map((x) => (x.id === k.id ? { ...x, name: e.target.value } : x)) })}
                      onBlur={() => touch(field)}
                    />
                    {d.kids.length > 1 && (
                      <button type="button" className="icon-btn" onClick={() => removeKid(k.id, k.name.trim())} aria-label={`Remove ${k.name.trim() || `child ${i + 1}`}`}>
                        <TrashIcon />
                      </button>
                    )}
                  </div>
                  {err && (
                    <p className="error" id={`e-${field}`}>
                      {err}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="row">
            <button type="button" className="btn" onClick={addKid} disabled={d.kids.length >= MAX_KIDS}>
              + Add a child
            </button>
            <p className="meta">Up to {MAX_KIDS}. Each child gets a colour on the page; rows for everyone stay grey.</p>
          </div>
          <UndoNote undo={undo} />
        </>
      )}
    </div>
  );
}

function WhoSelect({ d, value, onChange, label }: { d: ScheduleData; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <select aria-label={label} value={d.kids.some((k) => k.id === value) ? value : "all"} onChange={(e) => onChange(e.target.value)}>
      <option value="all">Everyone</option>
      {d.kids.map((k, i) => (
        <option key={k.id} value={k.id}>
          {k.name.trim() || `Child ${i + 1}`}
        </option>
      ))}
    </select>
  );
}

function LengthSelect({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {LENGTHS.map((m) => (
        <option key={m} value={m}>
          {m} min
        </option>
      ))}
    </select>
  );
}

function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WeekStep({ data: d, set, errorFor, touch }: StepProps) {
  const undo = useUndo();
  const days = dayCount(d);
  const kids = d.perChild;
  const totals = weekTotals(d);

  const setBlock = (id: string, patch: Partial<Block>) => set({ blocks: d.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  const setSubject = (id: string, patch: Partial<SubjectRow>) => set({ subjects: d.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const remove = (label: string, patch: Partial<ScheduleData>) => {
    const before = { blocks: d.blocks, subjects: d.subjects };
    set(patch);
    undo.push(label, () => set(before));
  };
  const clearAll = () => remove("everything in the week", d.kind === "time" ? { blocks: [newBlock("08:30", 30)] } : { subjects: [newSubject()] });
  const tint = (who: string) => {
    const i = kidIndex(d, who);
    return kids && who !== "all" && i >= 0 ? `tint c${i % 6}` : "";
  };
  const add = () => {
    if (d.kind === "time") {
      const b = nextBlock(d.blocks);
      set({ blocks: [...d.blocks, b] });
      focusField(`cell-${b.id}-0`);
    } else {
      const s = newSubject();
      set({ subjects: [...d.subjects, s] });
      focusField(`subject-${s.id}`);
    }
  };
  const weekErr = d.kind === "time" ? errorFor(`cell-${d.blocks[0]?.id ?? "none"}-0`) : undefined;

  return (
    <div className="stack">
      <div className="table-scroll">
        {d.kind === "time" ? (
          <table className="week time">
            <caption className="sr-only">Time blocks for each day</caption>
            <thead>
              <tr>
                <th scope="col" className="w-start">
                  Start
                </th>
                <th scope="col" className="w-len">
                  Length
                </th>
                {kids && (
                  <th scope="col" className="w-who">
                    For
                  </th>
                )}
                {DAYS_SHORT.slice(0, days).map((n, i) => (
                  <th key={n} scope="col">
                    <abbr title={DAYS[i]}>{n}</abbr>
                  </th>
                ))}
                <th scope="col" className="w-x">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {d.blocks.map((b, r) => {
                const err = errorFor(`start-${b.id}`);
                const t = tint(b.who);
                return (
                  <tr key={b.id}>
                    <td>
                      <input
                        id={`f-start-${b.id}`}
                        type="time"
                        aria-label={`Start of block ${r + 1}`}
                        aria-invalid={err ? true : undefined}
                        value={b.start}
                        onChange={(e) => setBlock(b.id, { start: e.target.value })}
                        onBlur={() => touch(`start-${b.id}`)}
                      />
                      {err && <p className="error">{err}</p>}
                    </td>
                    <td>
                      <LengthSelect label={`Length of block ${r + 1}`} value={b.minutes} onChange={(minutes) => setBlock(b.id, { minutes })} />
                    </td>
                    {kids && (
                      <td>
                        <WhoSelect d={d} value={b.who} onChange={(who) => setBlock(b.id, { who })} label={`Who block ${r + 1} is for`} />
                      </td>
                    )}
                    {b.cells.slice(0, days).map((c, i) => (
                      <td key={i}>
                        <input
                          id={`f-cell-${b.id}-${i}`}
                          aria-label={`${DAYS[i]}, block ${r + 1}`}
                          maxLength={NAME_MAX}
                          className={c.trim() ? t : undefined}
                          placeholder="–"
                          value={c}
                          onChange={(e) => setBlock(b.id, { cells: b.cells.map((x, j) => (j === i ? e.target.value : x)) })}
                        />
                      </td>
                    ))}
                    <td>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => remove(`the ${b.start || "untimed"} block`, { blocks: d.blocks.filter((x) => x.id !== b.id) })}
                        aria-label={`Remove block ${r + 1}`}
                      >
                        <TrashIcon />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {d.blocks.length === 0 && (
                <tr>
                  <td colSpan={days + 4} className="empty">
                    No blocks yet. Add one to start your week.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="week subject">
            <caption className="sr-only">Subjects and the days they’re done</caption>
            <thead>
              <tr>
                <th scope="col">Subject</th>
                <th scope="col" className="w-len">
                  Each day
                </th>
                {kids && (
                  <th scope="col" className="w-who">
                    For
                  </th>
                )}
                {DAYS_SHORT.slice(0, days).map((n, i) => (
                  <th key={n} scope="col" className="w-day">
                    <abbr title={DAYS[i]}>{n}</abbr>
                  </th>
                ))}
                <th scope="col" className="w-x">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {d.subjects.map((s, r) => {
                const err = errorFor(`days-${s.id}`) ?? errorFor(`subject-${s.id}`);
                const label = s.name.trim() || `subject ${r + 1}`;
                return (
                  <tr key={s.id}>
                    <td>
                      <input
                        id={`f-subject-${s.id}`}
                        aria-label={`Subject ${r + 1}`}
                        maxLength={NAME_MAX}
                        placeholder="Subject"
                        value={s.name}
                        onChange={(e) => setSubject(s.id, { name: e.target.value })}
                        onBlur={() => touch(`subject-${s.id}`)}
                        aria-invalid={err ? true : undefined}
                      />
                      {err && <p className="error">{err}</p>}
                    </td>
                    <td>
                      <LengthSelect label={`Minutes for ${label}`} value={s.minutes} onChange={(minutes) => setSubject(s.id, { minutes })} />
                    </td>
                    {kids && (
                      <td>
                        <WhoSelect d={d} value={s.who} onChange={(who) => setSubject(s.id, { who })} label={`Who ${label} is for`} />
                      </td>
                    )}
                    {s.days.slice(0, days).map((on, i) => (
                      <td key={i} className="center">
                        <button
                          id={i === 0 ? `f-days-${s.id}` : undefined}
                          type="button"
                          className="tick"
                          aria-pressed={on}
                          aria-label={`${label} on ${DAYS[i]}`}
                          onClick={() => setSubject(s.id, { days: s.days.map((x, j) => (j === i ? !x : x)) })}
                        >
                          {on && (
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                              <path d="M3.3 8.6l2.9 2.9 6.5-6.9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </button>
                      </td>
                    ))}
                    <td>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => remove(s.name.trim() || "the subject", { subjects: d.subjects.filter((x) => x.id !== s.id) })}
                        aria-label={`Remove ${label}`}
                      >
                        <TrashIcon />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {d.subjects.length === 0 && (
                <tr>
                  <td colSpan={days + 4} className="empty">
                    No subjects yet. Add one to start your week.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <div className="row">
        <button type="button" className="btn" onClick={add}>
          + {d.kind === "time" ? "Add a block" : "Add a subject"}
        </button>
        <button type="button" className="btn ghost" onClick={clearAll}>
          Clear all
        </button>
      </div>
      <UndoNote undo={undo} />
      {weekErr && <p className="error">{weekErr}</p>}

      <dl className="totals" aria-live="polite">
        {totals.map((t) => (
          <div key={t.id}>
            <dt>
              {t.name && <span className={`dot c${kidIndex(d, t.id) % 6}`} aria-hidden />}
              {t.name ? `${t.name}, this week` : "This week"}
            </dt>
            <dd>{fmtDuration(t.minutes)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
