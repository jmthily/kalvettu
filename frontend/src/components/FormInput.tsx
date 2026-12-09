"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  TamilKeyboard,
  TamilTypingControls,
  type TamilTypingMode,
} from "@/components/TamilKeyboard";
import { transliterateTanglishToTamil } from "@/lib/tamil-transliterate";

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

const inputClassName = (className?: string) =>
  cn(
    "w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900",
    "placeholder:text-stone-400 focus:border-maroon-400 focus:outline-none focus:ring-2 focus:ring-maroon-100",
    className
  );

function inserted(current: string, start: number, end: number, text: string) {
  return {
    value: current.slice(0, start) + text + current.slice(end),
    cursor: start + text.length,
  };
}

function backspaced(current: string, start: number, end: number) {
  if (start !== end) {
    return { value: current.slice(0, start) + current.slice(end), cursor: start };
  }
  if (start === 0) return { value: current, cursor: 0 };
  const before = Array.from(current.slice(0, start));
  const removed = before.pop() ?? "";
  return {
    value: before.join("") + current.slice(end),
    cursor: start - removed.length,
  };
}

function TamilFormInput({
  label,
  className,
  id,
  value,
  defaultValue,
  onChange,
  ...props
}: FormInputProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, "-");
  const controlled = value !== undefined;
  const [inner, setInner] = useState(() => String(defaultValue ?? ""));
  const display = controlled ? String(value ?? "") : inner;
  const [mode, setMode] = useState<TamilTypingMode>("off");
  const ref = useRef<HTMLInputElement>(null);
  const pendingCursor = useRef<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    const pos = pendingCursor.current;
    if (el && pos !== null && document.activeElement === el) {
      el.setSelectionRange(pos, pos);
    }
    pendingCursor.current = null;
  }, [display]);

  function commit(next: string, cursor: number | null) {
    pendingCursor.current = cursor;
    if (!controlled) setInner(next);
    if (onChange) {
      const synthetic = {
        target: { value: next },
        currentTarget: { value: next },
      } as unknown as React.ChangeEvent<HTMLInputElement>;
      onChange(synthetic);
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const next = mode === "tanglish" ? transliterateTanglishToTamil(raw) : raw;
    const caret = e.target.selectionStart;
    pendingCursor.current =
      caret === null
        ? null
        : mode === "tanglish"
          ? transliterateTanglishToTamil(raw.slice(0, caret)).length
          : caret;
    if (!controlled) setInner(next);
    if (onChange) {
      if (next !== raw) e.target.value = next;
      onChange(e);
    }
  }

  function handleInsert(text: string) {
    const el = ref.current;
    const start = el?.selectionStart ?? display.length;
    const end = el?.selectionEnd ?? start;
    const { value: next, cursor } = inserted(display, start, end, text);
    el?.focus();
    commit(next, cursor);
  }

  function handleBackspace() {
    const el = ref.current;
    const start = el?.selectionStart ?? display.length;
    const end = el?.selectionEnd ?? start;
    const { value: next, cursor } = backspaced(display, start, end);
    el?.focus();
    commit(next, cursor);
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-stone-700">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        className={inputClassName(className)}
        {...props}
        value={display}
        onChange={handleChange}
      />
      <TamilTypingControls mode={mode} onModeChange={setMode} />
      {mode === "keyboard" && (
        <TamilKeyboard onInsert={handleInsert} onBackspace={handleBackspace} />
      )}
    </div>
  );
}

/**
 * Password field with Show/Hide.
 * Syncs autofilled DOM value into state before toggling so Reveal does not
 * blank the field; flips type without remounting so the typed value stays.
 */
function PasswordFormInput({
  label,
  className,
  id,
  name,
  defaultValue,
  value: valueProp,
  onChange,
  autoComplete,
  type: _ignoredType,
  ...rest
}: FormInputProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, "-");
  const inputRef = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);
  const controlled = valueProp !== undefined;
  const [inner, setInner] = useState(() => String(defaultValue ?? ""));
  const value = controlled ? String(valueProp ?? "") : inner;

  function commitValue(next: string, el: HTMLInputElement) {
    if (!controlled) setInner(next);
    if (onChange) {
      const synthetic = {
        target: el,
        currentTarget: el,
      } as unknown as React.ChangeEvent<HTMLInputElement>;
      onChange(synthetic);
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    commitValue(e.target.value, e.target);
  }

  function toggleVisible() {
    const el = inputRef.current;
    if (el && el.value !== value) {
      commitValue(el.value, el);
    }
    setVisible((v) => !v);
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-stone-700">
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          {...rest}
          type={visible ? "text" : "password"}
          value={value}
          onChange={handleChange}
          onInput={(e) => commitValue(e.currentTarget.value, e.currentTarget)}
          autoComplete={autoComplete ?? "current-password"}
          spellCheck={visible ? false : undefined}
          className={inputClassName(cn("pr-20", className))}
        />
        <button
          type="button"
          onClick={toggleVisible}
          className="absolute inset-y-0 right-2 z-10 my-auto h-8 rounded px-2 text-xs font-medium text-maroon-700 hover:bg-maroon-50 hover:text-maroon-800"
          aria-pressed={visible}
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

export function FormInput(props: FormInputProps) {
  const { label, className, id, type, ...rest } = props;
  // Tamil typing only makes sense for free-text fields.
  if (type === "password") {
    return (
      <PasswordFormInput
        label={label}
        className={className}
        id={id}
        type="password"
        {...rest}
      />
    );
  }
  if (type !== undefined && type !== "text") {
    const inputId = id || label.toLowerCase().replace(/\s+/g, "-");
    return (
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="block text-sm font-medium text-stone-700">
          {label}
        </label>
        <input id={inputId} type={type} className={inputClassName(className)} {...rest} />
      </div>
    );
  }
  return <TamilFormInput {...props} />;
}

interface TextAreaInputProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
}

function TamilTextAreaInput({
  label,
  className,
  id,
  value,
  defaultValue,
  onChange,
  ...props
}: TextAreaInputProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, "-");
  const controlled = value !== undefined;
  const [inner, setInner] = useState(() => String(defaultValue ?? ""));
  const display = controlled ? String(value ?? "") : inner;
  const [mode, setMode] = useState<TamilTypingMode>("off");
  const ref = useRef<HTMLTextAreaElement>(null);
  const pendingCursor = useRef<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    const pos = pendingCursor.current;
    if (el && pos !== null && document.activeElement === el) {
      el.setSelectionRange(pos, pos);
    }
    pendingCursor.current = null;
  }, [display]);

  function commit(next: string, cursor: number | null) {
    pendingCursor.current = cursor;
    if (!controlled) setInner(next);
    if (onChange) {
      const synthetic = {
        target: { value: next },
        currentTarget: { value: next },
      } as unknown as React.ChangeEvent<HTMLTextAreaElement>;
      onChange(synthetic);
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const raw = e.target.value;
    const next = mode === "tanglish" ? transliterateTanglishToTamil(raw) : raw;
    const caret = e.target.selectionStart;
    pendingCursor.current =
      caret === null
        ? null
        : mode === "tanglish"
          ? transliterateTanglishToTamil(raw.slice(0, caret)).length
          : caret;
    if (!controlled) setInner(next);
    if (onChange) {
      if (next !== raw) e.target.value = next;
      onChange(e);
    }
  }

  function handleInsert(text: string) {
    const el = ref.current;
    const start = el?.selectionStart ?? display.length;
    const end = el?.selectionEnd ?? start;
    const { value: next, cursor } = inserted(display, start, end, text);
    el?.focus();
    commit(next, cursor);
  }

  function handleBackspace() {
    const el = ref.current;
    const start = el?.selectionStart ?? display.length;
    const end = el?.selectionEnd ?? start;
    const { value: next, cursor } = backspaced(display, start, end);
    el?.focus();
    commit(next, cursor);
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-stone-700">
        {label}
      </label>
      <textarea
        ref={ref}
        id={inputId}
        className={inputClassName(className)}
        {...props}
        value={display}
        onChange={handleChange}
      />
      <TamilTypingControls mode={mode} onModeChange={setMode} />
      {mode === "keyboard" && (
        <TamilKeyboard onInsert={handleInsert} onBackspace={handleBackspace} />
      )}
    </div>
  );
}

export function TextAreaInput(props: TextAreaInputProps) {
  return <TamilTextAreaInput {...props} />;
}
