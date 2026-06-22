import React from 'react';
import { QuestionPlugin } from '../types';
import { QuestionType } from '../../../types';
import { SquareCheck } from 'lucide-react';
import { ChoiceEditor } from '../components/ChoiceEditor';
import { renderQuestionContent, renderOptionContent } from '../components/SharedViewer';
import { Check, X, User } from 'lucide-react';

export const MultipleChoicePlugin: QuestionPlugin = {
  type: QuestionType.MULTIPLE_CHOICE,
  label: 'Multiple Choice',
  icon: SquareCheck,

  getDefaultCorrectAnswer: () => [0],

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

    const cArr = Array.isArray(qCorrect) ? qCorrect : [];
    const newCorrect = cArr
      .map(oldIdx => indexMap.get(Number(oldIdx)))
      .filter((newIdx): newIdx is number => newIdx !== undefined);

    return {
      options: validOptions,
      correctAnswer: newCorrect
    };
  },

  renderEditor: (props) => <ChoiceEditor {...props} />,

  isAnswerCorrect: (question, userAnswer) => {
    const uArr = (userAnswer as number[]) || [];
    const cArr = (question.correctAnswer as number[]) || [];
    return uArr.length === cArr.length && uArr.every(v => cArr.includes(v));
  },

  renderViewer: ({ question, selectedAnswer, onAnswerChange, disabled, showFeedback }) => {
    const selectedIndices = (selectedAnswer as number[]) || [];
    return (
      <div className="space-y-4 sm:space-y-6">
        {renderQuestionContent(question.content)}
        <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
          {question.options?.map((option: any, idx: number) => {
            const isSelected = selectedIndices.includes(idx);
            const isCorrectlySelected = showFeedback && isSelected && (question.correctAnswer as number[]).includes(idx);
            const isMissed = showFeedback && !isSelected && (question.correctAnswer as number[]).includes(idx);
            const isWrong = showFeedback && isSelected && !(question.correctAnswer as number[]).includes(idx);

            const toggleOption = () => {
              if (isSelected) {
                onAnswerChange(selectedIndices.filter(i => i !== idx));
              } else {
                onAnswerChange([...selectedIndices, idx]);
              }
            };

            return (
              <button
                key={option.id}
                disabled={disabled}
                onClick={toggleOption}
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
                  w-6 h-6 rounded border-2 flex items-center justify-center shrink-0 ml-4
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
                  {isSelected && !showFeedback && <Check className="w-4 h-4 text-white" />}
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
    let finalCorrectAnswerIndices: number[] = [];
    
    const rawAnswer = item.correctAnswer;
    let answerArray: any[] = [];

    if (Array.isArray(rawAnswer)) {
      answerArray = rawAnswer;
    } else if (typeof rawAnswer === 'string') {
      // Handle "A, B, C" or "A B C" or "A;B"
      answerArray = rawAnswer.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean);
    }

    if (answerArray.length > 0) {
      finalCorrectAnswerIndices = answerArray
        .map((ans: any) => opts.findIndex((o: any) => String(o.id).trim().toUpperCase() === String(ans).trim().toUpperCase()))
        .filter((i: number) => i >= 0);
    }

    return {
      options: opts,
      correctAnswer: Array.from(new Set(finalCorrectAnswerIndices)).sort((a, b) => a - b)
    };
  }
};
