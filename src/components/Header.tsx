import type { AppView } from '../types/game';

interface HeaderProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onNewMatch: () => void;
}

export function Header({ activeView, onSelectView, onNewMatch }: HeaderProps) {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'play', label: 'المباراة' },
    { id: 'log', label: 'النتيجة والسجل' },
    { id: 'crest', label: 'استوديو الشعار' },
  ];

  return (
    <header className="w-full border-b border-slate-800/90 bg-[#0D151D]">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-4 py-3 sm:px-6">
        {/* Zone 1: Brand wordmark only */}
        <button
          type="button"
          onClick={() => onSelectView('play')}
          className="font-display text-xl font-extrabold tracking-tight text-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-sm cursor-pointer"
        >
          الميدان
        </button>

        {/* Zone 2: Clean single-line nav links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="flex items-center gap-5 sm:gap-7 text-sm font-medium overflow-x-auto"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-sm ${
                  active
                    ? 'text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-emerald-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onNewMatch}
            className="bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-semibold px-4 py-2 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            مباراة جديدة
          </button>
        </div>
      </div>
    </header>
  );
}
