import { useState } from "react";
import { api } from "../api/index.js";
import { fd, fileSize, saveBlob } from "../lib.js";
import { usePaged, SearchBox, Pager, emptyText } from "./Paged.jsx";

const docFields = (x) => [x.title, x.description, x.fileName, x.author];

const MAX_MB = 20;
const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.jpg,.jpeg,.png";

// One document row: download for everyone, delete for admins (onDelete given).
export function DocRow({ doc, say, onDelete }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try { const { blob, name } = await api.downloadDocument(doc); saveBlob(blob, name); }
    catch (e) { say(e.message); }
    setBusy(false);
  };
  return (
    <div className="card loan">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "start" }}>
        <div style={{ flex: "1 1 220px", minWidth: 0 }}>
          <b>{doc.title}</b>
          {doc.description && <div style={{ marginTop: 2 }}>{doc.description}</div>}
          <div className="muted" style={{ overflowWrap: "anywhere" }}>{doc.fileName}{doc.size ? " · " + fileSize(doc.size) : ""} · {fd(doc.createdAt)}{doc.author ? " · " + doc.author : ""}</div>
        </div>
        <div className="row">
          <button className="btn alt" onClick={download} disabled={busy}>{busy ? "Downloading…" : "Download"}</button>
          {onDelete && <button className="btn bad" onClick={onDelete}>Delete</button>}
        </div>
      </div>
    </div>
  );
}

// Admin: upload and remove documents. Lives under Posts.
export function DocumentsAdmin({ d, run, say }) {
  const blank = { title: "", description: "", file: null };
  const [f, setF] = useState(blank);
  const [k, setK] = useState(0);
  const [busy, setBusy] = useState(false);
  const p = usePaged(d.docs, docFields);
  const set = (key) => (e) => setF({ ...f, [key]: e.target.value });
  const pick = (e) => {
    const file = e.target.files[0];
    if (!file) return setF({ ...f, file: null });
    if (file.size > MAX_MB * 1024 * 1024) { e.target.value = ""; return say(`That file is over ${MAX_MB} MB`); }
    setF({ ...f, file, title: f.title || file.name.replace(/\.[^.]+$/, "") });
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!f.file) return say("Choose a file to upload");
    setBusy(true);
    const ok = await run(() => api.uploadDocument({ title: f.title.trim(), description: f.description.trim(), file: f.file }), "Document uploaded");
    setBusy(false);
    if (ok) { setF(blank); setK(k + 1); }
  };
  return (
    <div className="two">
      <div className="card">
        <h3>Upload a document</h3>
        <p className="muted" style={{ marginTop: -6, marginBottom: 12 }}>Only signed-in members can see and download documents. They never appear on the public page.</p>
        <form onSubmit={submit}>
          <label>File<input key={k} type="file" accept={ACCEPT} onChange={pick} required /></label>
          <label>Title<input value={f.title} onChange={set("title")} placeholder="e.g. AGM minutes 2026" required /></label>
          <label>Description (optional)<textarea value={f.description} onChange={set("description")} style={{ minHeight: 70 }} /></label>
          <button className="btn" disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
        </form>
      </div>
      <div>
        <h3 style={{ marginBottom: 12 }}>Shared with members ({d.docs.length})</h3>
        <SearchBox p={p} label="Search documents" placeholder="Search by title, description or file name…" />
        {p.items.length
          ? p.items.map((doc) => <DocRow key={doc.id} doc={doc} say={say} onDelete={() => window.confirm(`Delete "${doc.title}"? Members will no longer be able to download it.`) && run(() => api.deleteDocument(doc.id), "Document deleted")} />)
          : <div className="card empty">{emptyText(p, "No documents yet.")}</div>}
        <Pager p={p} />
      </div>
    </div>
  );
}

// Member view: everything the admins have shared.
function Documents({ d, say }) {
  const p = usePaged(d.docs, docFields);
  return (
    <>
      <div className="hd"><div><h1>Documents</h1><div className="muted">Constitution, minutes, forms and other files for members.</div></div></div>
      {d.docs.length > 0 && <SearchBox p={p} label="Search documents" placeholder="Search by title, description or file name…" />}
      {p.items.length
        ? p.items.map((doc) => <DocRow key={doc.id} doc={doc} say={say} />)
        : <div className="card empty">{emptyText(p, "No documents have been shared yet.")}</div>}
      <Pager p={p} />
    </>
  );
}

export default Documents;
