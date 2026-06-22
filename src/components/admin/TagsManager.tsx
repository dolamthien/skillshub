import toast from 'react-hot-toast';
import { EmptyState } from '../ui/EmptyState';
import React, { useState, useMemo, useEffect } from 'react';
import { auth } from '../../lib/firebase';
import { QuestionTag } from '../../types';
import { Tag, Edit2, Plus, Trash2, LayoutDashboard, Menu, Table as TableIcon, X, Search, CheckCircle, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, Building2, Filter } from 'lucide-react';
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

interface TagsManagerProps {
  tags: QuestionTag[];
  viewMode: 'card' | 'list' | 'table';
  setViewMode: (mode: 'card' | 'list' | 'table') => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export const TagsManager: React.FC<TagsManagerProps> = ({
  tags,
  viewMode,
  setViewMode,
  showConfirm
}) => {
  const { activeClientId, setPageTitle } = useAuth();
  const { t } = useTranslation();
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
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [editingTag, setEditingTag] = useState<QuestionTag | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkClientIdUpdate, setBulkClientIdUpdate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'name', direction: 'asc' });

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

  const filteredTags = useMemo(() => {
    return tags.filter(t => {
      const matchesSearch = t.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesClient = !clientFilter || (clientFilter === 'all' ? true : (clientFilter === 'system' ? !t.clientId : t.clientId === clientFilter));
      return matchesSearch && matchesClient;
    });
  }, [tags, searchTerm, clientFilter]);

  useEffect(() => {
    setPageTitle(`${t('tag.tags')} (${filteredTags.length})`);
  }, [filteredTags.length, setPageTitle, t]);

  const sortedTags = useMemo(() => {
        const items = [...filteredTags];
    if (sortConfig) {
      items.sort((a, b) => {
        let valA: any = a[sortConfig.key as keyof QuestionTag] || '';
        let valB: any = b[sortConfig.key as keyof QuestionTag] || '';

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
  }, [filteredTags, sortConfig]);

  const paginatedTags = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedTags.slice(start, start + itemsPerPage);
  }, [sortedTags, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(sortedTags.length / itemsPerPage);

  // Reset page
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, tags.length]);

  const handleSaveTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    try {
      await TaxonomyService.saveTag(editingTag?.id || null, {
        name: newTagName.trim(),
        createdBy: auth.currentUser?.email || 'Unknown',
      }, activeClientId);

      setEditingTag(null);
      setNewTagName('');
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save tag');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error('Max 500 records');
      return;
    }
    showConfirm('Delete Bulk Tags', `Delete ${selectedIds.size} tags?`, async () => {
      try {
        await TaxonomyService.bulkDeleteTags(Array.from(selectedIds));
        setSelectedIds(new Set());
      } catch (err) {
        console.error(err);
        toast.error('Failed to delete some tags.');
      }
    });
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error('Chỉ có thể cập nhật tối đa 500 mục một lần.');
      return;
    }
    
    if (!bulkClientIdUpdate) {
      toast.error('Vui lòng chọn Client cần cập nhật!');
      return;
    }

    try {
      await TaxonomyService.bulkUpdateClient('tags', Array.from(selectedIds), bulkClientIdUpdate === 'system' ? null : bulkClientIdUpdate);
      setSelectedIds(new Set());
      setBulkClientIdUpdate('');
      toast.success("Cập nhật Client cho các tag thành công!");
    } catch (err) {
      console.error(err);
      toast.error('Lỗi khi cập nhật Client hàng loạt.');
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedTags.length && paginatedTags.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedTags.map(t => t.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const openNewTagModal = () => {
    setEditingTag(null);
    setNewTagName('');
    setIsModalOpen(true);
  };

  const openEditTagModal = (t: QuestionTag) => {
    setEditingTag(t);
    setNewTagName(t.name);
    setIsModalOpen(true);
  };

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          onNewItem={openNewTagModal}
          newItemLabel={t('tag.newTag')}
          extraActions={
            <div className="flex-1 flex items-center justify-start overflow-hidden">
               <h2 className="hidden sm:flex text-xl font-bold text-slate-800 items-center gap-2 truncate">
                <Tag className="w-5 h-5 text-blue-600 shrink-0" />
                <span>{t('tag.tags')}</span>
                <span className="text-sm font-medium text-slate-500 ml-1">({sortedTags.length})</span>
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
          placeholder={t('tag.searchTags')}
        >
          {!activeClientId && (
            <div className="flex items-center gap-2 relative z-[40]">
              <div className="hidden sm:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                <Filter className="w-4 h-4" />
                <span>{t('category.sourceType', 'Source')}:</span>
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
        </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination 
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredTags.length}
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
                    <input type="checkbox" checked={selectedIds.size === paginatedTags.length && paginatedTags.length > 0} onChange={toggleSelectAll} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                  </div>
                </th>
                <Th columnKey="name" className="py-3 px-4 w-auto min-w-[200px]">{t('common.name')}</Th>
                {!activeClientId && <Th className="py-3 px-4 w-[120px]">{t('category.client')}</Th>}
                <Th columnKey="createdBy" className="py-3 px-4 w-[150px]">{t('common.createdBy')}</Th>
                <Th columnKey="createdAt" className="py-3 px-2 w-[130px] whitespace-nowrap">{t('common.createdAt')}</Th>
                <th className="py-3 px-4 text-right w-[100px]">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedTags.map(tag => (
                <tr key={tag.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.has(tag.id) ? 'bg-yellow-50' : ''}`}>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center">
                      <input type="checkbox" checked={selectedIds.has(tag.id)} onChange={() => toggleSelect(tag.id)} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                    </div>
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">{tag.name}</td>
                  {!activeClientId && (
                    <td className="py-3 px-4">
                      {tag.clientId ? (
                        <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 max-w-fit truncate">
                          <Building2 className="w-2.5 h-2.5" />
                          {clientNames[tag.clientId] || t('common.loading', 'Loading...')}
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">{t('common.system', 'System')}</span>
                      )}
                    </td>
                  )}
                  <td className="py-3 px-4 text-slate-500">{tag.createdBy || t('common.unknown', 'Unknown')}</td>
                  <td className="py-3 px-4">{tag.createdAt?.toDate ? tag.createdAt.toDate().toLocaleDateString('en-GB') : 'N/A'}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1">
                      <button title={t('common.edit', 'Edit')} onClick={(e) => { e.stopPropagation(); openEditTagModal(tag); }} className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors"><Edit2 className="w-4 h-4" /></button>
                      <button title={t('common.delete', 'Delete')} onClick={(e) => { e.stopPropagation(); showConfirm(t('tag.deleteTagTitle', 'Delete Tag'), t('tag.deleteTagConfirm', 'Delete tag?'), async () => await TaxonomyService.deleteTag(tag.id)); }} className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {paginatedTags.length === 0 && (
                <tr>
                  <td colSpan={activeClientId ? 5 : 6} className="py-8">
                     <EmptyState 
                       title={t('tag.noTagsFound')} 
                       message={t('tag.noTagsMsg')} 
                     />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={viewMode === 'card' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-2"}>
          {paginatedTags.map(tag => {
            const isSelected = selectedIds.has(tag.id);
            return (
              <div key={tag.id} onClick={() => toggleSelect(tag.id)} className={`bg-white rounded-2xl border transition-all cursor-pointer flex items-center justify-between hover:shadow-md ${isSelected ? 'border-blue-500 bg-blue-50/30' : 'border-slate-100 shadow-sm'} ${viewMode === 'card' ? 'p-6 flex-col gap-4' : 'px-5 py-3'}`}>
                <div className={`flex items-center w-full ${viewMode === 'card' ? 'flex-col justify-center text-center' : 'gap-4 text-left'}`}>
                  <div className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 ${isSelected ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-300'}`}>
                    {isSelected && <CheckCircle className="w-3.5 h-3.5" />}
                  </div>
                  <div className={`flex items-center justify-center rounded-xl bg-purple-50 text-purple-600 ${viewMode === 'card' ? 'w-10 h-10 mb-2' : 'w-10 h-10'}`}><Tag className="w-4 h-4"/></div>
                  <div>
                    {!activeClientId && (
                      <div className="mb-1">
                        {tag.clientId ? (
                          <div className="flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-lg border border-blue-100 uppercase tracking-tighter max-w-fit">
                            <Building2 className="w-3 h-3" />
                            {clientNames[tag.clientId] || t('category.client', 'Client')}
                          </div>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-100/50 px-2 py-1 rounded-lg border border-indigo-200 block max-w-fit">{t('common.system', 'System')}</span>
                        )}
                      </div>
                    )}
                    <h3 className="font-bold text-slate-800">{tag.name}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">{tag.createdBy || t('common.unknown', 'Unknown')}</p>
                  </div>
                </div>
                <div className={`flex items-center gap-2 ${viewMode === 'card' ? 'w-full justify-center pt-4 border-t border-slate-50' : ''}`} onClick={e => e.stopPropagation()}>
                  <button title={t('common.edit', 'Edit')} onClick={() => openEditTagModal(tag)} className="p-2 text-slate-400 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 rounded-lg transition-all"><Edit2 className="w-4 h-4" /></button>
                  <button title={t('common.delete', 'Delete')} onClick={() => showConfirm(t('tag.deleteTagTitle', 'Delete Tag'), t('tag.deleteTagConfirm', 'Delete tag?'), async () => await TaxonomyService.deleteTag(tag.id))} className="p-2 text-slate-400 hover:text-red-500 bg-slate-50 hover:bg-red-50 rounded-lg transition-all"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            );
          })}
          {paginatedTags.length === 0 && (
             <div className="col-span-full">
               <EmptyState 
                 title={t('tag.noTagsFound')} 
                 message={t('tag.noTagsMsg')} 
               />
             </div>
          )}
        </div>
      )}
    </StandardPageLayout>

      {/* Tag Modal */}
      <StandardModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTag ? t('tag.editTag') : t('tag.addTag')}
        maxWidthClass="max-w-lg"
        footerActions={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors whitespace-nowrap">{t('common.cancel')}</button>
            <button type="submit" form="tag-form" disabled={!newTagName.trim()} className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-all shadow-md shadow-blue-500/20 active:scale-95 whitespace-nowrap">{editingTag ? t('common.saveChanges') : t('tag.addTag')}</button>
          </>
        }
      >
        <form id="tag-form" onSubmit={handleSaveTag} className="space-y-4 sm:space-y-5">
          <div>
            <label className="block text-[13px] font-bold text-slate-700 mb-1">{t('tag.tagName')}</label>
            <input type="text" autoFocus required value={newTagName} onChange={e => setNewTagName(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm font-medium" placeholder="..." />
          </div>
        </form>
      </StandardModal>
    </>
  );
};
