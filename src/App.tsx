import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { ExpenseItem } from './types';
import {
  subscribeToExpenses,
  addExpenseDoc,
  updateExpenseDoc,
  deleteExpenseDoc,
  seedSampleIndianExpenses,
  onAuthChanged,
  signOutCurrentUser,
} from './firebase';
import { User } from 'firebase/auth';
import { Header } from './components/Header';
import { StatsSummary } from './components/StatsSummary';
import { ConfirmDialog } from './components/ConfirmDialog';

// Lazy-loaded so the initial bundle stays small; these render after sign-in
// or only when a modal opens.
const ExpenseList = lazy(() =>
  import('./components/ExpenseList').then((m) => ({ default: m.ExpenseList })),
);
const AddExpenseModal = lazy(() =>
  import('./components/AddExpenseModal').then((m) => ({ default: m.AddExpenseModal })),
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal })),
);
import { formatINR } from './utils/currency';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  Lock,
  Mail,
} from 'lucide-react';

export default function App() {
  const collectionName = 'transactions';
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [seeding, setSeeding] = useState<boolean>(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [refreshKey, setRefreshKey] = useState<number>(0);

  // Floating Toast notification
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4000);
  }, []);

  // 1. Wait until Firebase Authentication has finished loading
  useEffect(() => {
    const unsubAuth = onAuthChanged((user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });
    return () => unsubAuth();
  }, []);

  const handleSignIn = () => {
    setIsAuthModalOpen(true);
  };

  const handleSignOut = async () => {
    try {
      await signOutCurrentUser();
      setCurrentUser(null);
      setExpenses([]);
      showToast('Signed out successfully', 'info');
    } catch (err: any) {
      showToast(`Sign out failed: ${err.message}`, 'error');
    }
  };

  // 2. Query transactions using: where("ownerId", "==", currentUser.uid)
  // Exactly one Firestore subscription at a time: the effect cleanup
  // unsubscribes before any re-subscribe (user change or manual refresh),
  // so Refresh can never leak duplicate listeners.
  useEffect(() => {
    if (authLoading) return;

    if (!currentUser) {
      setExpenses([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToExpenses(
      collectionName,
      currentUser.uid,
      (items) => {
        setExpenses(items);
        setLoading(false);
        setError(null);
      },
      (err: Error) => {
        console.error('Firestore listener error:', err);
        setError(err.message || 'Failed to fetch transactions from Firestore.');
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [authLoading, currentUser, collectionName, refreshKey]);

  const handleRefresh = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);


  // Add or Edit save handler
  const handleSaveExpense = async (data: {
    title: string;
    amount: number;
    category: string;
    date: string;
    paymentMethod: string;
    notes?: string;
  }) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      showToast('Please sign in to save transactions', 'error');
      throw new Error('Please sign in to save transactions. Your entries are kept in the form.');
    }

    try {
      if (editingExpense) {
        await updateExpenseDoc(collectionName, editingExpense.id, data);
        showToast(`Updated "${data.title}" (${formatINR(data.amount)})`, 'success');
        setEditingExpense(null);
      } else {
        await addExpenseDoc(collectionName, data);
        showToast(`Added "${data.title}" (${formatINR(data.amount)})`, 'success');
      }
    } catch (err: any) {
      showToast(`Operation failed: ${err.message}`, 'error');
      // Rethrow so AddExpenseModal keeps the form open instead of
      // closing and losing the user's entries.
      throw err;
    }
  };

  // Delete handler (styled confirm dialog, not window.confirm)
  const handleDeleteExpense = (id: string, title: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      showToast('Please sign in to delete transactions', 'error');
      return;
    }
    setPendingDelete({ id, title });
  };

  const confirmDeleteExpense = async () => {
    if (!pendingDelete) return;
    const { id, title } = pendingDelete;
    try {
      setDeleting(true);
      await deleteExpenseDoc(collectionName, id);
      showToast(`Deleted "${title}"`, 'info');
      setPendingDelete(null);
    } catch (err: any) {
      console.error('Failed to delete expense:', err);
      showToast(`Failed to delete: ${err.message}`, 'error');
    } finally {
      setDeleting(false);
    }
  };

  // Seed sample data
  const handleSeedSampleData = async () => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      showToast('Please sign in to seed sample transactions', 'error');
      return;
    }

    try {
      setSeeding(true);
      const count = await seedSampleIndianExpenses(collectionName);
      showToast(`Added ${count} sample expenses`, 'success');
    } catch (err: any) {
      console.error('Failed to seed:', err);
      showToast(`Seeding failed: ${err.message}`, 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      {/* App Header */}
      <Header
        loading={loading}
        currentUser={currentUser}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onOpenAddModal={() => {
          setEditingExpense(null);
          setIsAddModalOpen(true);
        }}
        onRefresh={handleRefresh}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {authLoading ? (
          <div className="flex flex-col items-center justify-center py-24 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin" />
            <p className="text-sm font-medium text-slate-600">Loading...</p>
          </div>
        ) : !currentUser ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 sm:p-10 text-center max-w-xl mx-auto shadow-xs space-y-5 my-8">
            <div className="w-14 h-14 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center mx-auto shadow-xs">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Sign in to see your expenses</h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
                Your expenses are private to your account — only you can see them.
              </p>
            </div>
            <div>
              <button
                id="unauth-signin-btn"
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 active:bg-slate-950 transition-colors shadow-xs"
              >
                <Mail className="w-4 h-4 text-emerald-400" />
                <span>Sign In</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Error Notice */}
            {error && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-amber-900 text-sm flex items-start gap-3 shadow-xs">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-semibold">Could not load your expenses</h3>
                  <p className="text-xs text-amber-700 mt-1 leading-relaxed">{error}</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="px-3 py-1 rounded-lg bg-amber-200/70 hover:bg-amber-200 text-xs font-medium text-amber-900 transition-colors"
                    >
                      Try again
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Hero: this month's total + Add Expense */}
            <StatsSummary
              expenses={expenses}
              onAddExpense={() => {
                setEditingExpense(null);
                setIsAddModalOpen(true);
              }}
            />

            {/* Simple date-grouped expense list */}
            <Suspense fallback={null}>
              <ExpenseList
                expenses={expenses}
                loading={loading}
                onAddExpense={() => {
                  setEditingExpense(null);
                  setIsAddModalOpen(true);
                }}
                onEditExpense={(item) => {
                  setEditingExpense(item);
                  setIsAddModalOpen(true);
                }}
                onDeleteExpense={handleDeleteExpense}
                onSeedSampleData={handleSeedSampleData}
                seeding={seeding}
              />
            </Suspense>
          </>
        )}
      </main>

      {/* Floating Toast Message */}
      {toast && (
        <div
          id="app-toast-notification"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-medium animate-in slide-in-from-bottom-3 duration-200 ${
            toast.type === 'success'
              ? 'bg-emerald-900 text-emerald-100 border-emerald-700'
              : toast.type === 'error'
              ? 'bg-rose-900 text-rose-100 border-rose-700'
              : 'bg-slate-900 text-slate-100 border-slate-700'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-slate-300 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 text-slate-400 hover:text-white p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Suspense fallback={null}>
      <AddExpenseModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
        editingExpense={editingExpense}
        collectionName={collectionName}
      />

      </Suspense>

      {/* Delete confirmation */}
      <ConfirmDialog
        isOpen={pendingDelete !== null}
        title="Delete expense?"
        message={
          pendingDelete
            ? `Are you sure you want to delete "${pendingDelete.title}"? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={confirmDeleteExpense}
        onCancel={() => setPendingDelete(null)}
      />

      {/* Email & Password Auth Modal */}
      <Suspense fallback={null}>
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(user, isNew) => {
          showToast(
            isNew
              ? `Account created! Welcome, ${user.displayName || user.email}`
              : `Signed in as ${user.displayName || user.email}`,
            'success'
          );
        }}
      />
      </Suspense>
    </div>
  );
}
