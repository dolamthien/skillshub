import React from 'react';
import { QuestionType } from '../../../types';
import { CheckCircle, ArrowUp, ArrowDown, Minus, Image as ImageIcon, X, Plus, Pin, PinOff } from 'lucide-react';
import { BaseQuestionEditorProps } from '../types';

export const ChoiceEditor: React.FC<BaseQuestionEditorProps> = ({
  qType,
  qOptions,
  setQOptions,
  qCorrect,
  setQCorrect,
  qRandomize,
  setQRandomize
}) => {
  const handleMoveOption = (idx: number, direction: 'up' | 'down') => {
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === qOptions.length - 1) return;

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    
    setQOptions((prev: any[]) => {
      const newOptions = [...prev];
      [newOptions[idx], newOptions[targetIdx]] = [newOptions[targetIdx], newOptions[idx]];
      return newOptions;
    });
    
    if (qType === QuestionType.SINGLE_CHOICE && typeof qCorrect === 'number') {
      if (qCorrect === idx) setQCorrect(targetIdx);
      else if (qCorrect === targetIdx) setQCorrect(idx);
    } else if (qType === QuestionType.MULTIPLE_CHOICE && Array.isArray(qCorrect)) {
      const newCorrect = qCorrect.map((c: number) => {
        if (c === idx) return targetIdx;
        if (c === targetIdx) return idx;
        return c;
      }).sort();
      setQCorrect(newCorrect);
    }
  };

  const handlePasteImage = (e: React.ClipboardEvent, onPaste: (url: string) => void) => {
      // Basic implementation
      // Typically, image pasting logic would go here, maybe it uploads.
      // But we can just use the prop for now or skip complex pasting logic in this generic editor.
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-slate-700">Answer Configuration</label>
        <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-600 hover:text-slate-900">
          <input 
            type="checkbox" 
            checked={qRandomize} 
            onChange={(e) => setQRandomize(e.target.checked)} 
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          Shuffle Options
        </label>
      </div>
      <div className="space-y-3">
        {qOptions.map((opt, idx) => {
        // Safe check for equality (either index matches, or option ID matches)
        const isMatchingCorrect = (c: any) => {
          if (typeof c === 'number') {
            return c === idx;
          }
          // If it's a string, it might be an index or an ID
          if (String(c).trim() === String(idx).trim()) return true;
          // Only check ID if the stored correct answer is exactly the ID, and not just accidentally matching the index string
          if (opt.id && String(c).trim() === String(opt.id).trim() && isNaN(Number(c))) return true;
          return false;
        };

        const isCorrect = qType === QuestionType.MULTIPLE_CHOICE 
          ? (Array.isArray(qCorrect) && qCorrect.some(isMatchingCorrect))
          : (() => {
              // Ensure only ONE option can be considered correct for single choice
              const firstMatchIdx = qOptions.findIndex((o: any, i: number) => {
                 if (typeof qCorrect === 'number') return qCorrect === i;
                 if (typeof qCorrect === 'string') {
                    if (o.id && qCorrect.trim() === String(o.id).trim()) return true;
                    if (qCorrect.trim() === String(i)) return true;
                 }
                 return false;
              });
              return firstMatchIdx === idx;
            })();

        return (
          <div key={idx} className={`space-y-2 p-3 sm:p-4 rounded-xl border transition-all ${isCorrect ? 'border-blue-200 bg-blue-50/30' : 'border-slate-100 bg-white shadow-sm'}`}>
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <input
                type="text"
                value={opt.text}
                onChange={(e) => {
                  setQOptions((prev: any[]) => {
                    const next = [...prev];
                    next[idx] = { ...opt, text: e.target.value };
                    return next;
                  });
                }}
                className={`flex-1 px-3 py-2.5 sm:px-4 sm:py-2 bg-slate-50 border rounded-xl outline-none transition-all text-sm sm:text-base font-medium ${isCorrect ? 'border-blue-500 ring-4 ring-blue-500/10 bg-white' : 'border-slate-200 focus:border-blue-500'}`}
                placeholder={`Option ${idx + 1}`}
              />
              
              <div className="flex items-center gap-1.5 sm:gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (qType === QuestionType.MULTIPLE_CHOICE) {
                      setQCorrect((prev: any) => {
                        const current = Array.isArray(prev) ? [...prev] : [];
                        
                        // Check if this option is currently selected
                        const isCurrentlyCorrect = current.some(c => isMatchingCorrect(c));
                        
                        if (isCurrentlyCorrect) {
                          // Remove all instances that match this option (by index or id)
                          const nextCorrect = current.filter(c => !isMatchingCorrect(c));
                          return nextCorrect;
                        } else {
                          // Add index
                          return [...current, idx].sort((a, b) => Number(a) - Number(b));
                        }
                      });
                    } else {
                      setQCorrect(idx);
                    }
                  }}
                  className={`flex-1 sm:flex-none h-10 sm:h-auto px-4 sm:px-3 flex items-center justify-center rounded-xl transition-all border shadow-sm ${isCorrect ? 'bg-blue-600 border-blue-600 text-white ring-2 ring-blue-500/20' : 'bg-white border-slate-200 text-slate-300 hover:border-blue-400 hover:text-blue-500 hover:bg-blue-50'}`}
                  title={isCorrect ? "Correct Answer Selected" : "Mark as Correct Answer"}
                >
                  <CheckCircle className={`w-5 h-5 ${isCorrect ? 'animate-in zoom-in-75 duration-200' : ''}`}/>
                  <span className="ml-2 text-xs font-bold sm:hidden">{isCorrect ? 'Correct' : 'Mark Correct'}</span>
                </button>
                
                <button
                  type="button"
                  onClick={() => {
                    setQOptions((prev: any[]) => {
                      const next = [...prev];
                      next[idx] = { ...opt, isPinned: !opt.isPinned };
                      return next;
                    });
                  }}
                  className={`h-10 sm:h-auto px-3 flex items-center justify-center rounded-xl transition-all border shadow-sm ${opt.isPinned ? 'bg-amber-100 border-amber-200 text-amber-700' : 'bg-white border-slate-200 text-slate-300 hover:text-amber-600 hover:bg-amber-50'}`}
                  title={opt.isPinned ? "Unpin Option" : "Pin Option (Don't shuffle)"}
                >
                  <Pin className={`w-4 h-4 ${opt.isPinned ? 'fill-amber-700' : ''}`}/>
                </button>

                <div className="flex sm:flex-col gap-1 h-10 sm:h-auto">
                  <button
                    type="button"
                    onClick={() => handleMoveOption(idx, 'up')}
                    disabled={idx === 0}
                    className="w-10 sm:w-8 h-full sm:h-5 flex items-center justify-center bg-slate-50 border border-slate-200 rounded-lg sm:rounded-md text-slate-400 hover:bg-slate-100 disabled:opacity-30 transition-colors"
                  >
                    <ArrowUp className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveOption(idx, 'down')}
                    disabled={idx === qOptions.length - 1}
                    className="w-10 sm:w-8 h-full sm:h-5 flex items-center justify-center bg-slate-50 border border-slate-200 rounded-lg sm:rounded-md text-slate-400 hover:bg-slate-100 disabled:opacity-30 transition-colors"
                  >
                    <ArrowDown className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  </button>
                </div>

                {qOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQOptions((prev: any[]) => prev.filter((_, i) => i !== idx));
                      if (qType === QuestionType.SINGLE_CHOICE && typeof qCorrect === 'number') {
                        if (qCorrect === idx) setQCorrect(0);
                        else if (qCorrect > idx) setQCorrect((prev: number) => prev - 1);
                      } else if (qType === QuestionType.MULTIPLE_CHOICE && Array.isArray(qCorrect)) {
                         setQCorrect((prev: number[]) => prev.filter(c => c !== idx).map(c => c > idx ? c - 1 : c));
                      }
                    }}
                    className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Minus className="w-4 h-4"/>
                  </button>
                )}
              </div>
            </div>
            <div className="relative">
              <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="url"
                value={opt.imageUrl}
                onChange={(e) => {
                  setQOptions((prev: any[]) => {
                    const next = [...prev];
                    next[idx] = { ...opt, imageUrl: e.target.value };
                    return next;
                  });
                }}
                className="w-full pl-8 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500"
                placeholder="Option image URL (optional)"
              />
              {opt.imageUrl && (
                <button
                  type="button"
                  onClick={() => {
                     setQOptions((prev: any[]) => {
                        const next = [...prev];
                        next[idx] = { ...opt, imageUrl: '' };
                        return next;
                      });
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-md transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {opt.imageUrl && (
              <div className="relative mt-2 p-1 border border-slate-100 rounded-lg bg-slate-50/50 w-fit">
                <img src={opt.imageUrl} alt="Opt Preview" className="h-16 object-contain rounded border border-white shadow-sm" referrerPolicy="no-referrer" />
              </div>
            )}
          </div>
        );
      })}
      {qOptions.length < 6 && (
        <button
          type="button"
          onClick={() => setQOptions((prev: any[]) => [...prev, { id: Date.now().toString(), text: '', imageUrl: '' }])}
          className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 ml-1"
        >
          <Plus className="w-4 h-4"/> Add Option
        </button>
      )}
      </div>
    </div>
  );
};
