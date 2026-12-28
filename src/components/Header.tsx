import React from 'react';
import { IndianRupee, Plus, RefreshCw, LogOut, Mail } from 'lucide-react';
import { User } from 'firebase/auth';

interface HeaderProps {
  projectId: string;
  totalExpensesCount: number;
  loading: boolean;
  currentUser: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAddModal: () => void;
  onRefresh: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  projectId,
  totalExpensesCount,
  loading,
  currentUser,
  onSignIn,
  onSignOut,
  onOpenAddModal,
  onRefresh,
}) => {
  return (
    <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Logo & App Info */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-slate-900 flex items-center justify-center text-white shadow-xs">
            <IndianRupee className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-lg font-bold text-slate-900 tracking-tight whitespace-nowrap">
                Expense Tracker
              </h1>
              {/* Currency Badge */}
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                INR (₹)
              </span>
            </div>
            {/* Firestore connection subtitle */}
            <div className="hidden min-[420px]:flex items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-slate-600 font-medium">Cloud Sync</span>
              </span>
              {projectId && (
                <>
                  <span className="text-slate-300">&bull;</span>
                  <span className="truncate max-w-[120px] sm:max-w-[200px] font-mono text-[11px] text-slate-400" title={`Project: ${projectId}`}>
                    {projectId}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Header Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Refresh button */}
          <button
            id="header-refresh-btn"
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors border border-transparent hover:border-slate-200"
            title="Refresh transactions"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-slate-800' : ''}`} />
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
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium whitespace-nowrap text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-xl transition-colors"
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
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-white bg-slate-900 hover:bg-slate-800 active:bg-slate-950 rounded-xl shadow-xs transition-colors"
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
