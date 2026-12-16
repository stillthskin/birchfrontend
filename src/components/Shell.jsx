import { useState, useCallback, useEffect,Fragment } from "react";
import Home from "./Home.jsx";
import Contribs from "./Contribs.jsx";
import Pay from "./Pay.jsx";
import Loans from "./Loan.jsx";
import Requests from "./Requests.jsx";
import NewsPage from "./NewsPage.jsx";
import DashPage from "./DashPage.jsx";
import PostsAdmin from "./PostAdmin.jsx";
import Queue from "./Queues.jsx";
import AllLoans from "./AllLoans.jsx";
import Users from "./Users.jsx";
import RecordContribution from "./RecordContribution.jsx";
import ImportStatement from "./ImportStatement.jsx";
import Documents from "./Documents.jsx";
import Account, { ContactPrompt } from "./Account.jsx";
import { api, USE_MOCK } from "../api/index.js";
import { useAuthStore } from "../store/authStore.js";

import { fmt, fd, ROLE, can, initials, repayment, sumBy, lastPeriods, currentPeriod, MONTHLY_RATE, LOAN_MULTIPLE, INTEREST_PER_MONTH } from "../lib.js";

/* ---------- Shell ---------- */

const Ic = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[n]} /></svg>;

const ICON = {
  home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  plus: "M12 5v14M5 12h14",
  coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 12h6M12 9v6",
  users: "M16 11a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0",
  check: "M5 12l5 5L20 7",
  all: "M4 5h16M4 12h16M4 19h16",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  news: "M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M8 9h6M8 13h6",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  doc: "M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
};

function Shell() {
  const user = useAuthStore((s) => s.user);
  const onLogout = useAuthStore((s) => s.logout);
  const confirmContact = useAuthStore((s) => s.confirmContact);
  const [tab, setTab] = useState("home");
  const [menu, setMenu] = useState(false); // mobile drawer
  const go = (id) => { setTab(id); setMenu(false); window.scrollTo(0, 0); };
  useEffect(() => {
    if (!menu) return;
    const esc = (e) => e.key === "Escape" && setMenu(false);
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden"; // keep the page behind the drawer still
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [menu]);
  const [d, setD] = useState(null);
  const [toast, setT] = useState(null);
  const [modal, setModal] = useState(null);
  const say = (t) => { setT(t); setTimeout(() => setT(null), 2800); };

  const refresh = useCallback(async () => {
    // An endpoint the backend does not have yet must not blank the whole app: fall back to an empty list.
    const safe = (p) => Promise.resolve(p).catch(() => []);
    const [members, contribs, loans, users, posts, docs] = await Promise.all([
      safe(api.members()), safe(api.contributions()), safe(api.loans()), can.members(user.role) ? safe(api.users()) : [], safe(api.posts()), safe(api.documents()),
    ]);
    setD({ members, contribs, loans, users, posts, docs });
  }, [user.id]);
  useEffect(() => { refresh().catch((e) => say(e.message)); }, [refresh]);

  const run = async (fn, okMsg) => {
    try { await fn(); await refresh(); if (okMsg) say(okMsg); return true; }
    catch (e) { say(e.message); return false; }
  };

  const reqs = d ? d.loans.filter((l) => l.status === "pending" && l.guarantors.some((g) => g.userId === user.id && g.status === "waiting")).length : 0;
  const queue = d ? d.loans.filter((l) => l.status === "review").length : 0;
  const pend = d ? d.users.filter((u) => u.status === "pending").length : 0;
  const memberNav = [["home", "Overview", "home"], ["contribs", "Contributions", "list"], ["pay", "Contribute", "plus"], ["loans", "Loans", "coin"], ["req", "Guarantee", "users", reqs], ["news", "News", "news"], ["docs", "Documents", "doc"], ["dash", "Finances", "chart"], ["account", "My account", "person"]];
  const staffNav = [
    ...(can.loans(user.role) ? [["queue", "Approvals", "check", queue], ["all", "All loans", "all"]] : []),
    ...(can.posts(user.role) ? [["posts", "Posts", "edit"]] : []),
    ...(can.members(user.role) ? [["record", "Record payment", "coin"], ["import", "Import statement", "list"], ["users", "Members", "users", pend]] : []),
  ];
  const nav = [...memberNav, ...staffNav];
  const cur = nav.some((n) => n[0] === tab) ? tab : nav[0][0];
  const View = { home: Home, contribs: Contribs, pay: Pay, loans: Loans, req: Requests, news: NewsPage, dash: DashPage, posts: PostsAdmin, queue: Queue, all: AllLoans, users: Users, record: RecordContribution, import: ImportStatement, docs: Documents, account: Account }[cur];

  return (
    <div className="app">
      <header className="mobbar">
        <button className="burger" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu} aria-controls="side-menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          {reqs + queue + pend > 0 && <span className="pip" aria-hidden="true" />}
        </button>
        <div className="brand">Birch</div>
        <span className="muted mobcur">{nav.find((n) => n[0] === cur)?.[1]}</span>
      </header>
      {menu && <div className="scrim" onClick={() => setMenu(false)} aria-hidden="true" />}
      <nav className="side" id="side-menu" aria-label="Main" data-open={menu}>
        <button className="close" onClick={() => setMenu(false)} aria-label="Close menu">×</button>
        <div className="brand">Birch</div>
        {nav.map(([id, label, ic, count], i) => (
          <Fragment key={id}>
            {i === memberNav.length && staffNav.length ? <div className="sep">Staff</div> : null}
            <button className="nb" aria-current={cur === id ? "page" : undefined} onClick={() => go(id)}>
              <Ic n={ic} />{label}{count ? <span className="pill">{count}</span> : null}
            </button>
          </Fragment>
        ))}
        <div className="me">
          <b>{user.name}</b><span style={{ opacity: 0.7 }}>{ROLE[user.role]}</span>
          <button className="out" onClick={onLogout}>Sign out</button>
        </div>
      </nav>
      <main>
        {d ? <View user={user} d={d} go={go} run={run} say={say} setModal={setModal} /> : <div className="muted">Loading…</div>}
      </main>
      {confirmContact && !modal && <ContactPrompt />}
      {modal && <div className="modal" role="dialog" aria-modal="true"><div><div className="spin" /><h3>{modal.title}</h3><p className="muted">{modal.text}</p></div></div>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

export default Shell;