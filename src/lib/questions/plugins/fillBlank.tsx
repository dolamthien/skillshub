import React from 'react';
import { QuestionPlugin } from '../types';
import { QuestionType } from '../../../types';
import { Type } from 'lucide-react';
import { renderQuestionContent } from '../components/SharedViewer';

export const FillBlankPlugin: QuestionPlugin = {
  type: QuestionType.FILL_BLANK,
  label: 'Fill in Blank',
  icon: Type,

  getDefaultCorrectAnswer: () => '',

  getCleanDataBeforeSave: ({ qCorrect }) => {
    return {
      options: [],
      correctAnswer: (typeof qCorrect === 'string' ? qCorrect : '').trim()
    };
  },

  renderEditor: ({ qCorrect, setQCorrect }) => (
    <div className="space-y-3">
       <label className="block text-sm font-semibold text-slate-700 uppercase tracking-wider">Correct Answer</label>
       <input
        type="text"
        required
        value={qCorrect as string}
        onChange={(e) => setQCorrect(e.target.value)}
        className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl outline-none focus:border-blue-500"
        placeholder="Type the correct answer..."
      />
    </div>
  ),

  isAnswerCorrect: (question, userAnswer) => {
    return userAnswer?.toString().trim().toLowerCase() === question.correctAnswer?.toString().trim().toLowerCase();
  },

  renderViewer: ({ question, selectedAnswer, onAnswerChange, disabled, showFeedback }) => {
    const userAnswerStr = selectedAnswer?.toString().trim().toLowerCase() || '';
    const correctAnsStr = question.correctAnswer?.toString().trim().toLowerCase() || '';
    const isCorrectValue = showFeedback && userAnswerStr === correctAnsStr;

    return (
      <div className="space-y-6">
        {renderQuestionContent(question.content)}
        <div className="space-y-3">
          <label className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Your Answer</label>
          <input
            type="text"
            disabled={disabled}
            value={selectedAnswer || ''}
            onChange={(e) => onAnswerChange(e.target.value)}
            className={`
              w-full px-5 py-4 border-2 rounded-xl outline-none transition-all text-base
              ${isCorrectValue 
                ? 'border-emerald-500 bg-emerald-50 text-emerald-900' 
                : (showFeedback && !isCorrectValue) 
                  ? 'border-rose-500 bg-rose-50' 
                  : disabled 
                    ? 'bg-slate-50 border-slate-200' 
                    : (selectedAnswer ? 'bg-blue-50 border-blue-200 focus:border-blue-500' : 'bg-slate-50 border-slate-200 focus:border-blue-500')}
            `}
            placeholder="Type your answer here..."
          />
          {showFeedback && !isCorrectValue && (
            <p className="text-sm font-medium text-green-600">
              Correct answer: <span className="font-bold">{question.correctAnswer}</span>
            </p>
          )}
        </div>
      </div>
    );
  },

  extractAnswersFromSmartImport: (item) => {
    return {
      options: [],
      correctAnswer: typeof item.correctAnswer === 'string' ? item.correctAnswer.trim() : ''
    };
  }
};
