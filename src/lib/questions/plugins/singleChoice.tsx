import React from 'react';
import { QuestionPlugin } from '../types';
import { QuestionType } from '../../../types';
import { CheckCircle } from 'lucide-react';
import { ChoiceEditor } from '../components/ChoiceEditor';
import { renderQuestionContent, renderOptionContent } from '../components/SharedViewer';
import { Check, X, User } from 'lucide-react';

export const SingleChoicePlugin: QuestionPlugin = {
  type: QuestionType.SINGLE_CHOICE,
  label: 'Single Choice',
  icon: CheckCircle,

  getDefaultCorrectAnswer: () => 0,

  getCleanDataBeforeSave: ({ qOptions, qCorrect }) => {
    const validOptions: any[] = [];
    const indexMap = new Map<number, number>();

    qOptions.forEach((o, i) => {
      const oText = (o.text || '').trim();
      const oImg = (o.imageUrl || '').trim();
      if (oText !== '' || oImg !== '') {
        indexMap.set(i, validOptions.length);
        validOptions.push({ ...o, text: oText, imageUrl: oImg });
      }
    });

    const newCorrect = indexMap.get(Number(qCorrect)) ?? 0;

    return {
      options: validOptions,
      correctAnswer: newCorrect
    };
  },

  renderEditor: (props) => <ChoiceEditor {...props} />,

  isAnswerCorrect: (question, userAnswer) => {
    return userAnswer === question.correctAnswer;
  },

  renderViewer: ({ question, selectedAnswer, onAnswerChange, disabled, showFeedback }) => {
    return (
      <div className="space-y-4 sm:space-y-6">
        {renderQuestionContent(question.content)}
        <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
          {question.options?.map((option: any, idx: number) => {
            const isSelected = selectedAnswer === idx;
            const isCorrectlySelected = showFeedback && isSelected && question.correctAnswer === idx;
            const isMissed = showFeedback && !isSelected && question.correctAnswer === idx;
            const isWrong = showFeedback && isSelected && question.correctAnswer !== idx;

            return (
              <button
                key={option.id}
                disabled={disabled}
                onClick={() => onAnswerChange(idx)}
                className={`
                  w-full px-3 py-2.5 sm:px-4 sm:py-3.5 rounded-lg sm:rounded-xl text-left transition-all border-2 flex items-center justify-between
                  ${isCorrectlySelected 
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900' 
                    : isMissed 
                      ? 'border-emerald-400 border-dashed bg-emerald-50/50 text-emerald-800' 
                      : isWrong 
                        ? 'border-rose-500 bg-rose-50' 
                        : isSelected 
                          ? 'border-blue-600 bg-blue-50' 
                          : disabled 
                            ? 'border-slate-100 bg-slate-50 cursor-default' 
                            : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50'}
                `}
              >
                <div className="flex-1 flex flex-col gap-1">
                  {renderOptionContent(option)}
                  {isMissed && (
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 mt-1">
                      <Check className="w-3.5 h-3.5" /> Correct Answer
                    </span>
                  )}
                  {isCorrectlySelected && (
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 mt-1">
                      <User className="w-3.5 h-3.5" /> Your Correct Selection
                    </span>
                  )}
                  {isWrong && (
                    <span className="text-xs font-bold text-rose-600 flex items-center gap-1 mt-1">
                      <User className="w-3.5 h-3.5" /> Your Incorrect Selection
                    </span>
                  )}
                </div>
                <div className={`
                  w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ml-4
                  ${isCorrectlySelected 
                    ? 'bg-emerald-500 border-emerald-500' 
                    : isMissed 
                      ? 'border-emerald-500 bg-white' 
                      : isWrong 
                        ? 'bg-rose-500 border-rose-500' 
                        : isSelected 
                          ? 'bg-blue-600 border-blue-600' 
                          : 'border-slate-300 bg-white'}
                `}>
                  {isSelected && !showFeedback && <div className="w-2.5 h-2.5 bg-white rounded-full" />}
                  {isCorrectlySelected && <Check className="w-4 h-4 text-white" />}
                  {isMissed && <Check className="w-4 h-4 text-emerald-500" />}
                  {isWrong && <X className="w-4 h-4 text-white" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  },

  extractAnswersFromSmartImport: (item) => {
    const opts = item.options || [];
    const raw = String(item.correctAnswer || '').trim().toUpperCase();
    const ansIdx = opts.findIndex((o: any) => String(o.id).trim().toUpperCase() === raw);
    return {
      options: opts,
      correctAnswer: ansIdx >= 0 ? ansIdx : 0
    };
  }
};
