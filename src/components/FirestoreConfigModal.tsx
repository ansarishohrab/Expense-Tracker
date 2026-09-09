import React, { useState } from 'react';
import {
  getActiveFirebaseConfig,
  saveCustomFirebaseConfig,
  clearCustomFirebaseConfig,
  resetFirebaseInstance,
} from '../firebase';
import { X, Database, Check, RefreshCw, AlertCircle } from 'lucide-react';

interface FirestoreConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  collectionName: string;
  onCollectionChange: (newCollection: string) => void;
  onRefresh: () => void;
}

export const FirestoreConfigModal: React.FC<FirestoreConfigModalProps> = ({
  isOpen,
  onClose,
  collectionName,
  onCollectionChange,
  onRefresh,
}) => {
  const currentConfig = getActiveFirebaseConfig();
  const [selectedCol, setSelectedCol] = useState(collectionName);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customConfigJson, setCustomConfigJson] = useState(
    JSON.stringify(currentConfig, null, 2)
  );
  const [configError, setConfigError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  if (!isOpen) return null;

  const presets = ['transactions', 'Expense Tracker', 'expenses', 'ExpenseTracker', 'Expenses'];

  const handleApply = () => {
    setConfigError(null);
    if (!selectedCol.trim()) {
      setConfigError('Collection name cannot be empty');
      return;
    }

    if (isCustomMode) {
      try {
        const parsed = JSON.parse(customConfigJson);
        if (!parsed.projectId || !parsed.apiKey) {
          setConfigError('Config JSON must contain at least projectId and apiKey');
          return;
        }
        saveCustomFirebaseConfig(parsed);
      } catch (err: any) {
        setConfigError('Invalid JSON format for Firebase configuration');
        return;
      }
    }

    resetFirebaseInstance();
    onCollectionChange(selectedCol.trim());
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      onClose();
      onRefresh();
    }, 600);
  };

  const handleResetToDefault = () => {
    clearCustomFirebaseConfig();
    resetFirebaseInstance();
    setCustomConfigJson(JSON.stringify(getActiveFirebaseConfig(), null, 2));
    setIsCustomMode(false);
    onCollectionChange('transactions');
    setSelectedCol('transactions');
    onRefresh();
  };

  return (
    <div
      id="firestore-config-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div
        id="firestore-config-modal-container"
        className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Firestore Connection Settings
              </h3>
              <p className="text-xs text-slate-500">
                Target collection & database project details
              </p>
            </div>
          </div>
          <button
            id="close-config-modal-btn"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {configError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{configError}</span>
            </div>
          )}

          {/* Collection Name Input & Quick Selectors */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              Firestore Collection Name
            </label>
            <input
              id="config-collection-name-input"
              type="text"
              value={selectedCol}
              onChange={(e) => setSelectedCol(e.target.value)}
              placeholder="Expense Tracker"
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 font-medium focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Presets:</span>
              {presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSelectedCol(preset)}
                  className={`text-[11px] px-2 py-0.5 rounded-md border transition-colors ${
                    selectedCol === preset
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Active Firebase Information */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Connected Project ID:</span>
              <span className="font-mono font-medium text-slate-800">{currentConfig.projectId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Database ID:</span>
              <span className="font-mono text-slate-700 truncate max-w-[200px]" title={currentConfig.firestoreDatabaseId || '(default)'}>
                {currentConfig.firestoreDatabaseId || '(default)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Active Collection:</span>
              <span className="font-mono font-semibold text-emerald-700">"{selectedCol}"</span>
            </div>
          </div>

          {/* Optional External Firebase Toggle */}
          <div>
            <button
              type="button"
              onClick={() => setIsCustomMode(!isCustomMode)}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium underline underline-offset-2"
            >
              {isCustomMode ? 'Hide Custom Firebase Config' : 'Have a personal Firebase project? Enter custom credentials'}
            </button>

            {isCustomMode && (
              <div className="mt-2 space-y-2 animate-in fade-in">
                <p className="text-[11px] text-slate-500">
                  Paste your Firebase web config JSON (apiKey, projectId, etc.):
                </p>
                <textarea
                  rows={5}
                  value={customConfigJson}
                  onChange={(e) => setCustomConfigJson(e.target.value)}
                  className="w-full font-mono text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-slate-800 text-slate-800"
                />
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <button
            type="button"
            onClick={handleResetToDefault}
            className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset to default
          </button>
          <div className="flex items-center gap-2">
            <button
              id="cancel-config-btn"
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              id="apply-config-btn"
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              {saveSuccess ? <Check className="w-3.5 h-3.5" /> : null}
              {saveSuccess ? 'Applied!' : 'Save & Reconnect'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
