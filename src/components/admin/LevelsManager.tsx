import toast from 'react-hot-toast';
import { EmptyState } from '../ui/EmptyState';
import React, { useState, useMemo, useEffect } from 'react';
import { QuestionLevel } from '../../types';
import { LayoutDashboard, Menu, Table as TableIcon, Plus, Edit2, Trash2, X, Search, CheckCircle, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, Layers, Building2, Filter } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

import { TaxonomyService } from '../../services/taxonomyService';
import { ClientService } from '../../services/clientService';
import { useTranslation } from 'react-i18next';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardPageLayout } from '../ui/StandardPageLayout';
import { StandardModal } from '../ui/StandardModal';
import { SearchableSelect } from '../ui/SearchableSelect';

interface LevelsManagerProps {
  levels: QuestionLevel[];
  viewMode: 'card' | 'list' | 'table';
  setViewMode: (mode: 'card' | 'list' | 'table') => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export const LevelsManager: React.FC<LevelsManagerProps> = ({
  levels,
  viewMode,
  setViewMode,
  showConfirm
}) => {
  const { activeClientId, setPageTitle } = useAuth();
  const { t } = useTranslation();
  const [clientNames, setClientNames] = useState<Record<string, string>>({});

  // Fetch client names if in system context (activeClientId is null)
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
  const [newLevelName, setNewLevelName] = useState('');
  const [newLevelValue, setNewLevelValue] = useState('');
  const [newLevelDesc, setNewLevelDesc] = useState('');
  const [editingLevel, setEditingLevel] = useState<QuestionLevel | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkClientIdUpdate, setBulkClientIdUpdate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'value', direction: 'asc' });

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

  const filteredLevels = useMemo(() => {
    if (!levels) return [];
    return levels.filter(l => {
      const matchesSearch = (l.name || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesClient = !clientFilter || (clientFilter === 'all' ? true : (clientFilter === 'system' ? !l.clientId : l.clientId === clientFilter));
      return matchesSearch && matchesClient;
    });
  }, [levels, searchTerm, clientFilter]);

  useEffect(() => {
    setPageTitle(`${t('level.levels')} (${filteredLevels.length})`);
  }, [filteredLevels.length, setPageTitle, t]);

  const sortedLevels = useMemo(() => {
    const items = [...filteredLevels];
    if (sortConfig) {
      items.sort((a, b) => {
        let valA: any = a[sortConfig.key as keyof QuestionLevel];
        let valB: any = b[sortConfig.key as keyof QuestionLevel];

        if (sortConfig.key === 'createdAt') {
          valA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          valB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        }

        if (valA === valB) return 0;
        if (valA === undefined || valA === null) return 1;
        if (valB === undefined || valB === null) return -1;

        if (sortConfig.key === 'value') {
          const numA = parseFloat(valA as string) || 0;
          const numB = parseFloat(valB as string) || 0;
          return sortConfig.direction === 'asc' ? numA - numB : numB - numA;
        }
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortConfig.direction === 'asc' 
            ? valA.localeCompare(valB) 
            : valB.localeCompare(valA);
        }
        
        return sortConfig.direction === 'asc' 
          ? (valA < valB ? -1 : 1) 
          : (valA < valB ? 1 : -1);
      });
    } else {
      items.sort((a, b) => {
        const valA = parseFloat(a.value as unknown as string) || 0;
        const valB = parseFloat(b.value as unknown as string) || 0;
        if (valA !== valB) return valA - valB;
        return (a.name || '').localeCompare(b.name || '');
      });
    }
    return items;
  }, [filteredLevels, sortConfig]);

  const paginatedLevels = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedLevels.slice(start, start + itemsPerPage);
  }, [sortedLevels, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(sortedLevels.length / itemsPerPage);

  // Reset page on search
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, levels.length]);

  const handleSaveLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLevelName.trim() || !newLevelValue.trim()) return;
    try {
      await TaxonomyService.saveLevel(editingLevel?.id || null, {
        name: newLevelName.trim(),
        value: newLevelValue.trim(),
        description: newLevelDesc.trim(),
      }, activeClientId);

      setEditingLevel(null);
      setNewLevelName('');
      setNewLevelValue('');
      setNewLevelDesc('');
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save level');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'Max limit 500 items per action.'));
      return;
    }
    showConfirm('Delete Selected Levels', `Are you sure you want to delete ${selectedIds.size} levels?`, async () => {
      try {
        await TaxonomyService.bulkDeleteLevels(Array.from(selectedIds));
        setSelectedIds(new Set());
      } catch (err) {
        console.error(err);
        toast.error('Failed to delete some levels.');
      }
    });
  };
  
  const handleBulkUpdate = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'Max limit 500 items per action.'));
      return;
    }
    
    if (!bulkClientIdUpdate) {
      toast.error(t('common.reqClient', 'Please select a Client to update!'));
      return;
    }

    try {
      await TaxonomyService.bulkUpdateClient('levels', Array.from(selectedIds), bulkClientIdUpdate === 'system' ? null : bulkClientIdUpdate);
      setSelectedIds(new Set());
      setBulkClientIdUpdate('');
      toast.success(t('common.bulkUpdateSuccess', 'Successfully updated {{count}} items.', { count: selectedIds.size }));
    } catch (err) {
      console.error(err);
      toast.error(t('common.bulkUpdateFail', 'Bulk update failed.'));
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedLevels.length && paginatedLevels.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedLevels.map(l => l.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const openNewModal = () => {
    setEditingLevel(null);
    setNewLevelName('');
    setNewLevelValue('');
    setNewLevelDesc('');
    setIsModalOpen(true);
  };

  const openEditModal = (lvl: QuestionLevel) => {
    setEditingLevel(lvl);
    setNewLevelName(lvl.name);
    setNewLevelValue(lvl.value || '');
    setNewLevelDesc(lvl.description || '');
    setIsModalOpen(true);
  };

  const seedDefaultLevels = async () => {
    showConfirm(t('level.seedTitle', 'Seed Default Levels'), t('level.seedConfirm', 'Do you want to seed default levels (★, ★★, ★★★, ★★★★, ★★★★★)?'), async () => {
      try {
        await TaxonomyService.seedDefaultLevels(activeClientId);
        toast.success(t('level.seedSuccess', 'Default levels seeded successfully!'));
      } catch (err: any) {
        console.error(err);
        toast.error(t('level.seedError', 'Failed to seed default levels: ') + err.message);
      }
    });
  };

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          onNewItem={openNewModal}
          newItemLabel={t('level.newLevel', 'New Level')}
          onSmartImport={seedDefaultLevels}
          smartImportLabel={t('level.seed', 'Seed')}
          extraActions={
            <div className="flex-1 flex items-center justify-start overflow-hidden gap-2">
               <h2 className="hidden sm:flex text-xl font-bold text-slate-800 items-center gap-2 truncate">
                <Layers className="w-5 h-5 text-blue-600 shrink-0" />
                <span>{t('nav.levels', 'Difficulty Levels')}</span>
                <span className="text-sm font-medium text-slate-500 ml-1">({sortedLevels.length})</span>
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
              setBulkClientIdUpdate('');
            }}
            onDelete={handleBulkDelete}
            onUpdate={handleBulkUpdate}
            updateLabel="Update Selected"
            isActionsOpen={isBulkActionsOpen}
            setIsActionsOpen={setIsBulkActionsOpen}
            bulkUpdateSlot={
              !activeClientId && (
                <div className="grid grid-cols-1 lg:flex lg:flex-row gap-2 w-full lg:max-w-xl relative z-[60]">
                  <SearchableSelect
                    className="w-full lg:flex-1"
                    value={bulkClientIdUpdate}
                    onChange={setBulkClientIdUpdate}
                    placeholder="New Client..."
                    options={[
                      { id: 'system', label: 'System' },
                      ...Object.entries(clientNames).map(([id, name]) => ({ id, label: name }))
                    ]}
                  />
                </div>
              )
            }
            extraMenuItems={null}
          />
        </AnimatePresence>
      }
      filterSlot={
        <StandardFilterBar 
          search={searchTerm}
          onSearchChange={setSearchTerm}
          placeholder={t('level.searchLevels', 'Search levels...')}
        >
          {!activeClientId && (
            <div className="flex items-center gap-2 relative z-[40]">
              <div className="hidden sm:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                <Filter className="w-4 h-4" />
                <span>{t('category.sourceType', 'Source')}</span>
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
        </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination 
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredLevels.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
        />
      }
    >
      {viewMode === 'table' ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600 min-w-[800px]">
            <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 w-[40px]">
                  <div className="flex items-center justify-center">
                    <input type="checkbox" checked={selectedIds.size === paginatedLevels.length && paginatedLevels.length > 0} onChange={toggleSelectAll} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                  </div>
                </th>
                <Th columnKey="name" className="py-3 px-4 w-auto min-w-[150px]">{t('common.name')}</Th>
                {!activeClientId && <Th columnKey="clientId" className="py-3 px-4 w-[120px]">{t('category.client')}</Th>}
                <Th columnKey="value" className="py-3 px-4 w-[80px]">{t('level.levelValue')}</Th>
                <Th columnKey="description" className="py-3 px-4 w-[200px]">{t('common.description')}</Th>
                <Th columnKey="createdAt" className="py-3 px-2 w-[130px] whitespace-nowrap">{t('common.createdAt')}</Th>
                <th className="py-3 px-4 text-right w-[100px]">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedLevels.map(lvl => (
                <tr key={lvl.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.has(lvl.id) ? 'bg-yellow-50' : ''}`}>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center">
                      <input type="checkbox" checked={selectedIds.has(lvl.id)} onChange={() => toggleSelect(lvl.id)} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                    </div>
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">{lvl.name}</td>
                  {!activeClientId && (
                    <td className="py-3 px-4">
                      {lvl.clientId ? (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-1 rounded-lg border border-blue-100 max-w-fit">
                          <Building2 className="w-3 h-3" />
                          {clientNames[lvl.clientId] || t('common.loading', 'Loading...')}
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">{t('common.system', 'System')}</span>
                      )}
                    </td>
                  )}
                  <td className="py-3 px-4 font-medium text-slate-700">{lvl.value}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis max-w-[300px]">{lvl.description || '-'}</td>
                  <td className="py-3 px-4">{lvl.createdAt?.toDate ? lvl.createdAt.toDate().toLocaleDateString('en-GB') : 'N/A'}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1">
                      <button title={t('common.edit', 'Edit')} onClick={(e) => { e.stopPropagation(); openEditModal(lvl); }} className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors"><Edit2 className="w-4 h-4" /></button>
                      <button title={t('common.delete', 'Delete')} onClick={(e) => { e.stopPropagation(); showConfirm(t('level.deleteLevelTitle', 'Delete Level'), t('level.deleteLevelConfirm', 'Delete level?'), async () => await TaxonomyService.deleteLevel(lvl.id)); }} className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {paginatedLevels.length === 0 && (
                <tr>
                  <td colSpan={activeClientId ? 7 : 8} className="py-8">
                     <EmptyState 
                       title={t('level.noLevelsFound')} 
                       message={t('level.noLevelsMsg')} 
                     />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={viewMode === 'card' ? "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4" : "space-y-2"}>
          {paginatedLevels.map(lvl => {
            const isSelected = selectedIds.has(lvl.id);
            return (
              <div key={lvl.id} onClick={() => toggleSelect(lvl.id)} className={`relative bg-white rounded-2xl border transition-all cursor-pointer flex items-center justify-between hover:shadow-md overflow-hidden ${isSelected ? 'border-blue-500 bg-blue-50/30' : 'border-slate-100 shadow-sm hover:border-blue-200'} ${viewMode === 'card' ? 'p-4 sm:p-5 flex-col gap-3 items-start text-left' : 'px-5 py-3'}`}>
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
                        {lvl.clientId ? (
                          <div className="flex items-center gap-1 text-[10px] sm:text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 flex-wrap rounded-lg border border-blue-100 uppercase tracking-tighter max-w-fit">
                            <Building2 className="w-3 sm:w-3.5 h-3 sm:h-3.5 shrink-0" />
                            <span className="truncate">{clientNames[lvl.clientId] || t('category.client', 'Client')}</span>
                          </div>
                        ) : (
                          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-100/50 px-2 py-1 flex-wrap rounded-lg border border-indigo-200 block max-w-fit">{t('common.system', 'System')}</span>
                        )}
                      </div>
                    )}
                    <h3 className="font-bold text-slate-800 text-sm sm:text-base leading-tight pr-4">{lvl.name} {lvl.value && <span className="text-xs font-semibold text-slate-400 shrink-0 ml-1">({lvl.value})</span>}</h3>
                    {lvl.description && (
                      <p className="text-[11px] sm:text-xs text-slate-500 line-clamp-2 mt-1 font-medium">{lvl.description}</p>
                    )}
                  </div>
                </div>
                <div 
                  className={`flex items-center gap-1 shrink-0 ${viewMode === 'card' ? 'w-full justify-end pt-3 border-t border-slate-100' : ''}`}
                  onClick={e => e.stopPropagation()}
                >
                  <button title={t('common.edit', 'Edit')} onClick={() => openEditModal(lvl)} className="p-1.5 text-slate-400 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"><Edit2 className="w-3.5 sm:w-4 h-3.5 sm:h-4"/></button>
                  <button title={t('common.delete', 'Delete')} onClick={() => showConfirm(t('level.deleteLevelTitle', 'Delete Level'), t('level.deleteLevelConfirm', 'Delete level?'), async () => await TaxonomyService.deleteLevel(lvl.id))} className="p-1.5 text-slate-400 hover:text-red-500 bg-slate-50 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"><Trash2 className="w-3.5 sm:w-4 h-3.5 sm:h-4"/></button>
                </div>
              </div>
            );
          })}
          {paginatedLevels.length === 0 && (
             <div className="col-span-full">
               <EmptyState 
                 title={t('level.noLevelsFound')} 
                 message={t('level.noLevelsMsg')} 
               />
             </div>
          )}
        </div>
      )}
    </StandardPageLayout>

      {/* Level Modal */}
      <StandardModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingLevel ? t('level.editLevel') : t('level.addLevel')}
        maxWidthClass="max-w-lg"
        footerActions={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors whitespace-nowrap">{t('common.cancel')}</button>
            <button 
              type="submit" 
              form="level-form" 
              disabled={!newLevelName.trim() || !newLevelValue.trim()} 
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 shadow-md shadow-blue-500/20 active:scale-95 transition-all whitespace-nowrap"
            >
              {editingLevel ? t('common.saveChanges') : t('level.addLevel')}
            </button>
          </>
        }
      >
        <form id="level-form" onSubmit={handleSaveLevel} className="space-y-4 sm:space-y-5">
          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('level.levelName')}</label>
            <input autoFocus type="text" value={newLevelName} onChange={e => setNewLevelName(e.target.value)} placeholder="..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm font-medium" />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('level.levelValue')}</label>
            <input type="text" value={newLevelValue} onChange={e => setNewLevelValue(e.target.value)} placeholder="..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm font-medium" />
            <p className="text-[11px] text-slate-500 mt-1">{t('level.levelValueDesc', 'This value is used for internal processing and storage.')}</p>
          </div>
          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('common.description')} {t('common.optional')}</label>
            <textarea value={newLevelDesc} onChange={e => setNewLevelDesc(e.target.value)} placeholder="..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 min-h-[80px] resize-none transition-all text-sm font-medium" />
          </div>
        </form>
      </StandardModal>
    </>
  );
};
