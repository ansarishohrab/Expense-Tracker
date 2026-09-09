import React from 'react';
import { IndianRupee, Database, Settings2, Plus, RefreshCw, LogIn, LogOut, User as UserIcon, Mail } from 'lucide-react';
import { User } from 'firebase/auth';

interface HeaderProps {
  collectionName: string;
  projectId: string;
  totalExpensesCount: number;
  loading: boolean;
  currentUser: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAddModal: () => void;
  onOpenConfigModal: () => void;
  onRefresh: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  collectionName,
  projectId,
  totalExpensesCount,
  loading,
  currentUser,
  onSignIn,
  onSignOut,
  onOpenAddModal,
  onOpenConfigModal,
  onRefresh,
}) => {
  return (
    <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Logo & App Info */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center text-white shadow-xs">
            <IndianRupee className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Expense Tracker
              </h1>
              {/* Currency Badge */}
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                INR (₹)
              </span>
            </div>
            {/* Firestore connection subtitle */}
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono text-slate-700 font-medium">{collectionName}</span>
              </span>
              <span className="text-slate-300">&bull;</span>
              <span className="truncate max-w-[120px] sm:max-w-[200px] font-mono text-[11px] text-slate-400" title={`Project: ${projectId}`}>
                {projectId}
              </span>
            </div>
          </div>
        </div>

        {/* Right Header Controls */}
        <div className="flex items-center gap-2">
          {/* Refresh button */}
          <button
            id="header-refresh-btn"
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors border border-transparent hover:border-slate-200"
            title="Refresh Firestore subscription"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-slate-800' : ''}`} />
          </button>

          {/* Database / Collection settings */}
          <button
            id="header-firestore-config-btn"
            type="button"
            onClick={onOpenConfigModal}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-xl transition-colors"
            title="Configure Firestore collection and credentials"
          >
            <Database className="w-3.5 h-3.5 text-slate-600" />
            <span className="hidden md:inline">Collection:</span>
            <span className="font-mono font-semibold max-w-[90px] sm:max-w-[120px] truncate text-slate-900">
              {collectionName}
            </span>
            <Settings2 className="w-3 h-3 text-slate-400 ml-0.5" />
          </button>

          {/* Email & Password Auth Status / Button */}
          {currentUser ? (
            <div className="flex items-center gap-1.5 bg-slate-100/90 border border-slate-200 py-1 px-2 rounded-xl text-xs">
              <div className="w-5 h-5 rounded-full bg-slate-800 text-emerald-400 flex items-center justify-center text-[10px] font-bold">
                {currentUser.displayName
                  ? currentUser.displayName[0].toUpperCase()
                  : (currentUser.email ? currentUser.email[0].toUpperCase() : 'U')}
              </div>
              <span className="hidden lg:inline text-[11px] font-medium text-slate-800 max-w-[120px] truncate" title={currentUser.email || ''}>
                {currentUser.displayName || currentUser.email}
              </span>
              <button
                id="header-signout-btn"
                type="button"
                onClick={onSignOut}
                title="Sign out"
                className="text-slate-400 hover:text-rose-600 p-0.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              id="header-email-signin-btn"
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-xl transition-colors"
              title="Sign in with Email and Password"
            >
              <Mail className="w-3.5 h-3.5 text-slate-500" />
              <span>Sign In</span>
            </button>
          )}

          {/* Add Expense CTA */}
          <button
            id="header-add-expense-btn"
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 active:bg-slate-950 rounded-xl shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Add Expense</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>
      </div>
    </header>
  );
};
