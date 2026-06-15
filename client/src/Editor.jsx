import React, { useEffect, useRef } from "react";

// A lightweight rich-text editor built on contentEditable. It exposes a small
// formatting toolbar (bold / italic / underline / lists) and reports HTML changes.
const TOOLS = [
  { cmd: "bold", label: "B", style: { fontWeight: 700 } },
  { cmd: "italic", label: "I", style: { fontStyle: "italic" } },
  { cmd: "underline", label: "U", style: { textDecoration: "underline" } },
  { cmd: "insertUnorderedList", label: "• 목록" },
  { cmd: "insertOrderedList", label: "1. 목록" },
];

export default function Editor({ value, onChange }) {
  const ref = useRef(null);

  // Sync external value into the DOM only when it diverges, so typing isn't
  // interrupted by re-renders that would reset the caret.
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = value || "";
    }
  }, [value]);

  const exec = (cmd) => {
    document.execCommand(cmd, false, null);
    ref.current?.focus();
    onChange(ref.current.innerHTML);
  };

  return (
    <div className="editor">
      <div className="editor-toolbar">
        {TOOLS.map((t) => (
          <button
            key={t.cmd}
            type="button"
            style={t.style}
            onMouseDown={(e) => {
              e.preventDefault(); // keep selection in the editor
              exec(t.cmd);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        className="editor-body"
        contentEditable
        suppressContentEditableWarning
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
        data-placeholder="여기에 메모를 작성하세요..."
      />
    </div>
  );
}
