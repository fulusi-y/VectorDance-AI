import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import type { AppPage } from '../types/pipeline';

interface StudioLayoutProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onOpenExport: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: AppPage; label: string }> = [
  { id: 'studio', label: '工作台' },
  { id: 'motion-lab', label: '动作数据' },
  { id: 'characters', label: '角色模板' },
  { id: 'architecture', label: '系统架构' },
];

export function StudioLayout({
  activePage,
  onNavigate,
  onOpenExport,
  children,
}: StudioLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--vd-canvas)] text-[var(--vd-ink)]">
      {/* Strictly 3-zone Top Bar Contract, zero scrollbars */}
      <header className="sticky top-0 z-30 bg-[var(--vd-canvas)]/95 backdrop-blur-sm border-b border-[var(--vd-border)]">
        <div className="max-w-[1400px] mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="font-display text-lg font-bold tracking-tight text-[var(--vd-ink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            VectorDance
          </button>

          <nav aria-label="主导航" className="flex items-center gap-7">
            {NAV_ITEMS.map((item) => {
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--vd-ink)]'
                      : 'text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--vd-accent)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <Button variant="primary" size="sm" onClick={onOpenExport}>
              导出视频
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-6 py-5">
        {children}
      </main>
    </div>
  );
}
