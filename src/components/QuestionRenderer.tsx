import React from 'react';
import { Question } from '../types';
import { QuestionRegistry } from '../lib/questions/registry';

interface QuestionRendererProps {
  question: Question;
  selectedAnswer: any;
  onAnswerChange: (answer: any) => void;
  disabled?: boolean;
  showFeedback?: boolean; // For results view
}

export default function QuestionRenderer(props: QuestionRendererProps) {
  const plugin = QuestionRegistry.getPlugin(props.question.type);
  if (plugin && plugin.renderViewer) {
    return plugin.renderViewer(props);
  }
  return <div>Unsupported question type</div>;
}

