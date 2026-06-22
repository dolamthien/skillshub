import toast from 'react-hot-toast';
import { EmptyState } from '../ui/EmptyState';
import React, { useState, useEffect, useMemo } from 'react';
import { Question, QuestionType, QuestionCategory, QuestionLevel, QuestionTag, QuestionSkill } from '../../types';
import { ListTodo, Filter, Columns, LayoutDashboard, Menu, Table as TableIcon, Wand2, Plus, ChevronDown, ChevronLeft, ChevronRight, CheckCircle, Trash2, Search, SquareCheck, ToggleLeft, Type, Folder, Tag, Edit2, ArrowUp, ArrowDown, ListOrdered, Building2, Copy } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { SearchableSelect } from '../ui/SearchableSelect';
import { buildHierarchicalList } from '../../lib/utils';
import { handleFirestoreError, OperationType } from '../../lib/error-handler';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { QuestionFormModal } from './QuestionFormModal';
import { QuestionService } from '../../services/questionService';
import { ClientService } from '../../services/clientService';
import { useTranslation } from 'react-i18next';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardToolbarExtra } from '../ui/StandardToolbarExtra';
import { StandardPageLayout } from '../ui/StandardPageLayout';

interface QuestionsManagerProps {
  questions: Question[];
  categories: QuestionCategory[];
  levels: QuestionLevel[];
  tags: QuestionTag[];
  skills: QuestionSkill[];
  fetchData: () => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  onSmartImport: () => void;
}

export const QuestionsManager: React.FC<QuestionsManagerProps> = ({
  questions, categories, levels, tags, skills, fetchData, showConfirm, onSmartImport
}) => {
  const { activeClientId, setPageTitle } = useAuth();
  const { t } = useTranslation();
  const [viewMode, setViewMode] = useState<'table' | 'card' | 'list'>('card');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);
  
  // Responsive view mode
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setViewMode('card');
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);

  const [clientNames, setClientNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!activeClientId) {
      const fetchClients = async () => {
        const mapping = await ClientService.fetchClientNames();
        setClientNames(mapping);
      };
      fetchClients();
    }
  }, [activeClientId]);

  useEffect(() => {
    if (isQuestionModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isQuestionModalOpen]);

  const [qBankSearch, setQBankSearch] = useState('');
  const [qBankCategoryFilter, setQBankCategoryFilter] = useState('');
  const [qBankSkillFilter, setQBankSkillFilter] = useState('');
  const [qBankLevelFilter, setQBankLevelFilter] = useState('');
  const [qBankStatusFilter, setQBankStatusFilter] = useState('');
  const [qBankClientFilter, setQBankClientFilter] = useState('');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [selectedQuestionIds, setSelectedQuestionIds] = useState<Set<string>>(new Set());
  const [bulkClientUpdate, setBulkClientUpdate] = useState('');
  const [bulkCategoryUpdate, setBulkCategoryUpdate] = useState('');
  const [bulkLevelUpdate, setBulkLevelUpdate] = useState('');
  const [bulkStatusUpdate, setBulkStatusUpdate] = useState<'published'|'draft'|''>('');
  const [bulkTagsUpdate, setBulkTagsUpdate] = useState('');
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  const [tagSuggestions, setTagSuggestions] = useState<{id: string, name: string}[]>([]);

  const [showColVisibilityMenu, setShowColVisibilityMenu] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>({
    type: true, content: true, client: !activeClientId, category: true, level: false, points: false, time: false, skills: true, status: true, createdAt: true, actions: true
  });
  const [showColFilters, setShowColFilters] = useState(false);
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'createdAt', direction: 'desc' });

  useEffect(() => {
    setVisibleCols(prev => ({
      ...prev,
      client: !activeClientId
    }));
  }, [activeClientId]);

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

  useEffect(() => {
    if (bulkTagsUpdate) {
      const parts = bulkTagsUpdate.split(',');
      const currentWord = parts[parts.length - 1].trim().toLowerCase();
      if (currentWord) {
        setTagSuggestions(tags.filter(t => t.name.toLowerCase().includes(currentWord)));
      } else {
        setTagSuggestions([]);
      }
    } else {
      setTagSuggestions([]);
    }
  }, [bulkTagsUpdate, tags]);

  const handleBulkUpdateSubmit = () => {
    if (selectedQuestionIds.size === 0) return;
    
    if (selectedQuestionIds.size > 500) {
      toast.error(t('question.maxLimit', 'Max limit 500 records per action.'));
      return;
    }
    
    if (!bulkClientUpdate && !bulkCategoryUpdate && !bulkLevelUpdate && !bulkStatusUpdate && !bulkTagsUpdate) {
      toast.error(t('question.requireUpdateAction', 'Please select at least one change to update!'));
      return;
    }

    showConfirm(t('question.bulkUpdateTitle', 'Bulk Update'), t('question.bulkUpdateConfirm', 'Are you sure you want to update {{count}} selected questions?', { count: selectedQuestionIds.size }), async () => {
      try {
        await QuestionService.bulkUpdate(Array.from(selectedQuestionIds), {
          clientId: bulkClientUpdate || undefined,
          categoryId: bulkCategoryUpdate || undefined,
          levelId: bulkLevelUpdate || undefined,
          status: bulkStatusUpdate || undefined,
          tags: bulkTagsUpdate ? bulkTagsUpdate.split(',').map(tag => tag.trim().toLowerCase()).filter(Boolean) : undefined,
        });
        fetchData();
        toast.success(t('question.bulkUpdateSuccess', 'Successfully updated {{count}} questions!', { count: selectedQuestionIds.size }));
        setBulkClientUpdate('');
        setBulkCategoryUpdate('');
        setBulkLevelUpdate('');
        setBulkStatusUpdate('');
        setBulkTagsUpdate('');
        setSelectedQuestionIds(new Set());
      } catch (err: any) {
        console.error("Bulk update error:", err);
        toast.error(t('question.bulkUpdateError', 'Bulk update error: ') + (err.message || String(err)));
      }
    });
  };

  const handleBulkDelete = () => {
    if (selectedQuestionIds.size === 0) return;
    
    if (selectedQuestionIds.size > 500) {
      toast.error(t('question.maxLimit', 'Max limit 500 records per action.'));
      return;
    }

    showConfirm(t('question.bulkDeleteTitle', 'Bulk Delete'), t('question.bulkDeleteConfirm', 'Are you sure you want to delete {{count}} selected questions? This action cannot be undone.', { count: selectedQuestionIds.size }), async () => {
      try {
        await QuestionService.bulkDelete(Array.from(selectedQuestionIds));
        fetchData();
        setSelectedQuestionIds(new Set());
      } catch (err) {
        console.error(err);
        toast.error(t('question.bulkDeleteError', 'Bulk delete error.'));
      }
    });
  };

  const handleClone = async (q: Question) => {
    try {
      const { id, createdAt, ...cloneData } = q;
      const newQuestion = {
        ...cloneData,
        content: {
          ...cloneData.content,
          text: (cloneData.content.text || '') + ` (${t('common.copy', 'Copy')})`
        },
        status: 'draft' as const,
        createdAt: new Date()
      };
      await QuestionService.saveQuestion(null, newQuestion);
      fetchData();
      toast.success(t('question.cloneSuccess', 'Question cloned successfully!'));
    } catch (err) {
      console.error(err);
      toast.error(t('question.cloneError', 'Error cloning question.'));
    }
  };

  const filteredQuestions = useMemo(() => {
    const getDescendantIds = (items: any[], rootId: string) => {
      const ids = new Set<string>([rootId]);
      let currentIds = [rootId];
      while (currentIds.length > 0) {
        const childIds = items.filter(i => i.parentId && currentIds.includes(i.parentId)).map(i => i.id);
        childIds.forEach(id => ids.add(id));
        currentIds = childIds;
      }
      return ids;
    };

    const targetCategoryIds = qBankCategoryFilter ? getDescendantIds(categories, qBankCategoryFilter) : null;
    const targetSkillIds = qBankSkillFilter ? getDescendantIds(skills, qBankSkillFilter) : null;

    return questions.filter(q => {
      const searchStr = qBankSearch.toLowerCase().trim();
      const searchTagStr = searchStr.startsWith('#') ? searchStr.slice(1) : searchStr;
      
      const matchesSearch = !searchStr ||
        (q.content?.text || '').toLowerCase().includes(searchStr) || 
        (q.options && q.options.some(o => (o.text || '').toLowerCase().includes(searchStr))) ||
        (q.tags && q.tags.some(tId => (tags.find(t => t.id === tId)?.name || tId).toLowerCase().includes(searchTagStr)));
        
      const matchesCategory = !targetCategoryIds || (q.categoryId && targetCategoryIds.has(q.categoryId));
      const matchesSkill = !targetSkillIds || (q.skills && q.skills.some(sid => targetSkillIds.has(sid)));
      
      let matchesLevel = true;
      if (qBankLevelFilter) {
        const lvlObj = levels.find(l => l.id === qBankLevelFilter || l.value === qBankLevelFilter);
        matchesLevel = q.levelId === qBankLevelFilter || 
                       (lvlObj != null && (q.levelId === lvlObj.id || (lvlObj.value && q.levelId === lvlObj.value)));
      }

      const matchesStatus = !qBankStatusFilter || q.status === qBankStatusFilter;
      const matchesClient = !qBankClientFilter || (qBankClientFilter === 'all' ? true : (qBankClientFilter === 'system' ? !q.clientId : q.clientId === qBankClientFilter));

      if (!matchesClient) return false;

      let passesColFilters = true;
      if (showColFilters) {
        if (colFilters.type && !q.type?.toLowerCase().includes(colFilters.type.toLowerCase())) passesColFilters = false;
        if (colFilters.content && !q.content.text.toLowerCase().includes(colFilters.content.toLowerCase())) passesColFilters = false;
        if (colFilters.category) {
          const cName = categories.find(c => c.id === q.categoryId)?.name || '';
          if (!cName.toLowerCase().includes(colFilters.category.toLowerCase())) passesColFilters = false;
        }
        if (colFilters.level) {
          const lName = levels.find(l => (l.value && l.value === q.levelId) || l.id === q.levelId)?.name || '';
          if (!lName.toLowerCase().includes(colFilters.level.toLowerCase())) passesColFilters = false;
        }
        if (colFilters.client) {
          const cName = q.clientId ? clientNames[q.clientId] : 'System';
          if (!cName?.toLowerCase().includes(colFilters.client.toLowerCase())) passesColFilters = false;
        }
        if (colFilters.status && !q.status?.toLowerCase().includes(colFilters.status.toLowerCase())) passesColFilters = false;
        if (colFilters.points && q.points !== Number(colFilters.points)) passesColFilters = false;
        if (colFilters.time && q.timeLimit !== Number(colFilters.time)) passesColFilters = false;
        if (colFilters.skills) {
          const qSkills = q.skills?.map(sid => skills.find(s => s.id === sid)?.name || sid).join(' ').toLowerCase() || '';
          if (!qSkills.includes(colFilters.skills.toLowerCase())) passesColFilters = false;
        }
      }

      return matchesSearch && matchesCategory && matchesSkill && matchesLevel && matchesStatus && passesColFilters;
    }).sort((a, b) => {
      if (!sortConfig) return 0;
      
      let valA: any = a[sortConfig.key as keyof Question];
      let valB: any = b[sortConfig.key as keyof Question];
      
      if (sortConfig.key === 'createdAt') {
        const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
        const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
        return sortConfig.direction === 'asc' ? tA - tB : tB - tA;
      }
      
      if (sortConfig.key === 'category') {
        valA = categories.find(c => c.id === a.categoryId)?.name || '';
        valB = categories.find(c => c.id === b.categoryId)?.name || '';
      } else if (sortConfig.key === 'client') {
        valA = a.clientId ? (clientNames[a.clientId] || 'Client') : 'System';
        valB = b.clientId ? (clientNames[b.clientId] || 'Client') : 'System';
      } else if (sortConfig.key === 'skills') {
        valA = a.skills?.map(sid => skills.find(s => s.id === sid)?.name || '').sort().join(', ') || '';
        valB = b.skills?.map(sid => skills.find(s => s.id === sid)?.name || '').sort().join(', ') || '';
      } else if (sortConfig.key === 'level') {
        const lvlA = levels.find(l => (l.value && l.value === a.levelId) || l.id === a.levelId);
        const lvlB = levels.find(l => (l.value && l.value === b.levelId) || l.id === b.levelId);
        valA = lvlA?.zOrder !== undefined ? lvlA.zOrder : 999;
        valB = lvlB?.zOrder !== undefined ? lvlB.zOrder : 999;
      } else if (sortConfig.key === 'content') {
        valA = a.content.text;
        valB = b.content.text;
      }

      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortConfig.direction === 'asc' 
          ? valA.localeCompare(valB) 
          : valB.localeCompare(valA);
      }
      
      if (valA === valB) return 0;
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      
      return sortConfig.direction === 'asc' 
        ? (valA < valB ? -1 : 1) 
        : (valA < valB ? 1 : -1);
    });
  }, [questions, qBankSearch, qBankCategoryFilter, qBankSkillFilter, qBankLevelFilter, qBankStatusFilter, qBankClientFilter, colFilters, showColFilters, tags, categories, levels, skills, sortConfig, clientNames]);

  useEffect(() => {
    setPageTitle(`${t('question.questions')} (${filteredQuestions.length})`);
  }, [filteredQuestions.length, setPageTitle, t]);

  useEffect(() => {
    setCurrentPage(1);
  }, [qBankSearch, qBankCategoryFilter, qBankSkillFilter, qBankLevelFilter, qBankStatusFilter, qBankClientFilter, colFilters, questions.length]);

  const totalPages = Math.ceil(filteredQuestions.length / itemsPerPage);
  const paginatedQuestions = filteredQuestions.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleSelectAllCurrentPage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const isChecked = e.target.checked;
    if (!isChecked) {
      const next = new Set(selectedQuestionIds);
      paginatedQuestions.forEach(q => next.delete(q.id));
      setSelectedQuestionIds(next);
    } else {
      const next = new Set(selectedQuestionIds);
      const pageIds = paginatedQuestions.map(q => q.id);
      pageIds.forEach(id => next.add(id));
      setSelectedQuestionIds(next);
    }
  };

  const deleteQuestion = (id: string) => {
    showConfirm(t('question.deleteTitle', 'Delete question'), t('question.deleteConfirm', 'Are you sure you want to delete this question?'), async () => {
      await QuestionService.delete(id);
      fetchData();
    });
  };

  const Th = ({ children, alignRight, alignCenter, className, columnKey }: any) => {
    if (columnKey && !visibleCols[columnKey]) return null;
    return (
      <th 
        className={`px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider ${alignRight ? 'text-right' : alignCenter ? 'text-center' : 'text-left'} ${columnKey ? 'cursor-pointer hover:bg-slate-100 group transition-colors select-none' : ''} ${className || ''}`}
        onClick={columnKey ? () => handleSort(columnKey) : undefined}
      >
        <div className={`flex items-center gap-1.5 ${alignRight ? 'justify-end' : alignCenter ? 'justify-center' : ''}`}>
          {children}
          {columnKey && <SortIcon columnKey={columnKey} />}
        </div>
      </th>
    );
  };


  const [isBulkActionsOpen, setIsBulkActionsOpen] = useState(false);

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          onSmartImport={onSmartImport}
          onNewItem={() => {
              setEditingQuestion(null);
              setIsQuestionModalOpen(true);
          }}
          newItemLabel={t('question.newQuestion')}
          smartImportLabel={t('question.smartImport')}
          extraActions={
            <div className="flex-1 flex items-center justify-start overflow-hidden gap-2">
              <h2 className="hidden sm:flex text-lg sm:text-xl font-bold text-slate-800 items-center gap-2 truncate">
                <ListTodo className="w-5 h-5 text-blue-600 shrink-0" />
                <span>{t('question.questions')}</span>
                <span className="text-xs sm:text-sm font-medium text-slate-500 ml-1">({filteredQuestions.length})</span>
              </h2>
              {viewMode === 'table' && (
                <StandardToolbarExtra 
                  showColFilters={showColFilters}
                  setShowColFilters={setShowColFilters}
                  visibleCols={visibleCols}
                  setVisibleCols={setVisibleCols}
                />
              )}
            </div>
          }
        />
      }
      bulkActionsSlot={
        <AnimatePresence>
          <StandardBulkBar 
            selectedCount={selectedQuestionIds.size}
            onClear={() => setSelectedQuestionIds(new Set())}
            onDelete={handleBulkDelete}
            onUpdate={() => {
              handleBulkUpdateSubmit();
              setIsBulkActionsOpen(false);
            }}
            updateLabel={t('common.updateSelected')}
            isUpdateDisabled={!bulkClientUpdate && !bulkCategoryUpdate && !bulkLevelUpdate && !bulkStatusUpdate && !bulkTagsUpdate}
            isActionsOpen={isBulkActionsOpen}
            setIsActionsOpen={setIsBulkActionsOpen}
            customActions={
              <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:flex-wrap items-center">
                <Select value={bulkClientUpdate || "all"} onValueChange={(val) => setBulkClientUpdate(val === "all" ? "" : val)}>
                  <SelectTrigger className="w-full sm:w-[120px] bg-white border-slate-200 text-sm px-3 h-11 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 hover:bg-slate-50 transition-all shadow-sm">
                    <SelectValue placeholder="Client" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Client</SelectItem>
                    <SelectItem value="system">System</SelectItem>
                    {Object.entries(clientNames).map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                  </SelectContent>
                </Select>
                
                <Select value={bulkStatusUpdate || "all"} onValueChange={(val) => setBulkStatusUpdate(val === "all" ? "" : val as any)}>
                  <SelectTrigger className="w-full sm:w-[120px] bg-white border-slate-200 text-sm px-3 h-11 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 hover:bg-slate-50 transition-all shadow-sm">
                    <SelectValue placeholder={t('question.allStatus')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('question.allStatus')}</SelectItem>
                    <SelectItem value="published">{t('question.published')}</SelectItem>
                    <SelectItem value="draft">{t('question.draft')}</SelectItem>
                  </SelectContent>
                </Select>

                <SearchableSelect 
                  className="col-span-2 sm:col-span-1 w-full sm:w-40"
                  value={bulkCategoryUpdate}
                  onChange={setBulkCategoryUpdate}
                  placeholder={t('category.categories')}
                  options={[
                    { id: '', label: 'None' },
                    ...buildHierarchicalList(categories).map(c => ({ id: c.id, label: c.name, prefix: '\u00A0'.repeat(c.depth * 4) }))
                  ]}
                />
              </div>
            }
          />
        </AnimatePresence>
      }
      filterSlot={
        <StandardFilterBar 
          search={qBankSearch}
          onSearchChange={setQBankSearch}
          placeholder={t('question.searchQuestions')}
        >
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 relative z-[45]">
           <SearchableSelect 
             className="w-full sm:w-40"
             value={qBankCategoryFilter} 
             onChange={setQBankCategoryFilter}
             placeholder={t('category.categories')}
             options={[
               { id: '', label: t('question.allCategories'), isDefault: true },
               ...buildHierarchicalList(categories).map(c => ({ id: c.id, label: c.name, prefix: '\u00A0'.repeat((c as any).depth * 4) }))
             ]}
           />
           <SearchableSelect 
             className="w-full sm:w-40"
             value={qBankSkillFilter} 
             onChange={setQBankSkillFilter}
             placeholder={t('nav.skills')}
             options={[
               { id: '', label: t('question.allSkills'), isDefault: true },
               ...buildHierarchicalList(skills).map(s => ({ id: s.id, label: s.name, prefix: '\u00A0'.repeat((s as any).depth * 4) }))
             ]}
           />
           <SearchableSelect 
             className="w-full sm:w-32"
             value={qBankLevelFilter} 
             onChange={setQBankLevelFilter}
             placeholder={t('nav.levels')}
             options={[
               { id: '', label: t('question.allLevels'), isDefault: true },
               ...levels.map(l => ({ id: l.id, label: l.name }))
             ]}
           />
           <Select value={qBankStatusFilter || "all"} onValueChange={(val) => setQBankStatusFilter(val === "all" ? "" : val)}>
             <SelectTrigger className="w-full sm:w-32 bg-white border-slate-200 text-sm px-3 h-[42px] rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 hover:bg-slate-50 transition-all text-slate-700 font-medium">
               <SelectValue placeholder={t('question.allStatus')} />
             </SelectTrigger>
             <SelectContent>
               <SelectItem value="all">{t('question.allStatus')}</SelectItem>
               <SelectItem value="published">{t('question.published')}</SelectItem>
               <SelectItem value="draft">{t('question.draft')}</SelectItem>
             </SelectContent>
           </Select>
           {!activeClientId && (
             <SearchableSelect 
               className="w-full sm:w-40"
               value={qBankClientFilter} 
               onChange={setQBankClientFilter}
               placeholder="Client"
               options={[
                 { id: '', label: 'All Clients', isDefault: true },
                 { id: 'system', label: 'System (Default)' },
                 ...Object.entries(clientNames).map(([id, name]) => ({ id, label: name }))
               ]}
             />
           )}
        </div>
      </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination 
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredQuestions.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
        />
      }
    >
      {viewMode === 'table' ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto slim-scrollbar">
            <table className="w-full text-left text-sm text-slate-600 min-w-[900px]">
              <thead className="bg-slate-50 text-slate-500 font-medium">
                <tr>
                  <Th className={`w-[32px] px-0 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`} alignCenter>
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded text-blue-600 border-slate-300"
                      checked={paginatedQuestions.length > 0 && paginatedQuestions.every(q => selectedQuestionIds.has(q.id))}
                      onChange={handleSelectAllCurrentPage}
                    />
                  </Th>
                  {visibleCols.type && <Th columnKey="type" className={`w-[70px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`} alignCenter>{t('common.type', 'Type')}</Th>}
                  {visibleCols.client && <Th columnKey="client" className={`w-[110px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('category.client', 'Client')}</Th>}
                  {visibleCols.content && <Th columnKey="content" className={`w-[35%] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('question.questionContent', 'Content')}</Th>}
                  {visibleCols.category && <Th columnKey="category" className={`w-[150px] max-w-[150px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('category.categories', 'Category')}</Th>}
                  {visibleCols.skills && <Th columnKey="skills" className={`w-[250px] max-w-[250px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('skill.skills', 'Skills')}</Th>}
                  {visibleCols.level && <Th columnKey="level" className={`w-[60px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('level.level', 'Level')}</Th>}
                  {visibleCols.points && <Th columnKey="points" className={`w-[70px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('question.points', 'Points')}</Th>}
                  {visibleCols.time && <Th columnKey="timeLimit" className={`w-[70px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('question.timeLimitSec', 'Time')}</Th>}
                  {visibleCols.status && <Th columnKey="status" className={`w-[90px] max-w-[90px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('question.status', 'Status')}</Th>}
                  {visibleCols.createdAt && <Th columnKey="createdAt" className={`w-[115px] max-w-[115px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.createdAt', 'Created At')}</Th>}
                  {visibleCols.actions && <Th alignRight className={`w-[80px] px-4 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.actions')}</Th>}
                </tr>
                {showColFilters && (
                  <tr className="bg-slate-50/50 border-b border-slate-100/50">
                    <td className="px-2 pt-1 pb-3"></td>
                    {visibleCols.type && <td className="px-2 pt-1 pb-3"><input type="text" placeholder="Filter..." value={colFilters['type'] || ''} onChange={e => setColFilters(p => ({...p, type: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>}
                    {visibleCols.client && <td className="px-2 pt-1 pb-3"><input type="text" placeholder="Filter..." value={colFilters['client'] || ''} onChange={e => setColFilters(p => ({...p, client: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>}
                    {visibleCols.content && <td className="px-4 pt-1 pb-3"><input type="text" placeholder="Filter content..." value={colFilters['content'] || ''} onChange={e => setColFilters(p => ({...p, content: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>}
                    {visibleCols.category && <td className="px-2 pt-1 pb-3"><input type="text" placeholder="Filter..." value={colFilters['category'] || ''} onChange={e => setColFilters(p => ({...p, category: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>}
                    {visibleCols.skills && <td className="px-2 pt-1 pb-3"><input type="text" placeholder="Filter skills..." value={colFilters['skills'] || ''} onChange={e => setColFilters(p => ({...p, skills: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>}
                    {visibleCols.level && <td className="px-2 pt-1 pb-3"><input type="text" placeholder="Filter..." value={colFilters['level'] || ''} onChange={e => setColFilters(p => ({...p, level: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>}
                    {visibleCols.points && <td className="px-2 pt-1 pb-3"><input type="text" placeholder="PTS" value={colFilters['points'] || ''} onChange={e => setColFilters(p => ({...p, points: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>}
                    {visibleCols.time && <td className="px-2 pt-1 pb-3"><input type="text" placeholder="sec" value={colFilters['time'] || ''} onChange={e => setColFilters(p => ({...p, time: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>}
                    {visibleCols.status && <td className="px-2 pt-1 pb-3"><input type="text" placeholder="Filter..." value={colFilters['status'] || ''} onChange={e => setColFilters(p => ({...p, status: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>}
                    {visibleCols.createdAt && <td className="px-2 pt-1 pb-3"></td>}
                    {visibleCols.actions && <td className="px-2 pt-1 pb-3"></td>}
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedQuestions.map(q => (
                   <tr key={q.id} className={`hover:bg-slate-50 transition-colors ${selectedQuestionIds.has(q.id) ? 'bg-yellow-50' : ''}`}>
                      <td className="py-3 px-0 text-center">
                        <input
                          type="checkbox"
                          className="w-4 h-4 rounded text-blue-600 border-slate-300"
                          checked={selectedQuestionIds.has(q.id)}
                          onChange={(e) => {
                            const next = new Set(selectedQuestionIds);
                            if (e.target.checked) next.add(q.id);
                            else next.delete(q.id);
                            setSelectedQuestionIds(next);
                          }}
                        />
                      </td>
                      {visibleCols.type && <td className="py-3 px-2 whitespace-nowrap">
                        <div className="flex items-center justify-center p-2 rounded-xl bg-slate-50 text-slate-500 border border-slate-100 w-9 h-9" title={q.type?.replace('_', ' ')}>
                          {q.type === QuestionType.SINGLE_CHOICE && <CheckCircle className="w-4 h-4 text-emerald-600" />}
                          {q.type === QuestionType.MULTIPLE_CHOICE && <SquareCheck className="w-4 h-4 text-violet-600" />}
                          {q.type === QuestionType.TRUE_FALSE && <ToggleLeft className="w-4 h-4 text-amber-600" />}
                          {q.type === QuestionType.FILL_BLANK && <Type className="w-4 h-4 text-blue-600" />}
                          {q.type === QuestionType.ORDERING && <ListOrdered className="w-4 h-4 text-indigo-600" />}
                          {q.type === QuestionType.MATCHING && <Columns className="w-4 h-4 text-rose-600" />}
                        </div>
                      </td>}
                      {visibleCols.client && (
                        <td className="py-3 px-2">
                          {q.clientId ? (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 max-w-fit truncate">
                              <Building2 className="w-2.5 h-2.5" />
                              {clientNames[q.clientId] || t('common.loading', 'Loading...')}
                            </div>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">{t('common.system', 'System')}</span>
                          )}
                        </td>
                      )}
                      {visibleCols.content && <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {q.content.imageUrl && <img src={q.content.imageUrl} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0" />}
                          <span className="font-medium text-slate-900 line-clamp-2 whitespace-normal">{q.content.text}</span>
                        </div>
                      </td>}
                      {visibleCols.category && <td className="py-3 px-2 w-[150px] max-w-[150px]">
                        <div className="line-clamp-2 text-xs">{categories.find(c => c.id === q.categoryId)?.name || '-'}</div>
                      </td>}
                      {visibleCols.skills && <td className="py-3 px-2 w-[250px] max-w-[250px]">
                         {q.skills && q.skills.length > 0 ? (
                           <div className="flex flex-wrap gap-1">
                             {q.skills.slice(0, 2).map(sid => (
                               <span key={sid} className="text-xs bg-orange-50 border border-orange-100 px-1 py-0.5 rounded text-orange-600 truncate max-w-full" title={skills.find(s => s.id === sid)?.name || sid}>
                                 {skills.find(s => s.id === sid)?.name || sid}
                               </span>
                             ))}
                             {q.skills.length > 2 && <span className="text-xs text-slate-300">+{q.skills.length - 2}</span>}
                           </div>
                         ) : <span className="text-xs text-slate-300">-</span>}
                      </td>}
                      {visibleCols.level && <td className="py-3 px-2 whitespace-nowrap overflow-hidden truncate">{levels.find(l => (l.value && l.value === q.levelId) || l.id === q.levelId)?.name || (q.levelId ? t(`level.${q.levelId}`, { defaultValue: q.levelId }) : '-')}</td>}
                      {visibleCols.points && <td className="py-3 px-2 text-[10px] text-slate-500 font-mono font-medium">{q.points ?? 1}</td>}
                      {visibleCols.time && <td className="py-3 px-2 text-[10px] text-slate-500 font-mono">{q.timeLimit ? `${q.timeLimit}s` : '-'}</td>}
                      {visibleCols.status && <td className="py-3 px-2 w-[90px] max-w-[90px]">
                         <div className="flex flex-col gap-1 items-start">
                           <div>
                             {q.status === 'draft' ? (
                               <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-lg bg-amber-100 text-amber-700 uppercase">{t('question.draft', 'Draft')}</span>
                             ) : (
                               <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-700 uppercase">{t('question.published', 'Published')}</span>
                             )}
                           </div>
                           <div className="text-[10px] text-slate-500 font-medium whitespace-nowrap">
                             {levels.find(l => (l.value && l.value === q.levelId) || l.id === q.levelId)?.name || (q.levelId ? t(`level.${q.levelId}`, { defaultValue: q.levelId }) : '-')}
                           </div>
                           {q.tags && q.tags.length > 0 && (
                             <div className="flex flex-wrap gap-1 max-w-[55px]">
                               {q.tags.slice(0, 1).map(tid => (
                                 <span key={tid} className="text-[9px] text-slate-400 truncate max-w-full" title={tags.find(t => t.id === tid)?.name || tid}>
                                   #{tags.find(t => t.id === tid)?.name || tid}
                                 </span>
                               ))}
                               {q.tags.length > 1 && <span className="text-[9px] text-slate-300">+{q.tags.length - 1}</span>}
                             </div>
                           )}
                         </div>
                      </td>}
                      {visibleCols.createdAt && (
                        <td className="py-3 px-2 text-xs leading-tight text-slate-500 whitespace-nowrap w-[115px] max-w-[115px]">
                          {q.createdAt?.toDate ? (
                            <>
                              <div>{q.createdAt.toDate().toLocaleDateString('vi-VN')}</div>
                              <div className="text-xs text-slate-400">{q.createdAt.toDate().toLocaleTimeString('vi-VN', { hour12: false })}</div>
                            </>
                          ) : 'N/A'}
                        </td>
                      )}
                      {visibleCols.actions && <td className="py-3 px-2">
                         <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => { setEditingQuestion(q); setIsQuestionModalOpen(true); }}
                              className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors"
                              title={t('common.edit', 'Edit')}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => deleteQuestion(q.id)}
                              className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
                              title={t('common.delete', 'Delete')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                         </div>
                      </td>}
                   </tr>
                ))}
                {paginatedQuestions.length === 0 && (
                  <tr>
                    <td colSpan={11} className="py-8">
                       <EmptyState 
                         title={t('question.noQuestionsFound')} 
                         message={t('question.noQuestionsMsg')} 
                       />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      <motion.div 
        layout
        className={viewMode === 'card' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" : "space-y-2"}
      >
        <AnimatePresence mode="popLayout">
          {paginatedQuestions
            .map((q) => (
            <motion.div
              layout
              key={q.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ layout: { duration: 0.3, ease: "easeOut" }, opacity: { duration: 0.2 } }}
              className={`rounded-2xl shadow-sm border flex transition-all duration-300 flex-col ${selectedQuestionIds.has(q.id) ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/50' : 'border-slate-100 bg-white'} ${viewMode === 'card' ? 'justify-between p-3 hover:shadow-md overflow-hidden max-h-[300px] h-full' : 'justify-between p-1.5 px-3 hover:border-blue-200 lg:flex-row lg:items-center'}`}
            >
            <div className={viewMode === 'list' ? 'flex flex-col lg:flex-row lg:items-center gap-4 flex-1 min-w-0' : 'flex flex-col flex-1 min-h-0 relative overflow-hidden'}>
              <div className={viewMode === 'card' ? 'shrink-0 flex items-center justify-between mb-3' : 'shrink-0 flex items-center'}>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center justify-center p-2 rounded-xl bg-blue-50 text-blue-600 shadow-sm border border-blue-100" title={q.type?.replace('_', ' ')}>
                    {q.type === QuestionType.SINGLE_CHOICE && <CheckCircle className="w-5 h-5" />}
                    {q.type === QuestionType.MULTIPLE_CHOICE && <SquareCheck className="w-5 h-5" />}
                    {q.type === QuestionType.TRUE_FALSE && <ToggleLeft className="w-5 h-5" />}
                    {q.type === QuestionType.FILL_BLANK && <Type className="w-5 h-5" />}
                    {q.type === QuestionType.ORDERING && <ListOrdered className="w-5 h-5" />}
                    {q.type === QuestionType.MATCHING && <Columns className="w-5 h-5" />}
                  </div>
                  {!activeClientId && (
                    q.clientId ? (
                      <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded-lg border border-blue-100 uppercase tracking-tighter">
                        <Building2 className="w-3 h-3" />
                        {clientNames[q.clientId] || t('category.client', 'Client')}
                      </div>
                    ) : (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-100/50 px-2 py-1 rounded-lg border border-indigo-200">{t('common.system', 'System')}</span>
                    )
                  )}
                  {viewMode === 'card' && q.categoryId && (
                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100 uppercase tracking-tight truncate max-w-[200px]">
                      {categories.find(c => c.id === q.categoryId)?.name || 'Cat'}
                    </span>
                  )}
                </div>
                {viewMode === 'card' && (
                  <input 
                    type="checkbox"
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 ml-2 shrink-0"
                    checked={selectedQuestionIds.has(q.id)}
                    onChange={(e) => {
                      const next = new Set(selectedQuestionIds);
                      if (e.target.checked) next.add(q.id);
                      else next.delete(q.id);
                      setSelectedQuestionIds(next);
                    }}
                  />
                )}
              </div>
              
              <div className={`flex flex-col min-w-0 ${viewMode === 'list' ? 'flex-1' : 'shrink-0 mb-2'}`}>
                <p className={`font-medium text-slate-900 line-clamp-2 ${viewMode === 'card' ? 'mb-2 text-sm' : 'text-sm'}`}>{q.content.text}</p>
                {viewMode === 'list' && (
                  <div className="flex items-center gap-1 mt-1 font-mono text-[9px] text-slate-400 uppercase tracking-tight">
                    <span>{q.createdAt ? (q.createdAt.toDate ? q.createdAt.toDate().toLocaleString('vi-VN') : new Date(q.createdAt).toLocaleString('vi-VN')) : 'N/A'}</span>
                    <span>•</span>
                    <span>Admin</span>
                  </div>
                )}
              </div>
              
              {viewMode === 'card' && q.content.imageUrl && (
                <div className="w-full flex-1 min-h-[80px] bg-slate-50 border border-slate-100 rounded-xl p-2 flex items-center justify-center mb-3">
                  <img src={q.content.imageUrl} alt="Q" className="max-w-full max-h-full object-contain mix-blend-multiply" referrerPolicy="no-referrer" />
                </div>
              )}
              {viewMode === 'list' && q.content.imageUrl && (
                <img src={q.content.imageUrl} alt="Q" className="w-10 h-10 object-cover rounded-lg shrink-0 bg-slate-50 border border-slate-100" referrerPolicy="no-referrer" />
              )}
              
              {viewMode === 'list' && (
                <div className="hidden md:flex flex-col gap-0.5 px-4 border-l border-slate-50 shrink-0 w-[160px] justify-center h-full">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Folder className="w-3 h-3 text-indigo-300 shrink-0" />
                    <span className={`text-[10px] truncate ${q.categoryId ? 'text-slate-600 font-medium' : 'text-slate-300 italic'}`}>
                      {q.categoryId ? categories.find(c => c.id === q.categoryId)?.name : '-'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <LayoutDashboard className="w-3 h-3 text-blue-300 shrink-0" />
                    <span className={`text-[10px] truncate ${q.levelId ? 'text-slate-600 font-medium' : 'text-slate-300 italic'}`}>
                      {q.levelId ? (levels.find(l => (l.value && l.value === q.levelId) || l.id === q.levelId)?.name || t(`level.${q.levelId}`, { defaultValue: q.levelId })) : '-'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Tag className="w-3 h-3 text-slate-300 shrink-0" />
                    <span className={`text-[10px] truncate ${(q.tags && q.tags.length > 0) ? 'text-slate-400' : 'text-slate-200 italic'}`}>
                      {(q.tags && q.tags.length > 0) ? q.tags.map(tid => tags.find(t => t.id === tid)?.name || tid).join(', ') : '-'}
                    </span>
                  </div>
                </div>
              )}

              {viewMode === 'card' && q.explanation && (
                <div className="mb-3 px-2 py-1.5 bg-amber-50 border border-amber-100 rounded-lg shrink-0">
                  <p className="text-[10px] font-bold text-amber-600 uppercase mb-0.5">{t('question.explanation')}</p>
                  <p className="text-[10px] text-amber-800 line-clamp-1 italic truncate">{q.explanation}</p>
                </div>
              )}

              {viewMode === 'card' && q.options && q.options.length > 0 && (
                <div className="space-y-1.5 shrink-0">
                  {q.options.slice(0, 2).map((opt, idx) => {
                    const isCorrect = Array.isArray(q.correctAnswer) 
                      ? q.correctAnswer.some((c: any) => String(c).trim() === String(idx).trim() || (opt.id && String(c).trim() === String(opt.id).trim()))
                      : (String(q.correctAnswer).trim() === String(idx).trim() || (opt.id && String(q.correctAnswer).trim() === String(opt.id).trim()));

                    return (
                      <div key={idx} className={`text-[11px] py-1 px-2.5 rounded-lg border flex items-center justify-between ${isCorrect ? 'bg-green-50 border-green-200 text-green-700' : 'bg-slate-50 border-slate-100 text-slate-600'}`}>
                        <span className="truncate">{opt.text}</span>
                        {isCorrect && <CheckCircle className="w-3.5 h-3.5 shrink-0 ml-2" />}
                      </div>
                    );
                  })}
                  {q.options.length > 2 && <p className="text-[10px] text-slate-400 text-center italic mt-1 pb-1">+{q.options.length - 2} more</p>}
                </div>
              )}
              {viewMode === 'card' && (
                <div className="absolute bottom-0 left-0 right-0 h-10 bg-gradient-to-t from-white to-transparent pointer-events-none z-10" />
              )}
            </div>
            <div className={`flex items-center justify-between gap-2 ${viewMode === 'card' ? 'pt-3 mt-auto shrink-0 border-t border-slate-50 relative z-10 w-full' : 'pl-4 shrink-0 border-l border-slate-50'}`}>
              <div className={`flex items-center gap-2 ${viewMode === 'card' ? 'flex-1 min-w-0' : 'w-[80px] justify-center shrink-0'}`}>
                {q.status === 'draft' ? (
                  <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-100 text-amber-700 uppercase shrink-0">
                    {t('question.draft')}
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-100 text-emerald-700 uppercase shrink-0">
                    {t('question.published')}
                  </span>
                )}
                
                {viewMode === 'card' && q.levelId && (
                  <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-slate-100 text-slate-500 uppercase shrink-0 border border-slate-200">
                    {levels.find(l => l.id === q.levelId || (l.value && l.value === q.levelId))?.name || (q.levelId ? t(`level.${q.levelId}`, { defaultValue: q.levelId }) : '-')}
                  </span>
                )}

                {viewMode === 'card' && q.tags && q.tags.length > 0 && (
                  <div className="flex items-center gap-1 overflow-hidden">
                    {q.tags.slice(0, 3).map(tid => (
                      <span key={tid} className="text-[9px] font-medium px-1.5 py-0.5 rounded-lg bg-slate-50 text-slate-400 border border-slate-100 truncate whitespace-nowrap">
                        #{tags.find(t => t.id === tid)?.name || 'tag'}
                      </span>
                    ))}
                    {q.tags.length > 3 && <span className="text-[9px] text-slate-300">+{q.tags.length - 3}</span>}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                onClick={() => { setEditingQuestion(q); setIsQuestionModalOpen(true); }}
                className="p-2 text-slate-400 hover:text-blue-600 transition-colors"
              >
                <Edit2 className="w-4 h-4" />
              </button>

              <button
                onClick={() => deleteQuestion(q.id)}
                className="p-2 text-slate-400 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
        ))}
      </AnimatePresence>
      {paginatedQuestions.length === 0 && (
         <div className="col-span-full">
           <EmptyState 
             title={t('question.noQuestionsFound')} 
             message={t('question.noQuestionsMsg')} 
           />
         </div>
      )}
    </motion.div>
    )}
  </StandardPageLayout>

    <QuestionFormModal 
      isOpen={isQuestionModalOpen}
      onClose={() => setIsQuestionModalOpen(false)}
      editingItem={editingQuestion}
      categories={categories}
      levels={levels}
      tags={tags}
      skills={skills}
      onSaveSuccess={fetchData}
      onPrevious={() => {
        const idx = filteredQuestions.findIndex(q => q.id === editingQuestion?.id);
        if (idx > 0) setEditingQuestion(filteredQuestions[idx - 1]);
      }}
      onNext={() => {
        const idx = filteredQuestions.findIndex(q => q.id === editingQuestion?.id);
        if (idx >= 0 && idx < filteredQuestions.length - 1) setEditingQuestion(filteredQuestions[idx + 1]);
      }}
      onFirst={() => {
        if (filteredQuestions.length > 0) setEditingQuestion(filteredQuestions[0]);
      }}
      onLast={() => {
        if (filteredQuestions.length > 0) setEditingQuestion(filteredQuestions[filteredQuestions.length - 1]);
      }}
      hasPrevious={editingQuestion ? filteredQuestions.findIndex(q => q.id === editingQuestion.id) > 0 : false}
      hasNext={editingQuestion ? filteredQuestions.findIndex(q => q.id === editingQuestion.id) >= 0 && filteredQuestions.findIndex(q => q.id === editingQuestion.id) < filteredQuestions.length - 1 : false}
      currentIndex={editingQuestion ? filteredQuestions.findIndex(q => q.id === editingQuestion.id) : undefined}
      totalCount={filteredQuestions.length}
    />
    </>
  );
};
