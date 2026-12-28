import React, { useState } from 'react';
import { ExpenseItem } from '../types';
import { formatINR } from '../utils/currency';
import { X, Copy, Check, Database } from 'lucide-react';
import { useModalA11y } from './useModalA11y';

interface RawDocModalProps {
  item: ExpenseItem | null;
  onClose: () => void;
  collectionName: string;
}

export const RawDocModal: React.FC<RawDocModalProps> = ({ item, onClose, collectionName }) => {
  const [copied, setCopied] = useState(false);
  const dialogRef = useModalA11y<HTMLDivElement>(item !== null, onClose);

  if (!item) return null;

  const handleCopyJson = () => {
    const jsonStr = JSON.stringify(item.rawFields || item, null, 2);
    navigator.clipboard.writeText(jsonStr);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      id="raw-doc-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        id="raw-doc-modal-container"
        role="dialog"
        aria-modal="true"
        aria-labelledby="raw-doc-modal-title"
        tabIndex={-1}
        className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl overflow-hidden flex flex-col max-h-[85vh] outline-none"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 id="raw-doc-modal-title" className="text-sm font-semibold text-slate-900">
                Firestore Document Inspector
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                Collection: {collectionName} &bull; ID: {item.id}
              </p>
            </div>
          </div>
          <button
            id="close-raw-doc-modal-btn"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 block">Parsed Title:</span>
              <span className="font-semibold text-slate-900">{item.title}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Parsed Amount (INR):</span>
              <span className="font-mono font-bold text-emerald-700">
                {formatINR(item.amount)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Category:</span>
              <span className="font-medium text-slate-800">{item.category}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Date:</span>
              <span className="font-mono text-slate-800">{item.date}</span>
            </div>
            {item.ownerId && (
              <div className="col-span-2 pt-1 border-t border-slate-200/60">
                <span className="text-slate-500 block text-[11px]">Owner UID (Security Field):</span>
                <span className="font-mono text-slate-800 text-[11px] bg-slate-100 px-1.5 py-0.5 rounded inline-block mt-0.5">
                  {item.ownerId}
                </span>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Raw Firestore Document JSON
              </span>
              <button
                id="copy-json-btn"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 transition-colors font-medium"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="bg-slate-950 text-slate-100 p-4 rounded-xl text-xs font-mono overflow-x-auto max-h-72 leading-relaxed">
              {JSON.stringify(
                {
                  _id: item.id,
                  _inr_formatted_amount: formatINR(item.amount),
                  ...(item.rawFields || {}),
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>

        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button
            id="close-raw-doc-footer-btn"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
