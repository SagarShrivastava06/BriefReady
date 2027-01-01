"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { ClarificationQuestion, QuestionPriority } from "@/types/analysis";

interface ClarificationManagerProps {
  questions: ClarificationQuestion[];
  onChange: (next: ClarificationQuestion[]) => void;
}

const PRIORITY_META: Record<
  QuestionPriority,
  { title: string; subtitle: string; textClass: string }
> = {
  P0: {
    title: "P0 — Critical Before Work Starts",
    subtitle: "Must be answered before development or accurate estimation begins.",
    textClass: "text-missing",
  },
  P1: {
    title: "P1 — Important Before Scope Finalization",
    subtitle: "Needed to lock functional scope and prevent revisions.",
    textClass: "text-unclear",
  },
  P2: {
    title: "P2 — Can Be Clarified Later",
    subtitle: "Helpful polish that does not block initial planning.",
    textClass: "text-subtle-foreground",
  },
};

export function ClarificationManager({ questions, onChange }: ClarificationManagerProps) {
  const [filter, setFilter] = useState<"ALL" | QuestionPriority>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editPriority, setEditPriority] = useState<QuestionPriority>("P1");
  const [editNote, setEditNote] = useState("");

  const [adding, setAdding] = useState(false);
  const [newQuestion, setNewQuestion] = useState("");
  const [newPriority, setNewPriority] = useState<QuestionPriority>("P1");
  const [newRelated, setNewRelated] = useState("Custom");

  const resolvedCount = questions.filter((q) => q.resolved).length;
  const totalCount = questions.length;
  const progressPercent = totalCount > 0 ? Math.round((resolvedCount / totalCount) * 100) : 0;

  const filteredQuestions =
    filter === "ALL" ? questions : questions.filter((q) => q.priority === filter);

  const counts = {
    ALL: totalCount,
    P0: questions.filter((q) => q.priority === "P0").length,
    P1: questions.filter((q) => q.priority === "P1").length,
    P2: questions.filter((q) => q.priority === "P2").length,
  };

  const toggleResolved = (id: string) => {
    onChange(
      questions.map((q) => (q.id === id ? { ...q, resolved: !q.resolved } : q))
    );
  };

  const startEdit = (q: ClarificationQuestion) => {
    setEditingId(q.id);
    setEditText(q.question);
    setEditPriority(q.priority);
    setEditNote(q.userNote || "");
  };

  const saveEdit = () => {
    if (!editingId || !editText.trim()) return;
    onChange(
      questions.map((q) =>
        q.id === editingId
          ? {
              ...q,
              question: editText.trim(),
              priority: editPriority,
              userNote: editNote.trim() || undefined,
            }
          : q
      )
    );
    setEditingId(null);
  };

  const removeQuestion = (id: string) => {
    onChange(questions.filter((q) => q.id !== id));
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    const item: ClarificationQuestion = {
      id: `custom-${Date.now()}`,
      question: newQuestion.trim(),
      priority: newPriority,
      reason: "Added manually during requirement review.",
      relatedRequirement: newRelated.trim() || "Custom",
      resolved: false,
      isCustom: true,
    };
    onChange([item, ...questions]);
    setNewQuestion("");
    setNewRelated("Custom");
    setAdding(false);
  };

  const copySingle = async (q: ClarificationQuestion) => {
    try {
      await navigator.clipboard.writeText(`[${q.priority}] ${q.question}`);
      setCopiedId(q.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const copyAll = async () => {
    const text = filteredQuestions
      .map((q, idx) => `${idx + 1}. [${q.priority}] ${q.question}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* Progress & Toolbar */}
      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-base font-semibold text-foreground">
              Clarification Question Manager
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {resolvedCount} of {totalCount} questions resolved ({progressPercent}%)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={copyAll}
              disabled={filteredQuestions.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-40"
            >
              {copiedAll ? (
                <Check className="h-3.5 w-3.5 text-confirmed" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedAll ? "Copied list" : "Copy visible"}
            </button>
            <button
              type="button"
              onClick={() => setAdding((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              Add question
            </button>
          </div>
        </div>

        {/* Progress track */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Priority Tabs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter questions by priority"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-surface-muted p-1"
          >
            {(["ALL", "P0", "P1", "P2"] as const).map((p) => {
              const active = filter === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(p)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-surface text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p === "ALL" ? "All" : p}{" "}
                  <span className="tabular-nums text-subtle-foreground">({counts[p]})</span>
                </button>
              );
            })}
          </div>

          {filter !== "ALL" && (
            <p className="text-xs text-subtle-foreground">{PRIORITY_META[filter].subtitle}</p>
          )}
        </div>
      </div>

      {/* Add Custom Question Form */}
      {adding && (
        <form
          onSubmit={handleAddQuestion}
          className="rounded-xl border border-border bg-surface p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-foreground">Add a custom question</h4>
            <button
              type="button"
              onClick={() => setAdding(false)}
              aria-label="Cancel adding question"
              className="rounded-md p-1 text-subtle-foreground hover:bg-surface-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div>
            <label htmlFor="new-q-text" className="block text-xs font-medium text-foreground">
              Question
            </label>
            <textarea
              id="new-q-text"
              rows={2}
              required
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="e.g. Will invoices need VAT/GST tax calculations?"
              className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-q-priority" className="block text-xs font-medium text-foreground">
                Priority
              </label>
              <select
                id="new-q-priority"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as QuestionPriority)}
                className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              >
                <option value="P0">P0 — Critical Before Work Starts</option>
                <option value="P1">P1 — Important Before Scope Finalization</option>
                <option value="P2">P2 — Can Be Clarified Later</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-q-rel" className="block text-xs font-medium text-foreground">
                Related topic
              </label>
              <input
                id="new-q-rel"
                type="text"
                value={newRelated}
                onChange={(e) => setNewRelated(e.target.value)}
                placeholder="e.g. Billing / Taxes"
                className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-lg border border-border px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Save question
            </button>
          </div>
        </form>
      )}

      {/* Question List */}
      {filteredQuestions.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-6 py-10 text-center text-sm text-muted-foreground">
          No clarification questions match this priority filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuestions.map((q) => {
            const isEditing = editingId === q.id;
            const meta = PRIORITY_META[q.priority];

            return (
              <div
                key={q.id}
                className={`rounded-xl border border-border bg-surface p-4 sm:p-5 ${
                  q.resolved ? "opacity-75" : ""
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <textarea
                      rows={2}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as QuestionPriority)}
                        className="block w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
                      >
                        <option value="P0">P0 — Critical Before Work Starts</option>
                        <option value="P1">P1 — Important Before Scope Finalization</option>
                        <option value="P2">P2 — Can Be Clarified Later</option>
                      </select>
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Add client answer or internal note (optional)"
                        className="block w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground hover:bg-accent-hover"
                      >
                        Save changes
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleResolved(q.id)}
                      aria-label={q.resolved ? "Mark question unresolved" : "Mark question resolved"}
                      className="mt-0.5 shrink-0 text-subtle-foreground transition-colors hover:text-confirmed"
                    >
                      {q.resolved ? (
                        <CheckCircle2 className="h-5 w-5 text-confirmed" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-subtle-foreground">
                        <span className={`font-mono font-semibold ${meta.textClass}`}>
                          {q.priority}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{q.relatedRequirement}</span>
                        {q.isCustom && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Custom</span>
                          </>
                        )}
                        {q.resolved && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-confirmed">Resolved</span>
                          </>
                        )}
                      </div>

                      <p
                        className={`mt-1.5 text-sm font-medium leading-relaxed ${
                          q.resolved ? "line-through text-subtle-foreground" : "text-foreground"
                        }`}
                      >
                        {q.question}
                      </p>

                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {q.reason}
                      </p>

                      {q.userNote && (
                        <div className="mt-2.5 rounded-lg border border-border bg-surface-muted/60 px-3 py-2 text-xs text-foreground">
                          <span className="font-medium text-subtle-foreground">Note: </span>
                          {q.userNote}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => copySingle(q)}
                        aria-label="Copy question"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-subtle-foreground hover:bg-surface-muted hover:text-foreground"
                      >
                        {copiedId === q.id ? (
                          <Check className="h-4 w-4 text-confirmed" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(q)}
                        aria-label="Edit question"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-subtle-foreground hover:bg-surface-muted hover:text-foreground"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {q.isCustom && (
                        <button
                          type="button"
                          onClick={() => removeQuestion(q.id)}
                          aria-label="Delete custom question"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-subtle-foreground hover:bg-missing-soft hover:text-missing"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
