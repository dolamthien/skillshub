import React from 'react';
import { QuestionPlugin } from '../types';
import { QuestionType } from '../../../types';
import { ToggleLeft } from 'lucide-react';
import { renderQuestionContent } from '../components/SharedViewer';
import { Check, X, User } from 'lucide-react';

export const TrueFalsePlugin: QuestionPlugin = {
  type: QuestionType.TRUE_FALSE,
  label: 'True/False',
  icon: ToggleLeft,

  getDefaultCorrectAnswer: () => true,

  getCleanDataBeforeSave: ({ qCorrect }) => {
    return {
      options: [], // Or null, but standard is empty array if unused
      correctAnswer: typeof qCorrect === 'boolean' ? qCorrect : true
    };
  },

  renderEditor: ({ qCorrect, setQCorrect }) => (
    <div className="space-y-3">
      <label className="block text-sm font-semibold text-slate-700 uppercase tracking-wider">Correct Answer</label>
      <div className="flex gap-3">
        {['True', 'False'].map((val, idx) => (
          <button
            key={val}
            type="button"
            onClick={() => setQCorrect(idx === 0)}
            className={`flex-1 py-4 rounded-xl border-2 font-bold transition-all ${qCorrect === (idx === 0) ? 'border-blue-600 bg-blue-50 text-blue-600 shadow-sm' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}
          >
            {val}
          </button>
        ))}
      </div>
    </div>
  ),

  isAnswerCorrect: (question, userAnswer) => {
    return userAnswer === question.correctAnswer;
  },

  renderViewer: ({ question, selectedAnswer, onAnswerChange, disabled, showFeedback }) => {
    const isSelectedTrue = selectedAnswer === true;
    const isSelectedFalse = selectedAnswer === false;
    
    // For True Option
    const isTrueCorrectlySelected = showFeedback && isSelectedTrue && question.correctAnswer === true;
    const isTrueMissed = showFeedback && !isSelectedTrue && question.correctAnswer === true;
    const isTrueWrong = showFeedback && isSelectedTrue && question.correctAnswer === false;

    // For False Option
    const isFalseCorrectlySelected = showFeedback && isSelectedFalse && question.correctAnswer === false;
    const isFalseMissed = showFeedback && !isSelectedFalse && question.correctAnswer === false;
    const isFalseWrong = showFeedback && isSelectedFalse && question.correctAnswer === true;

    return (
      <div className="space-y-4 sm:space-y-6">
        {renderQuestionContent(question.content)}
        <div className="grid grid-cols-1 gap-3 text-sm sm:text-base">
          <button
            disabled={disabled}
            onClick={() => onAnswerChange(true)}
            className={`
              w-full px-3 py-2.5 sm:px-4 sm:py-3.5 rounded-lg sm:rounded-xl text-left transition-all border-2 flex items-center justify-between
              ${isTrueCorrectlySelected 
                ? 'border-emerald-500 bg-emerald-50 text-emerald-900' 
                : isTrueMissed
                  ? 'border-emerald-400 border-dashed bg-emerald-50/50 text-emerald-800'
                  : isTrueWrong 
                    ? 'border-rose-500 bg-rose-50' 
                    : isSelectedTrue 
                      ? 'border-blue-600 bg-blue-50' 
                      : disabled 
                        ? 'border-slate-100 bg-slate-50 cursor-default' 
                        : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50'}
            `}
          >
            <div className="flex-1 flex flex-col gap-1">
              <span>True</span>
              {isTrueMissed && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 mt-1">
                  <Check className="w-3.5 h-3.5" /> Correct Answer
                </span>
              )}
              {isTrueCorrectlySelected && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 mt-1">
                  <User className="w-3.5 h-3.5" /> Your Correct Selection
                </span>
              )}
              {isTrueWrong && (
                <span className="text-xs font-bold text-rose-600 flex items-center gap-1 mt-1">
                  <User className="w-3.5 h-3.5" /> Your Incorrect Selection
                </span>
              )}
            </div>
            <div className={`
              w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ml-4
              ${isTrueCorrectlySelected 
                ? 'bg-emerald-500 border-emerald-500' 
                : isTrueMissed
                  ? 'border-emerald-500 bg-white'
                  : isTrueWrong 
                    ? 'bg-rose-500 border-rose-500' 
                    : isSelectedTrue 
                      ? 'bg-blue-600 border-blue-600' 
                      : 'border-slate-300 bg-white'}
            `}>
              {isSelectedTrue && !showFeedback && <div className="w-2.5 h-2.5 bg-white rounded-full" />}
              {isTrueCorrectlySelected && <Check className="w-4 h-4 text-white" />}
              {isTrueMissed && <Check className="w-4 h-4 text-emerald-500" />}
              {isTrueWrong && <X className="w-4 h-4 text-white" />}
            </div>
          </button>
          
          <button
            disabled={disabled}
            onClick={() => onAnswerChange(false)}
            className={`
              w-full px-3 py-2.5 sm:px-4 sm:py-3.5 rounded-lg sm:rounded-xl text-left transition-all border-2 flex items-center justify-between
              ${isFalseCorrectlySelected 
                ? 'border-emerald-500 bg-emerald-50 text-emerald-900' 
                : isFalseMissed
                  ? 'border-emerald-400 border-dashed bg-emerald-50/50 text-emerald-800'
                  : isFalseWrong 
                    ? 'border-rose-500 bg-rose-50' 
                    : isSelectedFalse 
                      ? 'border-blue-600 bg-blue-50' 
                      : disabled 
                        ? 'border-slate-100 bg-slate-50 cursor-default' 
                        : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50'}
            `}
          >
            <div className="flex-1 flex flex-col gap-1">
              <span>False</span>
              {isFalseMissed && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 mt-1">
                  <Check className="w-3.5 h-3.5" /> Correct Answer
                </span>
              )}
              {isFalseCorrectlySelected && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 mt-1">
                  <User className="w-3.5 h-3.5" /> Your Correct Selection
                </span>
              )}
              {isFalseWrong && (
                <span className="text-xs font-bold text-rose-600 flex items-center gap-1 mt-1">
                  <User className="w-3.5 h-3.5" /> Your Incorrect Selection
                </span>
              )}
            </div>
            <div className={`
              w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ml-4
              ${isFalseCorrectlySelected 
                ? 'bg-emerald-500 border-emerald-500' 
                : isFalseMissed
                  ? 'border-emerald-500 bg-white'
                  : isFalseWrong 
                    ? 'bg-rose-500 border-rose-500' 
                    : isSelectedFalse 
                      ? 'bg-blue-600 border-blue-600' 
                      : 'border-slate-300 bg-white'}
            `}>
              {isSelectedFalse && !showFeedback && <div className="w-2.5 h-2.5 bg-white rounded-full" />}
              {isFalseCorrectlySelected && <Check className="w-4 h-4 text-white" />}
              {isFalseMissed && <Check className="w-4 h-4 text-emerald-500" />}
              {isFalseWrong && <X className="w-4 h-4 text-white" />}
            </div>
          </button>
        </div>
      </div>
    );
  },

  extractAnswersFromSmartImport: (item) => {
    let correct = true;
    const raw = item.correctAnswer;
    
    if (typeof raw === 'boolean') {
      correct = raw;
    } else if (typeof raw === 'string') {
      const s = raw.trim().toLowerCase();
      if (s === 'false' || s === 'sai' || s === 's' || s === '0' || s === 'f') {
        correct = false;
      } else {
        correct = true;
      }
    }

    return {
      options: [],
      correctAnswer: correct
    };
  }
};
