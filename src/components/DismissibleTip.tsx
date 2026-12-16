import { Info, X } from 'lucide-react';

interface DismissibleTipProps {
  title: string;
  body: string;
  visible: boolean;
  onDismiss: () => void;
}

export function DismissibleTip({
  title,
  body,
  visible,
  onDismiss,
}: DismissibleTipProps) {
  if (!visible) return null;

  return (
    <aside
      aria-label={title}
      className="flex items-start justify-between gap-4 px-4 py-3 rounded-xl bg-[var(--vd-surface)] border border-[var(--vd-border)] text-sm"
    >
      <div className="flex items-start gap-3 min-w-0">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-[var(--vd-accent)]" />
        <p className="text-[var(--vd-ink-muted)] leading-relaxed">
          <span className="font-medium text-[var(--vd-ink)] mr-2">{title}</span>
          {body}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="关闭提示"
        className="p-1.5 -m-1 rounded-md text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] hover:bg-[var(--vd-surface-muted)] transition-colors shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </aside>
  );
}
