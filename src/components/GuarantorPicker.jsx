import { useEffect, useMemo, useRef, useState } from "react";
import { fmt, initials } from "../lib.js";

const PAGE = 20; // rows added each time the list is scrolled to the bottom

// Searchable, infinitely scrolling member list for choosing loan guarantors.
// members: [{ id, name, savings, guaranteed }]; selected: [id]; onToggle(id).
function GuarantorPicker({ members, selected, onToggle, max = 2 }) {
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);
  const boxRef = useRef(null), endRef = useRef(null);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? members.filter((o) => o.name.toLowerCase().includes(t)) : members;
  }, [members, q]);

  // A new search starts again from the top.
  useEffect(() => { setShown(PAGE); boxRef.current?.scrollTo(0, 0); }, [q]);

  // Load the next page when the sentinel at the bottom of the list scrolls into view.
  useEffect(() => {
    const end = endRef.current;
    if (!end || shown >= list.length) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setShown((n) => n + PAGE), { root: boxRef.current, rootMargin: "120px" });
    io.observe(end);
    return () => io.disconnect();
  }, [shown, list.length]);

  const chosen = selected.map((id) => members.find((o) => o.id === id)).filter(Boolean);
  const row = (o) => (
    <label className="g" key={o.id} data-on={selected.includes(o.id)}>
      <span className="av">{initials(o.name)}</span>
      <div>{o.name}<div className="muted">Can guarantee {fmt(Math.max(0, o.savings - o.guaranteed))}</div></div>
      <input type="checkbox" checked={selected.includes(o.id)} onChange={() => onToggle(o.id)} />
    </label>
  );

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <b style={{ fontSize: 14 }}>Choose {max} guarantors ({selected.length}/{max})</b>
      {!members.length ? <div className="muted">No members are available to guarantee you yet.</div> : <>
        {chosen.length > 0 && <div className="chips">{chosen.map((o) => (
          <button type="button" key={o.id} className="chip-on" onClick={() => onToggle(o.id)} aria-label={"Remove " + o.name}>{o.name} ×</button>
        ))}</div>}
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder="Search members by name" aria-label="Search members" />
        <div className="gl" ref={boxRef}>
          {list.length ? list.slice(0, shown).map(row) : <div className="muted" style={{ padding: 8 }}>No member matches "{q.trim()}".</div>}
          {shown < list.length && <div ref={endRef} className="muted" style={{ textAlign: "center", padding: 6 }}>Loading more…</div>}
        </div>
        <div className="muted" style={{ fontSize: 12 }}>{list.length} member{list.length === 1 ? "" : "s"}{q.trim() ? " found" : ""}</div>
      </>}
    </div>
  );
}

export default GuarantorPicker;
