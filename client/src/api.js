// Thin fetch wrapper around the backend REST API.

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  // notebooks
  listNotebooks: () => request("/api/notebooks"),
  createNotebook: (name) =>
    request("/api/notebooks", { method: "POST", body: JSON.stringify({ name }) }),
  renameNotebook: (id, name) =>
    request(`/api/notebooks/${id}`, { method: "PUT", body: JSON.stringify({ name }) }),
  deleteNotebook: (id) => request(`/api/notebooks/${id}`, { method: "DELETE" }),

  // notes
  listNotes: ({ notebookId, q } = {}) => {
    const params = new URLSearchParams();
    if (notebookId) params.set("notebook_id", notebookId);
    if (q) params.set("q", q);
    const qs = params.toString();
    return request(`/api/notes${qs ? `?${qs}` : ""}`);
  },
  createNote: (note) =>
    request("/api/notes", { method: "POST", body: JSON.stringify(note) }),
  updateNote: (id, patch) =>
    request(`/api/notes/${id}`, { method: "PUT", body: JSON.stringify(patch) }),
  deleteNote: (id) => request(`/api/notes/${id}`, { method: "DELETE" }),
};
