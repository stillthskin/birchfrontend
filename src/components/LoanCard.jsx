import { fmt, fd, repayment } from "../lib.js";

const STATUS = { pending: ["Waiting for guarantors", "b-wait"], review: ["Waiting for admin approval", "b-wait"], approved: ["Approved and paid out", "b-ok"], rejected: ["Rejected by admin", "b-bad"], declined: ["Guarantor declined", "b-bad"] };
function Steps({ l }) {
  const n = { pending: 1, review: 2, approved: 4, rejected: 3, declined: 1 }[l.status];
  return <div className="steps">{["Applied", "Guarantors accept", "Admin approves", "Paid out"].map((t, i) => <div key={t} className={"st " + (i < n ? "on" : "")}><b />{t}</div>)}</div>;
}

function LoanCard({ l, who }) {
  const b = STATUS[l.status];
  return (
    <div className="card loan">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "start" }}>
        <div><b>{fmt(l.amount)}</b> over {l.months} months{who ? " · " + l.applicantName : ""}<div className="muted">{l.purpose} · applied {fd(l.createdAt)} · {fmt(repayment(l))} a month</div></div>
        <span className={"badge " + b[1]}>{b[0]}</span>
      </div>
      <Steps l={l} />
      <div className="muted">Guarantors: {l.guarantors.map((g) => g.name + " (" + g.status + ")").join(", ")}</div>
    </div>
  );
}

export default LoanCard;
