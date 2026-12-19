import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Code2,
  Cpu,
  Database,
  Filter,
  Home,
  Menu,
  X,
} from 'lucide-react';

export type PageId =
  | 'home'
  | 'dataset'
  | 'wrangling'
  | 'models'
  | 'prediction'
  | 'about'
  | 'flask-code';

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV: NavItem[] = [
  { id: 'home', label: 'Home Dashboard', icon: Home },
  { id: 'dataset', label: 'Dataset Exploration', icon: Database },
  { id: 'wrangling', label: 'Data Wrangling', icon: Filter },
  { id: 'models', label: 'Machine Learning', icon: Cpu },
  { id: 'prediction', label: 'Activity Prediction', icon: Activity },
  { id: 'about', label: 'About Project', icon: BookOpen },
];

const EXPORT_NAV: NavItem[] = [
  { id: 'flask-code', label: 'Flask Code & Guide', icon: Code2 },
];

const PAGE_TITLES: Record<PageId, string> = {
  home: 'Home Dashboard',
  dataset: 'Dataset Exploration',
  wrangling: 'Data Wrangling',
  models: 'Machine Learning',
  prediction: 'Activity Prediction',
  about: 'About Project',
  'flask-code': 'Python Flask Source & VS Code Guide',
};

interface LayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  datasetName: string;
  sourceType: 'sample' | 'uploaded';
  children: React.ReactNode;
}

export function Layout({
  activePage,
  onNavigate,
  datasetName,
  sourceType,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: PageId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 flex items-center gap-2.5 px-6 border-b border-slate-200">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-violet-700 flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-bold text-lg tracking-tight text-slate-900 whitespace-nowrap">
            HAR Studio
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto thin-scroll" aria-label="Primary navigation">
          <div>
            <p className="px-3 mb-2 text-xs font-medium text-slate-400">
              Analytics Workspace
            </p>
            <div className="space-y-1">
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <p className="px-3 mb-2 text-xs font-medium text-slate-400">
              Local Project Export
            </p>
            <div className="space-y-1">
              {EXPORT_NAV.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-violet-50 text-violet-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-violet-600' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-100 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700 truncate" title={datasetName}>
            {sourceType === 'sample' ? 'UCI-Schema Sample' : datasetName}
          </div>
          <div>Data Mining &amp; Wrangling</div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-16 flex items-center justify-between px-5 border-b border-slate-200">
              <span className="font-display font-bold text-lg text-slate-900">
                HAR Studio
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {[...PRIMARY_NAV, ...EXPORT_NAV].map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0">
              <span className="hidden sm:inline whitespace-nowrap">HAR Project</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {PAGE_TITLES[activePage]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect(activePage === 'flask-code' ? 'models' : 'flask-code')}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activePage === 'flask-code' ? 'Open ML Studio' : 'Download Flask Code'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1320px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
