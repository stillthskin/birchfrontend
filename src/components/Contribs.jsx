import {useState} from "react";
import { usePaged, SearchBox, Pager, emptyText } from "./Paged.jsx";
import { api } from "../api/index.js";
import { memberNo, fmt, fd, ROLE, can, initials, repayment, sumBy, lastPeriods, currentPeriod, MONTHLY_RATE, LOAN_MULTIPLE, INTEREST_PER_MONTH } from "../lib.js";


// E-statement: PDF with a QR code anyone can scan to check it is genuine.
function Statement({ user, say }) {
  const now = currentPeriod();
  const [from, setFrom] = useState(now.slice(0, 4) + "-01");
  const [to, setTo] = useState(now);
  const [busy, setBusy] = useState(null);
  const [mailFailed, setMailFailed] = useState(null); // message shown when the email could not be sent
  const ok = from && to && from <= to;
  const download = async () => {
    setBusy("pdf"); setMailFailed(null);
    try {
      const { blob, name } = await api.downloadStatement(from, to);
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) { say(e.message); }
    setBusy(null);
  };
  const email = async () => {
    setBusy("email"); setMailFailed(null);
    try { const sentTo = await api.emailStatement(from, to); say("Statement sent to " + (sentTo || user.email)); }
    catch (e) {
      // A mistake in the months (400) is just shown; anything else means the email did not go, so offer the download.
      if (e.status === 400) say(e.message);
      else setMailFailed(e.status === 503 ? e.message : "We could not send the email right now.");
    }
    setBusy(null);
  };
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h3>Statement</h3>
      <div className="muted" style={{ marginBottom: 10 }}>A PDF of your contributions and loans. It has a QR code so a bank or landlord can check it is genuine.</div>
      <div className="row" style={{ gap: 12, alignItems: "end", flexWrap: "wrap" }}>
        <label style={{ flex: "1 1 140px" }}>From<input type="month" value={from} max={to || now} onChange={(e) => setFrom(e.target.value)} /></label>
        <label style={{ flex: "1 1 140px" }}>To<input type="month" value={to} min={from} max={now} onChange={(e) => setTo(e.target.value)} /></label>
        <button className="btn" disabled={!ok || !!busy} onClick={download}>{busy === "pdf" ? "Preparing…" : "Download PDF"}</button>
        <button className="btn alt" disabled={!ok || !!busy} onClick={email}>{busy === "email" ? "Sending…" : "Email it to me"}</button>
      </div>
      {!ok && <div className="muted" style={{ marginTop: 6 }}>The start month must be before the end month.</div>}
      {mailFailed && (
        <div role="alert" className="row" style={{ marginTop: 12, padding: 12, borderRadius: 8, background: "#fdf3e1", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 240px" }}><b>The statement was not emailed.</b><div className="muted">{mailFailed.replace(/ Download the statement instead, or try again later\.?$/, "")} You can download it now and send it yourself.</div></div>
          <button className="btn" disabled={!!busy} onClick={download}>{busy === "pdf" ? "Preparing…" : "Download PDF instead"}</button>
          <button className="btn alt" disabled={!!busy} onClick={email}>Try email again</button>
        </div>
      )}
    </div>
  );
}

function Contribs({ user, d, say }) {
  const mine = d.contribs;
  const [f, setF] = useState("all");
  const list = [...mine].sort((a, b) => b.date.localeCompare(a.date)).filter((c) => f === "all" || c.type === f);
  const sum = (t) => sumBy(mine, (c) => c.type === t);
  const p = usePaged(list, (c) => [c.ref, c.method, c.type, c.period, c.date, String(c.amount)], 12);
  return (
    <>
      <div className="hd"><div><h1>My contributions</h1><div className="muted">Every payment you have made, with the breakdown. {user.memberNo ? <>Your member number is <b>{memberNo(user.memberNo)}</b>.</> : null}</div></div></div>
      <Statement user={user} say={say} />
      <div className="card">
        <h3>Breakdown by month</h3>
        <div className="scroll"><table>
          <thead><tr><th>Month</th><th className="n">Pay</th><th className="n">Monthly</th><th className="n">Voluntary</th><th className="n">Total</th><th className="n">% of pay</th></tr></thead>
          <tbody>
            {lastPeriods().map((p) => {
              const a = sumBy(mine, (c) => c.period === p.key && c.type === "monthly"), b = sumBy(mine, (c) => c.period === p.key && c.type === "voluntary");
              return (
                <tr key={p.key}><td>{p.label} {p.year}</td><td className="n">{fmt(user.salary)}</td><td className="n">{a ? fmt(a) : "-"}</td><td className="n">{b ? fmt(b) : "-"}</td><td className="n">{a + b ? fmt(a + b) : "-"}</td><td className="n">{a + b && user.salary ? Math.round(((a + b) / user.salary) * 100) + "%" : "-"}</td></tr>
              );
            })}
          </tbody>
          <tfoot><tr><td>Total</td><td /><td className="n">{fmt(sum("monthly"))}</td><td className="n">{fmt(sum("voluntary"))}</td><td className="n">{fmt(sum("monthly") + sum("voluntary"))}</td><td /></tr></tfoot>
        </table></div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>All payments</h3>
          <div className="seg" role="group" aria-label="Filter">
            {[["all", "All"], ["monthly", "Monthly"], ["voluntary", "Voluntary"]].map(([id, l]) => <button key={id} aria-pressed={f === id} onClick={() => { setF(id); p.setPage(1); }}>{l}</button>)}
          </div>
        </div>
        {mine.length > 0 && <SearchBox p={p} label="Search payments" placeholder="Search by reference, method, month or amount…" />}
        <div className="scroll"><table>
          <thead><tr><th>Date</th><th>Type</th><th>Method</th><th>Reference</th><th className="n">Amount</th></tr></thead>
          <tbody>{p.items.map((c) => <tr key={c.id}><td>{fd(c.date)}</td><td><span className={"badge " + (c.type === "monthly" ? "b-ok" : "b-wait")}>{c.type === "monthly" ? "Monthly" : "Voluntary"}</span></td><td>{c.method}</td><td>{c.ref}</td><td className="n">{fmt(c.amount)}</td></tr>)}</tbody>
        </table></div>
        {p.items.length ? null : <div className="empty">{emptyText(p, "No payments of this type yet.")}</div>}
        <Pager p={p} />
      </div>
    </>
  );
}

export default Contribs;