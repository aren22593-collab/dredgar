"use client";

import { useEffect } from "react";

/**
 * Sets the tab title from the page and keeps it: Next.js may stream the
 * layout's metadata title in after the page has set its own, so the title is
 * applied again whenever the <head> changes.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    // The browser trims and collapses spaces in document.title: compare the same
    // form, or setting it would trigger the observer again forever.
    const wanted = title.replace(/\s+/g, " ").trim();
    if (!wanted) return;
    const apply = () => {
      if (document.title !== wanted) document.title = wanted;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
}
