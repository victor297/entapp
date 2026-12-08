"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SearchableSelectOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  value: string;
  options: SearchableSelectOption[];
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  emptyMessage?: string;
  id?: string;
  name?: string;
}

export default function SearchableSelect({
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  loading = false,
  className = "",
  emptyMessage = "No matches found.",
  id,
  name,
}: SearchableSelectProps) {
  const selected = options.find((option) => option.value === value);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(selected?.label ?? "");
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) setSearch(selected?.label ?? "");
  }, [open, selected?.label]);

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return term
      ? options.filter((option) => option.label.toLocaleLowerCase().includes(term))
      : options;
  }, [options, search]);

  function choose(option: SearchableSelectOption) {
    onChange(option.value);
    setSearch(option.label);
    setOpen(false);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
      return;
    }
    if (event.key === "Enter" && open && filtered.length) {
      event.preventDefault();
      choose(filtered[activeIndex] ?? filtered[0]);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      {name && <input type="hidden" name={name} value={value} />}
      <div className="relative">
        <input
          id={id}
          aria-label={placeholder}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={id ? `${id}-options` : undefined}
          autoComplete="off"
          disabled={disabled}
          value={open ? search : selected?.label ?? ""}
          placeholder={loading ? "Loading options…" : placeholder}
          className={`w-full rounded-xl border border-slate-200 bg-white px-4 py-3 pr-10 text-sm text-slate-800 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50 ${className}`}
          onFocus={() => {
            setSearch("");
      setActiveIndex(-1);
            setOpen(true);
          }}
          onChange={(event) => {
            setSearch(event.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 100)}
          onKeyDown={handleKeyDown}
        />
        <ChevronDown
          aria-hidden="true"
          className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </div>
      {open && !disabled && (
        <ul
          id={id ? `${id}-options` : undefined}
          role="listbox"
          className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
        >
          {loading ? (
            <li className="px-3 py-2 text-sm text-slate-500">Loading options…</li>
          ) : filtered.length ? (
            filtered.map((option, index) => (
              <li
                key={option.value}
                role="option"
                aria-selected={option.value === value}
                className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm ${index === activeIndex ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-50"}`}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
              >
                <span>{option.label}</span>
                {option.value === value && <Check aria-hidden="true" className="h-4 w-4" />}
              </li>
            ))
          ) : (
            <li className="px-3 py-2 text-sm text-slate-500">{emptyMessage}</li>
          )}
        </ul>
      )}
    </div>
  );
}
