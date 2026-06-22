import React from 'react';
import { Pin } from 'lucide-react';

export const renderQuestionContent = (content: { text?: string; imageUrl?: string }) => (
  <div className="space-y-3 sm:space-y-4">
    {content.imageUrl && (
      <div className="relative group rounded-lg sm:rounded-xl overflow-hidden bg-slate-100 border border-slate-200 block sm:inline-block">
        <img 
          src={content.imageUrl} 
          alt="Question visual" 
          className="w-full sm:w-auto max-h-48 sm:max-h-64 rounded-lg object-contain"
          referrerPolicy="no-referrer"
        />
      </div>
    )}
    {content.text && (
      <p className="text-sm sm:text-base font-medium text-slate-800 leading-relaxed">
        {content.text}
      </p>
    )}
  </div>
);

export const renderOptionContent = (option: any) => (
  <div className="flex items-center gap-3 w-full text-sm sm:text-[15px]">
    {option.imageUrl && (
      <img 
        src={option.imageUrl} 
        alt="Option" 
        className="w-12 h-12 rounded object-cover border border-slate-200" 
        referrerPolicy="no-referrer"
      />
    )}
    {option.text && <span className="flex-1 text-left">{option.text}</span>}
    {option.isPinned && (
       <div className="text-amber-500 ml-auto shrink-0" title="Option is pinned (will not be shuffled)">
          <Pin className="w-4 h-4 fill-amber-500" />
       </div>
    )}
  </div>
);
