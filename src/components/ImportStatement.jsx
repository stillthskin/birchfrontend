import { Fragment, useMemo, useState } from "react";
import { api } from "../api/index.js";
import { fmt, fd, memberNo } from "../lib.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const STATUS = { new: ["Ready", "b-ok"], unmatched: ["Choose member", "b-wait"], ambiguous: ["Several matches", "b-wait"], duplicate: ["Duplicate", "b-bad"] };
const FILTERS = [["all", "All"], ["new", "Ready"], ["todo", "Needs a member"], ["duplicate", "Duplicates"]];

// Admin: upload the Bank of Africa statement (CSV/Excel), check the matches, then import.
// The server matches each line to a member by member number, member id, phone or name, and flags lines already recorded.
function ImportStatement({ user, d, say }) {
  const [file, setFile] = useState(null);
  const [prev, setPrev] = useState(null);
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [k, setK] = useState(0);

  const members = useMemo(() => d.users.filter((u) => u.status === "active" && u.id !== user.id).sort((a, b) => a.name.localeCompare(b.name)), [d.users, user.id]);
  const nameOf = (id) => members.find((m) => m.id === id)?.name;

  const read = async (e) => {
    e.preventDefault();
    if (!file) return say("Choose the statement file");
    setBusy(true); setResult(null);
    try {
      const p = await api.previewStatement(file);
      setPrev(p);
      setRows(p.rows.map((r) => ({ ...r, on: r.status === "new" && !r.selfPayment })));
      setFilter("all");
    } catch (err) { say(err.message); }
    setBusy(false);
  };

  const update = (line, patch) => setRows((rs) => rs.map((r) => r.line === line ? { ...r, ...patch } : r));
  const pickMember = (r, id) => {
    const userId = id ? +id : null;
    // First payment of this member in this month counts as the monthly contribution.
    const taken = rows.some((x) => x.line !== r.line && x.on && x.userId === userId && x.period === r.period && x.type === "monthly");
    update(r.line, { userId, on: !!userId && userId !== user.id, type: taken ? "voluntary" : "monthly", memberName: nameOf(userId), status: r.status === "duplicate" ? "duplicate" : userId ? "new" : r.status });
  };

  const chosen = rows.filter((r) => r.on && r.userId && r.status !== "duplicate");
  const total = chosen.reduce((a, r) => a + +r.amount, 0);
  const counts = { new: rows.filter((r) => r.status === "new").length, todo: rows.filter((r) => !r.userId && r.status !== "duplicate").length, duplicate: rows.filter((r) => r.status === "duplicate").length };
  const shown = rows.filter((r) => filter === "all" || (filter === "todo" ? !r.userId && r.status !== "duplicate" : r.status === filter));

  // Amount for each month of each year, for the lines that will be imported.
  const grid = useMemo(() => {
    const g = {};
    chosen.forEach((r) => { const [y, m] = r.period.split("-"); (g[y] ||= Array(12).fill(0))[+m - 1] += +r.amount; });
    return Object.entries(g).sort(([a], [b]) => a.localeCompare(b));
  }, [rows]);

  const doImport = async () => {
    if (!chosen.length) return say("Tick at least one line with a member");
    setBusy(true);
    try {
      const r = await api.importStatement({ fileName: prev.fileName, fileSha256: prev.fileSha256, rows: chosen.map(({ line, date, amount, ref, bankRef, narrative, userId, type, period }) => ({ line, date, amount, ref, bankRef, narrative, userId, type, period })) });
      setResult(r); setPrev(null); setRows([]); setFile(null); setK(k + 1);
      say(r.imported + " payments imported");
    } catch (err) { say(err.message); }
    setBusy(false);
  };

  return (
    <>
      <div className="hd"><div><h1>Import bank statement</h1><div className="muted">Upload the Bank of Africa statement as CSV or Excel. Payments are matched to members by member number, member id, phone number or name. Lines already recorded are skipped.</div></div></div>

      <div className="card" style={{ marginBottom: 16 }}>
        <form onSubmit={read} className="row" style={{ gap: 12, alignItems: "end", flexWrap: "wrap" }}>
          <label style={{ flex: "1 1 260px" }}>Statement file (.csv, .xlsx, .xls)<input key={k} type="file" accept=".csv,.xlsx,.xls,.txt" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
          <button className="btn" disabled={busy || !file}>{busy && !prev ? "Reading…" : "Read statement"}</button>
        </form>
        <div className="muted" style={{ marginTop: 8 }}>Ask members to put their member number (for example BIR00012) in the paybill account field, so payments match automatically.</div>
      </div>

      {result && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginTop: 0 }}>Imported {result.imported} payments, {fmt(result.amount)}</h3>
          {result.recordedAsVoluntary > 0 && <div className="muted">{result.recordedAsVoluntary} were recorded as voluntary because that month's monthly contribution was already paid.</div>}
          {result.skipped.length > 0 && <><div className="muted" style={{ marginTop: 8 }}>Skipped {result.skipped.length}:</div>
            <ul className="muted" style={{ margin: "4px 0 0" }}>{result.skipped.slice(0, 20).map((s) => <li key={s.line + s.ref}>Line {s.line} ({s.ref}): {s.reason}</li>)}</ul></>}
        </div>
      )}

      {prev && (
        <>
          {prev.previousImports.length > 0 && <div className="card" style={{ marginBottom: 16, borderColor: "#c8962a" }}>This exact file was imported before ({fd(prev.previousImports[0].uploadedAt)}). Lines already recorded are marked as duplicates and will not be imported again.</div>}
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div><b>{prev.fileName}</b><div className="muted">{rows.length} payments in · {counts.new} ready · {counts.todo} need a member · {counts.duplicate} duplicates{prev.skippedLines ? " · " + prev.skippedLines + " other lines (debits, totals) ignored" : ""}</div>
                <div className="muted">Columns used: date "{prev.columns.date}", amount "{prev.columns.credit}"{prev.columns.reference ? ", reference \"" + prev.columns.reference + "\"" : ""}{prev.columns.description ? ", details \"" + prev.columns.description + "\"" : ""}</div></div>
              <button className="btn" disabled={busy || !chosen.length} onClick={doImport}>{busy ? "Importing…" : `Import ${chosen.length} (${fmt(total)})`}</button>
            </div>
          </div>

          {grid.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h3 style={{ marginTop: 0 }}>To be imported, by month</h3>
              <div className="scroll"><table>
                <thead><tr><th>Year</th>{MONTHS.map((m) => <th key={m} className="n">{m}</th>)}<th className="n">Total</th></tr></thead>
                <tbody>{grid.map(([y, ms]) => <tr key={y}><td>{y}</td>{ms.map((v, i) => <td key={i} className="n">{v ? fmt(v) : "-"}</td>)}<td className="n"><b>{fmt(ms.reduce((a, b) => a + b, 0))}</b></td></tr>)}</tbody>
              </table></div>
            </div>
          )}

          <div className="row" style={{ gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            {FILTERS.map(([id, label]) => <button key={id} className={"btn" + (filter === id ? "" : " alt")} onClick={() => setFilter(id)}>{label}{id !== "all" ? " (" + counts[id] + ")" : ""}</button>)}
          </div>
          <div className="card"><div className="scroll"><table>
            <thead><tr><th /><th>Date</th><th>Details</th><th>Reference</th><th className="n">Amount</th><th>Member</th><th>Type</th><th>Status</th></tr></thead>
            <tbody>{shown.map((r) => {
              const dup = r.status === "duplicate";
              const own = r.userId === user.id;
              const st = STATUS[r.userId && !dup ? "new" : r.status];
              return (
                <tr key={r.line} style={dup ? { opacity: 0.55 } : undefined}>
                  <td><input type="checkbox" aria-label={"Import line " + r.line} checked={!!r.on} disabled={dup || !r.userId || own} onChange={(e) => update(r.line, { on: e.target.checked })} /></td>
                  <td style={{ whiteSpace: "nowrap" }}>{fd(r.date)} <span className="muted">{r.period}</span></td>
                  <td title={r.narrative} style={{ maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.narrative}</td>
                  <td>{r.ref}{r.bankRef ? <div className="muted">{r.bankRef}</div> : null}</td>
                  <td className="n">{fmt(r.amount)}</td>
                  <td>
                    <select aria-label={"Member for line " + r.line} value={r.userId || ""} disabled={dup} onChange={(e) => pickMember(r, e.target.value)} style={{ width: "auto", maxWidth: 220 }}>
                      <option value="">Choose…</option>
                      {r.candidates.length > 0 && <optgroup label="Possible matches">{r.candidates.map((c) => <option key={"c" + c.id} value={c.id}>{c.name} · {c.memberNo}</option>)}</optgroup>}
                      <optgroup label="All members">{members.map((m) => <option key={m.id} value={m.id}>{m.name}{m.memberNo ? " · " + memberNo(m.memberNo) : ""}</option>)}</optgroup>
                    </select>
                    {r.matchedBy && r.userId && <div className="muted">matched by {r.matchedBy}</div>}
                    {own && <div className="muted">Your own payment: another admin must import it.</div>}
                  </td>
                  <td><select aria-label={"Type for line " + r.line} value={r.type} disabled={dup} onChange={(e) => update(r.line, { type: e.target.value })} style={{ width: "auto" }}><option value="monthly">Monthly</option><option value="voluntary">Voluntary</option></select></td>
                  <td><span className={"badge " + st[1]}>{dup ? r.reason || "Duplicate" : st[0]}</span></td>
                </tr>
              );
            })}</tbody>
          </table></div></div>
        </>
      )}
    </>
  );
}

export default ImportStatement;
