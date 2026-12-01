import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { InfoTooltip } from "@/components/ui/info-tooltip";

export interface FormSectionCardProps {
  title: string;
  children: React.ReactNode;
}

export function FormSectionCard({ title, children }: FormSectionCardProps) {
  return (
    <section className="cic-form-section">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
        {title}
      </h3>
      {children}
    </section>
  );
}

export interface SelectableOption<TValue extends string> {
  value: TValue;
  label: string;
  description?: string;
}

export interface SelectableCardGroupProps<TValue extends string> {
  options: readonly SelectableOption<TValue>[];
  value: TValue;
  onChange: (next: TValue) => void;
}

export function SelectableCardGroup<TValue extends string>({
  options,
  value,
  onChange,
}: SelectableCardGroupProps<TValue>) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-left text-xs font-semibold transition-colors",
              selected
                ? "border-brand-500 bg-brand-50 text-brand-700"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
            )}
          >
            <span>{opt.label}</span>
            {selected && <Check className="h-3.5 w-3.5 text-brand-600" />}
          </button>
        );
      })}
    </div>
  );
}

export interface FieldWrapperProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  tooltip?: string;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}

export function FieldGroup({
  label,
  htmlFor,
  required,
  tooltip,
  hint,
  error,
  children,
}: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center">
        <label htmlFor={htmlFor} className="label-cic mb-0">
          {label}
          {required && <span className="ml-1 text-rose-500">*</span>}
        </label>
        {tooltip && <InfoTooltip content={tooltip} />}
      </div>
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-600">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export interface FilledInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const FilledInput = React.forwardRef<HTMLInputElement, FilledInputProps>(
  ({ className, hasError, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "input-cic tabular-nums",
        hasError && "border-rose-300 focus:ring-rose-500/20",
        className,
      )}
      {...props}
    />
  ),
);
FilledInput.displayName = "FilledInput";

export interface FilledSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const FilledSelect = React.forwardRef<HTMLSelectElement, FilledSelectProps>(
  ({ className, hasError, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "input-cic tabular-nums",
        hasError && "border-rose-300 focus:ring-rose-500/20",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
FilledSelect.displayName = "FilledSelect";

export interface FilledTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const FilledTextarea = React.forwardRef<HTMLTextAreaElement, FilledTextareaProps>(
  ({ className, hasError, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "input-cic h-auto py-2.5 tabular-nums",
        hasError && "border-rose-300 focus:ring-rose-500/20",
        className,
      )}
      {...props}
    />
  ),
);
FilledTextarea.displayName = "FilledTextarea";
