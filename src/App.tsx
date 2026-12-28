import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { ExpenseItem } from './types';
import {
  subscribeToExpenses,
  addExpenseDoc,
  updateExpenseDoc,
  deleteExpenseDoc,
  seedSampleIndianExpenses,
  getActiveFirebaseConfig,
  onAuthChanged,
  signOutCurrentUser,
} from './firebase';
import { User } from 'firebase/auth';
import { Header } from './components/Header';
import { StatsSummary } from './components/StatsSummary';
import { ConfirmDialog } from './components/ConfirmDialog';

// Lazy-loaded so the initial bundle stays small; these render after sign-in
// or only when a modal opens.
const ExpenseTable = lazy(() =>
  import('./components/ExpenseTable').then((m) => ({ default: m.ExpenseTable })),
);
const MonthlyTransactionWidget = lazy(() =>
  import('./components/MonthlyTransactionWidget').then((m) => ({
    default: m.MonthlyTransactionWidget,
  })),
);
const AddExpenseModal = lazy(() =>
  import('./components/AddExpenseModal').then((m) => ({ default: m.AddExpenseModal })),
);
const RawDocModal = lazy(() =>
  import('./components/RawDocModal').then((m) => ({ default: m.RawDocModal })),
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal })),
);
import { formatINR } from './utils/currency';
import {
  AlertTriangle,
  Database,
  CheckCircle2,
  Sparkles,
  Info,
  X,
  Lock,
  Mail,
  ShieldCheck,
  Plus,
  RefreshCw,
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
  const [inspectItem, setInspectItem] = useState<ExpenseItem | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [seeding, setSeeding] = useState<boolean>(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [tableSearchFilter, setTableSearchFilter] = useState<string>('');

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
        showToast(`Updated "${data.title}" (${formatINR(data.amount)}) in Firestore`, 'success');
        setEditingExpense(null);
      } else {
        await addExpenseDoc(collectionName, data);
        showToast(`Added "${data.title}" (${formatINR(data.amount)}) to "${collectionName}"`, 'success');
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
      showToast(`Deleted "${title}" from Firestore`, 'info');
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
      showToast(`Successfully seeded ${count} sample transactions for your account!`, 'success');
    } catch (err: any) {
      console.error('Failed to seed:', err);
      showToast(`Seeding failed: ${err.message}`, 'error');
    } finally {
      setSeeding(false);
    }
  };

  const activeConfig = getActiveFirebaseConfig();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      {/* App Header */}
      <Header
        projectId={activeConfig.projectId || 'Firebase'}
        totalExpensesCount={expenses.length}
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {authLoading ? (
          <div className="flex flex-col items-center justify-center py-24 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin" />
            <p className="text-xs font-medium text-slate-600">Verifying authentication session...</p>
          </div>
        ) : !currentUser ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 sm:p-10 text-center max-w-xl mx-auto shadow-xs space-y-5 my-8">
            <div className="w-14 h-14 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center mx-auto shadow-xs">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">Authentication Required</h2>
              <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
                Your Firestore security rules enforce strict user-isolated privacy:
                <code className="block mt-1 font-mono text-[11px] bg-slate-100 text-slate-800 px-2.5 py-1 rounded-md border border-slate-200">
                  request.auth != null &amp;&amp; ownerId == request.auth.uid
                </code>
              </p>
              <p className="text-xs text-slate-500">
                Please sign in with your Email and Password to view or manage your transactions.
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
                <span>Sign In with Email and Password</span>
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
                  <h3 className="font-semibold">Firestore Query Notice</h3>
                  <p className="text-xs text-amber-700 mt-1 leading-relaxed">{error}</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="px-3 py-1 rounded-lg bg-amber-200/70 hover:bg-amber-200 text-xs font-medium text-amber-900 transition-colors"
                    >
                      Retry Connection
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Database Quick Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 bg-white px-4 py-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-600" />
                <span>
                  Querying collection:{' '}
                  <span className="font-mono font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                    {collectionName}
                  </span>
                </span>
                <span
                  className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200"
                  title={`Filtered by where("ownerId", "==", "${currentUser.uid}")`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  ownerId == {currentUser.uid.slice(0, 8)}...
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 transition-colors border border-slate-200"
                  title="Reload transactions from Firestore using createdAt dates"
                >
                  <RefreshCw className={`w-3 h-3 text-slate-600 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <div className="h-3 w-px bg-slate-200" />
                <span className="text-slate-500">
                  Currency standard: <strong className="text-slate-800">INR (₹)</strong>
                </span>
              </div>
            </div>

            {/* Empty Collection Guidance / Explanation Banner when zero transactions match */}
            {!loading && !error && expenses.length === 0 && (
              <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 p-4 sm:p-5 text-indigo-950 text-xs shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-1.5 font-semibold text-indigo-900">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <span>User Isolation Active (where ownerId == currentUser.uid)</span>
                  </div>
                  <p className="text-indigo-800/90 leading-relaxed">
                    Firestore security rules require <code className="bg-indigo-100/80 px-1 py-0.5 rounded text-indigo-900 font-mono">ownerId == request.auth.uid</code>.
                    Any prior documents in <span className="font-mono font-medium">{collectionName}</span> that lacked an <code className="font-mono">ownerId</code> field are securely restricted. All transactions created now will automatically include your account UID (<code className="font-mono text-[11px]">{currentUser.uid}</code>).
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSeedSampleData}
                    disabled={seeding}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold transition-colors shadow-xs"
                  >
                    {seeding ? 'Populating...' : 'Seed Test ₹ Records'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingExpense(null);
                      setIsAddModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-900 font-medium transition-colors"
                  >
                    + Add Transaction
                  </button>
                </div>
              </div>
            )}

            {/* High-Level Stats Summary Cards */}
            <StatsSummary expenses={expenses} filteredExpenses={expenses} />

            {/* Monthly Transaction Widget */}
            <Suspense fallback={null}>
            <MonthlyTransactionWidget
              expenses={expenses}
              onSelectMonthFilter={(yearMonth) => {
                setTableSearchFilter(yearMonth);
                showToast(`Filtered transactions table to ${yearMonth}`, 'info');
                const tableEl = document.getElementById('expense-table-container');
                if (tableEl) {
                  tableEl.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              onAddTransaction={() => {
                setEditingExpense(null);
                setIsAddModalOpen(true);
              }}
            />

            </Suspense>

            {/* The Well-Designed Data Table */}
            <Suspense fallback={null}>
            <ExpenseTable
              expenses={expenses}
              loading={loading}
              collectionName={collectionName}
              externalSearchFilter={tableSearchFilter}
              onClearExternalSearch={() => setTableSearchFilter('')}
              onAddExpense={() => {
                setEditingExpense(null);
                setIsAddModalOpen(true);
              }}
              onEditExpense={(item) => {
                setEditingExpense(item);
                setIsAddModalOpen(true);
              }}
              onDeleteExpense={handleDeleteExpense}
              onInspectDoc={(item) => setInspectItem(item)}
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

      {/* Raw Firestore Document Inspector */}
      <Suspense fallback={null}>
      <RawDocModal
        item={inspectItem}
        onClose={() => setInspectItem(null)}
        collectionName={collectionName}
      />


      </Suspense>

      {/* Delete confirmation */}
      <ConfirmDialog
        isOpen={pendingDelete !== null}
        title="Delete expense?"
        message={
          pendingDelete
            ? `Are you sure you want to delete "${pendingDelete.title}" from Firestore? This cannot be undone.`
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
