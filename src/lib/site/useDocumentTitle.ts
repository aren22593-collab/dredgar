"use client";

import { useEffect } from "react";

/**
 * Sets the tab title from the page and keeps it: Next.js may stream the
 * layout's metadata title in after the page has set its own, so the title is
 * applied again whenever the <head> changes.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    if (!title) return;
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
}
