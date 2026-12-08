import { useState } from 'react';
import { Menu, RotateCcw, X } from 'lucide-react';
import { Sidebar } from './components/Sidebar.tsx';
import { EdgeCareProvider, useEdgeCare } from './context/EdgeCareContext.tsx';
import { EDUCATIONAL_DISCLAIMER, type NavSection } from './shared/types.ts';
import { AcademicConceptsView } from './views/AcademicConceptsView.tsx';
import { ArdsCaseStudyView } from './views/ArdsCaseStudyView.tsx';
import { BpCaseStudyView } from './views/BpCaseStudyView.tsx';
import { EdgeMonitorView } from './views/EdgeMonitorView.tsx';
import { HeatIndexCaseStudyView } from './views/HeatIndexCaseStudyView.tsx';
import { OverviewView } from './views/OverviewView.tsx';
import { ReportsView } from './views/ReportsView.tsx';
import { SecurityView } from './views/SecurityView.tsx';

const SECTION_BREADCRUMBS: Record<NavSection, string> = {
  overview: 'Dashboard / Overview',
  ards: 'Case Studies / Case I: ARDS Oximeter',
  bp: 'Case Studies / Case II: BP Hypotension',
  heat: 'Case Studies / Case III: Heat Index',
  security: 'Operations / Healthcare Data Security',
  edge: 'Operations / Edge Server Monitor',
  reports: 'Operations / Reports & Results',
  academic: 'Reference / Academic Concepts',
};

function DashboardShell() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const {
    snapshot,
    loading,
    error,
    clearError,
    ardsRunning,
    bpRunning,
    heatRunning,
    resetScope,
  } = useEdgeCare();

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900 flex">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        runningFlags={{ ards: ardsRunning, bp: bpRunning, heat: heatRunning }}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Clean Top Bar (3 zones: breadcrumb, concise metadata, 1 action) */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-700 truncate">
              {SECTION_BREADCRUMBS[activeSection]}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
            <span className="font-mono text-slate-700">
              {snapshot?.activeSessionId ?? 'SES-DEMO-01'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Educational Simulation Only</span>
            <span aria-hidden="true">·</span>
            <span>Not for Clinical Diagnosis</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void resetScope('ALL')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Session
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {error && (
            <div className="mb-5 bg-red-50 border border-red-200 text-red-900 rounded-lg px-4 py-3 text-sm flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={clearError}
                aria-label="Dismiss error"
                className="p-1 text-red-700 hover:bg-red-100 rounded"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="h-8 w-64 bg-slate-200 rounded" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="h-28 bg-white border border-slate-200 rounded-lg" />
                <div className="h-28 bg-white border border-slate-200 rounded-lg" />
                <div className="h-28 bg-white border border-slate-200 rounded-lg" />
                <div className="h-28 bg-white border border-slate-200 rounded-lg" />
              </div>
            </div>
          ) : (
            <>
              {activeSection === 'overview' && <OverviewView onNavigate={setActiveSection} />}
              {activeSection === 'ards' && <ArdsCaseStudyView />}
              {activeSection === 'bp' && <BpCaseStudyView />}
              {activeSection === 'heat' && <HeatIndexCaseStudyView />}
              {activeSection === 'security' && <SecurityView />}
              {activeSection === 'edge' && <EdgeMonitorView />}
              {activeSection === 'reports' && <ReportsView />}
              {activeSection === 'academic' && <AcademicConceptsView />}
            </>
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-3">
          <p className="max-w-[1440px] mx-auto text-[11px] text-slate-500 leading-relaxed">
            {EDUCATIONAL_DISCLAIMER}
          </p>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <EdgeCareProvider>
      <DashboardShell />
    </EdgeCareProvider>
  );
}
