import { useCallback, useState } from 'react';

const STORAGE_KEY = 'vd_dismissed_tips_v1';

export function useDismissibleTips() {
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const dismissTip = useCallback((id: string) => {
    setDismissedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const resetTips = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setDismissedIds([]);
  }, []);

  const isVisible = useCallback(
    (id: string) => !dismissedIds.includes(id),
    [dismissedIds]
  );

  return { isVisible, dismissTip, resetTips, dismissedCount: dismissedIds.length };
}
