import React, { useEffect, useRef, useState, useCallback } from "react";
import { api } from "./api.js";
import Editor from "./Editor.jsx";

function stripHtml(html) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html || "";
  return tmp.textContent || "";
}

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function App() {
  const [notebooks, setNotebooks] = useState([]);
  const [activeNotebook, setActiveNotebook] = useState(null);
  const [notes, setNotes] = useState([]);
  const [activeNote, setActiveNote] = useState(null);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const saveTimer = useRef(null);

  // ---- loaders ----
  const loadNotebooks = useCallback(async () => {
    const data = await api.listNotebooks();
    setNotebooks(data);
    setActiveNotebook((cur) => cur ?? data[0] ?? null);
    return data;
  }, []);

  const loadNotes = useCallback(async (notebookId, q) => {
    const data = await api.listNotes({ notebookId, q });
    setNotes(data);
    return data;
  }, []);

  useEffect(() => {
    loadNotebooks();
  }, [loadNotebooks]);

  // Reload notes when the active notebook or search term changes (debounced search).
  useEffect(() => {
    if (!activeNotebook && !search) return;
    const t = setTimeout(() => {
      loadNotes(search ? undefined : activeNotebook?.id, search);
    }, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [activeNotebook, search, loadNotes]);

  // ---- notebook actions ----
  const addNotebook = async () => {
    const name = prompt("새 노트북 이름");
    if (!name?.trim()) return;
    const nb = await api.createNotebook(name.trim());
    await loadNotebooks();
    setActiveNotebook(nb);
    setActiveNote(null);
  };

  const removeNotebook = async (nb, e) => {
    e.stopPropagation();
    if (!confirm(`'${nb.name}' 노트북과 안의 모든 메모를 삭제할까요?`)) return;
    await api.deleteNotebook(nb.id);
    const list = await loadNotebooks();
    if (activeNotebook?.id === nb.id) {
      setActiveNotebook(list[0] ?? null);
      setActiveNote(null);
    }
  };

  // ---- note actions ----
  const addNote = async () => {
    if (!activeNotebook) return;
    const note = await api.createNote({
      notebook_id: activeNotebook.id,
      title: "",
      content: "",
    });
    await loadNotes(activeNotebook.id, "");
    setSearch("");
    setActiveNote(note);
  };

  const selectNote = (note) => setActiveNote(note);

  const removeNote = async (note, e) => {
    e.stopPropagation();
    if (!confirm("이 메모를 삭제할까요?")) return;
    await api.deleteNote(note.id);
    if (activeNote?.id === note.id) setActiveNote(null);
    loadNotes(search ? undefined : activeNotebook?.id, search);
  };

  // Autosave (debounced) whenever the active note's title/content changes.
  const scheduleSave = useCallback((patch) => {
    setActiveNote((cur) => {
      const updated = { ...cur, ...patch };
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(async () => {
        setSaving(true);
        try {
          const saved = await api.updateNote(updated.id, {
            title: updated.title,
            content: updated.content,
          });
          // Refresh the list entry without losing scroll/selection.
          setNotes((list) =>
            list.map((n) => (n.id === saved.id ? saved : n)).sort(
              (a, b) => new Date(b.updated_at) - new Date(a.updated_at)
            )
          );
        } finally {
          setSaving(false);
        }
      }, 600);
      return updated;
    });
  }, []);

  return (
    <div className="app">
      {/* Sidebar: notebooks */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <span className="logo">📒 내 메모장</span>
        </div>
        <div className="section-title">
          <span>노트북</span>
          <button className="icon-btn" onClick={addNotebook} title="노트북 추가">＋</button>
        </div>
        <ul className="notebook-list">
          {notebooks.map((nb) => (
            <li
              key={nb.id}
              className={activeNotebook?.id === nb.id && !search ? "active" : ""}
              onClick={() => {
                setSearch("");
                setActiveNotebook(nb);
                setActiveNote(null);
              }}
            >
              <span className="nb-name">{nb.name}</span>
              <span className="nb-count">{nb.note_count}</span>
              <button className="del-btn" onClick={(e) => removeNotebook(nb, e)} title="삭제">✕</button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Middle: note list */}
      <section className="note-list-pane">
        <div className="note-list-header">
          <input
            className="search"
            placeholder="🔍 전체 메모 검색"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="primary-btn" onClick={addNote} disabled={!activeNotebook}>
            ＋ 새 메모
          </button>
        </div>
        <ul className="note-list">
          {notes.length === 0 && (
            <li className="empty">{search ? "검색 결과가 없습니다." : "메모가 없습니다."}</li>
          )}
          {notes.map((note) => (
            <li
              key={note.id}
              className={activeNote?.id === note.id ? "active" : ""}
              onClick={() => selectNote(note)}
            >
              <div className="note-row-top">
                <span className="note-title">{note.title || "제목 없음"}</span>
                <button className="del-btn" onClick={(e) => removeNote(note, e)} title="삭제">✕</button>
              </div>
              <div className="note-preview">{stripHtml(note.content).slice(0, 80) || "내용 없음"}</div>
              <div className="note-date">{formatDate(note.updated_at)}</div>
            </li>
          ))}
        </ul>
      </section>

      {/* Right: editor */}
      <main className="editor-pane">
        {activeNote ? (
          <>
            <div className="editor-meta">
              <input
                className="title-input"
                placeholder="제목"
                value={activeNote.title}
                onChange={(e) => scheduleSave({ title: e.target.value })}
              />
              <span className="save-state">{saving ? "저장 중..." : "저장됨"}</span>
            </div>
            <Editor
              key={activeNote.id}
              value={activeNote.content}
              onChange={(html) => scheduleSave({ content: html })}
            />
          </>
        ) : (
          <div className="placeholder">
            <p>메모를 선택하거나 새 메모를 만들어보세요.</p>
          </div>
        )}
      </main>
    </div>
  );
}
