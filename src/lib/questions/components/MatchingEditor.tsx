import React from 'react';
import { BaseQuestionEditorProps } from '../types';
import { Minus, Plus, Image as ImageIcon, X } from 'lucide-react';

export const MatchingEditor: React.FC<BaseQuestionEditorProps> = ({
  qOptions,
  setQOptions,
  qCorrect,
  setQCorrect
}) => {

  React.useEffect(() => {
    // Ensure qCorrect is an array of options matching qOptions length
    if (!Array.isArray(qCorrect) || qCorrect.length !== qOptions.length) {
       const initialCorrect = qOptions.map((_, i) => {
         const existing = Array.isArray(qCorrect) ? qCorrect[i] : null;
         return existing || { id: 'R' + Date.now().toString() + i, text: '', imageUrl: '' };
       });
       setQCorrect(initialCorrect);
    }
  }, [qOptions.length, qCorrect, setQCorrect, qOptions]);

  const rightItems = Array.isArray(qCorrect) ? qCorrect : [];

  const handleLeftChange = (idx: number, field: string, value: string) => {
    setQOptions((prev: any[]) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  const handleRightChange = (idx: number, field: string, value: string) => {
    setQCorrect((prev: any[]) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  const handleAddPair = () => {
    setQOptions((prev: any[]) => [...prev, { id: 'L' + Date.now().toString(), text: '', imageUrl: '' }]);
    setQCorrect((prev: any[]) => [...(prev || []), { id: 'R' + Date.now().toString(), text: '', imageUrl: '' }]);
  };

  const handleRemovePair = (idx: number) => {
    setQOptions((prev: any[]) => prev.filter((_, i) => i !== idx));
    setQCorrect((prev: any[]) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-slate-700">Matching Pairs</label>
        <div className="text-xs text-slate-500">Provide the left and right items that match</div>
      </div>
      
      <div className="space-y-3">
        {qOptions.map((opt, idx) => (
          <div key={opt.id || idx} className="flex gap-4 p-3 rounded-xl border border-slate-100 bg-white shadow-sm items-start relative group">
            
            <div className="flex-1 space-y-2">
              <div className="text-xs font-bold text-slate-400 uppercase">Left Item</div>
              <input
                type="text"
                value={opt.text || ''}
                onChange={(e) => handleLeftChange(idx, 'text', e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-blue-500 transition-all text-sm"
                placeholder={`Left Item ${idx + 1}`}
              />
              <div className="relative">
                <ImageIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="url"
                  value={opt.imageUrl || ''}
                  onChange={(e) => handleLeftChange(idx, 'imageUrl', e.target.value)}
                  className="w-full pl-8 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:border-blue-500"
                  placeholder="Image URL (optional)"
                />
                {opt.imageUrl && (
                  <button
                    type="button"
                    onClick={() => handleLeftChange(idx, 'imageUrl', '')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-md transition-colors"
                    title="Clear image URL"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {opt.imageUrl && (
                <div className="relative mt-2 p-1 border border-slate-100 rounded-lg bg-slate-50/50 w-fit">
                  <img src={opt.imageUrl} alt="Left Preview" className="h-16 object-contain rounded border border-white shadow-sm" referrerPolicy="no-referrer" />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <div className="text-xs font-bold text-slate-400 uppercase">Right Item (Match)</div>
              <input
                type="text"
                value={rightItems[idx]?.text || ''}
                onChange={(e) => handleRightChange(idx, 'text', e.target.value)}
                className="w-full px-3 py-2 bg-blue-50 border border-blue-100 rounded-lg outline-none focus:border-blue-500 transition-all text-sm"
                placeholder={`Right Item ${idx + 1}`}
              />
              <div className="relative">
                <ImageIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="url"
                  value={rightItems[idx]?.imageUrl || ''}
                  onChange={(e) => handleRightChange(idx, 'imageUrl', e.target.value)}
                  className="w-full pl-8 pr-8 py-1.5 bg-blue-50 border border-blue-100 rounded-md text-xs outline-none focus:border-blue-500"
                  placeholder="Image URL (optional)"
                />
                {rightItems[idx]?.imageUrl && (
                  <button
                    type="button"
                    onClick={() => handleRightChange(idx, 'imageUrl', '')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 hover:bg-blue-200 rounded-md transition-colors"
                    title="Clear image URL"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {rightItems[idx]?.imageUrl && (
                <div className="relative mt-2 p-1 border border-blue-100 rounded-lg bg-blue-50/50 w-fit">
                  <img src={rightItems[idx].imageUrl} alt="Right Preview" className="h-16 object-contain rounded border border-white shadow-sm" referrerPolicy="no-referrer" />
                </div>
              )}
            </div>

            {qOptions.length > 2 && (
              <button
                type="button"
                onClick={() => handleRemovePair(idx)}
                className="absolute -right-2 -top-2 opacity-0 group-hover:opacity-100 p-1.5 bg-red-50 text-red-500 hover:bg-red-100 rounded-full transition-all shadow-sm"
                title="Remove pair"
              >
                <Minus className="w-3.5 h-3.5"/>
              </button>
            )}
          </div>
        ))}
        
        {qOptions.length < 10 && (
          <button
            type="button"
            onClick={handleAddPair}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1.5 ml-1 mt-2 p-2 rounded-lg hover:bg-blue-50 transition-colors"
          >
            <Plus className="w-4 h-4"/> Add Pair
          </button>
        )}
      </div>
    </div>
  );
};
