import { useState } from "react";
import { useAuthStore } from "../store/authStore.js";
import { ROLE, memberNo, PHONE_RE, EMAIL_RE } from "../lib.js";

// Email and phone form. Changing the email (the sign-in name) asks for the current password.
export function ContactForm({ say, onDone, onSkip, submitLabel = "Save changes" }) {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const [f, setF] = useState({ email: user.email || "", phone: user.phone || "", currentPassword: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const emailChanged = f.email.trim().toLowerCase() !== (user.email || "").toLowerCase();
  const changed = emailChanged || f.phone.replace(/\s+/g, "") !== (user.phone || "");

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    const phone = f.phone.replace(/\s+/g, "");
    if (!EMAIL_RE.test(f.email.trim())) return setErr("Enter a valid email address.");
    if (!PHONE_RE.test(phone)) return setErr("Enter a valid Kenyan mobile number, for example 0712345678.");
    if (!changed) return onDone?.();
    setBusy(true);
    try {
      await updateProfile({ email: f.email, phone, currentPassword: emailChanged ? f.currentPassword : undefined });
      setF((x) => ({ ...x, currentPassword: "" }));
      say?.(emailChanged ? "Details saved. Sign in with your new email from now on." : "Phone number saved");
      onDone?.();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  return (
    <form onSubmit={submit}>
      <label>Email<input type="email" value={f.email} onChange={set("email")} autoComplete="email" required /></label>
      <label>Phone (for M-Pesa)<input value={f.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" placeholder="07…" required /></label>
      {emailChanged && (
        <label>Current password<input type="password" value={f.currentPassword} onChange={set("currentPassword")} autoComplete="current-password" required />
          <span className="muted" style={{ fontWeight: 400 }}>Your email is how you sign in, so we need your password to change it.</span>
        </label>
      )}
      {err && <div className="err" role="alert">{err}</div>}
      <div className="row">
        <button className="btn" disabled={busy}>{busy ? "Saving…" : changed || !onSkip ? submitLabel : "These are correct"}</button>
        {onSkip && <button type="button" className="btn alt" onClick={onSkip} disabled={busy}>Remind me next time</button>}
      </div>
    </form>
  );
}

// Shown once after signing in: lets the member confirm or fix their contact details.
export function ContactPrompt() {
  const dismiss = useAuthStore((s) => s.dismissContact);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cp-title">
      <div className="form">
        <h3 id="cp-title">Are your contact details up to date?</h3>
        <p className="muted" style={{ margin: "6px 0 16px" }}>We use them for statements, loan updates and M-Pesa payments. You can change them later under My account.</p>
        <ContactForm onDone={dismiss} onSkip={dismiss} submitLabel="Save and continue" />
      </div>
    </div>
  );
}

function Account({ user, say }) {
  return (
    <>
      <div className="hd"><div><h1>My account</h1><div className="muted">Your contact details.</div></div></div>
      <div className="two">
        <div className="card">
          <h3>Contact details</h3>
          <ContactForm say={say} />
        </div>
        <div className="card">
          <h3>Membership</h3>
          <div className="muted">Name</div><div style={{ marginBottom: 10 }}><b>{user.name}</b></div>
          {user.memberNo && <><div className="muted">Member number</div><div style={{ marginBottom: 10 }}><b>{memberNo(user.memberNo)}</b></div></>}
          <div className="muted">Role</div><div><b>{ROLE[user.role]}</b></div>
          <p className="muted" style={{ marginTop: 14 }}>To change your name, contact an administrator.</p>
        </div>
      </div>
    </>
  );
}

export default Account;
