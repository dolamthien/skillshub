import React, { useState, useMemo } from 'react';
import { TestSession, UserProfile, Question, QuestionType } from '../../types';
import { Calendar, Award, CheckCircle2, XCircle, ChevronLeft, ChevronRight, X, LayoutDashboard, AlertTriangle, Info, User, CheckSquare, Trash2, Table as TableIcon, Search, Building2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import QuestionRenderer from '../QuestionRenderer';
import { ClientService } from '../../services/clientService';
import { SessionService } from '../../services/sessionService';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { useAuth } from '../../contexts/AuthContext';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardPageLayout } from '../ui/StandardPageLayout';

export interface HistoryManagerProps {
  testSessions: TestSession[];
  users: UserProfile[];
  isSystemAdmin?: boolean;
  showConfirm?: (title: string, message: string, onConfirm: () => void) => void;
  onRefresh?: () => Promise<void>;
}

export const HistoryManager: React.FC<HistoryManagerProps> = ({ testSessions, users, isSystemAdmin, showConfirm, onRefresh }) => {
  const { setPageTitle } = useAuth();
  const [viewMode, setViewMode] = useState<'card' | 'list' | 'table'>('card');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  React.useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setViewMode('card');
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize(); // trigger once immediately
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const [selectedSession, setSelectedSession] = useState<TestSession | null>(null);
  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [canReview, setCanReview] = useState(true);
  const [canSeeExplanation, setCanSeeExplanation] = useState(true);

  // Filter/Search states
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [clientNames, setClientNames] = useState<Record<string, string>>({});

  React.useEffect(() => {
    if (isSystemAdmin) {
      const fetchClients = async () => {
        try {
          const names = await ClientService.fetchClientNames();
          setClientNames(names);
        } catch (e) {
          console.error('Failed to fetch clients', e);
        }
      };
      fetchClients();
    }
  }, [isSystemAdmin]);

  // Table support states
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  const filteredItems = useMemo(() => {
    return testSessions.filter(session => {
      const searchStr = search.toLowerCase().trim();
      const userName = (session.guestName || session.guestEmail || users.find(u => u.uid === session.userId)?.email || '').toLowerCase();
      
      const matchesSearch = !searchStr || 
        (session.testTitle || '').toLowerCase().includes(searchStr) ||
        userName.includes(searchStr) ||
        ((session as any).clientId && clientNames[(session as any).clientId] ? clientNames[(session as any).clientId].toLowerCase().includes(searchStr) : false);

      const matchesClient = !clientFilter || (session as any).clientId === clientFilter;

      return matchesSearch && matchesClient;
    }).sort((a, b) => {
       const dateA = a.completedAt?.toDate?.()?.getTime() || 0;
       const dateB = b.completedAt?.toDate?.()?.getTime() || 0;
       return dateB - dateA; // Sort descending by date
    });
  }, [testSessions, search, clientFilter, users, clientNames]);

  React.useEffect(() => {
    setPageTitle(`Reports (${filteredItems.length})`);
  }, [filteredItems.length, setPageTitle]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [search, clientFilter, testSessions.length]);

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(start, start + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedItems.map(i => i.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleBulkDelete = () => {
    if (selectedIds.size > 500) {
      alert('Max limit for bulk delete is 500 items.');
      return;
    }
    if (!showConfirm || !onRefresh) return;
    
    showConfirm('Delete History', `Are you sure you want to delete ${selectedIds.size} session(s)? This cannot be undone.`, async () => {
      try {
        await SessionService.bulkDeleteSessions(Array.from(selectedIds));
        setSelectedIds(new Set());
        await onRefresh();
      } catch (err) {
        console.error('Failed to bulk delete sessions', err);
        alert('Failed to delete history. Please try again.');
      }
    });
  };

  const loadSessionDetails = async (session: TestSession) => {
    setSelectedSession(session);
    setLoadingDetails(true);
    try {
      const { questions, testDoc } = await SessionService.fetchSessionDetails(session);
      if (testDoc) {
        setCanReview(true);
        setCanSeeExplanation(true);
        setSessionQuestions(questions);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const getUserDisplayName = (session: TestSession) => {
    if (session.guestName) return `${session.guestName} (Guest)`;
    if (session.guestEmail) return `${session.guestEmail} (Guest)`;
    const user = users.find(u => u.uid === session.userId);
    if (user) {
      return user.email || 'Unknown User';
    }
    return 'Unknown User';
  };

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          extraActions={
            <h2 className="hidden sm:flex flex-1 text-xl font-bold text-slate-800 items-center gap-2 truncate">
              <Calendar className="w-5 h-5 text-blue-600 shrink-0" />
              <span>SkillHub History</span>
              <span className="text-sm font-medium text-slate-500 ml-1">({filteredItems.length})</span>
            </h2>
          }
        />
      }
      bulkActionsSlot={
        isSystemAdmin ? (
          <AnimatePresence>
            <StandardBulkBar 
              selectedCount={selectedIds.size}
              onClear={() => setSelectedIds(new Set())}
              onDelete={handleBulkDelete}
            />
          </AnimatePresence>
        ) : undefined
      }
      filterSlot={
        <StandardFilterBar 
          search={search}
          onSearchChange={setSearch}
          placeholder="Search history..."
        >
          {isSystemAdmin && (
            <div className="flex items-center gap-2 relative z-[40]">
              <div className="hidden sm:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                 <Building2 className="w-4 h-4" />
                 <span>Client:</span>
              </div>
              <select 
                value={clientFilter || "all"} 
                onChange={(e) => setClientFilter(e.target.value === "all" ? "" : e.target.value)}
                className="h-[42px] px-4 text-sm bg-white border border-slate-200 text-slate-700 rounded-xl font-bold outline-none cursor-pointer hover:border-slate-300 w-32 sm:w-48"
              >
                <option value="all">All Clients</option>
                {Object.entries(clientNames).map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            </div>
          )}
        </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination 
          currentPage={currentPage}
          totalPages={Math.ceil(testSessions.length / itemsPerPage)}
          totalItems={testSessions.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
        />
      }
    >

      {viewMode === 'card' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {paginatedItems.length === 0 ? (
            <div className="md:col-span-3 bg-white rounded-2xl p-12 text-center border border-slate-100 italic text-slate-400 tracking-wider text-sm">
              No test history found.
            </div>
          ) : (
            paginatedItems.map((session, idx) => (
              <motion.div
                initial={{ opacity: 0, x: -20, y: 20 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                key={session.id}
                onClick={() => loadSessionDetails(session)}
                className="bg-white rounded-2xl shadow-sm border border-slate-100 hover:shadow-md hover:border-blue-200 transition-all cursor-pointer group flex flex-col p-6 min-w-0"
              >
                <div className="flex items-start gap-4">
                  <div className="rounded-xl flex items-center justify-center shrink-0 p-3 bg-slate-50 border border-slate-100 shadow-sm mb-2 w-fit">
                    <Award className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors uppercase tracking-tight text-base truncate" title={session.testTitle}>
                        {session.testTitle}
                      </h3>
                      {isSystemAdmin && (
                        <div className="shrink-0 flex items-center justify-center h-6 px-1.5 rounded bg-slate-100 border border-slate-200">
                          {(session as any).clientId ? (
                            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-tighter truncate max-w-[80px]" title={clientNames[(session as any).clientId]}>{clientNames[(session as any).clientId] || 'Client'}</span>
                          ) : (
                            <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest">Sys</span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5 text-xs text-slate-500 mt-1">
                      <span className="flex items-center gap-1.5 font-medium truncate max-w-full" title={getUserDisplayName(session)}>
                        <User className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{getUserDisplayName(session)}</span>
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="flex items-center gap-1.5 text-slate-400 shrink-0">
                          <Calendar className="w-3.5 h-3.5 shrink-0" /> {session.completedAt?.toDate().toLocaleDateString() || 'N/A'}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-400 shrink-0">{session.totalQuestions} Qs</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-8 mt-4 pt-4 border-t border-slate-50">
                  <div className="text-right">
                    <p className="font-black text-slate-900 leading-none text-xl">
                      {session.score}<span className="text-sm font-bold text-slate-400">/{session.totalQuestions}</span>
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">Score</p>
                  </div>
                  <div className="p-2 rounded-full bg-slate-50 text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm group-hover:shadow-blue-500/20">
                    <ChevronRight className="w-5 h-5"/>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {viewMode === 'list' && (
        <div className="space-y-3">
          {paginatedItems.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-slate-100 italic text-slate-400 tracking-wider text-sm">
              No test history found.
            </div>
          ) : (
            paginatedItems.map((session, idx) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                key={session.id}
                onClick={() => loadSessionDetails(session)}
                className={`bg-white rounded-xl border ${selectedIds.has(session.id) ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'} p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-blue-300 transition-colors shadow-sm cursor-pointer`}
              >
                {isSystemAdmin && (
                  <div className="shrink-0 pt-1 sm:pt-0" onClick={e => e.stopPropagation()}>
                    <input 
                      type="checkbox" 
                      className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
                      checked={selectedIds.has(session.id)}
                      onChange={() => toggleSelect(session.id)}
                    />
                  </div>
                )}
                
                <div className="flex-1 min-w-0 pr-4 sm:border-r border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <div className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors uppercase tracking-tight truncate max-w-[250px]" title={session.testTitle}>
                    {session.testTitle}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-[150px]" title={getUserDisplayName(session)}>{getUserDisplayName(session)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 shrink-0">
                  {isSystemAdmin && (
                    <div className="shrink-0 w-28 text-center">
                      {(session as any).clientId ? (
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-lg border border-blue-100 truncate mx-auto w-fit max-w-full" title={clientNames[(session as any).clientId]}>
                          <Building2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{clientNames[(session as any).clientId] || 'Client'}</span>
                        </div>
                      ) : (
                        <span className="flex items-center justify-center text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg border border-indigo-100/50 mx-auto w-fit w-fit">System</span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 text-xs text-slate-400 shrink-0 w-28 justify-center">
                    <Calendar className="w-3.5 h-3.5 shrink-0" /> {session.completedAt?.toDate().toLocaleDateString() || 'N/A'}
                  </div>

                  <div className="shrink-0 w-24 text-center">
                    <span className="font-black text-slate-900 text-lg">
                      {session.score}<span className="text-sm font-bold text-slate-400">/{session.totalQuestions}</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end shrink-0 w-8">
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600 transition-colors" />
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {viewMode === 'table' && (
        <div className="bg-white border text-left border-slate-200 rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full min-w-[800px] text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                {isSystemAdmin && (
                  <th className="px-4 py-4 w-12 text-center">
                    <input
                      type="checkbox"
                      className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                      checked={selectedIds.size > 0 && selectedIds.size === paginatedItems.length}
                      onChange={toggleSelectAll}
                    />
                  </th>
                )}
                <th className="px-4 py-4">Test Title</th>
                <th className="px-4 py-4 w-48 sm:w-56">User</th>
                {isSystemAdmin && (
                  <th className="px-4 py-4 w-28 lg:w-32">Client</th>
                )}
                <th className="px-4 py-4 w-28">Date</th>
                <th className="px-4 py-4 w-24 text-center">Questions</th>
                <th className="px-4 py-4 w-24 text-center">Score</th>
                <th className="px-4 py-4 w-16 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {paginatedItems.map((session) => (
                <tr key={session.id} className="hover:bg-blue-50/50 transition-colors cursor-pointer group" onClick={() => loadSessionDetails(session)}>
                  {isSystemAdmin && (
                    <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                        checked={selectedIds.has(session.id)}
                        onChange={() => toggleSelect(session.id)}
                      />
                    </td>
                  )}
                  <td className="px-4 py-3 text-slate-900 group-hover:text-blue-600 transition-colors uppercase tracking-tight max-w-[150px] sm:max-w-[250px] truncate" title={session.testTitle || ''}>
                    {session.testTitle}
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-[120px] sm:max-w-[180px] truncate" title={getUserDisplayName(session)}>
                    {getUserDisplayName(session)}
                  </td>
                  {isSystemAdmin && (
                    <td className="px-4 py-3">
                      {(session as any).clientId ? (
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-lg border border-blue-100 w-fit truncate max-w-[120px]" title={clientNames[(session as any).clientId]}>
                          <Building2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{clientNames[(session as any).clientId] || 'Client'}</span>
                        </div>
                      ) : (
                        <span className="flex items-center w-fit text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg border border-indigo-100/50">System</span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3 text-slate-500">
                    {session.completedAt?.toDate().toLocaleDateString() || 'N/A'}
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-center">
                    {session.totalQuestions}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="font-black text-slate-900 text-lg">
                      {session.score}<span className="text-sm font-bold text-slate-400">/{session.totalQuestions}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button className="text-slate-400 hover:text-blue-600 bg-white p-1.5 rounded-lg border border-slate-200 shadow-sm transition-all inline-flex items-center justify-center">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {paginatedItems.length === 0 && (
                <tr>
                  <td colSpan={isSystemAdmin ? 8 : 6} className="text-center py-12 italic text-slate-400">
                    No test history found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </StandardPageLayout>

      <AnimatePresence>
        {selectedSession && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedSession(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10 shadow-sm">
                <div className="min-w-0 pr-4">
                  <h3 className="text-xl font-bold truncate" title={selectedSession.testTitle}>{selectedSession.testTitle}</h3>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <p className="text-sm font-medium text-blue-600 truncate max-w-full" title={getUserDisplayName(selectedSession)}>{getUserDisplayName(selectedSession)}</p>
                    <span className="text-slate-300">•</span>
                    <p className="text-sm text-slate-500">{selectedSession.completedAt?.toDate()?.toLocaleString()}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedSession(null)} className="p-2 shrink-0 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"><X className="w-5 h-5"/></button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8 bg-slate-50/50">
                {loadingDetails ? (
                  <div className="flex justify-center p-12">
                     <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600"></div>
                  </div>
                ) : !canReview ? (
                  <div className="text-center p-12 text-slate-500">
                    <AlertTriangle className="w-12 h-12 text-slate-300 mx-auto mb-4"/>
                    <p>Details for this test are not available.</p>
                  </div>
                ) : (
                  sessionQuestions.map((q, idx) => (
                    <div key={q.id} className="relative bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
                      <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-slate-50 pb-3">
                        <span className="w-6 h-6 flex items-center justify-center bg-slate-900 text-white rounded-full text-xs font-bold shrink-0">{idx + 1}</span>
                        <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">{q.type.replace('_', ' ')}</span>
                      </div>
                      <QuestionRenderer
                        question={q}
                        selectedAnswer={selectedSession.answers[q.id]}
                        onAnswerChange={() => {}}
                        disabled={true}
                        showFeedback={true}
                      />
                      {canSeeExplanation && q.explanation && (
                         <div className="mt-4 bg-blue-50/80 border border-blue-100 p-4 rounded-xl">
                            <div className="flex items-center gap-2 text-blue-800 font-bold mb-2 text-sm">
                               <Info className="w-4 h-4" /> Explanation
                            </div>
                            <div className="text-slate-700 text-sm pl-6">{q.explanation}</div>
                         </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="p-6 bg-slate-50 border-t border-slate-200 sticky bottom-0 flex flex-wrap justify-between items-center shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] gap-4">
                 <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-[200px]">
                   <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
                      <CheckCircle2 className="w-5 h-5 text-green-500"/>
                      <span className="text-sm font-bold text-slate-700">{selectedSession.score} Correct</span>
                   </div>
                   <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
                      <XCircle className="w-5 h-5 text-red-500"/>
                      <span className="text-sm font-bold text-slate-700">{selectedSession.totalQuestions - selectedSession.score} Incorrect</span>
                   </div>
                 </div>
                 <div className="text-2xl font-black text-blue-600 tracking-tight text-right shrink-0">
                    {((selectedSession.score / selectedSession.totalQuestions) * 100).toFixed(0)}%
                 </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

