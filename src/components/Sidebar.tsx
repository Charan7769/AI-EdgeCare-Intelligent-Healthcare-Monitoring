import {
  Activity,
  BookOpen,
  Cpu,
  FileSpreadsheet,
  HeartPulse,
  LayoutDashboard,
  Lock,
  ThermometerSun,
  X,
} from 'lucide-react';
import type { NavSection } from '../shared/types.ts';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  runningFlags: {
    ards: boolean;
    bp: boolean;
    heat: boolean;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: NavSection;
  label: string;
  group: 'monitoring' | 'operations';
  icon: typeof LayoutDashboard;
  running?: boolean;
}

export function Sidebar({
  activeSection,
  onSelect,
  runningFlags,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const items: NavItem[] = [
    { id: 'overview', label: 'Overview', group: 'monitoring', icon: LayoutDashboard },
    {
      id: 'ards',
      label: 'Case I: ARDS Oximeter',
      group: 'monitoring',
      icon: Activity,
      running: runningFlags.ards,
    },
    {
      id: 'bp',
      label: 'Case II: BP Hypotension',
      group: 'monitoring',
      icon: HeartPulse,
      running: runningFlags.bp,
    },
    {
      id: 'heat',
      label: 'Case III: Heat Index',
      group: 'monitoring',
      icon: ThermometerSun,
      running: runningFlags.heat,
    },
    { id: 'security', label: 'Data Security', group: 'operations', icon: Lock },
    { id: 'edge', label: 'Edge Server Monitor', group: 'operations', icon: Cpu },
    { id: 'reports', label: 'Reports & Results', group: 'operations', icon: FileSpreadsheet },
    { id: 'academic', label: 'Academic Concepts', group: 'operations', icon: BookOpen },
  ];

  const renderGroup = (title: string, group: 'monitoring' | 'operations') => (
    <div className="space-y-1">
      <div className="px-3 pb-1.5 text-xs font-medium text-slate-400">{title}</div>
      {items
        .filter((i) => i.group === group)
        .map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap ${
                isActive
                  ? 'bg-[#162947] text-white'
                  : 'text-slate-300 hover:bg-[#11203A] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-400' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.running && (
                <span className="font-mono text-[11px] font-medium text-teal-300 shrink-0">
                  Live
                </span>
              )}
            </button>
          );
        })}
    </div>
  );

  const navContent = (
    <div className="flex h-full flex-col bg-[#0B1528] text-slate-100 border-r border-[#1A2942]">
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#1A2942]">
        <div className="min-w-0">
          <div className="font-display text-base font-bold tracking-tight text-white truncate">
            AI EdgeCare
          </div>
          <div className="text-xs text-slate-400 truncate">
            23CIT73 · Module V
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 rounded-md text-slate-400 hover:text-white hover:bg-[#162947]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Primary navigation">
        {renderGroup('Monitoring & Case Studies', 'monitoring')}
        {renderGroup('Security, Edge & Reports', 'operations')}
      </nav>

      <div className="px-4 py-4 border-t border-[#1A2942] text-xs leading-relaxed text-slate-400">
        <p className="font-medium text-slate-200">Educational Simulation</p>
        <p className="mt-1">
          Simulated telemetry for academic edge analytics study. Not for medical diagnosis or treatment.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 z-30">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-50">{navContent}</aside>
        </div>
      )}
    </>
  );
}
