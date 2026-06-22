import toast from 'react-hot-toast';
import { EmptyState } from '../ui/EmptyState';
import React, { useState, useMemo, useEffect } from 'react';
import { QuestionSkill, Question } from '../../types';
import { CheckCircle, Search, Filter, LayoutDashboard, Menu, Table as TableIcon, Plus, ChevronDown, ChevronRight, Edit2, Trash2, Folder, X, ChevronLeft, ArrowUp, ArrowDown, Building2, Wand2, BrainCircuit, Copy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { SearchableSelect } from '../ui/SearchableSelect';
import { TaxonomyService } from '../../services/taxonomyService';
import { ClientService } from '../../services/clientService';
import { SmartSkillImportModal } from './SmartSkillImportModal';
import { useTranslation } from 'react-i18next';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardPageLayout } from '../ui/StandardPageLayout';
import { StandardModal } from '../ui/StandardModal';

interface SkillsManagerProps {
  skills: QuestionSkill[];
  questions: Question[];
  viewMode: 'card' | 'list' | 'table';
  setViewMode: (mode: 'card' | 'list' | 'table') => void;
  fetchData: (showLoading?: boolean) => Promise<void>;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export const SkillsManager: React.FC<SkillsManagerProps> = ({
  skills,
  questions,
  viewMode,
  setViewMode,
  fetchData,
  showConfirm
}) => {
  const { activeClientId, setPageTitle } = useAuth();
  const { t } = useTranslation();
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [isSmartImportOpen, setIsSmartImportOpen] = useState(false);

  useEffect(() => {
    if (!activeClientId) {
      const fetchClients = async () => {
        const mapping = await ClientService.fetchClientNames();
        setClientNames(mapping);
      };
      fetchClients();
    }
  }, [activeClientId]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillDesc, setNewSkillDesc] = useState('');
  const [newSkillParentId, setNewSkillParentId] = useState<string>('');
  const [parentSkillSearchTerm, setParentSkillSearchTerm] = useState('');
  const [modalParentSearchQuery, setModalParentSearchQuery] = useState('');
  const [isParentDropdownOpen, setIsParentDropdownOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<QuestionSkill | null>(null);

  const [skillSearch, setSkillSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [showColFilters, setShowColFilters] = useState(false);
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [expandedSkillIds, setExpandedSkillIds] = useState<Set<string>>(new Set());

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkParentUpdate, setBulkParentUpdate] = useState('');
  const [bulkClientIdUpdate, setBulkClientIdUpdate] = useState('');
  const [parentBulkSearchTerm, setParentBulkSearchTerm] = useState('');
  const [bulkParentSearchQuery, setBulkParentSearchQuery] = useState('');
  const [isBulkParentDropdownOpen, setIsBulkParentDropdownOpen] = useState(false);
  const [isBulkActionsOpen, setIsBulkActionsOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'name', direction: 'asc' });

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
      className={`${hasPadding ? '' : 'py-3 px-4'} ${columnKey ? 'cursor-pointer hover:bg-slate-100 group transition-colors select-none' : ''} ${className}`}
      onClick={columnKey ? () => handleSort(columnKey) : undefined}
    >
      <div className={`flex items-center gap-1.5 ${alignRight ? 'justify-end' : alignCenter ? 'justify-center' : ''}`}>
        {children}
        {columnKey && <SortIcon columnKey={columnKey} />}
      </div>
    </th>
    );
  };

  const getSkillPath = (skillId: string | null): string => {
    let path: string[] = [];
    let currentId = skillId;
    while (currentId) {
      const s = skills.find(s => s.id === currentId);
      if (s) {
        path.unshift(s.name);
        currentId = s.parentId || null;
      } else {
        break;
      }
    }
    return path.length > 0 ? path.join(' / ') : '/';
  };

  const handleClone = async (s: QuestionSkill) => {
    try {
      const { id, createdAt, ...cloneData } = s;
      await TaxonomyService.saveSkill(null, {
        ...cloneData,
        name: cloneData.name + ` (${t('common.copy', 'Copy')})`
      }, activeClientId);
      toast.success(t('skill.cloneSuccess', 'Skill cloned successfully!'));
    } catch (err) {
      console.error(err);
      toast.error(t('skill.cloneError', 'Error cloning skill.'));
    }
  };

  const filteredSkills = useMemo(() => {
    return skills.filter(s => {
      const matchesClient = !clientFilter || (clientFilter === 'all' ? true : (clientFilter === 'system' ? !s.clientId : s.clientId === clientFilter));
      if (!matchesClient) return false;

      if (skillSearch) {
        const term = skillSearch.toLowerCase();
        if (!s.name.toLowerCase().includes(term) && (!s.description || !s.description.toLowerCase().includes(term))) return false;
      }
      if (colFilters['skill_name'] && !s.name.toLowerCase().includes(colFilters['skill_name'].toLowerCase())) return false;
      if (colFilters['skill_description'] && s.description && !s.description.toLowerCase().includes(colFilters['skill_description'].toLowerCase())) return false;
      return true;
    });
  }, [skills, skillSearch, colFilters, clientFilter]);

  useEffect(() => {
    setPageTitle(`${t('skill.skills')} (${filteredSkills.length})`);
  }, [filteredSkills.length, setPageTitle, t]);

  const sortedSkills = useMemo(() => {
    const items = [...filteredSkills];
    if (sortConfig) {
      items.sort((a, b) => {
        let valA: any = a[sortConfig.key as keyof QuestionSkill] || '';
        let valB: any = b[sortConfig.key as keyof QuestionSkill] || '';

        if (sortConfig.key === 'createdAt') {
          valA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          valB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        }

        if (typeof valA === 'string') {
          return sortConfig.direction === 'asc' 
            ? valA.localeCompare(valB) 
            : valB.localeCompare(valA);
        }
        return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
      });
    } else {
      items.sort((a, b) => a.name.localeCompare(b.name));
    }
    return items;
  }, [filteredSkills, sortConfig]);

  const buildSkillTree = (items: QuestionSkill[], parentId: string | null = null, depth: number = 0, visitedIds: Set<string> = new Set(), initial: boolean = true): (QuestionSkill & { depth: number })[] => {
    const result: (QuestionSkill & { depth: number })[] = [];
    let children: QuestionSkill[] = [];
    if (initial) {
      children = items.filter(s => !s.parentId || !items.some(parent => parent.id === s.parentId));
    } else {
      children = items.filter(s => s.parentId === parentId);
    }
    
    if (sortConfig) {
      children.sort((a, b) => {
        let valA: any = a[sortConfig.key as keyof QuestionSkill] || '';
        let valB: any = b[sortConfig.key as keyof QuestionSkill] || '';

        if (sortConfig.key === 'createdAt') {
          valA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          valB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        }

        if (typeof valA === 'string') {
          return sortConfig.direction === 'asc' 
            ? valA.localeCompare(valB) 
            : valB.localeCompare(valA);
        }
        return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
      });
    } else {
      children = children.sort((a, b) => a.name.localeCompare(b.name));
    }

    for (const child of children) {
      if (visitedIds.has(child.id)) continue;
      const newVisited = new Set(visitedIds);
      newVisited.add(child.id);
      
      result.push({ ...child, depth });
      if (expandedSkillIds.has(child.id)) {
        result.push(...buildSkillTree(items, child.id, depth + 1, newVisited, false));
      }
    }
    return result;
  };

  const allRenderableSkills = viewMode === 'table' ? buildSkillTree(sortedSkills) : sortedSkills;
  
  const paginatedSkills = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return allRenderableSkills.slice(start, start + itemsPerPage);
  }, [allRenderableSkills, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(allRenderableSkills.length / itemsPerPage);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [skillSearch, colFilters, skills.length]);

  const buildSkillTreeForDropdown = (items: QuestionSkill[], parentId: string | null = null, depth: number = 0, visitedIds: Set<string> = new Set()): (QuestionSkill & { depth: number })[] => {
    const result: (QuestionSkill & { depth: number })[] = [];
    const children = items.filter(s => (s.parentId || null) === parentId).sort((a, b) => a.name.localeCompare(b.name));
    for (const child of children) {
      if (visitedIds.has(child.id)) continue;
      const newVisited = new Set(visitedIds);
      newVisited.add(child.id);
      result.push({ ...child, depth });
      result.push(...buildSkillTreeForDropdown(items, child.id, depth + 1, newVisited));
    }
    return result;
  };

  const modalDropdownSkills = useMemo(() => {
    const all = buildSkillTreeForDropdown(skills).filter(s => editingSkill ? s.id !== editingSkill.id : true);
    if (!modalParentSearchQuery.trim()) return all;
    const q = modalParentSearchQuery.toLowerCase();
    return all.filter(s => s.name.toLowerCase().includes(q));
  }, [skills, editingSkill, modalParentSearchQuery]);

  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    try {
      await TaxonomyService.saveSkill(editingSkill?.id || null, {
        name: newSkillName.trim(), 
        description: newSkillDesc.trim(),
        parentId: newSkillParentId || null,
      }, activeClientId);

      setEditingSkill(null);
      setNewSkillName('');
      setNewSkillDesc('');
      setNewSkillParentId('');
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save skill');
    }
  };

  const dropdownSkills = useMemo(() => {
    const all = buildSkillTreeForDropdown(skills);
    if (!bulkParentSearchQuery.trim()) return all;
    const q = bulkParentSearchQuery.toLowerCase();
    return all.filter(s => s.name.toLowerCase().includes(q));
  }, [skills, bulkParentSearchQuery]);

  const handleBulkUpdate = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'Max limit 500 items per action.'));
      return;
    }
    
    if (!bulkParentUpdate && !bulkClientIdUpdate) {
      toast.error(t('common.reqUpdateAction', 'Please select at least one change to update!'));
      return;
    }

    showConfirm('Bulk Update', `Update ${selectedIds.size} skills selected?`, async () => {
      try {
        const promises: Promise<any>[] = [];
        
        if (bulkParentUpdate) {
          const parentIdToSet = bulkParentUpdate === 'clear' ? null : bulkParentUpdate;
          promises.push(TaxonomyService.bulkUpdateSkillParent(Array.from(selectedIds), parentIdToSet));
        }

        if (bulkClientIdUpdate) {
          promises.push(TaxonomyService.bulkUpdateClient('skills', Array.from(selectedIds), bulkClientIdUpdate === 'system' ? null : bulkClientIdUpdate));
        }

        await Promise.all(promises);
        
        setSelectedIds(new Set());
        setBulkParentUpdate('');
        setParentBulkSearchTerm('');
        setBulkClientIdUpdate('');
        toast.success(t('common.bulkUpdateSuccess', 'Successfully updated {{count}} items.', { count: selectedIds.size }));
      } catch (err) {
        console.error(err);
        toast.error(t('common.bulkUpdateFail', 'Bulk update failed.'));
      }
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error('Max 500');
      return;
    }
    showConfirm('Delete Bulk Skills', `Delete ${selectedIds.size} skills?`, async () => {
      try {
        await TaxonomyService.bulkDeleteSkills(Array.from(selectedIds));
        setSelectedIds(new Set());
      } catch (err) {
        console.error(err);
        toast.error('Some skills could not be deleted.');
      }
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedSkills.length && paginatedSkills.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedSkills.map(s => s.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const openNewModal = () => {
    setEditingSkill(null);
    setNewSkillName('');
    setNewSkillDesc('');
    setNewSkillParentId('');
    setParentSkillSearchTerm('');
    setIsModalOpen(true);
  };

  const openEditModal = (s: QuestionSkill) => {
    setEditingSkill(s);
    setNewSkillName(s.name);
    setNewSkillDesc(s.description || '');
    setNewSkillParentId(s.parentId || '');
    setParentSkillSearchTerm(skills.find(x => x.id === s.parentId)?.name || '');
    setIsModalOpen(true);
  };

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          onNewItem={openNewModal}
          newItemLabel={t('skill.newSkill')}
          onSmartImport={() => setIsSmartImportOpen(true)}
          smartImportLabel={t('skill.smartImport')}
          extraActions={
            <div className="flex-1 flex items-center justify-start overflow-hidden gap-2">
              <h2 className="hidden sm:flex text-xl font-bold text-slate-800 items-center gap-2 truncate">
                <BrainCircuit className="w-5 h-5 text-blue-600 shrink-0" />
                <span>{t('skill.skillsMatrix')}</span>
                <span className="text-sm font-medium text-slate-500 ml-1">({filteredSkills.length})</span>
              </h2>
            </div>
          }
        />
      }
      bulkActionsSlot={
        <AnimatePresence>
          <StandardBulkBar 
            selectedCount={selectedIds.size}
            onClear={() => {
              setSelectedIds(new Set());
              setBulkParentUpdate('');
              setParentBulkSearchTerm('');
              setBulkClientIdUpdate('');
            }}
            onDelete={handleBulkDelete}
            isActionsOpen={isBulkActionsOpen}
            setIsActionsOpen={setIsBulkActionsOpen}
            bulkUpdateSlot={
              <div className="grid grid-cols-2 lg:flex lg:flex-row gap-2 w-full lg:max-w-xl">
                <SearchableSelect
                  className="flex-1 relative z-[60]"
                  value={bulkParentUpdate}
                  onChange={setBulkParentUpdate}
                  placeholder={t('category.newParentPlaceholder', 'New Parent...')}
                  options={[
                    { id: 'clear', label: t('category.noParent', 'No Parent (Root Level)') },
                    ...buildSkillTreeForDropdown(skills)
                          .filter(s => !selectedIds.has(s.id))
                          .map(s => ({ id: s.id, label: s.name, prefix: '\u00A0'.repeat(s.depth * 4) }))
                  ]}
                />
                {!activeClientId && (
                  <SearchableSelect
                    className="flex-1 relative z-[60]"
                    value={bulkClientIdUpdate}
                    onChange={setBulkClientIdUpdate}
                    placeholder={t('category.newClientPlaceholder', 'New Client...')}
                    options={[
                      { id: 'system', label: t('category.systemNoClient', 'System') },
                      ...Object.entries(clientNames).map(([id, name]) => ({ id, label: name }))
                    ]}
                  />
                )}
              </div>
            }
            onUpdate={handleBulkUpdate}
            updateLabel={t('common.updateSelected')}
            extraMenuItems={null}
          />
        </AnimatePresence>
      }
      filterSlot={
        <StandardFilterBar 
          search={skillSearch}
          onSearchChange={setSkillSearch}
          placeholder={t('skill.searchSkills')}
        >
          {!activeClientId && (
            <div className="flex items-center gap-2 relative z-[40]">
              <div className="hidden sm:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                 <Building2 className="w-4 h-4" />
                 <span>{t('category.sourceType', 'Source Type')}:</span>
              </div>
              <SearchableSelect 
                className="w-32 sm:w-48"
                value={clientFilter} 
                onChange={setClientFilter}
                placeholder={t('category.sourceType', 'Source')}
                options={[
                  { id: '', label: t('common.all', 'All'), isDefault: true },
                  { id: 'system', label: t('common.system', 'System') },
                  ...Object.entries(clientNames).map(([id, name]) => ({ id, label: name }))
                ]}
              />
            </div>
          )}
  
          {viewMode === 'table' && (
             <button 
              onClick={() => setShowColFilters(!showColFilters)} 
              className={`flex items-center justify-center px-3 sm:px-4 h-[42px] rounded-xl border font-bold text-sm transition-all shadow-sm whitespace-nowrap ${showColFilters ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
              title={showColFilters ? t('common.hideFilters', 'Hide Filters') : t('common.columnFilters', 'Column Filters')}
            >
              <Filter className="w-4 h-4" /> 
              <span className="hidden sm:inline ml-2">{showColFilters ? t('common.hideFilters', 'Hide Filters') : t('common.columnFilters', 'Column Filters')}</span>
            </button>
          )}
        </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination 
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={allRenderableSkills.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
        />
      }
    >
      {viewMode === 'table' ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600 min-w-[800px]">
              <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                <tr>
                   <th className="px-4 py-3 w-[40px]">
                    <div className="flex items-center justify-center">
                      <input type="checkbox" checked={selectedIds.size === paginatedSkills.length && paginatedSkills.length > 0} onChange={toggleSelectAll} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                    </div>
                  </th>
                  <th className={`w-[80px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>
                    <button onClick={() => {
                      if (expandedSkillIds.size > 0) {
                        setExpandedSkillIds(new Set());
                      } else {
                        setExpandedSkillIds(new Set(skills.map(s => s.id)));
                      }
                    }} className="p-1 hover:bg-slate-200 rounded cursor-pointer transition-colors" title={t('common.toggleFullTree', 'Toggle full tree')}>
                      {expandedSkillIds.size > 0 ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                    </button>
                  </th>
                  <Th columnKey="name" className={`w-auto min-w-[200px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.name')}</Th>
                  <Th className={`w-[100px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('category.qCount')}</Th>
                  {!activeClientId && <Th className={`w-[120px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('category.client')}</Th>}
                  <Th columnKey="description" className={`w-[250px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.description')}</Th>
                  <Th columnKey="createdAt" className={`w-[130px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.createdAt')}</Th>
                  <th className={`w-[100px] px-4 text-right ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.actions')}</th>
                </tr>
                {showColFilters && (
                  <tr className="bg-slate-50/50 border-b border-slate-100/50">
                    <td></td>
                    <td className="px-4 pt-1 pb-3"></td>
                    <td className="px-4 pt-1 pb-3"><input type="text" placeholder={t('common.filterNamePlaceholder', 'Filter name...')} value={colFilters['skill_name'] || ''} onChange={e => setColFilters(p => ({...p, skill_name: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>
                    <td className="px-4 pt-1 pb-3"></td>
                    {!activeClientId && <td className="px-4 pt-1 pb-3"></td>}
                    <td className="px-4 pt-1 pb-3"><input type="text" placeholder={t('common.filterDescPlaceholder', 'Filter desc...')} value={colFilters['skill_description'] || ''} onChange={e => setColFilters(p => ({...p, skill_description: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>
                    <td className="px-4 pt-1 pb-3"></td>
                    <td className="px-4 pt-1 pb-3"></td>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedSkills.map(s => {
                   const hasChildren = skills.some(child => child.parentId === s.id);
                   const isExpanded = expandedSkillIds.has(s.id);
                   const depth = (s as any).depth || 0;
                   const isSelected = selectedIds.has(s.id);
                   return (
                   <tr key={s.id} className={`hover:bg-slate-50 transition-colors ${isSelected ? 'bg-yellow-50' : ''}`}>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center">
                          <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(s.id)} className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500" />
                        </div>
                      </td>
                      <td className="py-3 px-4" style={{ width: '120px' }}>
                        <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 24}px` }}>
                           {hasChildren ? (
                              <button onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedSkillIds(prev => {
                                    const next = new Set(prev);
                                    if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
                                    return next;
                                  });
                              }} className="p-1 hover:bg-slate-200 rounded cursor-pointer">
                                {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                              </button>
                           ) : <span className="inline-block w-6 text-slate-300 text-center text-xs">└</span>}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">{s.name}</td>
                      <td className="py-3 px-4 font-medium text-slate-600">
                        {questions.filter(q => q.skills?.includes(s.id)).length}
                      </td>
                      {!activeClientId && (
                        <td className="py-3 px-4">
                          {s.clientId ? (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 max-w-fit truncate">
                              <Building2 className="w-2.5 h-2.5" />
                              {clientNames[s.clientId] || t('common.loading', 'Loading...')}
                            </div>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">{t('common.system', 'System')}</span>
                          )}
                        </td>
                      )}
                      <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{s.description || '-'}</td>
                      <td className="py-3 px-4 whitespace-nowrap">{s.createdAt?.toDate ? s.createdAt.toDate().toLocaleDateString('en-GB') : 'N/A'}</td>
                      <td className="py-3 px-4">
                         <div className="flex items-center justify-end gap-1">
                             <button onClick={(e) => { e.stopPropagation(); openEditModal(s); }} className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"><Edit2 className="w-4 h-4" /></button>
                             <button onClick={(e) => { e.stopPropagation(); showConfirm(t('skill.deleteSkillTitle', 'Delete Skill'), t('skill.deleteSkillConfirm', 'Are you sure you want to delete this skill?'), async () => await TaxonomyService.deleteSkill(s.id)); }} className="p-1.5 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                         </div>
                      </td>
                   </tr>
                )})}
                {paginatedSkills.length === 0 && (
                  <tr>
                    <td colSpan={activeClientId ? 7 : 8} className="py-8">
                       <EmptyState 
                         title={t('skill.noSkillsFound')} 
                         message={t('skill.noSkillsMsg')} 
                       />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      <div className={viewMode === 'card' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" : "space-y-2"}>
        {paginatedSkills.map(s => {
          const path = getSkillPath(s.id);
          const isSelected = selectedIds.has(s.id);
          return (
          <div key={s.id} onClick={() => toggleSelect(s.id)} className={`bg-white rounded-2xl border transition-all cursor-pointer flex items-center justify-between hover:shadow-md relative overflow-hidden ${isSelected ? 'border-blue-500 bg-blue-50/30' : 'border-slate-100 shadow-sm hover:border-blue-200'} ${viewMode === 'card' ? 'p-4 sm:p-5 flex-col gap-3 items-start text-left' : 'px-5 py-3'}`}>
            {viewMode === 'card' && (
              <div className={`absolute top-4 sm:top-5 right-4 sm:right-5 w-5 h-5 rounded flex items-center justify-center border shrink-0 transition-colors ${isSelected ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-300'}`}>
                {isSelected && <CheckCircle className="w-3.5 h-3.5" />}
              </div>
            )}
            <div className={`flex items-center w-full ${viewMode === 'card' ? 'gap-0 text-left' : 'gap-4 text-left'}`}>
               {viewMode !== 'card' && (
                 <div className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 ${isSelected ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-300'}`}>
                  {isSelected && <CheckCircle className="w-3.5 h-3.5" />}
                </div>
               )}
              <div className={`flex-1 min-w-0 ${viewMode === 'card' ? 'pr-8' : ''}`}>
                {!activeClientId && (
                  <div className="mb-2">
                    {s.clientId ? (
                      <div className="flex items-center gap-1 text-[10px] sm:text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 flex-wrap rounded-lg border border-blue-100 uppercase tracking-tighter max-w-fit">
                        <Building2 className="w-3 sm:w-3.5 h-3 sm:h-3.5 shrink-0" />
                        <span className="truncate">{clientNames[s.clientId] || t('category.client', 'Client')}</span>
                      </div>
                    ) : (
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-100/50 px-2 py-1 flex-wrap rounded-lg border border-indigo-200 block max-w-fit">{t('common.system', 'System')}</span>
                    )}
                  </div>
                )}
                <h3 className="font-bold text-slate-800 text-sm sm:text-base leading-tight pr-4">{s.name}</h3>
                <div className="flex items-center gap-1.5 mt-2 opacity-70 text-[10px] sm:text-xs text-slate-500 font-medium">
                  <Folder className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate" title={path}>{path}</span>
                </div>
                {s.description && viewMode === 'card' && <p className="text-[11px] sm:text-xs text-slate-500 mt-2 font-medium line-clamp-2">{s.description}</p>}
              </div>
            </div>
            <div className={`flex items-center gap-1 shrink-0 ${viewMode === 'card' ? 'w-full justify-end pt-3 border-t border-slate-100' : ''}`} onClick={e => e.stopPropagation()}>
              <button title={t('common.clone', 'Clone')} onClick={() => handleClone(s)} className="p-1.5 text-slate-400 hover:text-indigo-600 bg-slate-50 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"><Copy className="w-3.5 sm:w-4 h-3.5 sm:h-4" /></button>
              <button title={t('common.edit', 'Edit')} onClick={() => openEditModal(s)} className="p-1.5 text-slate-400 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"><Edit2 className="w-3.5 sm:w-4 h-3.5 sm:h-4" /></button>
              <button title={t('common.delete', 'Delete')} onClick={() => showConfirm(t('skill.deleteSkillTitle', 'Delete Skill'), t('skill.deleteSkillConfirm', 'Delete skill?'), async () => await TaxonomyService.deleteSkill(s.id))} className="p-1.5 text-slate-400 hover:text-red-500 bg-slate-50 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"><Trash2 className="w-3.5 sm:w-4 h-3.5 sm:h-4" /></button>
            </div>
          </div>
        )})}
        {paginatedSkills.length === 0 && (
          <div className="col-span-full">
            <EmptyState 
              title={t('skill.noSkillsFound')} 
              message={t('skill.noSkillsMsg')} 
            />
          </div>
        )}
      </div>
      )}
    </StandardPageLayout>

      {/* Standard Entry/Edit Form Modal */}
      <StandardModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingSkill ? t('skill.editSkill') : t('skill.addSkill')}
        maxWidthClass="max-w-lg"
        footerActions={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors whitespace-nowrap">{t('common.cancel')}</button>
            <button 
              type="submit" 
              form="skill-form" 
              disabled={!newSkillName.trim()} 
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-all shadow-md shadow-blue-500/20 active:scale-95 whitespace-nowrap"
            >
              {editingSkill ? t('common.saveChanges') : t('skill.addSkill')}
            </button>
          </>
        }
      >
        <form id="skill-form" onSubmit={handleSaveSkill} className="space-y-4 sm:space-y-5">
          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('skill.skillName')} *</label>
            <input autoFocus type="text" required value={newSkillName} onChange={e => setNewSkillName(e.target.value)} placeholder="..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm font-medium" />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('common.description')}</label>
            <textarea value={newSkillDesc} onChange={e => setNewSkillDesc(e.target.value)} placeholder="..." rows={3} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 min-h-[80px] resize-none transition-all text-sm font-medium" />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('skill.parentSkill')}</label>
            <div>
              <SearchableSelect
                value={newSkillParentId}
                onChange={setNewSkillParentId}
                placeholder={t('skill.parentSkill')}
                menuWidth="100%"
                className="w-full"
                options={[
                  { id: '', label: t('category.noParent'), isDefault: true },
                  ...modalDropdownSkills.map(s => ({
                    id: s.id,
                    label: s.name,
                    prefix: s.depth > 0 ? Array(s.depth * 4).fill('\u00A0').join('') + '└ ' : ''
                  }))
                ]}
              />
            </div>
          </div>
        </form>
      </StandardModal>


      {/* Smart Import Modal */}
      <AnimatePresence>
        {isSmartImportOpen && (
          <SmartSkillImportModal 
            isOpen={isSmartImportOpen} 
            onClose={() => setIsSmartImportOpen(false)}
            onSuccess={() => {
              fetchData(false);
              toast.success("Skills refreshed");
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
};
