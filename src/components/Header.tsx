import React from 'react';
import { IndianRupee, Plus, RefreshCw, LogOut, Mail } from 'lucide-react';
import { User } from 'firebase/auth';

interface HeaderProps {
  loading: boolean;
  currentUser: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAddModal: () => void;
  onRefresh: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  loading,
  currentUser,
  onSignIn,
  onSignOut,
  onOpenAddModal,
  onRefresh,
}) => {
  return (
    <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-slate-900 flex items-center justify-center text-white shadow-xs">
            <IndianRupee className="w-5 h-5 text-emerald-400" />
          </div>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight whitespace-nowrap">
            Expense Tracker
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {currentUser && (
            <button
              id="header-refresh-btn"
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh expenses"
              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
              title="Refresh expenses"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-slate-800' : ''}`} />
            </button>
          )}

          {currentUser ? (
            <>
              <div className="flex items-center gap-1.5 bg-slate-100/90 border border-slate-200 py-1 px-2 rounded-xl text-xs">
                <div
                  aria-hidden="true"
                  className="w-5 h-5 rounded-full bg-slate-800 text-emerald-400 flex items-center justify-center text-[10px] font-bold"
                >
                  {currentUser.displayName
                    ? currentUser.displayName[0].toUpperCase()
                    : currentUser.email
                      ? currentUser.email[0].toUpperCase()
                      : 'U'}
                </div>
                <span
                  className="hidden lg:inline text-[11px] font-medium text-slate-800 max-w-[120px] truncate"
                  title={currentUser.email || ''}
                >
                  {currentUser.displayName || currentUser.email}
                </span>
                <button
                  id="header-signout-btn"
                  type="button"
                  onClick={onSignOut}
                  aria-label="Sign out"
                  title="Sign out"
                  className="text-slate-400 hover:text-rose-600 p-0.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                id="header-add-expense-btn"
                type="button"
                onClick={onOpenAddModal}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-white bg-slate-900 hover:bg-slate-800 active:bg-slate-950 rounded-xl shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline">Add Expense</span>
                <span className="sm:hidden">Add</span>
              </button>
            </>
          ) : (
            <button
              id="header-email-signin-btn"
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium whitespace-nowrap text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-xl transition-colors"
            >
              <Mail className="w-4 h-4 text-slate-500" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
