import React from 'react';
import { ArchiveX } from 'lucide-react';

export const EmptyState = ({ title, message, icon: Icon = ArchiveX, action }: { title: string, message: string, icon?: React.ElementType, action?: React.ReactNode }) => (
  <div className="flex flex-col items-center justify-center py-16 px-4 bg-white rounded-3xl border border-slate-100 shadow-sm text-center">
    <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-4">
      <Icon className="w-8 h-8" />
    </div>
    <h3 className="text-lg font-bold text-slate-800 mb-1">{title}</h3>
    <p className="text-sm text-slate-500 mb-6 max-w-sm">{message}</p>
    {action && <div>{action}</div>}
  </div>
);
