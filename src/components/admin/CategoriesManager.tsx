import toast from 'react-hot-toast';
import { EmptyState } from '../ui/EmptyState';
import React, { useState, useMemo, useEffect } from 'react';
import * as LucideIcons from 'lucide-react';
import { QuestionCategory, Question } from '../../types';
import { CheckCircle, Search, Filter, LayoutDashboard, Menu, Table as TableIcon, Plus, ChevronDown, ChevronRight, Edit2, Trash2, Folder, X, ChevronLeft, ArrowUp, ArrowDown, Building2, Copy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { SearchableSelect } from '../ui/SearchableSelect';
import { buildHierarchicalList } from '../../lib/utils';
import { TaxonomyService } from '../../services/taxonomyService';
import { ClientService } from '../../services/clientService';
import { SmartCategoryImportModal } from './SmartCategoryImportModal';
import { Wand2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardModal } from '../ui/StandardModal';
import { StandardPageLayout } from '../ui/StandardPageLayout';

const AVAILABLE_ICONS = Object.keys(LucideIcons).filter(key => 
  /^[A-Z][a-zA-Z0-9]+$/.test(key) && 
  key !== 'Icon' && 
  key !== 'LucideProps' && 
  key !== 'CreateLucideIcon' &&
  typeof (LucideIcons as any)[key] === 'object' || typeof (LucideIcons as any)[key] === 'function'
).filter(key => !['createReactComponent', 'defaultAttributes', 'LucideContext'].includes(key));

const CATEGORY_COLORS = [
  { id: 'blue', label: 'Xanh lam', colorClass: 'bg-blue-500' },
  { id: 'indigo', label: 'Chàm', colorClass: 'bg-indigo-500' },
  { id: 'violet', label: 'Tím Violet', colorClass: 'bg-violet-500' },
  { id: 'fuchsia', label: 'Hồng đậm', colorClass: 'bg-fuchsia-500' },
  { id: 'pink', label: 'Hồng', colorClass: 'bg-pink-500' },
  { id: 'rose', label: 'Hồng nhạt', colorClass: 'bg-rose-500' },
  { id: 'orange', label: 'Cam', colorClass: 'bg-orange-500' },
  { id: 'amber', label: 'Hổ phách', colorClass: 'bg-amber-500' },
  { id: 'emerald', label: 'Ngọc lục bảo', colorClass: 'bg-emerald-500' },
  { id: 'teal', label: 'Xanh mòng két', colorClass: 'bg-teal-500' },
  { id: 'sky', label: 'Xanh da trời', colorClass: 'bg-sky-500' }
];

interface CategoriesManagerProps {
  categories: QuestionCategory[];
  questions: Question[];
  viewMode: 'card' | 'list' | 'table';
  setViewMode: (mode: 'card' | 'list' | 'table') => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export const CategoriesManager: React.FC<CategoriesManagerProps> = ({
  categories,
  questions,
  viewMode,
  setViewMode,
  showConfirm
}) => {
  const { activeClientId, setPageTitle } = useAuth();
  const { t, i18n } = useTranslation();
  const [clientNames, setClientNames] = useState<Record<string, string>>({});

  
  useEffect(() => {
    if (!activeClientId) {
      const fetchClients = async () => {
        const mapping = await ClientService.fetchClientNames();
        const adjustedMapping: Record<string, string> = {};
        for (const [id, name] of Object.entries(mapping)) {
           adjustedMapping[id] = name === 'GLOBLAL' ? 'Global' : name;
        }
        setClientNames(adjustedMapping);
      };
      fetchClients();
    }
  }, [activeClientId]);

  const [isSmartImportModalOpen, setIsSmartImportModalOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('');
  const [isIconPickerOpen, setIsIconPickerOpen] = useState(false);
  const [iconSearchTerm, setIconSearchTerm] = useState('');
  const [newCategoryParentId, setNewCategoryParentId] = useState<string>('');
  const [parentCategorySearchTerm, setParentCategorySearchTerm] = useState('');
  const [isParentDropdownOpen, setIsParentDropdownOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<QuestionCategory | null>(null);
  const [categorySearch, setCategorySearch] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [showColFilters, setShowColFilters] = useState(false);
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [expandedCategoryIds, setExpandedCategoryIds] = useState<Set<string>>(new Set());

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkParentId, setBulkParentId] = useState<string>('');
  const [bulkParentSearch, setBulkParentSearch] = useState('');
  const [bulkClientId, setBulkClientId] = useState<string>('');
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

  const getCategoryPath = (categoryId: string | null): string => {
    let path: string[] = [];
    let currentId = categoryId;
    while (currentId) {
      const c = categories.find(c => c.id === currentId);
      if (c) {
        path.unshift(c.name);
        currentId = c.parentId || null;
      } else {
        break;
      }
    }
    return path.length > 0 ? path.join(' > ') : '/';
  };

  const handleClone = async (c: QuestionCategory) => {
     try {
       const { id, createdAt, ...cloneData } = c;
       await TaxonomyService.saveCategory(null, {
         ...cloneData,
         name: cloneData.name + ` (${t('common.copy', 'Copy')})`
       }, activeClientId);
       toast.success(t('category.cloneSuccess', 'Category cloned successfully!'));
     } catch (err) {
       console.error(err);
       toast.error(t('category.cloneError', 'Error cloning category.'));
     }
  };

  const filteredCategories = useMemo(() => {
    return categories.filter(c => {
      const matchesClient = !clientFilter || (clientFilter === 'all' ? true : (clientFilter === 'system' ? !c.clientId : c.clientId === clientFilter));
      if (!matchesClient) return false;

      if (categorySearch) {
        const term = categorySearch.toLowerCase();
        const matchesName = c.name.toLowerCase().includes(term);
        const matchesDesc = (c.description || '').toLowerCase().includes(term);
        if (!matchesName && !matchesDesc) return false;
      }
      if (colFilters['category_name'] && !c.name.toLowerCase().includes(colFilters['category_name'].toLowerCase())) return false;
      if (colFilters['category_desc'] && !(c.description || '').toLowerCase().includes(colFilters['category_desc'].toLowerCase())) return false;
      return true;
    });
  }, [categories, categorySearch, colFilters, clientFilter]);

  // Reset page when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [categorySearch, colFilters, categories.length, clientFilter]);

  const sortedCategories = useMemo(() => {
    const items = [...filteredCategories];
    if (sortConfig) {
      items.sort((a, b) => {
        let valA: any = a[sortConfig.key as keyof QuestionCategory] || '';
        let valB: any = b[sortConfig.key as keyof QuestionCategory] || '';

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
  }, [filteredCategories, sortConfig]);

  const buildCategoryTree = (items: QuestionCategory[], parentId: string | null = null, depth: number = 0, visitedIds: Set<string> = new Set(), initial: boolean = true): (QuestionCategory & { depth: number })[] => {
    const result: (QuestionCategory & { depth: number })[] = [];
    let children: QuestionCategory[] = [];
    if (initial) {
      children = items.filter(c => !c.parentId || !items.some(parent => parent.id === c.parentId));
    } else {
      children = items.filter(c => c.parentId === parentId);
    }
    
    // Use sortConfig even for tree levels
    if (sortConfig) {
      children.sort((a, b) => {
        let valA: any = a[sortConfig.key as keyof QuestionCategory] || '';
        let valB: any = b[sortConfig.key as keyof QuestionCategory] || '';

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
      if (expandedCategoryIds.has(child.id)) {
        result.push(...buildCategoryTree(items, child.id, depth + 1, newVisited, false));
      }
    }
    return result;
  };

  const allRenderableCategories = viewMode === 'table' ? buildCategoryTree(filteredCategories) : sortedCategories;
  
  const paginatedCategories = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return allRenderableCategories.slice(start, start + itemsPerPage);
  }, [allRenderableCategories, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(allRenderableCategories.length / itemsPerPage);

  useEffect(() => {
    setPageTitle(`${t('category.categories')} (${filteredCategories.length})`);
  }, [filteredCategories.length, setPageTitle, t]);

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedCategories.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedCategories.map(c => c.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'You can only update or delete a maximum of 500 items at a time due to system limits.'));
      return;
    }

    showConfirm(
      t('category.deleteBulkTitle', 'Delete Bulk Categories'),
      t('category.deleteBulkConfirm', `Are you sure you want to delete {{count}} categories? This will only succeed if the categories are empty.`, { count: selectedIds.size }),
      async () => {
        try {
          await TaxonomyService.bulkDeleteCategories(Array.from(selectedIds));
          toast.success(t('common.bulkDeleteSuccess', 'Successfully deleted {{count}} items.', { count: selectedIds.size }));
          setSelectedIds(new Set());
        } catch (err) {
          console.error(err);
          toast.error(t('category.bulkCategoryDeleteFail', 'Some categories could not be deleted (they might contain questions or have dependencies).'));
        }
      }
    );
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'You can only update or delete a maximum of 500 items at a time due to system limits.'));
      return;
    }

    if (!bulkParentId && !bulkClientId) {
      toast.error(t('common.reqTarget', 'Please provide the required change targets.'));
      return;
    }

    try {
      const promises: Promise<any>[] = [];
      
      if (bulkParentId) {
        promises.push(TaxonomyService.bulkUpdateCategoryParent(Array.from(selectedIds), bulkParentId === 'root' ? null : bulkParentId));
      }
      
      if (bulkClientId) {
        promises.push(TaxonomyService.bulkUpdateClient('categories', Array.from(selectedIds), bulkClientId === 'system' ? null : bulkClientId));
      }

      await Promise.all(promises);
      toast.success(t('common.bulkUpdateSuccess', 'Successfully updated {{count}} items.', { count: selectedIds.size }));
      setSelectedIds(new Set());
      setBulkParentId('');
      setBulkParentSearch('');
      setBulkClientId('');
    } catch (err) {
      console.error(err);
      toast.error(t('common.bulkUpdateFail', 'Bulk update failed.'));
    }
  };

  const buildCategoryTreeForDropdown = (items: QuestionCategory[], parentId: string | null = null, depth: number = 0, visitedIds: Set<string> = new Set()): (QuestionCategory & { depth: number })[] => {
    const result: (QuestionCategory & { depth: number })[] = [];
    const children = items.filter(c => (c.parentId || null) === parentId).sort((a, b) => a.name.localeCompare(b.name));
    for (const child of children) {
      if (visitedIds.has(child.id)) continue;
      const newVisited = new Set(visitedIds);
      newVisited.add(child.id);
      result.push({ ...child, depth });
      result.push(...buildCategoryTreeForDropdown(items, child.id, depth + 1, newVisited));
    }
    return result;
  };

  const parentCategoriesForDropdown = useMemo(() => {
    return buildCategoryTreeForDropdown(categories).filter(c => editingCategory ? c.id !== editingCategory.id : true);
  }, [categories, editingCategory]);

  const renderableCategories = viewMode === 'table' ? buildCategoryTree(paginatedCategories) : paginatedCategories;

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await TaxonomyService.saveCategory(editingCategory?.id || null, {
        name: newCategoryName.trim(),
        description: newCategoryDesc.trim(),
        icon: newCategoryIcon.trim(),
        color: newCategoryColor.trim(),
        parentId: newCategoryParentId || null
      }, activeClientId);

      setEditingCategory(null);
      setNewCategoryName('');
      setNewCategoryDesc('');
      setNewCategoryIcon('');
      setNewCategoryColor('');
      setNewCategoryParentId('');
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save category');
    }
  };

  const handleDeleteCategory = async (categoryId: string, isParent: boolean) => {
    const inUse = await TaxonomyService.isCategoryInUse(categoryId, categories);

    if (inUse) {
      toast.error(t('category.categoryInUse', 'Cannot delete this category or its sub-categories because it contains questions.'));
      return;
    }

    showConfirm(
      t('category.deleteTitle', 'Delete Category'),
      isParent ? t('category.deleteParentConfirm', 'Delete this parent category and all its empty sub-categories?') : t('category.deleteConfirm', 'Delete this category?'),
      async () => {
        try {
          if (isParent) {
            const subCategories = categories.filter(c => c.parentId === categoryId);
            const idsToDelete = [categoryId, ...subCategories.map(c => c.id)];
            await TaxonomyService.bulkDeleteCategories(idsToDelete);
          } else {
            await TaxonomyService.deleteCategory(categoryId);
          }
        } catch (err) {
          console.error(err);
        }
      }
    );
  };

  const openNewModal = () => {
    setEditingCategory(null);
    setNewCategoryName('');
    setNewCategoryDesc('');
    setNewCategoryIcon('');
    setNewCategoryColor('');
    setNewCategoryParentId('');
    setParentCategorySearchTerm('');
    setIsModalOpen(true);
  };

  const openEditModal = (c: QuestionCategory) => {
    setEditingCategory(c);
    setNewCategoryName(c.name);
    setNewCategoryDesc(c.description || '');
    setNewCategoryIcon(c.icon || '');
    setNewCategoryColor(c.color || '');
    setNewCategoryParentId(c.parentId || '');
    setParentCategorySearchTerm(categories.find(x => x.id === c.parentId)?.name || '');
    setIsModalOpen(true);
  };

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          onSmartImport={() => setIsSmartImportModalOpen(true)}
          onNewItem={openNewModal}
          newItemLabel={t('category.newCategory')}
          smartImportLabel={t('category.smartImport')}
          extraActions={
            <div className="flex-1 flex items-center justify-start overflow-hidden gap-2">
              <h2 className="hidden sm:flex text-lg sm:text-xl font-bold text-slate-800 items-center gap-2 truncate">
                <Folder className="w-5 h-5 text-blue-600 shrink-0" />
                <span>{t('category.categories')}</span>
                <span className="text-xs sm:text-sm font-medium text-slate-500 ml-1">({filteredCategories.length})</span>
              </h2>
              {viewMode === 'table' && (
                <button
                  type="button"
                  onClick={() => setShowColFilters(!showColFilters)}
                  className={`flex items-center justify-center gap-1.5 px-3 h-[36px] sm:h-[40px] rounded-xl border border-slate-200 font-bold text-sm transition-all shadow-sm whitespace-nowrap shrink-0 ${showColFilters ? 'bg-blue-50 border-blue-200 text-blue-600 border-none' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                  title={showColFilters ? t('common.hideFilters') : t('common.columnFilters')}
                >
                  <Filter className="w-4 h-4" /> 
                  <span className="hidden sm:inline">{showColFilters ? t('common.hideFilters').split(' ')[0] : t('common.filter')}</span>
                </button>
              )}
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
              setBulkParentId('');
              setBulkParentSearch('');
              setBulkClientId('');
            }}
            isActionsOpen={isBulkActionsOpen}
            setIsActionsOpen={setIsBulkActionsOpen}
            onUpdate={handleBulkUpdate}
            onDelete={handleBulkDelete}
            updateLabel={t('common.updateSelected')}
            bulkUpdateSlot={
              <div className="grid grid-cols-2 lg:flex lg:flex-row gap-2 w-full lg:max-w-xl">
                <SearchableSelect 
                  className="flex-1 relative z-[60]"
                  value={bulkParentId}
                  onChange={setBulkParentId}
                  placeholder={t('category.newParentPlaceholder', 'New Parent...')}
                  options={[
                    { id: 'root', label: t('category.noParent', 'No Parent (Root Level)') },
                    ...buildHierarchicalList(categories)
                      .filter(c => !selectedIds.has(c.id))
                      .map(c => ({ id: c.id, label: c.name, prefix: '\u00A0'.repeat((c as any).depth * 4) }))
                  ]}
                />
                {!activeClientId && (
                  <SearchableSelect
                    className="flex-1 relative z-[60]"
                    value={bulkClientId}
                    onChange={setBulkClientId}
                    placeholder={t('category.newClientPlaceholder', 'New Client...')}
                    options={[
                      { id: 'system', label: t('category.systemNoClient', 'System (No Client)') },
                      ...Object.entries(clientNames).map(([id, name]) => ({ id, label: name }))
                    ]}
                  />
                )}
              </div>
            }
            extraMenuItems={null}
          />
        </AnimatePresence>
      }
      filterSlot={
        <StandardFilterBar 
          search={categorySearch}
          onSearchChange={setCategorySearch}
          placeholder={t('category.searchCategories')}
        >
          {!activeClientId && (
            <div className="flex items-center gap-2 relative z-[40]">
              <div className="hidden sm:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                <Building2 className="w-4 h-4" />
                <span>Client:</span>
              </div>
              <SearchableSelect 
                className="w-32 sm:w-48"
                value={clientFilter} 
                onChange={setClientFilter}
                placeholder={t('category.client', 'Client')}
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
            type="button"
            onClick={() => setShowColFilters(!showColFilters)}
            className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 h-[42px] rounded-xl border border-slate-200 font-bold text-sm transition-all shadow-sm whitespace-nowrap shrink-0 ${showColFilters ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            title={showColFilters ? t('common.hideFilters', 'Hide Filters') : t('common.columnFilters', 'Column Filters')}
          >
            <Filter className="w-4 h-4" /> 
            <span className="hidden sm:inline">{showColFilters ? t('common.hideFilters', 'Hide Filters') : t('common.columnFilters', 'Column Filters')}</span>
            <span className="sm:hidden">Cols</span>
          </button>
        )}
      </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination 
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={allRenderableCategories.length}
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
                      <input 
                        type="checkbox" 
                        checked={selectedIds.size === paginatedCategories.length && paginatedCategories.length > 0} 
                        onChange={toggleSelectAll}
                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                      />
                    </div>
                  </th>
                  <th className={`w-[80px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>
                    <button onClick={() => {
                      if (expandedCategoryIds.size > 0) {
                        setExpandedCategoryIds(new Set());
                      } else {
                        setExpandedCategoryIds(new Set(categories.map(c => c.id)));
                      }
                    }} className="p-1 hover:bg-slate-200 rounded cursor-pointer transition-colors" title={t('common.toggleFullTree', 'Toggle full tree')}>
                      {expandedCategoryIds.size > 0 ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                    </button>
                  </th>
                  <Th columnKey="name" className={`w-auto min-w-[200px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.name')}</Th>
                  <Th className={`w-[60px] text-center px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>Icon</Th>
                  <Th className={`w-[100px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('category.qCount')}</Th>
                  {!activeClientId && <Th className={`w-[120px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('category.client')}</Th>}
                  <Th columnKey="description" className={`w-[250px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.description')}</Th>
                  <Th className={`w-[130px] px-4 ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.createdBy')}</Th>
                  <Th columnKey="createdAt" className={`w-[130px] px-2 whitespace-nowrap ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.createdAt')}</Th>
                  <th className={`w-[100px] px-4 text-right ${showColFilters ? 'pt-3 pb-1' : 'py-3'}`}>{t('common.actions')}</th>
                </tr>
                {showColFilters && (
                  <tr className="bg-slate-50/50 border-b border-slate-100/50">
                    <td></td>
                    <td className="px-4 pt-1 pb-3"></td>
                    <td className="px-4 pt-1 pb-3"><input type="text" placeholder={t('common.filterNamePlaceholder', 'Filter name...')} value={colFilters['category_name'] || ''} onChange={e => setColFilters(p => ({...p, category_name: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>
                    <td className="px-4 pt-1 pb-3"></td>
                    <td className="px-4 pt-1 pb-3"></td>
                    {!activeClientId && <td className="px-4 pt-1 pb-3"></td>}
                    <td className="px-4 pt-1 pb-3"><input type="text" placeholder={t('common.filterDescPlaceholder', 'Filter desc...')} value={colFilters['category_desc'] || ''} onChange={e => setColFilters(p => ({...p, category_desc: e.target.value}))} className="w-full px-2 py-1 text-xs border border-slate-200 rounded outline-none focus:border-blue-500 bg-white min-w-0" /></td>
                    <td className="px-4 pt-1 pb-3"></td>
                    <td className="px-4 pt-1 pb-3"></td>
                    <td className="px-4 pt-1 pb-3"></td>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-slate-100">
                {renderableCategories.map(cat => {
                   const hasChildren = categories.some(child => child.parentId === cat.id);
                   const isExpanded = expandedCategoryIds.has(cat.id);
                   const depth = (cat as any).depth || 0;
                   const isSelected = selectedIds.has(cat.id);
                   return (
                   <tr key={cat.id} className={`hover:bg-slate-50 transition-colors ${isSelected ? 'bg-yellow-50' : ''}`}>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center">
                          <input 
                            type="checkbox" 
                            checked={isSelected} 
                            onChange={() => toggleSelect(cat.id)}
                            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4" style={{ width: '120px' }}>
                        <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 24}px` }}>
                           {hasChildren ? (
                              <button onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedCategoryIds(prev => {
                                    const next = new Set(prev);
                                    if (next.has(cat.id)) next.delete(cat.id); else next.add(cat.id);
                                    return next;
                                 });
                              }} className="p-1 hover:bg-slate-200 rounded cursor-pointer">
                                {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                              </button>
                           ) : <span className="inline-block w-6 text-slate-300 text-center text-xs">└</span>}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {cat.name}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex justify-center items-center">
                          {(() => {
                            if (!cat.icon) return <span className="text-slate-300">-</span>;
                            const IconComp = (LucideIcons as any)[cat.icon as string];
                            return IconComp ? <IconComp className="w-5 h-5 text-slate-500" /> : <span className="text-slate-300">-</span>;
                          })()}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-600">
                        {questions.filter(q => q.categoryId === cat.id).length}
                      </td>
                      {!activeClientId && (
                        <td className="py-3 px-4">
                          {cat.clientId ? (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 max-w-fit truncate">
                              <Building2 className="w-2.5 h-2.5" />
                              {clientNames[cat.clientId] || 'Loading...'}
                            </div>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">System</span>
                          )}
                        </td>
                      )}
                      <td className="py-3 px-4 text-slate-500 max-w-[250px] truncate">{cat.description || '-'}</td>
                      <td className="py-3 px-4">{t('common.createdByAdmin', 'Created by Admin')}</td>
                      <td className="py-3 px-4 whitespace-nowrap">{cat.createdAt?.toDate ? cat.createdAt.toDate().toLocaleDateString(i18n.language === 'vi' ? 'vi-VN' : 'en-US') : t('common.na', 'N/A')}</td>
                      <td className="py-3 px-4">
                         <div className="flex items-center justify-end gap-1">
                            <button onClick={() => openEditModal(cat)} className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"><Edit2 className="w-4 h-4" /></button>
                            <button onClick={() => handleDeleteCategory(cat.id, !cat.parentId)} className="p-1.5 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                         </div>
                      </td>
                   </tr>
                )})}
                {renderableCategories.length === 0 && (
                  <tr>
                    <td colSpan={activeClientId ? 8 : 9} className="py-8">
                       <EmptyState 
                         title={t('category.noCategoriesFound')} 
                         message={t('category.noCategoriesMsg')} 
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
        {renderableCategories.map(cat => {
          const path = getCategoryPath(cat.id);
          const isSelected = selectedIds.has(cat.id);
          return (
          <div 
            key={cat.id} 
            onClick={() => toggleSelect(cat.id)}
            className={`bg-white rounded-2xl border transition-all cursor-pointer flex items-center justify-between hover:shadow-md relative overflow-hidden ${isSelected ? 'border-blue-500 bg-blue-50/30' : 'border-slate-100 shadow-sm hover:border-blue-200'} ${viewMode === 'card' ? 'p-4 sm:p-5 flex-col gap-3 items-start text-left' : 'px-5 py-3'}`}
          >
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
                    {cat.clientId ? (
                      <div className="flex items-center gap-1 text-[10px] sm:text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 flex-wrap rounded-lg border border-blue-100 uppercase tracking-tighter max-w-fit">
                        <Building2 className="w-3 sm:w-3.5 h-3 sm:h-3.5 shrink-0" />
                        <span className="truncate">{clientNames[cat.clientId] || t('category.client', 'Client')}</span>
                      </div>
                    ) : (
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-100/50 px-2 py-1 flex-wrap rounded-lg border border-indigo-200 block max-w-fit">{t('common.system', 'System')}</span>
                    )}
                  </div>
                )}
                <h3 className="font-bold text-slate-800 text-sm sm:text-base leading-tight pr-4 flex items-center gap-1.5">
                  {(() => {
                    if (!cat.icon) return null;
                    const IconComp = (LucideIcons as any)[cat.icon as string];
                    return IconComp ? <IconComp className="w-4 h-4 text-blue-500" /> : null;
                  })()}
                  {cat.name}
                </h3>
                {cat.description && (
                  <p className="text-[11px] sm:text-xs text-slate-500 line-clamp-1 mt-1 font-medium">{cat.description}</p>
                )}
                <div className="flex items-center gap-1.5 mt-2 opacity-70 text-[10px] sm:text-xs text-slate-500 font-medium">
                  <Folder className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate" title={path}>{path}</span>
                </div>
              </div>
            </div>
            <div 
              className={`flex items-center gap-1 shrink-0 ${viewMode === 'card' ? 'w-full justify-end pt-3 border-t border-slate-100' : ''}`}
              onClick={e => e.stopPropagation()}
            >
              <button title={t('common.edit', 'Edit')} onClick={() => openEditModal(cat)} className="p-1.5 text-slate-400 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"><Edit2 className="w-3.5 sm:w-4 h-3.5 sm:h-4"/></button>
              <button title={t('common.delete', 'Delete')} onClick={() => handleDeleteCategory(cat.id, false)} className="p-1.5 text-slate-400 hover:text-red-500 bg-slate-50 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"><Trash2 className="w-3.5 sm:w-4 h-3.5 sm:h-4"/></button>
            </div>
          </div>
        )})}
        {renderableCategories.length === 0 && (
          <div className="col-span-full">
            <EmptyState 
              title={t('category.noCategoriesFound')} 
              message={t('category.noCategoriesMsg')} 
            />
          </div>
        )}
      </div>
      )}
    </StandardPageLayout>

      {/* Category Modal */}
      <StandardModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCategory ? t('category.editCategory') : t('category.addCategory')}
        maxWidthClass="max-w-lg"
        footerActions={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors whitespace-nowrap">{t('common.cancel')}</button>
            <button 
              type="submit" 
              form="category-form" 
              disabled={!newCategoryName.trim()} 
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-all shadow-md shadow-blue-500/20 active:scale-95 whitespace-nowrap"
            >
              {editingCategory ? t('common.saveChanges') : t('category.addCategory')}
            </button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSaveCategory} className="space-y-4 sm:space-y-5">
          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('category.categoryName')}</label>
            <input 
              autoFocus 
              type="text" 
              value={newCategoryName} 
              onChange={e => setNewCategoryName(e.target.value)} 
              placeholder="e.g., Mathematics..." 
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm font-medium" 
            />
          </div>

          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-2">
              Icon (Lucide React Name) {t('common.optional', '(Optional)')}
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsIconPickerOpen(true)}
                className="w-[42px] h-[42px] shrink-0 flex items-center justify-center bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 hover:border-slate-300 transition-colors"
                title="Chọn Icon"
              >
                {(() => {
                  if (!newCategoryIcon) return <span className="text-sm font-medium text-slate-400">?</span>;
                  const IconComp = (LucideIcons as any)[newCategoryIcon];
                  return IconComp ? <IconComp className="w-5 h-5 text-slate-700" /> : <span className="text-sm font-medium text-slate-400">?</span>;
                })()}
              </button>
              <input 
                type="text" 
                value={newCategoryIcon} 
                onChange={e => setNewCategoryIcon(e.target.value)} 
                placeholder="e.g., Folder, Target, Briefcase..." 
                className="flex-1 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm font-medium h-[42px]" 
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-2">
              Màu danh mục {t('common.optional', '(Optional)')}
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map(c => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => setNewCategoryColor(c.id === newCategoryColor ? '' : c.id)}
                  className={`w-8 h-8 rounded-full ${c.colorClass} border-2 transition-transform hover:scale-110 ${newCategoryColor === c.id ? 'border-slate-800 scale-110 shadow-sm' : 'border-transparent'}`}
                />
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Màu được sử dụng để hiển thị icon ngoài dashboard Thí sinh.</p>
          </div>

          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('common.description')} {t('common.optional', '(Optional)')}</label>
            <textarea 
              value={newCategoryDesc} 
              onChange={e => setNewCategoryDesc(e.target.value)} 
              placeholder="..." 
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm font-medium min-h-[80px] resize-none" 
            />
          </div>
          
          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('category.parentCategory')}</label>
            <div>
              <SearchableSelect
                value={newCategoryParentId}
                onChange={setNewCategoryParentId}
                placeholder={t('common.selectOrType', 'Select or type to search...')}
                menuWidth="100%"
                className="w-full"
                options={[
                  { id: '', label: t('category.noParent'), isDefault: true },
                  ...parentCategoriesForDropdown.map(c => ({
                    id: c.id,
                    label: c.name,
                    prefix: c.depth > 0 ? Array(c.depth * 4).fill('\u00A0').join('') + '└ ' : ''
                  }))
                ]}
              />
            </div>
          </div>
        </form>
      </StandardModal>

      <SmartCategoryImportModal
        isOpen={isSmartImportModalOpen}
        onClose={() => setIsSmartImportModalOpen(false)}
        onSuccess={() => {
          setIsSmartImportModalOpen(false);
          // Optional: You could fetch here if needed, but since it's real-time, it should update automatically
        }}
      />

      <AnimatePresence>
        {isIconPickerOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm pointer-events-auto" 
              onClick={() => setIsIconPickerOpen(false)} 
            />
            
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 20 }} 
              className="relative bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[80vh] flex flex-col overflow-hidden pointer-events-auto"
            >
              <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <h3 className="text-lg font-bold text-slate-800">Chọn Icon</h3>
                <button onClick={() => setIsIconPickerOpen(false)} className="p-2 hover:bg-slate-100 rounded-full transition-colors relative z-10">
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>
              
              <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Tìm kiếm icon (tên tiếng Anh)..." 
                    value={iconSearchTerm}
                    onChange={e => setIconSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:border-blue-500 outline-none bg-white relative z-10"
                  />
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 content-visibility-auto">
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
                  {AVAILABLE_ICONS.filter(name => name.toLowerCase().includes(iconSearchTerm.toLowerCase())).slice(0, 200).map(iconName => {
                    const IconComp = (LucideIcons as any)[iconName];
                    if (!IconComp) return null;
                    
                    const isSelected = newCategoryIcon === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        title={iconName}
                        onClick={() => {
                          setNewCategoryIcon(iconName);
                          setIsIconPickerOpen(false);
                          setIconSearchTerm('');
                        }}
                        className={`aspect-square flex flex-col items-center justify-center p-2 rounded-xl transition-all ${isSelected ? 'bg-blue-50 border-2 border-blue-500 text-blue-600' : 'bg-slate-50 border border-slate-100 text-slate-600 hover:bg-slate-100 hover:border-slate-300'}`}
                      >
                        <IconComp className="w-5 h-5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
