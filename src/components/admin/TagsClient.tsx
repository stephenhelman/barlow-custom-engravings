"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Tag } from "@/types";

type TagWithCount = Tag & { _count: { items: number } };

export function TagsClient({ initialTags }: { initialTags: TagWithCount[] }) {
  const [tags, setTags] = useState(initialTags);
  const [newType, setNewType] = useState("");
  const [newTheme, setNewTheme] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const typeTags = tags.filter((t) => t.category === "TYPE");
  const themeTags = tags.filter((t) => t.category === "THEME");

  async function addTag(name: string, category: "TYPE" | "THEME") {
    if (!name.trim()) return;
    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), category }),
      });
      if (!res.ok) { toast.error("Tag already exists or invalid"); return; }
      const tag = await res.json();
      setTags((prev) => [...prev, { ...tag, _count: { items: 0 } }]);
      if (category === "TYPE") setNewType("");
      else setNewTheme("");
      toast.success(`Tag "${name}" added`);
    } catch {
      toast.error("Failed to add tag");
    }
  }

  async function deleteTag(id: string) {
    setDeleting(id);
    try {
      const res = await fetch(`/api/tags/${id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error(`Failed to delete tag (HTTP ${res.status})`);
        return;
      }
      // Only remove from the list once the server confirms
      setTags((prev) => prev.filter((t) => t.id !== id));
      setConfirmDelete(null);
      toast.success("Tag deleted");
    } catch {
      toast.error("Failed to delete tag");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
      <TagList
        tagList={typeTags}
        category="TYPE"
        newValue={newType}
        onNewValueChange={setNewType}
        onAdd={addTag}
        confirmDelete={confirmDelete}
        deleting={deleting}
        onAskDelete={setConfirmDelete}
        onDelete={deleteTag}
      />
      <TagList
        tagList={themeTags}
        category="THEME"
        newValue={newTheme}
        onNewValueChange={setNewTheme}
        onAdd={addTag}
        confirmDelete={confirmDelete}
        deleting={deleting}
        onAskDelete={setConfirmDelete}
        onDelete={deleteTag}
      />
    </div>
  );
}

// Defined at module level so React keeps the same component (and the focused input) between renders.
interface TagListProps {
  tagList: TagWithCount[];
  category: "TYPE" | "THEME";
  newValue: string;
  onNewValueChange: (value: string) => void;
  onAdd: (name: string, category: "TYPE" | "THEME") => void;
  confirmDelete: string | null;
  deleting: string | null;
  onAskDelete: (id: string | null) => void;
  onDelete: (id: string) => void;
}

function TagList({
  tagList,
  category,
  newValue,
  onNewValueChange,
  onAdd,
  confirmDelete,
  deleting,
  onAskDelete,
  onDelete,
}: TagListProps) {
  return (
    <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-4">
      <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider font-body">
        {category === "TYPE" ? "Type Tags" : "Theme Tags"}
      </h2>

      {/* Tag list */}
      <div className="flex flex-col gap-1">
        {tagList.length === 0 ? (
          <p className="text-text-faint text-sm font-body">No tags yet.</p>
        ) : (
          tagList.map((tag) => (
            <div key={tag.id} className="flex items-center justify-between gap-2 py-1.5 group">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm text-text font-body truncate">{tag.name}</span>
                <span className="text-xs text-text-faint font-body shrink-0">{tag._count.items} items</span>
              </div>
              {/* Always visible on touch; reveal on hover/focus only where hover exists */}
              <div className="shrink-0 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100">
                {confirmDelete === tag.id ? (
                  <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                    {tag._count.items > 0 && (
                      <span className="text-xs text-yellow-400 font-body">
                        {tag._count.items} items use this tag
                      </span>
                    )}
                    <button
                      onClick={() => onDelete(tag.id)}
                      disabled={deleting === tag.id}
                      className="text-xs text-red-400 hover:text-red-300 font-body px-2 py-2.5 disabled:opacity-50"
                    >
                      {deleting === tag.id ? "Deleting..." : "Confirm"}
                    </button>
                    <button
                      onClick={() => onAskDelete(null)}
                      className="text-xs text-text-muted hover:text-text font-body px-2 py-2.5"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    onClick={() => onAskDelete(tag.id)}
                    aria-label={`Delete tag ${tag.name}`}
                    className="text-xs text-text-faint hover:text-red-400 font-body transition-colors px-2 py-2.5"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add new */}
      <div className="flex gap-2 pt-2 border-t border-border">
        <Input
          id={`new-${category}`}
          value={newValue}
          onChange={(e) => onNewValueChange(e.target.value)}
          placeholder={category === "TYPE" ? "e.g. Money Clip" : "e.g. Sports"}
          onKeyDown={(e) => {
            if (e.key === "Enter") onAdd(newValue, category);
          }}
          className="flex-1"
        />
        <Button size="sm" variant="secondary" onClick={() => onAdd(newValue, category)}>
          Add
        </Button>
      </div>
    </div>
  );
}
