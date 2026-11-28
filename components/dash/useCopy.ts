"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// Copy text and remember which button did it, so that button can say "Copied".
// `status` is meant for an aria-live region.
export function useCopy() {
  const [copied, setCopied] = useState("");
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = useCallback(async (id: string, text: string) => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setFailed(false);
      setCopied(id);
      timer.current = setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("");
      setFailed(true);
    }
  }, []);

  return { copied, failed, copy, status: copied ? "Copied to clipboard" : "" };
}
