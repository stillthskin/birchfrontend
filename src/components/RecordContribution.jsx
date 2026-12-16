import { useEffect, useState } from "react";
import { api } from "../api/index.js";
import { fmt, fd, currentPeriod } from "../lib.js";
import { usePaged, SearchBox, Pager, emptyText } from "./Paged.jsx";

const METHODS = ["M-Pesa Paybill", "Bank deposit", "Bank transfer", "Cash", "Cheque"];
const today = () => new Date().toISOString().slice(0, 10);
const blank = () => ({ userId: "", type: "monthly", amount: "", date: today(), period: currentPeriod(), method: METHODS[0], ref: "" });

// Admins record payments by hand: paybill payments land in the Bank of Africa account,
// so they are matched from the bank statement (M-Pesa code / bank reference) and entered here.
function RecordContribution({ user, d, run, say }) {
  const [f, setF] = useState(blank);
  const [recent, setRecent] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value, ...(k === "date" && e.target.value ? { period: e.target.value.slice(0, 7) } : {}) });
  const load = () => api.recentContributions().then(setRecent).catch((e) => { setRecent([]); say(e.message); });
  useEffect(() => { load(); }, []);
  const p = usePaged(recent || [], (c) => [c.name, c.ref, c.method, c.type, c.period, c.date, String(c.amount), c.recordedBy]);

  const members = d.users.filter((u) => u.status === "active" && u.id !== user.id).sort((a, b) => a.name.localeCompare(b.name));
  const who = members.find((m) => String(m.id) === String(f.userId));

  const submit = async (e) => {
    e.preventDefault();
    if (!who) return say("Choose the member who paid");
    if (!(+f.amount > 0)) return say("Enter an amount greater than 0");
    setBusy(true);
    const ok = await run(() => api.recordContribution({ ...f, userId: who.id, amount: +f.amount, ref: f.ref.trim() }), fmt(f.amount) + " recorded for " + who.name);
    setBusy(false);
    if (ok) { setF({ ...blank(), method: f.method, date: f.date, period: f.period }); load(); }
  };

  return (
    <>
      <div className="hd"><div><h1>Record payment</h1><div className="muted">Enter contributions paid to the paybill (Bank of Africa), in cash or by bank. Match each one from the bank statement.</div></div></div>
      <div className="two">
        <div className="card">
          <form onSubmit={submit}>
            <label>Member<select value={f.userId} onChange={set("userId")} required>
              <option value="">Choose a member…</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}{m.phone ? " · " + m.phone : ""}</option>)}
            </select></label>
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <button type="button" className="opt" aria-pressed={f.type === "monthly"} onClick={() => setF({ ...f, type: "monthly" })}><b>Monthly</b><span className="muted">Once per month</span></button>
              <button type="button" className="opt" aria-pressed={f.type === "voluntary"} onClick={() => setF({ ...f, type: "voluntary" })}><b>Voluntary</b><span className="muted">Any extra amount</span></button>
            </div>
            <label>Amount (KES)<input type="number" min="1" step="any" value={f.amount} onChange={set("amount")} required /></label>
            <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
              <label style={{ flex: "1 1 150px" }}>Date paid<input type="date" max={today()} value={f.date} onChange={set("date")} required /></label>
              <label style={{ flex: "1 1 150px" }}>For month<input type="month" value={f.period} onChange={set("period")} required /></label>
            </div>
            <label>Paid by<select value={f.method} onChange={set("method")}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
            <label>{f.method === "M-Pesa Paybill" ? "M-Pesa code" : "Reference / receipt number"}<input value={f.ref} onChange={set("ref")} placeholder={f.method === "M-Pesa Paybill" ? "e.g. SLK4H7XQ2P" : "As shown on the statement or receipt"} required /></label>
            <div className="muted">Each reference can be recorded only once, so the same payment cannot be counted twice.</div>
            <button className="btn" disabled={busy}>{busy ? "Saving…" : "Record " + fmt(+f.amount || 0)}</button>
          </form>
        </div>
        <div>
          <h3 style={{ marginBottom: 12 }}>Recently recorded</h3>
          {recent?.length > 0 && <SearchBox p={p} label="Search payments" placeholder="Search by member, reference, month or amount…" />}
          {recent === null ? <div className="muted">Loading…</div> : p.items.length ? (
            <div className="card"><div className="scroll"><table>
              <thead><tr><th>Date</th><th>Member</th><th>Type</th><th>Ref</th><th className="n">Amount</th></tr></thead>
              <tbody>{p.items.map((c) => (
                <tr key={c.id} title={c.recordedBy ? "Recorded by " + c.recordedBy : undefined}>
                  <td>{fd(c.date)}</td><td>{c.name}</td>
                  <td><span className={"badge " + (c.type === "monthly" ? "b-ok" : "b-wait")}>{c.type === "monthly" ? "Monthly " + c.period : "Voluntary"}</span></td>
                  <td>{c.ref}</td><td className="n">{fmt(c.amount)}</td>
                </tr>
              ))}</tbody>
            </table></div></div>
          ) : <div className="card empty">{emptyText(p, "Nothing recorded yet.")}</div>}
          <Pager p={p} />
        </div>
      </div>
    </>
  );
}

export default RecordContribution;
