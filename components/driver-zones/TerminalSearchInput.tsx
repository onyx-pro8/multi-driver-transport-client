"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader2, Plane, Search, Ship } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  searchTerminals,
  TERMINAL_DATA_CREDIT,
  terminalPlace,
  type Terminal,
  type TerminalKind,
} from "@/lib/terminals";

interface Props {
  /** "air" lists only airports, "sea" only ports. */
  kind: TerminalKind;
  value: string;
  onChange: (text: string) => void;
  onPick: (terminal: Terminal) => void;
  placeholder?: string;
  disabled?: boolean;
}

/** Search box for an air or sea zone terminal: suggests only airports or only ports. */
export function TerminalSearchInput({ kind, value, onChange, onPick, placeholder, disabled }: Props) {
  const inputId = useId();
  const [results, setResults] = useState<Terminal[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  // Only typed text is searched: a saved terminal shown in the box must not open the list.
  const typedRef = useRef(false);
  const noun = kind === "air" ? "airports" : "ports";

  useEffect(() => {
    const typed = typedRef.current;
    typedRef.current = false;
    const q = value.trim();
    if (!typed || q.length < 2) {
      setResults([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const found = await searchTerminals(kind, q);
        if (!active) return;
        setResults(found);
        setError(null);
        setOpen(true);
        setActiveIndex(found.length > 0 ? 0 : -1);
      } catch (err) {
        if (!active) return;
        setResults([]);
        setError(err instanceof Error ? err.message : `Could not search ${noun}`);
        setOpen(true);
      } finally {
        if (active) setLoading(false);
      }
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [value, kind, noun]);

  function pick(terminal: Terminal) {
    onPick(terminal);
    setOpen(false);
    setResults([]);
    setActiveIndex(-1);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open) return;
    if (e.key === "ArrowDown" && results.length > 0) {
      e.preventDefault();
      setActiveIndex((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp" && results.length > 0) {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && activeIndex < results.length) {
      e.preventDefault();
      pick(results[activeIndex]);
    } else if (e.key === "Escape") {
      // Close only the suggestions, not the dialog around the input.
      e.preventDefault();
      setOpen(false);
    }
  }

  const Icon = kind === "air" ? Plane : Ship;
  const listId = `${inputId}-list`;

  return (
    <div className="relative">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id={inputId}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => {
            typedRef.current = true;
            onChange(e.target.value);
          }}
          onFocus={() => results.length > 0 && setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="pl-9 pr-9"
        />
        {loading ? (
          <Loader2
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
          />
        ) : null}
      </div>

      {open ? (
        // Keeps the focus in the box while the list is clicked or scrolled, so it doesn't close.
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-[1100] mt-1 w-full overflow-hidden rounded-xl border border-border bg-card shadow-card-lg"
        >
          {error ? (
            <p className="px-3 py-3 text-sm text-danger">{error}</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">
              No {noun} match &quot;{value.trim()}&quot;. Try the town or the code, or press &quot;Pick on
              map&quot; to place it yourself.
            </p>
          ) : (
            <ul id={listId} role="listbox" aria-labelledby={inputId} className="max-h-72 overflow-auto py-1">
              {results.map((t, idx) => (
                <li key={`${t.code ?? t.name}-${t.lat}-${t.lng}`} role="option" aria-selected={activeIndex === idx}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => pick(t)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={cn(
                      "flex w-full items-start gap-3 px-3 py-2 text-left transition-colors",
                      activeIndex === idx ? "bg-muted" : "hover:bg-muted"
                    )}
                  >
                    <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{t.name}</span>
                        {t.code ? (
                          <span className="shrink-0 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                            {t.code}
                          </span>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {terminalPlace(t)}
                        {t.major ? (kind === "air" ? " · Large airport" : " · Major port") : ""}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-border px-3 py-1.5 text-[10px] text-muted-foreground">
            {TERMINAL_DATA_CREDIT[kind]}
          </p>
        </div>
      ) : null}
    </div>
  );
}
