import React from 'react';

export const SkeletonRow = ({ columns = 5 }: { columns?: number }) => (
  <tr className="animate-pulse">
    {Array.from({ length: columns }).map((_, i) => (
      <td key={i} className="px-4 py-4">
        <div className={`h-4 bg-slate-200 rounded-md ${i === 0 ? 'w-8' : i === columns - 1 ? 'w-16 ml-auto' : 'w-full max-w-[200px]'}`} />
      </td>
    ))}
  </tr>
);

export const SkeletonCard = () => (
  <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm animate-pulse space-y-4">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 bg-slate-200 rounded-xl shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-4 bg-slate-200 rounded-md w-3/4" />
        <div className="h-3 bg-slate-200 rounded-md w-1/2" />
      </div>
    </div>
    <div className="space-y-2 pt-2 border-t border-slate-50">
      <div className="h-3 bg-slate-200 rounded-md w-full" />
      <div className="h-3 bg-slate-200 rounded-md w-5/6" />
    </div>
  </div>
);

export const TableSkeleton = ({ rows = 5, columns = 5 }: { rows?: number, columns?: number }) => (
  <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
    <table className="w-full text-left">
      <thead className="bg-slate-50 border-b border-slate-100">
        <tr>
          {Array.from({ length: columns }).map((_, i) => (
            <th key={i} className="px-4 py-3">
              <div className="h-3 bg-slate-200 rounded-md w-16" />
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-50">
        {Array.from({ length: rows }).map((_, i) => (
          <SkeletonRow key={i} columns={columns} />
        ))}
      </tbody>
    </table>
  </div>
);

export const GridSkeleton = ({ count = 6 }: { count?: number }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </div>
);
