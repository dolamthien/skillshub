import toast from 'react-hot-toast';
import { EmptyState } from '../ui/EmptyState';
import React, { useState, useMemo, useEffect } from 'react';
import { ClientService } from '../../services/clientService';
import { TestService } from '../../services/testService';
import { Test, QuestionSkill } from '../../types';
import { FileText, Clock, Users, Edit2, Trash2, LayoutDashboard, Menu, Table as TableIcon, Plus, ArrowUp, ArrowDown, Search, CheckCircle, ChevronLeft, ChevronRight, Building2, Filter, Play } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { handleFirestoreError, OperationType } from '../../lib/error-handler';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardPageLayout } from '../ui/StandardPageLayout';
import { SearchableSelect } from '../ui/SearchableSelect';
import { useTranslation } from 'react-i18next';

interface TestsManagerProps {
  tests: Test[];
  skills: QuestionSkill[];
  categories: any[];
  testSessionCounts: Record<string, number>;
  viewMode: 'card' | 'list' | 'table';
  setViewMode: (mode: 'card' | 'list' | 'table') => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  onEditTest: (test: Test | null) => void;
  fetchData: () => void;
}

export const TestsManager: React.FC<TestsManagerProps> = ({
  tests,
  skills,
  categories,
  testSessionCounts,
  viewMode,
  setViewMode,
  showConfirm,
  onEditTest,
  fetchData
}) => {
  const { activeClientId, setPageTitle } = useAuth();
  const { t } = useTranslation();
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkClientId, setBulkClientId] = useState<string>('');
  const [bulkCategoryId, setBulkCategoryId] = useState<string>('');
  const [bulkStatusUpdate, setBulkStatusUpdate] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  const [clientNames, setClientNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!activeClientId) {
      const fetchClients = async () => {
        try {
          const names = await ClientService.fetchClientNames();
          setClientNames(names);
        } catch (err) {
          console.error(err);
        }
      };
      fetchClients();
    }
  }, [activeClientId]);

  const [isBulkActionsOpen, setIsBulkActionsOpen] = useState(false);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const SortIcon = ({ columnKey }: { columnKey: string }) => {
    if (sortConfig?.key !== columnKey) return <ArrowUp className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />;
    return sortConfig.direction === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-500" /> : <ArrowDown className="w-3 h-3 text-blue-500" />;
  };

  const Th = ({ children, columnKey, className = "", alignRight = false, alignCenter = false }: { children?: React.ReactNode, columnKey?: string, className?: string, alignRight?: boolean, alignCenter?: boolean }) => {
    const hasPadding = className.includes('p-') || className.includes('px-') || className.includes('py-');
    return (
      <th 
        className={`${hasPadding ? className : `py-3 px-4 ${className}`} ${alignRight ? 'text-right' : alignCenter ? 'text-center' : 'text-left'}`}
        onClick={columnKey ? () => handleSort(columnKey) : undefined}
      >
        <div className={`flex items-center gap-2 ${columnKey ? 'cursor-pointer group hover:text-blue-600 transition-colors inline-flex' : ''} ${alignRight ? 'justify-end' : alignCenter ? 'justify-center' : 'justify-start'}`}>
          {children}
          {columnKey && <SortIcon columnKey={columnKey} />}
        </div>
      </th>
    );
  };

  const filteredTests = useMemo(() => {
    return tests.filter(t => {
      const matchesSearch = t.title.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesClient = !clientFilter || (clientFilter === 'all' ? true : (clientFilter === 'system' ? !t.clientId : t.clientId === clientFilter));
      return matchesSearch && matchesClient;
    });
  }, [tests, searchTerm, clientFilter]);

  useEffect(() => {
    setPageTitle(`${t('test.tests')} (${filteredTests.length})`);
  }, [filteredTests.length, setPageTitle, t]);

  const sortedTests = useMemo(() => {
    return [...filteredTests].sort((a, b) => {
      if (!sortConfig) return 0;
      const { key, direction } = sortConfig;
      const dir = direction === 'asc' ? 1 : -1;
      if (key === 'title') return a.title.localeCompare(b.title) * dir;
      if (key === 'client') {
        const valA = a.clientId ? (clientNames[a.clientId] || 'Client') : 'System';
        const valB = b.clientId ? (clientNames[b.clientId] || 'Client') : 'System';
        return valA.localeCompare(valB) * dir;
      }
      if (key === 'questions') return (a.questionIds.length - b.questionIds.length) * dir;
      if (key === 'duration') return (a.durationMinutes - b.durationMinutes) * dir;
      if (key === 'attempts') return ((testSessionCounts[a.id] || 0) - (testSessionCounts[b.id] || 0)) * dir;
      if (key === 'createdAt') {
        const getT = (ts: any) => ts?.toMillis?.() || 0;
        return (getT(a.createdAt) - getT(b.createdAt)) * dir;
      }
      return 0;
    });
  }, [filteredTests, sortConfig, testSessionCounts]);

  const paginatedTests = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedTests.slice(start, start + itemsPerPage);
  }, [sortedTests, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(sortedTests.length / itemsPerPage);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, tests.length]);

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'Max limit 500 items per action.'));
      return;
    }
    showConfirm('Delete Selected Tests', `Are you sure you want to delete ${selectedIds.size} tests?`, async () => {
      try {
        await TestService.bulkDeleteTests(Array.from(selectedIds));
        setSelectedIds(new Set());
        fetchData();
      } catch (err) {
        console.error(err);
        toast.error('Failed to delete some tests.');
      }
    });
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'Max limit 500 items per action.'));
      return;
    }

    if (!bulkClientId && !bulkCategoryId && !bulkStatusUpdate) {
      toast.error(t('common.reqUpdateAction', 'Please select a Client, Category or Status to update!'));
      return;
    }

    try {
      const updateData: any = {};
      if (bulkClientId) {
        updateData.clientId = bulkClientId === 'system' ? null : bulkClientId;
      }
      if (bulkCategoryId) {
        updateData.categoryId = bulkCategoryId === 'clear' ? null : bulkCategoryId;
      }
      if (bulkStatusUpdate) {
        updateData.status = bulkStatusUpdate;
      }

      await TestService.bulkUpdateTests(Array.from(selectedIds), updateData);
      toast.success(t('test.bulkUpdateSuccess', 'Successfully updated {{count}} tests.', { count: selectedIds.size }));
      setSelectedIds(new Set());
      setBulkClientId('');
      setBulkCategoryId('');
      setBulkStatusUpdate('');
      fetchData();
      setIsBulkActionsOpen(false);
    } catch (err) {
      console.error(err);
      toast.error(t('common.bulkUpdateFail', 'Bulk update failed.'));
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedTests.length && paginatedTests.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedTests.map(t => t.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          onNewItem={() => onEditTest(null)}
          newItemLabel={t('test.newTest')}
          extraActions={
            <h2 className="hidden sm:flex text-xl font-bold text-slate-800 items-center gap-2 truncate">
              <FileText className="w-5 h-5 text-blue-600 shrink-0" />
              <span>{t('test.testList')}</span>
              <span className="text-sm font-medium text-slate-500 ml-1">({sortedTests.length})</span>
            </h2>
          }
        />
      }
      bulkActionsSlot={
        <AnimatePresence>
          <StandardBulkBar 
            selectedCount={selectedIds.size}
            onClear={() => {
              setSelectedIds(new Set());
              setBulkClientId('');
              setBulkCategoryId('');
              setBulkStatusUpdate('');
            }}
            onDelete={handleBulkDelete}
            onUpdate={handleBulkUpdate}
            updateLabel="Update Selected"
            isActionsOpen={isBulkActionsOpen}
            setIsActionsOpen={setIsBulkActionsOpen}
            bulkUpdateSlot={
              <div className="grid grid-cols-2 lg:flex lg:flex-row gap-2 w-full lg:max-w-3xl">
                {!activeClientId && (
                  <SearchableSelect 
                    className="w-full lg:flex-1"
                    value={bulkClientId}
                    onChange={setBulkClientId}
                    placeholder="New Client..."
                    options={[
                      { id: 'system', label: 'System' },
                      ...Object.entries(clientNames).map(([id, name]) => ({ id, label: name }))
                    ]}
                  />
                )}
                <SearchableSelect 
                  className="w-full lg:flex-1"
                  value={bulkCategoryId}
                  onChange={setBulkCategoryId}
                  placeholder={`${t('common.update', 'Update')} ${t('nav.categories', 'Category')}...`}
                  options={[
                    { id: 'clear', label: t('common.uncategorized', 'Uncategorized') },
                    ...categories.map(c => ({ id: c.id, label: c.name }))
                  ]}
                />
                <SearchableSelect 
                  className="w-full lg:flex-1"
                  value={bulkStatusUpdate}
                  onChange={setBulkStatusUpdate}
                  placeholder={`${t('common.update', 'Update')} ${t('test.status', 'Status')}...`}
                  options={[
                    { id: 'published', label: t('question.published', 'Published') },
                    { id: 'draft', label: t('question.draft', 'Draft') }
                  ]}
                />
              </div>
            }
          />
        </AnimatePresence>
      }
      filterSlot={
        <StandardFilterBar 
          search={searchTerm}
          onSearchChange={setSearchTerm}
          placeholder={t('test.searchTests')}
        >
          {!activeClientId && (
            <div className="flex items-center gap-2 relative z-[40]">
              <div className="hidden sm:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                <Filter className="w-4 h-4" />
                <span>{t('category.client', 'Client')}:</span>
              </div>
              <SearchableSelect 
                className="w-32 sm:w-48"
                value={clientFilter} 
                onChange={setClientFilter}
                placeholder={t('category.client', 'Client')}
                options={[
                  { id: '', label: 'All', isDefault: true },
                  { id: 'system', label: 'System' },
                  ...Object.entries(clientNames).map(([id, name]) => ({ id, label: name }))
                ]}
              />
            </div>
          )}
        </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination 
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={sortedTests.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
        />
      }
    >

      {viewMode === 'table' ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 w-[40px]">
                    <div className="flex items-center justify-center">
                      <input type="checkbox" checked={selectedIds.size === paginatedTests.length && paginatedTests.length > 0} onChange={toggleSelectAll} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                    </div>
                  </th>
                  <Th columnKey="title" className="w-auto min-w-[200px]">{t('common.name')}</Th>
                  {!activeClientId && <Th columnKey="client" className="w-[120px]">{t('category.client')}</Th>}
                  <Th className="w-[140px]">{t('category.categories')}</Th>
                  <Th columnKey="questions" className="w-[100px]">{t('test.questions')}</Th>
                  <Th columnKey="duration" className="w-[100px]">{t('test.timeLimit')}</Th>
                  <Th columnKey="attempts" className="w-[100px]">{t('test.sessions')}</Th>
                  <Th className="w-[100px]">{t('test.status')}</Th>
                  <Th columnKey="createdAt" className="w-[130px] px-2 whitespace-nowrap">{t('common.createdAt')}</Th>
                  <Th alignRight className="w-[100px]">{t('common.actions')}</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedTests.map(test => {
                  const isSelected = selectedIds.has(test.id);
                  return (
                    <tr key={test.id} className={`hover:bg-slate-50 transition-colors ${isSelected ? 'bg-yellow-50' : ''}`}>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center">
                          <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(test.id)} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">{test.title}</td>
                      {!activeClientId && (
                        <td className="py-3 px-4">
                          {test.clientId ? (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 max-w-fit truncate">
                              <Building2 className="w-2.5 h-2.5" />
                              {clientNames[test.clientId] || 'Loading...'}
                            </div>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">System</span>
                          )}
                        </td>
                      )}
                      <td className="py-3 px-4">
                        {test.categoryId ? (
                          <span className="text-[10px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-bold">
                            {categories.find(c => c.id === test.categoryId)?.name || test.categoryId}
                          </span>
                        ) : '-'}
                      </td>
                      <td className="py-3 px-4">{test.questionIds.length}</td>
                      <td className="py-3 px-4">{test.durationMinutes} {t('userDashboard.min', 'min')}</td>
                      <td className="py-3 px-4">{testSessionCounts[test.id] || 0}</td>
                      <td className="py-3 px-4">
                        {test.status === 'published' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-100">
                            <CheckCircle className="w-3 h-3" /> {t('question.published', 'Published')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-100">
                            <Clock className="w-3 h-3" /> {t('question.draft', 'Draft')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">{test.createdAt?.toDate ? test.createdAt.toDate().toLocaleDateString('vi-VN') : 'N/A'}</td>
                      <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => onEditTest(test)} className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors"><Edit2 className="w-4 h-4" /></button>
                            <button onClick={() => showConfirm('Delete Test', 'Delete test?', async () => { await TestService.deleteTest(test.id); fetchData(); })} className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          </div>
                      </td>
                    </tr>
                  )
                })}
                {paginatedTests.length === 0 && (
                  <tr>
                    <td colSpan={activeClientId ? 8 : 9} className="py-8">
                       <EmptyState 
                         title={t('test.noTestsFound')} 
                         message={t('test.noTestsMsg')} 
                       />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      <div className={viewMode === 'card' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" : "space-y-3"}>
        {paginatedTests.map(test => {
           const isSelected = selectedIds.has(test.id);
           return (
            <div key={test.id} onClick={() => toggleSelect(test.id)} className={`bg-white rounded-2xl border transition-all cursor-pointer group hover:shadow-md ${isSelected ? 'border-blue-500 bg-blue-50/30' : 'border-slate-100 shadow-sm'} ${viewMode === 'list' ? 'flex flex-col sm:flex-row sm:items-center py-4 px-5 gap-4' : ''}`}>
              <div className={viewMode === 'card' ? "p-3" : "flex-1 min-w-0"}>
                 <div className="flex items-start gap-4">
                  {viewMode === 'card' ? (
                     <div className="flex-1 min-w-0">
                       <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          {!activeClientId && (
                            test.clientId ? (
                              <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded-lg border border-blue-100 uppercase tracking-tighter">
                                <Building2 className="w-3 h-3" />
                                {clientNames[test.clientId] || 'Client'}
                              </div>
                            ) : (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-100/50 px-2 py-1 rounded-lg border border-indigo-200">System</span>
                            )
                          )}
                        </div>
                      </div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h3 className="text-lg font-black text-slate-900 line-clamp-2 group-hover:text-blue-600 transition-colors flex-1">{test.title}</h3>
                        <div className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 mt-1 ${isSelected ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-300'}`}>
                          {isSelected && <CheckCircle className="w-3.5 h-3.5" />}
                        </div>
                      </div>
                      <div className="flex items-center justify-between mb-3 gap-2">
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider shrink-0">{test.questionIds.length} {t('test.questions', 'Questions')}</span>
                        <div className="flex items-center gap-2">
                          {test.status === 'published' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-100">
                              <CheckCircle className="w-3 h-3" /> {t('question.published', 'Published')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-100">
                              <Clock className="w-3 h-3" /> {t('question.draft', 'Draft')}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 mb-2">
                        <span className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100"><Clock className="w-3 h-3" /> {test.durationMinutes} {t('userDashboard.min', 'min')}</span>
                        <span className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100"><Play className="w-3 h-3 fill-current" /> {testSessionCounts[test.id] || 0}</span>
                        {test.categoryId && (
                          <span className="ml-auto px-2 py-1 rounded-lg bg-indigo-50 text-indigo-600 truncate border border-indigo-100">
                            {categories.find(c => c.id === test.categoryId)?.name || test.categoryId}
                          </span>
                        )}
                      </div>
                     </div>
                  ) : (
                    <>
                      <div className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 mt-2 ${isSelected ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-300'}`}>
                        {isSelected && <CheckCircle className="w-3.5 h-3.5" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-lg font-bold text-slate-900 truncate">{test.title}</h3>
                          {test.status === 'published' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-100 shrink-0">
                              <CheckCircle className="w-3 h-3" /> {t('question.published', 'Published')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-100 shrink-0">
                              <Clock className="w-3 h-3" /> {t('question.draft', 'Draft')}
                            </span>
                          )}
                          {!activeClientId && (
                            test.clientId ? (
                              <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 uppercase tracking-tighter shrink-0">
                                <Building2 className="w-2.5 h-2.5" />
                                {clientNames[test.clientId] || 'Client'}
                              </div>
                            ) : (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 shrink-0">System</span>
                            )
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium">
                            <span className="text-blue-600 border-b border-blue-100 pb-0.5">{test.questionIds.length} {t('test.questions', 'Questions')}</span>
                            <span className="flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-full"><Clock className="w-3.5 h-3.5"/> {test.durationMinutes} {t('userDashboard.min', 'min')}</span>
                            <span className="flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-full"><Users className="w-3.5 h-3.5"/> {testSessionCounts[test.id] || 0} {t('test.sessions', 'attempts')}</span>
                            {test.categoryId && (
                              <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 font-bold truncate max-w-[150px]">
                                {categories.find(c => c.id === test.categoryId)?.name || test.categoryId}
                              </span>
                            )}
                        </div>
                      </div>
                    </>
                  )}
                 </div>
              </div>
              <div className={viewMode === 'card' ? "px-3 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between" : "flex items-center justify-between sm:justify-end gap-6 sm:w-64 shrink-0"}>
                  <div className={`${viewMode === 'list' ? 'text-right hidden sm:block' : ''}`}>
                    <span className="block text-[10px] text-slate-400 font-mono mb-0.5 uppercase">{test.createdAt?.toDate ? test.createdAt.toDate().toLocaleDateString('vi-VN') : 'N/A'}</span>
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-tighter">{t('common.createdBy', 'Created By')} Admin</span>
                  </div>
                  <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                    <button onClick={() => onEditTest(test)} className="p-2 text-slate-400 hover:text-blue-600 bg-white hover:bg-blue-50 border border-slate-200 rounded-xl transition-all shadow-sm"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => { showConfirm('Delete Test', 'Delete test?', async () => { await TestService.deleteTest(test.id); fetchData(); }); }} className="p-2 text-slate-400 hover:text-red-600 bg-white hover:bg-red-50 border border-slate-200 rounded-xl transition-all shadow-sm"><Trash2 className="w-4 h-4" /></button>
                  </div>
              </div>
            </div>
           )
        })}
        {paginatedTests.length === 0 && (
           <div className="col-span-full">
             <EmptyState 
               title={t('test.noTestsFound')} 
               message={t('test.noTestsMsg')} 
             />
           </div>
        )}
      </div>
      )}
    </StandardPageLayout>
    </>
  );
};
