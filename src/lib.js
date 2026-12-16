export const fmt = (n) => "KES " + Math.round(n).toLocaleString("en-KE");
export const fd = (d) => new Date(d).toLocaleDateString("en-KE", { day: "2-digit", month: "short" });
export const MONTHLY_RATE = 0.1; // monthly contribution as a share of pay
export const LOAN_MULTIPLE = 3; // borrow up to 3x contributions
export const INTEREST_PER_MONTH = 0.01; // flat
export const ROLE = { member: "Member", officer: "Loans officer", admin: "Administrator", super_admin: "Super admin" };
// Everyone is a member. These are the extra powers each role has.
export const can = {
  loans: (r) => r === "admin" || r === "super_admin", // approver 2: approve loans after both guarantors (approver 1) accept; see all loans
  members: (r) => r === "admin" || r === "super_admin", // approve new members
  posts: (r) => r === "admin" || r === "super_admin", // publish news and posts
  manage: (r) => r === "super_admin", // change roles, suspend, see member finances
};
// Roles the backend accepts when adding a user, and which of them each UI role may give.
export const API_ROLE = { USER: "Member", APPROVER_1: "Approver 1", APPROVER_2: "Approver 2", ADMIN: "Administrator", SUPER_ADMIN: "Super admin" };
export const assignableRoles = (r) => r === "super_admin" ? Object.keys(API_ROLE) : r === "admin" ? ["USER", "APPROVER_1", "APPROVER_2"] : [];
// Member number, also the paybill reference: id 12 -> BIR00012. Keep in step with MemberNumber.java on the backend.
// Member numbers are stored on the server (users.member_no, e.g. "BIR00012"); pass the user's memberNo.
export const memberNo = (no) => (no == null || no === "" ? "" : /^\d+$/.test(String(no)) ? "BIR" + String(no).padStart(5, "0") : String(no).toUpperCase());
export const initials = (n) => n.split(" ").map((x) => x[0]).join("").slice(0, 2);
export const repayment = (l) => (l.amount * (1 + INTEREST_PER_MONTH * l.months)) / l.months;
export const sumBy = (list, fn = () => true) => list.filter(fn).reduce((a, c) => a + c.amount, 0);
export const lastPeriods = (n = 6) => {
  const d = new Date();
  return Array.from({ length: n }, (_, i) => {
    const x = new Date(d.getFullYear(), d.getMonth() - (n - 1 - i), 1);
    return { key: x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0"), label: x.toLocaleString("en-KE", { month: "short" }), year: x.getFullYear() };
  });
};
export const currentPeriod = () => lastPeriods(1)[0].key;
export const PHONE_RE = /^(\+?254|0)[17]\d{8}$/; // Kenyan mobile: 07…, 01…, +2547… (spaces removed first)
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const fileSize = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
// Hands a downloaded file to the browser.
export const saveBlob = (blob, name) => {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
