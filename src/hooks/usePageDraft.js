import { useEffect, useState } from "react";

// Keep an unfinished form in this browser tab, scoped to its signed-in owner.
export function usePageDraft(page, userId, createInitial) {
  const key = `autocare-draft:${page}:${userId}`;
  const [draft, setDraft] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "null");
      if (saved && typeof saved === "object") {
        if (page.endsWith("book") && saved.form && !["", "morning", "afternoon", "evening"].includes(saved.form.preferredTime)) {
          saved.form.preferredTime = "";
          saved.step = Math.min(saved.step || 1, 3);
        }
        return saved;
      }
      return createInitial();
    } catch { return createInitial(); }
  });
  useEffect(() => { sessionStorage.setItem(key, JSON.stringify(draft)); }, [key, draft]);
  const clearDraft = () => sessionStorage.removeItem(key);
  return [draft, setDraft, clearDraft];
}
