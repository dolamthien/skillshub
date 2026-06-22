import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { Question, QuestionType } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const normalizeQuestion = (q: any): Question => {
  const base = {
    id: q.id,
    type: q.type || QuestionType.SINGLE_CHOICE,
    content: q.content || {
      text: q.text || '',
      imageUrl: q.imageUrl || '',
    },
    options: q.options ? q.options.map((opt: any, idx: number) => {
      if (typeof opt === 'string') {
        return { id: idx.toString(), text: opt, imageUrl: '' };
      }
      return opt;
    }) : [],
    correctAnswer: (() => {
      const val = q.correctAnswer !== undefined ? q.correctAnswer : (q.correctOptionIndex !== undefined ? q.correctOptionIndex : undefined);
      if (val === undefined || val === null) return undefined;
      
      // Handle True/False carefully
      if (q.type === QuestionType.TRUE_FALSE) {
        if (typeof val === 'boolean') return val;
        if (typeof val === 'string') return val.toLowerCase() === 'true' || val === '1';
        if (typeof val === 'number') return val === 1;
        return true;
      }
      
      // If Single Choice and it is a numeric string, convert to number
      // Also handle letter-based answers (A, B, C, D...)
      if (q.type === QuestionType.SINGLE_CHOICE && typeof val === 'string') {
        if (/^\d+$/.test(val)) return Number(val);
        if (/^[A-Z]$/.test(val)) return val.charCodeAt(0) - 65;
      }
      
      // If Multiple Choice and it is a string, try to split
      if (q.type === QuestionType.MULTIPLE_CHOICE) {
        if (Array.isArray(val)) return val.map(v => {
          if (typeof v === 'string') {
            if (/^\d+$/.test(v)) return Number(v);
            if (/^[A-Z]$/.test(v)) return v.charCodeAt(0) - 65;
          }
          return v;
        });
        if (typeof val === 'string') {
          return val.split(',').map(v => v.trim()).filter(Boolean).map(v => {
            if (/^\d+$/.test(v)) return Number(v);
            if (/^[A-Z]$/.test(v)) return v.charCodeAt(0) - 65;
            return v;
          });
        }
      }
      
      return val;
    })(),
    explanation: q.explanation || '',
    categoryId: q.categoryId || null,
    levelId: q.levelId || (q.level ? (typeof q.level === 'string' ? q.level : q.level.id) : null),
    tags: q.tags || [],
    skills: q.skills || [],
    randomizeOptions: q.randomizeOptions || false,
    points: q.points ?? 1,
    status: q.status || 'published',
    timeLimit: q.timeLimit || null,
    hints: q.hints || [],
    maxAttempts: q.maxAttempts || null,
    createdAt: q.createdAt,
    clientId: q.clientId || null,
  };

  return base as Question;
};

export const buildHierarchicalList = <T extends { id: string; name: string; parentId?: string | null }>(
  items: T[],
  parentId: string | null = null,
  depth: number = 0
): (T & { depth: number })[] => {
  const result: (T & { depth: number })[] = [];
  const children = items.filter(item => 
    (parentId === null && !item.parentId) || item.parentId === parentId
  );

  children.forEach(child => {
    result.push({ ...child, depth });
    result.push(...buildHierarchicalList(items, child.id, depth + 1));
  });

  return result;
};
