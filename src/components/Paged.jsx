import { useEffect, useMemo, useState } from "react";

// Search + pagination for long lists, done in the browser.
// `fields(item)` returns the text a search matches against (case-insensitive, every word must match).
export function usePaged(list, fields, pageSize = 10) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hits = useMemo(
    () => (words.length ? list.filter((x) => { const t = fields(x).filter(Boolean).join(" ").toLowerCase(); return words.every((w) => t.includes(w)); }) : list),
    [list, q], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const pages = Math.max(1, Math.ceil(hits.length / pageSize));
  // New search, or the list shrank (e.g. after a delete): stay on a page that exists.
  useEffect(() => { setPage(1); }, [q]);
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);
  const cur = Math.min(page, pages);
  return { q, setQ, page: cur, setPage, pages, total: hits.length, all: list.length, items: hits.slice((cur - 1) * pageSize, cur * pageSize), pageSize };
}

export function SearchBox({ p, label = "Search", placeholder }) {
  return (
    <div className="search">
      <input type="search" value={p.q} onChange={(e) => p.setQ(e.target.value)} placeholder={placeholder || label + "…"} aria-label={label} />
      {p.q && <span className="muted" role="status">{p.total} of {p.all} match</span>}
    </div>
  );
}

export function Pager({ p }) {
  if (p.pages <= 1) return null;
  const from = (p.page - 1) * p.pageSize + 1, to = Math.min(p.total, p.page * p.pageSize);
  return (
    <nav className="pager" aria-label="Pages">
      <button className="btn alt" disabled={p.page <= 1} onClick={() => p.setPage(p.page - 1)}>← Previous</button>
      <span className="muted">{from}–{to} of {p.total} · page {p.page} of {p.pages}</span>
      <button className="btn alt" disabled={p.page >= p.pages} onClick={() => p.setPage(p.page + 1)}>Next →</button>
    </nav>
  );
}

// Empty text that tells a search with no hits apart from an empty list.
export const emptyText = (p, none) => (p.q ? `Nothing matches "${p.q.trim()}".` : none);
