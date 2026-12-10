"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import type { Item, List } from "@/lib/data";
import ConfirmDialog from "./ConfirmDialog";
import InlineEdit from "./InlineEdit";

type Filter = "all" | "open" | "done";

export default function ListView({ list, initialItems }: { list: List; initialItems: Item[] }) {
  const router = useRouter();
  const [name, setName] = useState(list.name);
  const [renaming, setRenaming] = useState(false);
  const [items, setItems] = useState(initialItems);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [confirm, setConfirm] = useState<"list" | "clear" | null>(null);
  const [working, setWorking] = useState(false);

  const openCount = items.filter((i) => !i.done).length;
  const doneCount = items.length - openCount;

  // Open items first, done items sink to the bottom; each group keeps creation order.
  const visible = useMemo(() => {
    const sorted = [...items.filter((i) => !i.done), ...items.filter((i) => i.done)];
    return sorted.filter((i) => filter === "all" || (filter === "open" ? !i.done : i.done));
  }, [items, filter]);

  const report = (err: unknown) => setError((err as Error).message);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return setError("Type something to add.");
    setBusy(true);
    setError("");
    try {
      const { item } = await api<{ item: Item }>(`/api/lists/${list.id}/items`, "POST", { text });
      setItems((is) => [...is, item]);
      setText("");
      if (filter === "done") setFilter("all");
    } catch (err) {
      report(err);
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: number, body: { text?: string; done?: boolean }) {
    const { item } = await api<{ item: Item }>(`/api/items/${id}`, "PATCH", body);
    setItems((is) => is.map((i) => (i.id === id ? item : i)));
  }

  async function toggle(item: Item) {
    setError("");
    // Optimistic: flip immediately, roll back if the server refuses.
    setItems((is) => is.map((i) => (i.id === item.id ? { ...i, done: !item.done } : i)));
    try {
      await patch(item.id, { done: !item.done });
    } catch (err) {
      setItems((is) => is.map((i) => (i.id === item.id ? { ...i, done: item.done } : i)));
      report(err);
    }
  }

  async function remove(id: number) {
    setError("");
    try {
      await api(`/api/items/${id}`, "DELETE");
      setItems((is) => is.filter((i) => i.id !== id));
    } catch (err) {
      report(err);
    }
  }

  async function onConfirm() {
    setWorking(true);
    try {
      if (confirm === "list") {
        await api(`/api/lists/${list.id}`, "DELETE");
        router.replace("/");
        router.refresh();
        return;
      }
      await api(`/api/lists/${list.id}/items?done=true`, "DELETE");
      setItems((is) => is.filter((i) => !i.done));
      setConfirm(null);
    } catch (err) {
      report(err);
      setConfirm(null);
    } finally {
      setWorking(false);
    }
  }

  return (
    <>
      <Link href="/" className="back-link">
        ← All lists
      </Link>

      <div className="list-header">
        {renaming ? (
          <InlineEdit
            value={name}
            label="List name"
            maxLength={100}
            className="title-edit"
            onSave={async (v) => {
              await api(`/api/lists/${list.id}`, "PATCH", { name: v });
              setName(v);
            }}
            onDone={() => setRenaming(false)}
          />
        ) : (
          <h1 className="page-title">{name}</h1>
        )}
        <div className="list-header-actions">
          {!renaming && (
            <button className="btn btn-ghost btn-sm" onClick={() => setRenaming(true)}>
              Rename
            </button>
          )}
          <button className="btn btn-ghost btn-sm btn-danger-text" onClick={() => setConfirm("list")}>
            Delete list
          </button>
        </div>
      </div>
      <p className="open-count" aria-live="polite">
        <span className={`badge ${openCount === 0 ? "badge-quiet" : ""}`}>{openCount} open</span>
        {items.length > 0 && <span className="muted"> · {doneCount} done</span>}
      </p>

      <form className="add-row" onSubmit={add} noValidate>
        <label htmlFor="new-item" className="sr-only">
          New item
        </label>
        <input
          id="new-item"
          placeholder="Add an item…"
          value={text}
          maxLength={500}
          autoComplete="off"
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
        />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          Add
        </button>
      </form>
      <div className="form-error" role="alert">
        {error}
      </div>

      {items.length > 0 && (
        <div className="toolbar">
          <div className="filters" role="group" aria-label="Show items">
            {(["all", "open", "done"] as Filter[]).map((f) => (
              <button
                key={f}
                className={`chip ${filter === f ? "chip-active" : ""}`}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f === "all" ? `All ${items.length}` : f === "open" ? `Open ${openCount}` : `Done ${doneCount}`}
              </button>
            ))}
          </div>
          <button className="btn btn-ghost btn-sm" disabled={doneCount === 0} onClick={() => setConfirm("clear")}>
            Clear completed
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="empty">
          <p>This list is empty. Add your first item above.</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p className="muted">{filter === "open" ? "Nothing left to do. Nice." : "Nothing ticked off yet."}</p>
        </div>
      ) : (
        <ul className="items">
          {visible.map((item) => (
            <li key={item.id} className={`item ${item.done ? "item-done" : ""}`}>
              <input
                type="checkbox"
                className="check"
                id={`item-${item.id}`}
                checked={item.done}
                onChange={() => toggle(item)}
                aria-label={`Mark "${item.text}" as ${item.done ? "not done" : "done"}`}
              />
              {editingId === item.id ? (
                <InlineEdit
                  value={item.text}
                  label="Item text"
                  maxLength={500}
                  className="item-edit"
                  onSave={(v) => patch(item.id, { text: v })}
                  onDone={() => setEditingId(null)}
                />
              ) : (
                <span className="item-text" onDoubleClick={() => setEditingId(item.id)}>
                  {item.text}
                </span>
              )}
              {editingId !== item.id && (
                <div className="item-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(item.id)} aria-label={`Edit "${item.text}"`}>
                    Edit
                  </button>
                  <button
                    className="btn btn-ghost btn-sm btn-danger-text"
                    onClick={() => remove(item.id)}
                    aria-label={`Delete "${item.text}"`}
                  >
                    Delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "list" ? "Delete this list?" : "Clear completed items?"}
        message={
          confirm === "list" ? (
            <p>
              <strong>{name}</strong> and all {items.length} of its items will be deleted. This can&apos;t be undone.
            </p>
          ) : (
            <p>
              {doneCount} done {doneCount === 1 ? "item" : "items"} will be deleted.
            </p>
          )
        }
        confirmLabel={confirm === "list" ? "Delete list" : "Clear completed"}
        busy={working}
        onConfirm={onConfirm}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
