import { useEffect, useState } from "react";
import { api } from "../api/index.js";
import { fmt } from "../lib.js";

const label = (p) => new Date(p + "-01").toLocaleString("en-KE", { month: "short", year: "numeric" });

// Public page opened from the QR code on an e-statement: /?verify=<statement no>.
function VerifyStatement({ code, onClose }) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState(null);
  const [check, setCheck] = useState(null);
  useEffect(() => { api.verifyStatement(code).then(setS).catch((e) => setErr(e.message)); }, [code]);

  // Compares the SHA-256 of a PDF the visitor holds with the fingerprint recorded when it was issued.
  const compare = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const h = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
      const hex = [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
      setCheck(hex === s.sha256 ? "same" : "different");
    } catch { setCheck("error"); }
  };

  return (
    <div style={{ maxWidth: 560, margin: "40px auto", padding: "0 16px" }}>
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Statement check</h1>
        {!s && !err && <div className="muted">Checking {code}…</div>}
        {err && <><span className="badge b-bad">Not verified</span><p>{err}</p><p className="muted">Statement number: {code}</p></>}
        {s && (
          <>
            <span className="badge b-ok">Genuine: issued by {s.orgName}</span>
            <table style={{ marginTop: 12 }}><tbody>
              <tr><td className="muted">Statement no.</td><td><b>{s.code}</b></td></tr>
              <tr><td className="muted">Member</td><td>{s.memberName} ({s.memberNo})</td></tr>
              <tr><td className="muted">Period</td><td>{label(s.from)} to {label(s.to)}</td></tr>
              <tr><td className="muted">Monthly</td><td>{fmt(s.monthlyTotal)}</td></tr>
              <tr><td className="muted">Voluntary</td><td>{fmt(s.voluntaryTotal)}</td></tr>
              <tr><td className="muted">Total</td><td><b>{fmt(s.total)}</b> in {s.payments} payments</td></tr>
              <tr><td className="muted">Issued</td><td>{new Date(s.issuedAt).toLocaleString("en-KE")}</td></tr>
            </tbody></table>
            <p className="muted">The figures on the statement you were given must match these.</p>
            <label>Check the PDF file itself (optional)<input type="file" accept="application/pdf,.pdf" onChange={compare} /></label>
            {check === "same" && <div className="badge b-ok" style={{ marginTop: 8 }}>This file is exactly the one we issued.</div>}
            {check === "different" && <div className="badge b-bad" style={{ marginTop: 8 }}>This file is not the one we issued. It may have been changed.</div>}
            {check === "error" && <div className="muted" style={{ marginTop: 8 }}>This browser could not check the file.</div>}
          </>
        )}
        <div style={{ marginTop: 16 }}><button className="btn alt" onClick={onClose}>Go to the home page</button></div>
      </div>
    </div>
  );
}

export default VerifyStatement;
