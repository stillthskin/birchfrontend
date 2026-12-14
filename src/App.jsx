import { Fragment, useCallback, useEffect, useState } from "react";
import { useAuthStore } from "./store/authStore.js";
import  PublicPage from "./components/PublicPage";
import AuthScreen from "./components/AuthScreen";
import Shell from "./components/Shell.jsx";
import VerifyStatement from "./components/VerifyStatement.jsx";
import { fmt, fd, ROLE, can, initials, repayment, sumBy, lastPeriods, currentPeriod, MONTHLY_RATE, LOAN_MULTIPLE, INTEREST_PER_MONTH } from "./lib.js";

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
};

/* ---------- Auth gate ---------- */
export default function App() {
  const user = useAuthStore((s) => s.user);
  const booting = useAuthStore((s) => s.booting);
  const restore = useAuthStore((s) => s.restore);
  const [screen, setScreen] = useState("public"); // public | login | register
  // QR code on an e-statement opens /?verify=<statement no>: shown to anyone, signed in or not.
  const [verify, setVerify] = useState(() => new URLSearchParams(window.location.search).get("verify"));
  useEffect(() => { restore(); }, [restore]);
  // Signing out (button or expired session) goes back to the public page.
  useEffect(() => { if (!user) setScreen((s) => (s === "register" ? s : "public")); }, [user]);
  if (verify) return <VerifyStatement code={verify} onClose={() => { window.history.replaceState(null, "", window.location.pathname); setVerify(null); }} />;
  if (booting) return <div className="boot muted">Loading…</div>;
  if (!user)
    return screen === "public"
      ? <PublicPage onSignIn={() => setScreen("login")} onJoin={() => setScreen("register")} />
      : <AuthScreen key={screen} initialMode={screen} onBack={() => setScreen("public")} />;
  return <Shell />;
}































