import React, { ReactNode } from 'react';
import { QuestionType } from '../../types';

export interface BaseQuestionEditorProps {
  qType: QuestionType | string;
  qOptions: any[];
  setQOptions: React.Dispatch<React.SetStateAction<any[]>>;
  qCorrect: any;
  setQCorrect: React.Dispatch<React.SetStateAction<any>>;
  qRandomize: boolean;
  setQRandomize: React.Dispatch<React.SetStateAction<boolean>>;
}

export interface QuestionViewerProps {
  question: any;
  selectedAnswer: any;
  onAnswerChange: (answer: any) => void;
  disabled?: boolean;
  showFeedback?: boolean;
}

export interface QuestionPlugin {
  type: QuestionType | string;
  label: string;
  icon: React.ElementType<{ className?: string }>;
  
  // Logic
  getDefaultCorrectAnswer: () => any;
  getCleanDataBeforeSave?: (data: { qOptions: any[], qCorrect: any }) => { options?: any[], correctAnswer: any };
  
  // Grading
  isAnswerCorrect?: (question: any, userAnswer: any) => boolean;

  // Renderers
  renderEditor: (props: BaseQuestionEditorProps) => ReactNode;
  renderViewer?: (props: QuestionViewerProps) => ReactNode;
  
  // Smart Import
  extractAnswersFromSmartImport: (item: any) => { options?: any[], correctAnswer: any };
}
