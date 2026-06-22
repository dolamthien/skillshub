import toast from 'react-hot-toast';
import { useState, useEffect } from 'react';
import { TestService } from '../../services/testService';
import { ClientService } from '../../services/clientService';
import { TestBlueprint, TestBlueprintRule, QuestionCategory, QuestionLevel, QuestionSkill, QuestionTag } from '../../types';
import { Plus, Trash2, Edit2, FileText, Play, Copy, Calculator, CheckCircle, X, Building2, Search, Sparkles, BrainCircuit, Activity, LayoutDashboard, Menu, Table as TableIcon, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, Filter, Layers } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { SearchableSelect } from '../ui/SearchableSelect';
import { buildHierarchicalList } from '../../lib/utils';
import { handleFirestoreError, OperationType } from '../../lib/error-handler';
import { useAuth } from '../../contexts/AuthContext';
import { SmartBlueprintModal } from './SmartBlueprintModal';
import { useTranslation } from 'react-i18next';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardModal } from '../ui/StandardModal';
import { StandardPageLayout } from '../ui/StandardPageLayout';

export const generateId = () => Math.random().toString(36).substring(2, 10);

interface Props {
  categories: QuestionCategory[];
  levels: QuestionLevel[];
  skills: QuestionSkill[];
  tags: QuestionTag[];
  onCreateTestFromBlueprint: (blueprint: TestBlueprint) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export function TestBlueprintManager({ categories, levels, skills, tags, onCreateTestFromBlueprint, showConfirm }: Props) {
  const { activeClientId, setPageTitle } = useAuth();
  const { t } = useTranslation();
  
  const [blueprints, setBlueprints] = useState<TestBlueprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'card' | 'list' | 'table'>('card');
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [isBulkActionsOpen, setIsBulkActionsOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setViewMode('card');
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize(); // trigger once immediately
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'updatedAt', direction: 'desc' });

  useEffect(() => {
    if (!activeClientId) {
      const fetchClients = async () => {
        try {
          const names = await ClientService.fetchClientNames();
          setClientNames(names);
        } catch (err) {
          console.error("Error fetching clients:", err);
        }
      };
      fetchClients();
    }
  }, [activeClientId]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSmartModalOpen, setIsSmartModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState<TestBlueprintRule[]>([]);

  useEffect(() => {
    const unsub = TestService.subscribeToBlueprints(activeClientId || null, (data) => {
      setBlueprints(data);
      setLoading(false);
    }, (err) => {
      console.error(err);
    });
    return () => unsub();
  }, [activeClientId]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setRules([]);
  };

  const handleOpenModal = (blueprint?: TestBlueprint) => {
    if (blueprint) {
      setEditingId(blueprint.id);
      setName(blueprint.name);
      setDescription(blueprint.description || '');
      setRules(blueprint.rules || []);
    } else {
      resetForm();
    }
    setIsModalOpen(true);
  };

  const addRule = () => {
    setRules([...rules, { id: generateId(), quantity: 1 }]);
  };

  const updateRule = (id: string, field: keyof TestBlueprintRule, value: any) => {
    setRules(rules.map(r => r.id === id ? { ...r, [field]: value === '' ? null : value } : r));
  };

  const removeRule = (id: string) => {
    setRules(rules.filter(r => r.id !== id));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      const bpData = {
        name,
        description,
        rules: rules.map(r => ({
          ...r,
          categoryId: r.categoryId || null,
          levelId: r.levelId || null,
          skillId: r.skillId || null,
          tagId: r.tagId || null,
        }))
      };
      
      const payload: any = { ...bpData };
      if (activeClientId) payload.clientId = activeClientId;

      await TestService.saveBlueprint(editingId, payload);
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = (id: string, name: string) => {
    showConfirm(t('blueprint.deleteBlueprint', 'Delete Blueprint'), t('blueprint.deleteBlueprintConfirm', 'Delete blueprint "{{name}}"?', { name }), async () => {
      try {
        await TestService.deleteBlueprint(id);
        const next = new Set(selectedIds);
        next.delete(id);
        setSelectedIds(next);
      } catch (err) {
        console.error(err);
      }
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.max500', 'Max 500 allowed'));
      return;
    }
    showConfirm(t('blueprint.deleteBlueprints', 'Delete Blueprints'), t('blueprint.deleteBlueprintsConfirm', 'Are you sure you want to delete {{count}} blueprints?', { count: selectedIds.size }), async () => {
      try {
        await TestService.bulkDeleteBlueprints(Array.from(selectedIds));
        setSelectedIds(new Set());
      } catch (err) {
        console.error(err);
      }
    });
  };

  const handleClone = async (blueprint: TestBlueprint) => {
    try {
      await TestService.cloneBlueprint(blueprint);
      toast.success(t('blueprint.cloneSuccess', 'Blueprint cloned successfully'));
    } catch (err) {
      console.error(err);
      toast.error(t('blueprint.cloneError', 'Failed to clone blueprint'));
    }
  };

  const getTotalQuestions = (rls: TestBlueprintRule[]) => rls.reduce((acc, r) => acc + (r.quantity || 0), 0);

  const filteredBlueprints = blueprints.filter(bp => {
    const matchesSearch = bp.name.toLowerCase().includes(search.toLowerCase());
    const matchesClient = !clientFilter || (clientFilter === 'all' ? true : (clientFilter === 'system' ? !bp.clientId : bp.clientId === clientFilter));
    const matchesCategory = !categoryFilter || (bp.rules && bp.rules.some(r => r.categoryId === categoryFilter));
    return matchesSearch && matchesClient && matchesCategory;
  }).sort((a, b) => {
    if (!sortConfig) return 0;
    
    let valA: any = a[sortConfig.key as keyof TestBlueprint];
    let valB: any = b[sortConfig.key as keyof TestBlueprint];
    
    if (sortConfig.key === 'updatedAt' || sortConfig.key === 'createdAt') {
      const getMillis = (d: any) => d?.toMillis ? d.toMillis() : (d ? new Date(d).getTime() : 0);
      valA = getMillis(valA);
      valB = getMillis(valB);
    } else if (sortConfig.key === 'totalQs') {
      valA = (a.rules || []).reduce((acc, r) => acc + (r.quantity || 0), 0);
      valB = (b.rules || []).reduce((acc, r) => acc + (r.quantity || 0), 0);
    } else if (sortConfig.key === 'rulesCount') {
      valA = a.rules?.length || 0;
      valB = b.rules?.length || 0;
    } else if (sortConfig.key === 'client') {
      valA = a.clientId ? (clientNames[a.clientId] || 'Client') : 'System';
      valB = b.clientId ? (clientNames[b.clientId] || 'Client') : 'System';
    }

    if (typeof valA === 'string' && typeof valB === 'string') {
      return sortConfig.direction === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
    }
    
    if (valA === valB) return 0;
    return sortConfig.direction === 'asc' ? (valA < valB ? -1 : 1) : (valA < valB ? 1 : -1);
  });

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
    setCurrentPage(1);
    setSelectedIds(new Set());
  }, [search, blueprints.length, clientFilter, categoryFilter]);

  const totalPages = Math.ceil(filteredBlueprints.length / itemsPerPage);
  const paginatedBlueprints = filteredBlueprints.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    setPageTitle(`${t('nav.blueprints')} (${filteredBlueprints.length})`);
  }, [filteredBlueprints.length, setPageTitle, t]);

  const toggleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
       setSelectedIds(new Set(paginatedBlueprints.map(bp => bp.id)));
    } else {
       setSelectedIds(new Set());
    }
  };

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          onNewItem={handleOpenModal}
          newItemLabel={t('blueprint.newBlueprint', 'New Blueprint')}
          onSmartImport={() => setIsSmartModalOpen(true)}
          smartImportLabel={t('blueprint.smartImport', 'Smart')}
          extraActions={
            <div className="flex-1 flex items-center justify-start overflow-hidden gap-2">
              <h2 className="hidden sm:flex text-xl font-bold text-slate-800 items-center gap-2 truncate">
                <Calculator className="w-5 h-5 text-blue-600 shrink-0" />
                <span>{t('nav.blueprints')}</span>
                <span className="text-sm font-medium text-slate-500 ml-1">({filteredBlueprints.length})</span>
              </h2>
            </div>
          }
        />
      }
      bulkActionsSlot={
        <AnimatePresence>
          <StandardBulkBar 
            selectedCount={selectedIds.size}
            onClear={() => setSelectedIds(new Set())}
            onDelete={handleBulkDelete}
            isActionsOpen={isBulkActionsOpen}
            setIsActionsOpen={setIsBulkActionsOpen}
          />
        </AnimatePresence>
      }
      filterSlot={
        <StandardFilterBar 
          search={search}
          onSearchChange={setSearch}
          placeholder={t('blueprint.searchBlueprints', 'Search blueprints...')}
        >
          <div className="flex flex-row items-center gap-2 w-full sm:w-auto">
            <div className="flex-1 sm:flex-initial flex items-center gap-2 relative z-[40]">
              <div className="hidden lg:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                 <Filter className="w-4 h-4" />
                 <span>{t('category.category', 'Category')}:</span>
              </div>
              <SearchableSelect 
                className="w-full sm:w-44"
                value={categoryFilter} 
                onChange={setCategoryFilter}
                placeholder={t('category.containsCategory', 'Contains Category')}
                options={[
                  { id: 'all', label: t('category.allCategories', 'All Categories'), isDefault: true },
                  ...buildHierarchicalList(categories).map(c => ({ id: c.id, label: c.name, prefix: '\u00A0'.repeat(c.depth * 4) }))
                ]}
              />
            </div>
    
            {!activeClientId && (
              <div className="flex-1 sm:flex-initial flex items-center gap-2 relative z-[40]">
                <div className="hidden lg:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                   <Building2 className="w-4 h-4" />
                   <span>{t('category.client', 'Client')}:</span>
                </div>
                <SearchableSelect 
                  className="w-full sm:w-44"
                  value={clientFilter} 
                  onChange={setClientFilter}
                  placeholder={t('category.sourceType', 'Source Type')}
                  options={[
                    { id: 'all', label: t('category.allSources', 'All Sources'), isDefault: true },
                    { id: 'system', label: t('common.system', 'System') },
                    ...Object.entries(clientNames).map(([id, name]) => ({ id, label: name }))
                  ]}
                />
              </div>
            )}
          </div>
        </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination 
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredBlueprints.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
        />
      }
    >



      {viewMode === 'card' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
           {paginatedBlueprints.map(bp => (
              <div key={bp.id} className={`bg-white rounded-2xl border ${selectedIds.has(bp.id) ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'} shadow-sm p-5 flex flex-col hover:border-blue-300 transition-colors`}>
                 <div className="flex justify-between items-start mb-4">
                    <div className="flex items-start gap-3">
                      <input type="checkbox" checked={selectedIds.has(bp.id)} onChange={() => { const next = new Set(selectedIds); if (next.has(bp.id)) next.delete(bp.id); else next.add(bp.id); setSelectedIds(next); }} className="w-4 h-4 mt-1 text-blue-600 rounded border-slate-300 shrink-0" />
                      <div>
                        {!activeClientId && (
                          <div className="mb-1.5">
                            {bp.clientId ? (
                              <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 max-w-fit truncate uppercase tracking-tighter">
                                <Building2 className="w-2.5 h-2.5" />
                                {clientNames[bp.clientId] || '...'}
                              </div>
                            ) : (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">{t('common.system', 'System')}</span>
                            )}
                          </div>
                        )}
                        <h3 className="font-bold text-lg text-slate-800">{bp.name}</h3>
                        <p className="text-sm text-slate-500 line-clamp-2 mt-1">{bp.description}</p>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => handleClone(bp)} className="p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600 rounded-lg" title="Clone"><Copy className="w-4 h-4"/></button>
                      <button onClick={() => handleOpenModal(bp)} className="p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600 rounded-lg" title="Edit"><Edit2 className="w-4 h-4"/></button>
                       <button onClick={() => handleDelete(bp.id, bp.name)} className="p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 rounded-lg" title="Delete"><Trash2 className="w-4 h-4"/></button>
                    </div>
                 </div>
                 
                 <div className="flex-1">
                   <div className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">{t('blueprint.ruleCount', 'Rules')} ({bp.rules?.length || 0})</div>
                   <div className="space-y-2">
                     {bp.rules?.slice(0, 3).map((r, i) => (
                       <div key={i} className="text-sm text-slate-600 bg-slate-50 px-3 py-2 rounded-lg flex items-center justify-between">
                         <span className="truncate">
                           {r.categoryId ? (
                             <span className="font-medium mr-2">{t('common.cat', 'Cat:')} {categories.find(c => c.id === r.categoryId)?.name}</span>
                           ) : r.skillId ? (
                             <span className="font-medium mr-2">{t('common.skill', 'Skill:')} {skills.find(s => s.id === r.skillId)?.name}</span>
                           ) : null}
                           {r.levelId && <span className="font-medium mr-2">{t('common.lvl', 'Lvl:')} {levels.find(l => (l.value && l.value === r.levelId) || l.id === r.levelId)?.name}</span>}
                           {!r.categoryId && !r.levelId && !r.skillId && !r.tagId && t('common.any', 'Any')}
                         </span>
                         <span className="font-bold shrink-0 text-blue-600">{r.quantity} {t('blueprint.totalQs')}</span>
                       </div>
                     ))}
                     {(bp.rules?.length || 0) > 3 && <div className="text-xs text-slate-400 font-medium pl-1">+ {(bp.rules?.length || 0) - 3} {t('blueprint.moreRules', 'more rules')}</div>}
                   </div>
                 </div>
  
                 <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col gap-2">
                   <div className="flex items-center justify-between">
                     <div className="text-sm font-bold text-slate-700">{t('common.total', 'Total')}: {getTotalQuestions(bp.rules || [])} {t('common.items', 'items')}</div>
                     <button onClick={() => onCreateTestFromBlueprint(bp)} className="px-4 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 font-bold text-sm rounded-lg transition-colors flex items-center gap-2" title="Use Blueprint">
                       <Play className="w-3.5 h-3.5 fill-current" /> {t('test.run', 'Run')}
                     </button>
                   </div>
                   <div className="flex items-center justify-between text-[10px] font-medium text-slate-400 mt-1">
                     <span>{t('common.createdByAdmin', 'Created by Admin')}</span>
                     <span>{bp.createdAt?.toMillis ? new Date(bp.createdAt.toMillis()).toLocaleDateString('en-GB') : t('common.unknownDate', '(Unknown date)')}</span>
                   </div>
                 </div>
              </div>
           ))}
        </div>
      )}

      {viewMode === 'list' && (
        <div className="space-y-4">
          {paginatedBlueprints.map(bp => (
            <div key={bp.id} className={`bg-white rounded-xl border ${selectedIds.has(bp.id) ? 'border-blue-500 bg-blue-50/20' : 'border-slate-200'} p-4 hover:shadow-md transition-all flex items-center gap-4`}>
              <input type="checkbox" checked={selectedIds.has(bp.id)} onChange={() => { const next = new Set(selectedIds); if (next.has(bp.id)) next.delete(bp.id); else next.add(bp.id); setSelectedIds(next); }} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <h3 className="font-bold text-slate-800 truncate">{bp.name}</h3>
                  {!activeClientId && (
                    bp.clientId ? (
                      <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded uppercase">{clientNames[bp.clientId] || '...'}</span>
                    ) : (
                      <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded uppercase">{t('common.system', 'System')}</span>
                    )
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-xs text-slate-400 truncate">{bp.description}</p>
                  <p className="text-[10px] font-medium text-slate-400">{t('common.createdByAdmin', 'Created by Admin')} | {bp.createdAt?.toMillis ? new Date(bp.createdAt.toMillis()).toLocaleDateString('en-GB') : t('common.unknownDate', '(Unknown date)')}</p>
                </div>
              </div>
              <div className="flex items-center gap-6 shrink-0">
                <div className="text-center">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">{t('blueprint.ruleCount', 'Rules')}</div>
                  <div className="text-sm font-black text-slate-700">{bp.rules?.length || 0}</div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('blueprint.totalQs', 'Total Qs')}</div>
                  <div className="text-sm font-black text-blue-600">{getTotalQuestions(bp.rules || [])}</div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => handleClone(bp)} className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors" title="Clone"><Copy className="w-4 h-4"/></button>
                  <button onClick={() => handleOpenModal(bp)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit"><Edit2 className="w-4 h-4"/></button>
                  <button onClick={() => onCreateTestFromBlueprint(bp)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="Use Blueprint"><Play className="w-4 h-4 fill-current"/></button>
                  <button onClick={() => handleDelete(bp.id, bp.name)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Delete"><Trash2 className="w-4 h-4"/></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {viewMode === 'table' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="w-12 px-6 py-4">
                    <input type="checkbox" checked={selectedIds.size === paginatedBlueprints.length && paginatedBlueprints.length > 0} onChange={toggleSelectAll} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                  </th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase cursor-pointer hover:bg-slate-100 group transition-colors" onClick={() => handleSort('name')}>
                    <div className="flex items-center gap-2">{t('category.name')} <SortIcon columnKey="name" /></div>
                  </th>
                  {!activeClientId && (
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase cursor-pointer hover:bg-slate-100 group" onClick={() => handleSort('client')}>
                      <div className="flex items-center gap-2">{t('category.client', 'Client')} <SortIcon columnKey="client" /></div>
                    </th>
                  )}
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase cursor-pointer hover:bg-slate-100 group" onClick={() => handleSort('rulesCount')}>
                    <div className="flex items-center gap-2 text-center">{t('blueprint.ruleCount', 'Rules')} <SortIcon columnKey="rulesCount" /></div>
                  </th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase cursor-pointer hover:bg-slate-100 group" onClick={() => handleSort('totalQs')}>
                    <div className="flex items-center gap-2 text-center">{t('blueprint.totalQs', 'Total Qs')} <SortIcon columnKey="totalQs" /></div>
                  </th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase cursor-pointer hover:bg-slate-100 group" onClick={() => handleSort('updatedAt')}>
                    <div className="flex items-center gap-2">{t('common.updated', 'Updated')} <SortIcon columnKey="updatedAt" /></div>
                  </th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase text-right">{t('category.actions', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {paginatedBlueprints.map(bp => (
                  <tr key={bp.id} className={`group hover:bg-slate-50/80 transition-colors ${selectedIds.has(bp.id) ? 'bg-blue-50/30' : ''}`}>
                    <td className="px-6 py-4">
                      <input type="checkbox" checked={selectedIds.has(bp.id)} onChange={() => { const next = new Set(selectedIds); if (next.has(bp.id)) next.delete(bp.id); else next.add(bp.id); setSelectedIds(next); }} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{bp.name}</div>
                      <div className="text-xs text-slate-400 truncate max-w-xs">{bp.description}</div>
                    </td>
                    {!activeClientId && (
                      <td className="px-6 py-4">
                        {bp.clientId ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-blue-50 text-blue-700 text-[10px] font-bold rounded-md border border-blue-100 truncate max-w-[120px]">
                            <Building2 className="w-3 h-3" /> {clientNames[bp.clientId] || '...'}
                          </span>
                        ) : (
                          <span className="px-2 py-1 bg-indigo-50 text-indigo-700 text-[10px] font-bold rounded-md border border-indigo-100">{t('common.system', 'System')}</span>
                        )}
                      </td>
                    )}
                    <td className="px-6 py-4">
                      <span className="text-sm font-bold text-slate-600">{bp.rules?.length || 0}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-black text-blue-600">{getTotalQuestions(bp.rules || [])}</span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500 font-medium whitespace-nowrap">
                      {bp.updatedAt?.toMillis ? new Date(bp.updatedAt.toMillis()).toLocaleDateString() : t('common.na', 'N/A')}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => handleClone(bp)} className="p-2 text-slate-400 hover:text-amber-600 hover:bg-white rounded-lg border border-transparent hover:border-amber-100 transition-all" title="Clone"><Copy className="w-4 h-4"/></button>
                        <button onClick={() => handleOpenModal(bp)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-white rounded-lg border border-transparent hover:border-blue-100 transition-all" title="Edit"><Edit2 className="w-4 h-4"/></button>
                        <button onClick={() => onCreateTestFromBlueprint(bp)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-lg border border-transparent hover:border-indigo-100" title="Use Blueprint"><Play className="w-4 h-4 fill-current"/></button>
                        <button onClick={() => handleDelete(bp.id, bp.name)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-white rounded-lg border border-transparent hover:border-red-100" title="Delete"><Trash2 className="w-4 h-4"/></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </StandardPageLayout>

      <AnimatePresence>
        {isSmartModalOpen && (
          <SmartBlueprintModal
            categories={categories}
            levels={levels}
            skills={skills}
            onClose={() => setIsSmartModalOpen(false)}
            onSave={async (data) => {
              try {
                if (activeClientId) {
                  (data as any).clientId = activeClientId;
                }
                const newId = await TestService.saveBlueprint(null, data);
                if (newId) {
                  setIsSmartModalOpen(false);
                }
              } catch (err) {
                console.error(err);
              }
            }}
          />
        )}
      </AnimatePresence>

      <StandardModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? t('blueprint.edit', 'Edit Blueprint Matrix') : t('blueprint.create', 'New Blueprint Matrix')}
        maxWidthClass="max-w-4xl"
        footerLeftSlot={
          <div className="text-[13px] text-slate-600 font-bold leading-tight flex items-center gap-1 whitespace-nowrap">{t('blueprint.totalTargetQuestions', 'Total target questions:')} <span className="text-blue-600">{getTotalQuestions(rules)}</span></div>
        }
        footerActions={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors whitespace-nowrap">{t('common.cancel', 'Cancel')}</button>
            <button type="submit" form="blueprint-form" disabled={!name || rules.length === 0} className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-all shadow-md shadow-blue-500/20 active:scale-95 whitespace-nowrap">{t('blueprint.save', 'Save Matrix')}</button>
          </>
        }
      >
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 bg-slate-50/50 md:bg-slate-50 slim-scrollbar">
          <form id="blueprint-form" onSubmit={handleSave} className="space-y-4">
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3 sm:space-y-4">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">{t('blueprint.basicDetails', 'Basic Details')}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                 <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5 truncate">{t('blueprint.matrixName', 'Matrix Name *')}</label>
                    <input autoFocus required value={name} onChange={e => setName(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-xl outline-none focus:border-blue-500 transition-colors text-[13px] sm:text-sm bg-slate-50 focus:bg-white" placeholder={t('blueprint.namePlaceholder', 'e.g. Midterm Template A')} />
                 </div>
                 <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5 truncate">{t('blueprint.description', 'Description')}</label>
                    <input value={description} onChange={e => setDescription(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-xl outline-none focus:border-blue-500 transition-colors text-[13px] sm:text-sm bg-slate-50 focus:bg-white" placeholder={t('blueprint.descriptionPlaceholder', 'What is this used for?')} />
                 </div>
              </div>
            </div>

            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between mb-2">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('blueprint.generationRules', 'Generation Rules')}</div>
                <button type="button" onClick={addRule} className="text-[12px] sm:text-[13px] font-bold text-blue-600 hover:bg-blue-50 px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 sm:gap-1.5 -my-2" title={t('blueprint.addRule', 'Add Rule')}>
                  <Plus className="w-4 h-4"/> {t('blueprint.addRule', 'Add Rule')}
                </button>
              </div>

              <div className="space-y-2 sm:space-y-3">
                 {rules.map((rule, idx) => (
                   <div key={rule.id} className="flex flex-col xl:flex-row gap-2.5 sm:gap-3 p-2.5 sm:p-3 bg-slate-50 border border-slate-200 rounded-xl items-start xl:items-center relative group">
                     {/* Mobile Top Bar / Desktop Index */}
                     <div className="flex items-center justify-between w-full xl:w-auto gap-2">
                       <div className="font-mono text-[11px] sm:text-xs text-slate-400 font-bold shrink-0 w-5 sm:w-6">{idx + 1}.</div>
                       
                       {/* Mobile Qty & Remove */}
                       <div className="flex items-center gap-3 xl:hidden">
                         <div className="flex items-center gap-1.5">
                           <span className="text-[11px] font-bold text-slate-500">{t('common.quantity', 'Qty')}:</span>
                           <input type="number" min={1} required value={Number.isNaN(rule.quantity) ? '' : rule.quantity} onChange={e => { const val = parseInt(e.target.value); updateRule(rule.id, 'quantity', isNaN(val) ? NaN : val) }} className="w-12 px-1.5 py-1 border border-slate-200 rounded-lg text-[12px] font-bold text-center outline-none focus:border-blue-500 transition-colors" />
                         </div>
                         <button type="button" onClick={() => removeRule(rule.id)} className="p-1 px-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5" title={t('blueprint.removeRule', 'Remove Rule')}>
                           <Trash2 className="w-3.5 h-3.5"/>
                         </button>
                       </div>
                     </div>
                     
                     {/* Selects */}
                     <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1 w-full">
                       <SearchableSelect 
                         className="w-full"
                         value={rule.categoryId || 'any'} 
                         onChange={val => updateRule(rule.id, 'categoryId', val === 'any' ? null : val)}
                         options={[
                           { id: 'any', label: t('category.anyCategory', 'Any Category') },
                           ...buildHierarchicalList(categories).map(c => ({
                             id: c.id,
                             label: c.name,
                             prefix: '\u00A0'.repeat(c.depth * 4)
                           }))
                         ]}
                       />

                       <SearchableSelect 
                         className="w-full"
                         value={rule.skillId || 'any'} 
                         onChange={val => updateRule(rule.id, 'skillId', val === 'any' ? null : val)}
                         options={[
                           { id: 'any', label: t('category.anySkill', 'Any Skill') },
                           ...buildHierarchicalList(skills).map(s => ({
                             id: s.id,
                             label: s.name,
                             prefix: '\u00A0'.repeat(s.depth * 4)
                           }))
                         ]}
                       />

                       <SearchableSelect 
                         className="w-full"
                         value={rule.levelId || 'any'} 
                         onChange={val => updateRule(rule.id, 'levelId', val === 'any' ? null : val)}
                         options={[
                           { id: 'any', label: t('category.anyLevel', 'Any Level') },
                           ...levels.map(l => ({
                             id: l.value || l.id,
                             label: l.name
                           }))
                         ]}
                       />
                     </div>

                     {/* Desktop Qty & Remove */}
                     <div className="hidden xl:flex items-center gap-3 shrink-0 pl-2">
                       <div className="flex items-center gap-2">
                         <span className="text-[13px] font-bold text-slate-500">{t('common.quantity', 'Qty')}:</span>
                         <input type="number" min={1} required value={Number.isNaN(rule.quantity) ? '' : rule.quantity} onChange={e => { const val = parseInt(e.target.value); updateRule(rule.id, 'quantity', isNaN(val) ? NaN : val) }} className="w-16 px-2 py-1.5 border border-slate-200 rounded-lg text-sm font-bold text-center outline-none focus:border-blue-500 transition-colors" />
                       </div>
                       <button type="button" onClick={() => removeRule(rule.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5 opacity-0 group-hover:opacity-100" title={t('blueprint.removeRule', 'Remove Rule')}>
                         <Trash2 className="w-4 h-4"/>
                       </button>
                     </div>
                   </div>
                 ))}
               {rules.length === 0 && <div className="text-center py-6 sm:py-8 text-[13px] sm:text-sm text-slate-500 border border-dashed border-slate-300 rounded-xl bg-slate-50">{t('blueprint.noRulesHelp', 'No rules defined. Click "Add Rule" to start.')}</div>}
            </div>
          </div>
          </form>
        </div>
      </StandardModal>
    </>
  );
}
