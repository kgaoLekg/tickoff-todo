"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import type { List } from "@/lib/data";
import ConfirmDialog from "./ConfirmDialog";
import InlineEdit from "./InlineEdit";

export default function ListsView({ initialLists }: { initialLists: List[] }) {
  const [lists, setLists] = useState(initialLists);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<List | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Give your list a name.");
    setBusy(true);
    setError("");
    try {
      const { list } = await api<{ list: List }>("/api/lists", "POST", { name });
      setLists((ls) => [...ls, list]);
      setName("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function rename(id: number, next: string) {
    await api(`/api/lists/${id}`, "PATCH", { name: next });
    setLists((ls) => ls.map((l) => (l.id === id ? { ...l, name: next } : l)));
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/api/lists/${toDelete.id}`, "DELETE");
      setLists((ls) => ls.filter((l) => l.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setError((err as Error).message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <h1 className="page-title">My lists</h1>

      <form className="add-row" onSubmit={create} noValidate>
        <label htmlFor="new-list" className="sr-only">
          New list name
        </label>
        <input
          id="new-list"
          placeholder="New list name"
          value={name}
          maxLength={100}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
        />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          Create list
        </button>
      </form>
      <div className="form-error" role="alert">
        {error}
      </div>

      {lists.length === 0 ? (
        <div className="empty">
          <p className="empty-mark" aria-hidden="true">☐</p>
          <p>No lists yet. Name your first list above and press <strong>Create list</strong>.</p>
        </div>
      ) : (
        <ul className="list-grid">
          {lists.map((l) => (
            <li key={l.id} className="list-card">
              {editingId === l.id ? (
                <InlineEdit
                  value={l.name}
                  label="List name"
                  maxLength={100}
                  onSave={(v) => rename(l.id, v)}
                  onDone={() => setEditingId(null)}
                  className="list-card-edit"
                />
              ) : (
                <Link href={`/lists/${l.id}`} className="list-card-link">
                  <span className="list-card-name">{l.name}</span>
                  <span className="list-card-meta">
                    <span className={`badge ${l.openCount === 0 ? "badge-quiet" : ""}`}>{l.openCount} open</span>
                    {l.totalCount > 0 && <span className="muted"> of {l.totalCount}</span>}
                  </span>
                </Link>
              )}
              <div className="list-card-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(l.id)} aria-label={`Rename list ${l.name}`}>
                  Rename
                </button>
                <button
                  className="btn btn-ghost btn-sm btn-danger-text"
                  onClick={() => setToDelete(l)}
                  aria-label={`Delete list ${l.name}`}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this list?"
        message={
          <p>
            <strong>{toDelete?.name}</strong> and all {toDelete?.totalCount ?? 0} of its items will be deleted. This can&apos;t
            be undone.
          </p>
        }
        confirmLabel="Delete list"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
