import { api, USE_MOCK } from "../api/index.js";
import {useState} from "react";
import { memberNo, fmt, fd, ROLE, can, initials, repayment, sumBy, lastPeriods, currentPeriod, MONTHLY_RATE, LOAN_MULTIPLE, INTEREST_PER_MONTH } from "../lib.js";


// Members pay to the SACCO's Bank of Africa account through its M-Pesa paybill. The bank, not the SACCO,
// receives the payment, so there is no automatic confirmation: an admin records it from the bank statement.
const PAYBILL = import.meta.env.VITE_PAYBILL;
const ACCOUNT = import.meta.env.VITE_PAYBILL_ACCOUNT;

function PaybillSteps({ user, d }) {
  const suggested = user.salary ? user.salary * MONTHLY_RATE : null;
  const paid = d.contribs.some((c) => c.period === currentPeriod() && c.type === "monthly");
  return (
    <>
      <div className="hd"><div><h1>Contribute</h1><div className="muted">Pay through M-Pesa to the SACCO's Bank of Africa account.</div></div></div>
      <div className="card" style={{ maxWidth: 520 }}>
        {paid && <div className="badge b-ok" style={{ width: "max-content", marginBottom: 12 }}>This month's contribution is recorded.</div>}
        {PAYBILL && ACCOUNT ? (
          <ol style={{ lineHeight: 1.9, paddingLeft: 20, margin: 0 }}>
            <li>On your phone open <b>M-Pesa</b>, then <b>Lipa na M-Pesa</b>, then <b>Pay Bill</b>.</li>
            <li>Business number: <b>{PAYBILL}</b></li>
            <li>Account number: <b>{ACCOUNT.replace("{member}", memberNo(user.memberNo))}</b></li>
            <li>Amount: {suggested ? <>your monthly contribution is <b>{fmt(suggested)}</b>, or any extra amount</> : "your monthly contribution, or any extra amount"}.</li>
            {!ACCOUNT.includes("{member}") && <li>If the bank lets you add a reference, use your member number <b>{memberNo(user.memberNo)}</b>.</li>}
            <li>Pay from your registered number{user.phone ? <> (<b>{user.phone}</b>)</> : null} so we can match the payment to you.</li>
          </ol>
        ) : <div className="muted">Ask an administrator for the paybill and account number.</div>}
        <p className="muted" style={{ marginBottom: 0 }}>Keep the M-Pesa message. Your payment appears under Contributions once an administrator has matched it on the bank statement.</p>
      </div>
    </>
  );
}

function Pay(props) {
  return USE_MOCK ? <PayNow {...props} /> : <PaybillSteps {...props} />;
}

function PayNow({ user, d, run, setModal, go }) {
  const suggested = user.salary ? user.salary * MONTHLY_RATE : 1000;
  const [type, setType] = useState("monthly");
  const [meth, setMeth] = useState("M-Pesa");
  const [phone, setPhone] = useState(user.phone || "");
  const [amt, setAmt] = useState(suggested);
  const paid = d.contribs.some((c) => c.period === currentPeriod() && c.type === "monthly");
  const blocked = type === "monthly" && paid;
  const pick = (t) => { setType(t); setAmt(t === "monthly" ? suggested : 1000); };
  const submit = async (e) => {
    e.preventDefault();
    if (blocked) return;
    setModal({ title: meth === "M-Pesa" ? "Check your phone" : "Processing payment", text: meth === "M-Pesa" ? "Enter your M-Pesa PIN to pay " + fmt(amt) + "." : "Confirming " + fmt(amt) + "…" });
    const ok = await run(() => api.pay({ type, amount: +amt, method: meth, phone }), fmt(amt) + " added to your contributions");
    setModal(null);
    if (ok) go("contribs");
  };
  return (
    <>
      <div className="hd"><div><h1>Contribute</h1><div className="muted">Pay your monthly contribution, or add any amount you like.</div></div></div>
      <div className="card" style={{ maxWidth: 480 }}>
        <form onSubmit={submit}>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <button type="button" className="opt" aria-pressed={type === "monthly"} onClick={() => pick("monthly")}><b>Monthly</b><span className="muted">10% of pay: {fmt(suggested)}</span></button>
            <button type="button" className="opt" aria-pressed={type === "voluntary"} onClick={() => pick("voluntary")}><b>Voluntary</b><span className="muted">Any amount, any time</span></button>
          </div>
          <label>Pay with<select value={meth} onChange={(e) => setMeth(e.target.value)}><option>M-Pesa</option><option>Card</option><option>Bank transfer</option></select></label>
          {meth === "M-Pesa" && <label>M-Pesa phone number<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" required /></label>}
          <label>Amount (KES)<input type="number" min="100" step="50" value={amt} onChange={(e) => setAmt(e.target.value)} required /></label>
          {blocked && <div className="badge b-ok" style={{ width: "max-content" }}>This month’s contribution is paid. Use voluntary to add more.</div>}
          <button className="btn" disabled={blocked}>Pay {fmt(amt || 0)}</button>
        </form>
      </div>
    </>
  );
}

export default Pay;