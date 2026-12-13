import { useState } from "react";
import { API_ROLE, assignableRoles, fmt, fd, ROLE, can, initials, repayment, sumBy, lastPeriods, currentPeriod, MONTHLY_RATE, LOAN_MULTIPLE, INTEREST_PER_MONTH } from "../lib.js";
import { api, USE_MOCK } from "../api/index.js";


const BLANK = { firstname: "", lastname: "", email: "", phoneNumber: "", role: "USER" };

// Admin "add user": the server creates the account and emails a temporary password.
function AddUser({ user, run }) {
  const roles = assignableRoles(user.role);
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await run(() => api.addUser({ ...f, email: f.email.trim() }), "User added. A temporary password was emailed to " + f.email.trim());
    setBusy(false);
    if (ok) setF(BLANK);
  };
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h2 style={{ marginTop: 0 }}>Add user</h2>
      <form onSubmit={submit}>
        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <label style={{ flex: "1 1 180px" }}>First name<input value={f.firstname} onChange={set("firstname")} required /></label>
          <label style={{ flex: "1 1 180px" }}>Last name<input value={f.lastname} onChange={set("lastname")} required /></label>
        </div>
        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <label style={{ flex: "1 1 180px" }}>Email<input type="email" value={f.email} onChange={set("email")} required /></label>
          <label style={{ flex: "1 1 180px" }}>Phone<input value={f.phoneNumber} onChange={set("phoneNumber")} inputMode="tel" placeholder="2547…" required /></label>
          <label style={{ flex: "1 1 160px" }}>Role<select value={f.role} onChange={set("role")}>{roles.map((r) => <option key={r} value={r}>{API_ROLE[r]}</option>)}</select></label>
        </div>
        <button className="btn" disabled={busy}>{busy ? "Adding…" : "Add user"}</button>
      </form>
    </div>
  );
}

function Users({ user, d, run }) {
  const sup = can.manage(user.role);
  const list = [...d.users].sort((a, b) => (b.status === "pending") - (a.status === "pending"));
  const BS = { active: "b-ok", pending: "b-wait", suspended: "b-bad" };
  return (
    <>
      <div className="hd"><div><h1>Members</h1><div className="muted">{sup ? "Approve sign-ups, choose roles and suspend accounts." : "Approve new members."}</div></div></div>
      {assignableRoles(user.role).length > 0 && <AddUser user={user} run={run} />}
      <div className="card"><div className="scroll"><table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th>{sup && <th className="n">Contributions</th>}<th /></tr></thead>
        <tbody>
          {list.map((u) => {
            const self = u.id === user.id;
            return (
              <tr key={u.id}>
                <td>{u.name}</td><td>{u.email}</td>
                <td>{sup && !self
                  ? <select aria-label={"Role for " + u.name} value={u.role} style={{ width: "auto" }} onChange={(e) => run(() => api.updateUser(u.id, { role: e.target.value }), "Role updated")}>{Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  : ROLE[u.role]}</td>
                <td><span className={"badge " + BS[u.status]}>{u.status}</span></td>
                {sup && <td className="n">{fmt(u.savings)}</td>}
                <td>{self ? null : u.status === "pending"
                  ? <button className="btn" onClick={() => run(() => api.updateUser(u.id, { status: "active" }), u.name + " approved")}>Approve</button>
                  : sup ? (u.status === "active"
                    ? <button className="btn alt" onClick={() => run(() => api.updateUser(u.id, { status: "suspended" }), u.name + " suspended")}>Suspend</button>
                    : <button className="btn alt" onClick={() => run(() => api.updateUser(u.id, { status: "active" }), u.name + " reactivated")}>Reactivate</button>) : null}</td>
              </tr>
            );
          })}
        </tbody>
      </table></div></div>
    </>
  );
}

export default Users;