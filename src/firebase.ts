import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
  Firestore,
  getDocs,
  query,
  where,
  limit,
} from 'firebase/firestore';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  User,
  Auth,
} from 'firebase/auth';
import defaultConfig from '../firebase-applet-config.json';
import { ExpenseItem } from './types';
import { parseDateToYMD, getTimestampMs, formatLocalDateYMD } from './utils/date';
import { validateExpenseInput } from './utils/validation';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

// Fixed collection name and locked project configuration (no user overrides)
export const DEFAULT_COLLECTION = 'transactions';

export function getSavedCollectionName(): string {
  return DEFAULT_COLLECTION;
}

export function setSavedCollectionName(_name: string): void {
  // Collection is locked; no-op
}

export function getActiveFirebaseConfig() {
  // Always use the project configuration from firebase-applet-config.json
  return defaultConfig;
}

export function saveCustomFirebaseConfig(_config: any): void {
  // Configuration is locked; no-op
}

export function clearCustomFirebaseConfig(): void {
  try {
    localStorage.removeItem('custom_firebase_config');
    localStorage.removeItem('custom_firestore_collection');
  } catch {
    // ignore
  }
}

let cachedApp: FirebaseApp | null = null;
let cachedFirestore: Firestore | null = null;
let cachedAuth: Auth | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (cachedApp) return cachedApp;
  const config = getActiveFirebaseConfig();
  const existingApps = getApps();
  if (existingApps.length > 0) {
    cachedApp = existingApps[0];
  } else {
    cachedApp = initializeApp(config);
  }
  return cachedApp;
}

export function getFirestoreDB(): Firestore {
  if (cachedFirestore) return cachedFirestore;
  const app = getFirebaseApp();
  const config = getActiveFirebaseConfig() as any;
  if (config.firestoreDatabaseId && config.firestoreDatabaseId !== '(default)') {
    try {
      cachedFirestore = getFirestore(app, config.firestoreDatabaseId);
    } catch (err) {
      console.warn('Could not connect to named database, falling back to default:', err);
      cachedFirestore = getFirestore(app);
    }
  } else {
    cachedFirestore = getFirestore(app);
  }
  return cachedFirestore;
}

export function getFirebaseAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  const app = getFirebaseApp();
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function resetFirebaseInstance(): void {
  cachedFirestore = null;
  cachedApp = null;
  cachedAuth = null;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const currentAuth = getFirebaseAuth();
  const currentUser = currentAuth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid || null,
      email: currentUser?.email || null,
      emailVerified: currentUser?.emailVerified || null,
      isAnonymous: currentUser?.isAnonymous || null,
      tenantId: currentUser?.tenantId || null,
      providerInfo: currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function ensureAuthenticated(): Promise<User | null> {
  const authInstance = getFirebaseAuth();
  if (authInstance.currentUser) {
    return authInstance.currentUser;
  }
  // Wait for any existing auth session to restore
  if (typeof authInstance.authStateReady === 'function') {
    await authInstance.authStateReady();
    if (authInstance.currentUser) {
      return authInstance.currentUser;
    }
  }
  return null;
}

export async function testConnection(
  collectionName: string = getSavedCollectionName(),
  userId?: string
): Promise<boolean> {
  try {
    const authInstance = getFirebaseAuth();
    const uid = userId || authInstance.currentUser?.uid;
    if (!uid) {
      // Cannot list documents without authentication under ownerId security rules
      return false;
    }
    const db = getFirestoreDB();
    const q = query(
      collection(db, collectionName),
      where('ownerId', '==', uid),
      limit(1)
    );
    await getDocs(q);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

/**
 * Sign in using Email and Password only
 */
export async function signInWithEmail(email: string, password: string): Promise<User> {
  const authInstance = getFirebaseAuth();
  try {
    const cred = await signInWithEmailAndPassword(authInstance, email.trim(), password);
    return cred.user;
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      throw new Error('Invalid email or password. Please verify your credentials or create a new account.');
    } else if (code === 'auth/invalid-email') {
      throw new Error('Please enter a valid email address.');
    } else if (code === 'auth/user-disabled') {
      throw new Error('This account has been disabled.');
    } else if (code === 'auth/too-many-requests') {
      throw new Error('Access to this account has been temporarily disabled due to many failed attempts. Try again later.');
    } else if (code === 'auth/network-request-failed') {
      throw new Error('Network connection error. Please check your internet connection.');
    } else if (code === 'auth/operation-not-allowed') {
      throw new Error('Email/Password provider is not enabled in Firebase Console. Please enable Email/Password under Authentication → Sign-in method.');
    }
    throw new Error(err?.message || 'Failed to sign in with email and password.');
  }
}

/**
 * Create a new account using Email and Password only
 */
export async function signUpWithEmail(email: string, password: string, displayName?: string): Promise<User> {
  const authInstance = getFirebaseAuth();
  try {
    const cred = await createUserWithEmailAndPassword(authInstance, email.trim(), password);
    if (displayName && displayName.trim()) {
      try {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      } catch (updateErr) {
        console.warn('Profile name update skipped:', updateErr);
      }
    }
    return cred.user;
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') {
      throw new Error('An account with this email address already exists. Please sign in instead.');
    } else if (code === 'auth/weak-password') {
      throw new Error('Password should be at least 6 characters.');
    } else if (code === 'auth/invalid-email') {
      throw new Error('Please enter a valid email address.');
    } else if (code === 'auth/operation-not-allowed') {
      throw new Error('Email/Password provider is not enabled in Firebase Console. Please enable Email/Password under Authentication → Sign-in method.');
    }
    throw new Error(err?.message || 'Failed to create account.');
  }
}

export async function signOutCurrentUser(): Promise<void> {
  const authInstance = getFirebaseAuth();
  await signOut(authInstance);
}

export function onAuthChanged(callback: (user: User | null) => void): () => void {
  const authInstance = getFirebaseAuth();
  return onAuthStateChanged(authInstance, callback);
}

/**
 * Normalizes any document schema from user's Firestore collection into standard ExpenseItem
 */
export function normalizeExpenseDoc(docId: string, data: any): ExpenseItem {
  if (!data) {
    return {
      id: docId,
      title: 'Untitled Expense',
      amount: 0,
      category: 'Others',
      date: formatLocalDateYMD(new Date()),
      rawFields: {},
    };
  }

  // Find amount from varied possible field names
  let amount = 0;
  let rawAmount =
    data.amount ??
    data.Amount ??
    data.cost ??
    data.Cost ??
    data.price ??
    data.Price ??
    data.total ??
    data.Total ??
    data.expense ??
    data.Expense ??
    data.value ??
    data.Value ??
    data.transactionAmount ??
    data.transaction_amount ??
    data.txnAmount ??
    data.txn_amount ??
    data.debit ??
    data.Debit ??
    data.spent ??
    data.Spent ??
    data.paid ??
    data.Paid ??
    undefined;

  if (rawAmount === undefined) {
    for (const key of Object.keys(data)) {
      if (/amount|cost|price|total|debit|expense|spent/i.test(key)) {
        if (typeof data[key] === 'number' || typeof data[key] === 'string') {
          rawAmount = data[key];
          break;
        }
      }
    }
  }

  if (typeof rawAmount === 'number') {
    amount = rawAmount;
  } else if (typeof rawAmount === 'string') {
    // Strip currency symbols ($, ₹, commas, INR) if user stored them as strings
    const cleaned = rawAmount.replace(/[^0-9.-]+/g, '');
    const parsed = parseFloat(cleaned);
    amount = isNaN(parsed) ? 0 : parsed;
  }

  // Find title/description
  const title =
    data.title ||
    data.Title ||
    data.description ||
    data.Description ||
    data.name ||
    data.Name ||
    data.item ||
    data.Item ||
    data.merchant ||
    data.Merchant ||
    'Expense Item';

  // Find category
  const category =
    data.category ||
    data.Category ||
    data.type ||
    data.Type ||
    data.tag ||
    data.Tag ||
    'Others';

  // The expense's own date field wins; createdAt is only a fallback for
  // legacy docs without one. (createdAt records when the doc was created
  // and must not change when the expense date is edited.)
  let rawDate =
    data.date ??
    data.Date ??
    data.transactionDate ??
    data.transaction_date ??
    data.transactiondate ??
    data.txnDate ??
    data.txn_date ??
    data.txDate ??
    data.tx_date ??
    data.expenseDate ??
    data.expense_date ??
    data.expDate ??
    data.paymentDate ??
    data.payment_date ??
    data.purchaseDate ??
    data.purchase_date ??
    data.billDate ??
    data.bill_date ??
    data.invoiceDate ??
    data.invoice_date ??
    data.entryDate ??
    data.entry_date ??
    undefined;

  if (rawDate === undefined || rawDate === null || rawDate === '') {
    rawDate =
      data.createdAt ??
      data.CreatedAt ??
      data.created_at ??
      data.created ??
      data.timestamp ??
      data.Timestamp ??
      data.datetime ??
      data.dateTime ??
      data.date_time ??
      data.time ??
      data.Time ??
      data.addedAt ??
      data.added_at ??
      undefined;
  }

  // If not found in explicit keys, scan document keys for createdAt/timestamp first
  if (rawDate === undefined || rawDate === null || rawDate === '') {
    for (const key of Object.keys(data)) {
      if (/created|timestamp/i.test(key)) {
        if (data[key] !== undefined && data[key] !== null && data[key] !== '') {
          rawDate = data[key];
          break;
        }
      }
    }
  }

  // Fallback scan for any remaining date/time key
  if (rawDate === undefined || rawDate === null || rawDate === '') {
    for (const key of Object.keys(data)) {
      if (/date|time|txn/i.test(key)) {
        if (data[key] !== undefined && data[key] !== null && data[key] !== '') {
          rawDate = data[key];
          break;
        }
      }
    }
  }

  // Parse into local calendar YYYY-MM-DD
  const date = parseDateToYMD(rawDate);

  // Payment mode
  const paymentMethod =
    data.paymentMethod ||
    data.payment_method ||
    data.paymentMode ||
    data.payment_mode ||
    data.mode ||
    data.Mode ||
    data.paymentType ||
    data.method ||
    'UPI / Online';

  // Notes
  const notes = data.notes || data.Notes || data.remark || data.remarks || data.comment || '';

  return {
    id: docId,
    ownerId: data.ownerId || '',
    title: String(title),
    // Keep the stored sign: silently flipping a negative amount to
    // positive hid refunds/bad data and corrupted totals.
    amount: Number.isFinite(amount) ? amount : 0,
    category: String(category),
    date: String(date),
    paymentMethod: String(paymentMethod),
    notes: String(notes),
    rawFields: data,
    createdAt: data.createdAt || null,
  };
}

/**
 * Subscribe to real-time changes in the Firestore transactions collection filtered strictly by ownerId
 */
export function subscribeToExpenses(
  collectionName: string,
  userId: string,
  onData: (items: ExpenseItem[]) => void,
  onError: (err: Error) => void
): () => void {
  if (!userId || !userId.trim()) {
    onError(new Error('User authentication required: Cannot query transactions without an authenticated user ID.'));
    return () => {};
  }

  try {
    const db = getFirestoreDB();
    const colRef = collection(db, collectionName);
    const q = query(colRef, where('ownerId', '==', userId.trim()));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: ExpenseItem[] = snapshot.docs.map((docSnap) =>
          normalizeExpenseDoc(docSnap.id, docSnap.data())
        );

        // Sort descending by expense date, then by creation time
        items.sort((a, b) => {
          const byDate = (b.date || '').localeCompare(a.date || '');
          if (byDate !== 0) return byDate;
          return (getTimestampMs(b.createdAt) || 0) - (getTimestampMs(a.createdAt) || 0);
        });
        onData(items);
      },
      (error) => {
        console.error(`Error querying collection "${collectionName}" for owner "${userId}":`, error);
        try {
          handleFirestoreError(error, OperationType.LIST, collectionName);
        } catch (handledErr: any) {
          onError(handledErr);
        }
      }
    );

    return unsubscribe;
  } catch (err: any) {
    try {
      handleFirestoreError(err, OperationType.LIST, collectionName);
    } catch (handledErr: any) {
      onError(handledErr);
    }
    return () => {};
  }
}

/**
 * Add a new expense / transaction document with ownerId set strictly to current user UID
 */
export async function addExpenseDoc(
  collectionName: string,
  expense: {
    title: string;
    amount: number;
    category: string;
    date: string;
    paymentMethod: string;
    notes?: string;
  }
) {
  const authInstance = getFirebaseAuth();
  const currentUser = authInstance.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required: You must be signed in to add a transaction.');
  }

  const validationError = validateExpenseInput(expense);
  if (validationError) throw new Error(validationError);

  try {
    const db = getFirestoreDB();
    const colRef = collection(db, collectionName);

    return await addDoc(colRef, {
      ownerId: currentUser.uid,
      title: expense.title.trim(),
      amount: Number(expense.amount),
      category: expense.category,
      // createdAt = when the document was created; the expense's own
      // calendar date lives in `date` and can be edited independently.
      createdAt: serverTimestamp(),
      date: expense.date,
      paymentMethod: expense.paymentMethod,
      notes: expense.notes ? expense.notes.trim() : '',
      currency: 'INR',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, collectionName);
  }
}

/**
 * Update an existing expense / transaction document belonging to current user
 */
export async function updateExpenseDoc(
  collectionName: string,
  docId: string,
  updatedData: Partial<{
    title: string;
    amount: number;
    category: string;
    date: string;
    paymentMethod: string;
    notes: string;
  }>
) {
  const authInstance = getFirebaseAuth();
  const currentUser = authInstance.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required: You must be signed in to update a transaction.');
  }

  if (
    updatedData.title !== undefined &&
    updatedData.amount !== undefined &&
    updatedData.date !== undefined
  ) {
    const validationError = validateExpenseInput({
      title: updatedData.title,
      amount: updatedData.amount,
      category: updatedData.category ?? 'Others',
      date: updatedData.date,
      paymentMethod: updatedData.paymentMethod ?? '',
      notes: updatedData.notes,
    });
    if (validationError) throw new Error(validationError);
  }

  const path = `${collectionName}/${docId}`;
  try {
    const db = getFirestoreDB();
    const docRef = doc(db, collectionName, docId);

    // Never overwrite createdAt (original creation time) or ownerId;
    // the edited expense date goes in `date`, edit time in `updatedAt`.
    const { ...fields } = updatedData as Record<string, unknown>;
    delete fields.createdAt;
    delete fields.ownerId;
    const payload: any = {
      ...fields,
      ...(typeof fields.title === 'string' ? { title: fields.title.trim() } : {}),
      ...(typeof fields.notes === 'string' ? { notes: fields.notes.trim() } : {}),
      updatedAt: serverTimestamp(),
    };

    return await updateDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Delete an expense / transaction document belonging to current user
 */
export async function deleteExpenseDoc(collectionName: string, docId: string) {
  const authInstance = getFirebaseAuth();
  const currentUser = authInstance.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required: You must be signed in to delete a transaction.');
  }

  const path = `${collectionName}/${docId}`;
  try {
    const db = getFirestoreDB();
    const docRef = doc(db, collectionName, docId);
    return await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Seed sample expenses with Indian Rupee amounts for the authenticated user
 */
export async function seedSampleIndianExpenses(collectionName: string): Promise<number> {
  const authInstance = getFirebaseAuth();
  const currentUser = authInstance.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required: You must be signed in to seed sample transactions.');
  }

  try {
    const db = getFirestoreDB();
    const batch = writeBatch(db);

    const sampleExpenses = [
      {
        title: 'Swiggy Dinner & Biryani',
        amount: 640,
        category: 'Food & Dining',
        date: formatLocalDateYMD(new Date(Date.now() - 1000 * 60 * 60 * 4)),
        paymentMethod: 'UPI / PhonePe',
        notes: 'Family dinner order',
      },
      {
        title: 'Groceries at Reliance Smart',
        amount: 2850,
        category: 'Groceries',
        date: formatLocalDateYMD(new Date(Date.now() - 1000 * 60 * 60 * 24 * 1)),
        paymentMethod: 'Credit Card',
        notes: 'Monthly staples, atta, daal, oil',
      },
      {
        title: 'Metro Smart Card Recharge',
        amount: 500,
        category: 'Travel & Transport',
        date: formatLocalDateYMD(new Date(Date.now() - 1000 * 60 * 60 * 24 * 2)),
        paymentMethod: 'UPI / Google Pay',
        notes: 'Commute balance refill',
      },
      {
        title: 'Electricity Bill (BESCOM)',
        amount: 1875,
        category: 'Bills & Utilities',
        date: formatLocalDateYMD(new Date(Date.now() - 1000 * 60 * 60 * 24 * 3)),
        paymentMethod: 'Net Banking',
        notes: 'Online electricity payment',
      },
      {
        title: 'Noise Bluetooth Earbuds',
        amount: 1999,
        category: 'Shopping',
        date: formatLocalDateYMD(new Date(Date.now() - 1000 * 60 * 60 * 24 * 4)),
        paymentMethod: 'Amazon Pay / UPI',
        notes: 'Replaced old earphones',
      },
      {
        title: 'PVR Movie & Popcorn Combo',
        amount: 850,
        category: 'Entertainment',
        date: formatLocalDateYMD(new Date(Date.now() - 1000 * 60 * 60 * 24 * 5)),
        paymentMethod: 'Credit Card',
        notes: 'Weekend weekend outing',
      },
      {
        title: 'Monthly SIP Mutual Fund',
        amount: 5000,
        category: 'Investments',
        date: formatLocalDateYMD(new Date(Date.now() - 1000 * 60 * 60 * 24 * 6)),
        paymentMethod: 'Auto Debit (ECS)',
        notes: 'Nifty 50 Index Fund investment',
      },
      {
        title: 'Fuel / Petrol Refill',
        amount: 1200,
        category: 'Travel & Transport',
        date: formatLocalDateYMD(new Date(Date.now() - 1000 * 60 * 60 * 24 * 7)),
        paymentMethod: 'UPI / Paytm',
        notes: 'Indian Oil petrol pump',
      },
      {
        title: 'Chai & Samosa Evening Snacks',
        amount: 140,
        category: 'Food & Dining',
        date: formatLocalDateYMD(new Date(Date.now() - 1000 * 60 * 60 * 24 * 8)),
        paymentMethod: 'Cash',
        notes: 'Office tea break',
      },
    ];

    for (const exp of sampleExpenses) {
      const newDocRef = doc(collection(db, collectionName));
      batch.set(newDocRef, {
        ...exp,
        ownerId: currentUser.uid,
        currency: 'INR',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return sampleExpenses.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionName);
  }
}
