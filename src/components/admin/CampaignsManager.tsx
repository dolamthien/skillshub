import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import { Campaign, Test } from '../../types';
import { CampaignService } from '../../services/campaignService';
import { ClientService } from '../../services/clientService';
import { Plus, Edit2, Trash2, Search, Link as LinkIcon, ExternalLink, Calendar, Users, Eye, Building2, Filter, Check, X, Copy, ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { EmptyState } from '../ui/EmptyState';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardPageLayout } from '../ui/StandardPageLayout';
import { StandardModal } from '../ui/StandardModal';
import { SearchableSelect } from '../ui/SearchableSelect';
import { useTranslation } from 'react-i18next';

function useOnClickOutside(ref: React.RefObject<any>, handler: (event: MouseEvent | TouchEvent) => void) {
  useEffect(() => {
    const listener = (event: MouseEvent | TouchEvent) => {
      if (!ref.current || ref.current.contains(event.target as Node)) {
        return;
      }
      handler(event);
    };
    document.addEventListener('mousedown', listener);
    document.addEventListener('touchstart', listener);
    return () => {
      document.removeEventListener('mousedown', listener);
      document.removeEventListener('touchstart', listener);
    };
  }, [ref, handler]);
}

function MultiTestSelector({ tests, selectedIds, onChange }: { tests: Test[], selectedIds: string[], onChange: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = React.useRef<HTMLDivElement>(null);
  useOnClickOutside(ref, () => setOpen(false));

  const filteredTests = tests.filter(t => t.title.toLowerCase().includes(search.toLowerCase()));

  const toggleTest = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter(i => i !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button 
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 hover:bg-slate-50 transition-colors"
      >
        <span className="truncate max-w-[90%]">
          {selectedIds.length === 0 ? 'Select target tests...' : 
           selectedIds.length === 1 ? tests.find(t => t.id === selectedIds[0])?.title || '1 test selected' :
           `${selectedIds.length} tests selected`}
        </span>
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-50"><polyline points="6 9 12 15 18 9"></polyline></svg>
      </button>

      {open && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col max-h-[300px]">
          <div className="p-2 border-b border-slate-100 flex-shrink-0 bg-slate-50 rounded-t-xl">
            <input 
              autoFocus
              type="text" 
              placeholder="Search tests..." 
              value={search} 
              onChange={e => setSearch(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm outline-none focus:border-blue-500"
            />
          </div>
          <div className="overflow-y-auto p-1 flex-1">
            {filteredTests.length === 0 ? (
              <div className="p-3 text-sm text-slate-500 text-center">No tests found</div>
            ) : (
              filteredTests.map(t => {
                const isSelected = selectedIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTest(t.id)}
                    className="w-full flex items-center justify-between px-3 py-2 text-sm text-left hover:bg-slate-50 rounded-md transition-colors"
                  >
                    <span className={`truncate mr-2 ${isSelected ? 'font-bold text-blue-700' : 'text-slate-700'}`}>
                      {t.title}
                    </span>
                    {isSelected && <Check className="w-4 h-4 text-blue-600 flex-shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export const CampaignsManager = ({ tests, activeClientId, showConfirm }: { tests: Test[], activeClientId?: string, showConfirm: (title: string, message: string, onConfirm: () => void) => void }) => {
  const navigate = useNavigate();
  const { setPageTitle } = useAuth();
  const { t } = useTranslation();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'card' | 'list' | 'table'>('card');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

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
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [testIds, setTestIds] = useState<string[]>([]);
  const [accessCode, setAccessCode] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  const [clientNames, setClientNames] = useState<Record<string, string>>({});

  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds(new Set());
  }, [searchTerm, clientFilter, statusFilter, campaigns.length]);

  const fetchClientNames = async () => {
    if (!activeClientId) {
      try {
        const mapping = await ClientService.fetchClientNames();
        setClientNames(mapping);
      } catch (err) {
        console.error("Error fetching clients:", err);
      }
    }
  };

  const fetchCampaigns = async () => {
    try {
      let data = await CampaignService.fetchCampaigns(activeClientId || null);

      // Auto-migrate legacy campaigns
      const migratedData = [...data];
      let needsStateUpdate = false;
      for (const campaign of data) {
        let codeStr = campaign.accessCode ? campaign.accessCode.trim().toUpperCase() : null;
        if (codeStr && campaign.id !== codeStr) {
          try {
            const { id, ...docData } = campaign;
            await CampaignService.saveCampaign(codeStr, {
              ...docData,
              accessCode: codeStr,
            }, true);
            await CampaignService.deleteCampaign(campaign.id);
            
            const idx = migratedData.findIndex(c => c.id === campaign.id);
            if (idx >= 0) {
              migratedData[idx].id = codeStr;
              migratedData[idx].accessCode = codeStr;
            }
            needsStateUpdate = true;
          } catch(e) {
            console.error("Migration error", e);
          }
        }
      }

      data = migratedData;
      setCampaigns(data.sort((a,b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)));
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchClientNames();
    fetchCampaigns();
  }, [activeClientId]);

  const generateAccessCode = () => {
    const code = Math.random().toString(36).substring(2, 10).toUpperCase();
    setAccessCode(code);
  };

  const resetForm = () => {
    setEditingCampaign(null);
    setName('');
    setTestIds([]);
    setAccessCode('');
    setIsActive(true);
    setStartDate('');
    setEndDate('');
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedCampaigns.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedCampaigns.map(c => c.id)));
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

  const [bulkStatusUpdate, setBulkStatusUpdate] = useState<string>('');
  const [bulkClientUpdate, setBulkClientUpdate] = useState<string>('');

  const handleBulkUpdate = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'Max limit 500 items per action.'));
      return;
    }

    if (!bulkStatusUpdate && !bulkClientUpdate) {
      toast.error(t('common.reqStatus', 'Please select a Status or Client to update!'));
      return;
    }

    let message = `Update ${selectedIds.size} campaigns?`;
    if (bulkStatusUpdate && bulkClientUpdate) {
      message = `Update Status AND Client for ${selectedIds.size} campaigns?`;
    } else if (bulkStatusUpdate) {
      message = `Change status for ${selectedIds.size} campaigns to ${bulkStatusUpdate === 'active' ? t('campaign.active', 'Active') : t('campaign.inactive', 'Inactive')}?`;
    } else if (bulkClientUpdate) {
      message = `Change client for ${selectedIds.size} campaigns?`;
    }

    showConfirm(t('common.update', 'Update'), message, async () => {
      try {
        if (bulkStatusUpdate) {
          const newStatus = bulkStatusUpdate === 'active';
          await CampaignService.bulkUpdateStatus(Array.from(selectedIds), newStatus);
        }
        if (bulkClientUpdate) {
          const newClient = bulkClientUpdate === 'system' ? null : bulkClientUpdate;
          await CampaignService.bulkUpdateClient(Array.from(selectedIds), newClient);
        }
        
        toast.success(t('common.bulkUpdateSuccess', 'Successfully updated {{count}} items.', { count: selectedIds.size }));
        setSelectedIds(new Set());
        setBulkStatusUpdate('');
        setBulkClientUpdate('');
        fetchCampaigns();
      } catch (err) {
        console.error(err);
        toast.error(t('common.bulkUpdateFail', 'Bulk update failed.'));
      }
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.size > 500) { alert("Max limit 500 records per operation."); return; }
    showConfirm(t('common.delete', 'Delete'), `Are you sure you want to delete ${selectedIds.size} campaigns? This action cannot be undone.`, async () => {
      try {
        await CampaignService.bulkDeleteCampaigns(Array.from(selectedIds));
        toast.success(`Deleted ${selectedIds.size} campaigns`);
        setSelectedIds(new Set());
        fetchCampaigns();
      } catch (err) {
        console.error(err);
        toast.error('Failed to delete campaigns');
      }
    });
  };

  const openNewModal = () => {
    resetForm();
    generateAccessCode();
    setIsModalOpen(true);
  };

  const handleClone = async (c: Campaign) => {
    resetForm();
    setName(`${c.name} (Copy)`);
    setTestIds(c.testIds || (c.testId ? [c.testId] : []));
    setAccessCode('');
    setIsActive(false);
    setStartDate(c.startDate ? new Date(c.startDate).toISOString().slice(0, 16) : '');
    setEndDate(c.endDate ? new Date(c.endDate).toISOString().slice(0, 16) : '');
    generateAccessCode();
    setIsModalOpen(true);
  };

  const openEditModal = (c: Campaign) => {
    setEditingCampaign(c);
    setName(c.name);
    setTestIds(c.testIds || (c.testId ? [c.testId] : []));
    setAccessCode(c.accessCode);
    setIsActive(c.isActive);
    setStartDate(c.startDate ? new Date(c.startDate).toISOString().slice(0, 16) : '');
    setEndDate(c.endDate ? new Date(c.endDate).toISOString().slice(0, 16) : '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || testIds.length === 0 || !accessCode.trim()) return;

    try {
      const codeStr = accessCode.trim().toUpperCase();
      let payload: any = {
        name: name.trim(),
        testIds,
        accessCode: codeStr,
        isActive,
        startDate: startDate ? new Date(startDate).toISOString() : null,
        endDate: endDate ? new Date(endDate).toISOString() : null,
      };

      if (!editingCampaign) {
        if (activeClientId) {
          payload.clientId = activeClientId;
        }
        await CampaignService.saveCampaign(codeStr, payload, true);
      } else {
        if (editingCampaign.id !== codeStr) {
          await CampaignService.deleteCampaign(editingCampaign.id);
          payload.createdAt = editingCampaign.createdAt;
          if (activeClientId && !payload.clientId) {
            payload.clientId = activeClientId;
          }
          await CampaignService.saveCampaign(codeStr, payload, true);
        } else {
          if (activeClientId && !payload.clientId) {
            payload.clientId = activeClientId;
          }
          await CampaignService.saveCampaign(codeStr, payload, false);
        }
      }
      
      setIsModalOpen(false);
      fetchCampaigns();
    } catch (err) {
      console.error("Failed to save campaign", err);
    }
  };

  const handleDelete = (id: string, name: string) => {
    showConfirm('Delete Campaign', `Are you sure you want to delete "${name}"? This action cannot be undone.`, async () => {
      try {
        await CampaignService.deleteCampaign(id);
        fetchCampaigns();
      } catch (err) {
        console.error(err);
        toast.error('Failed to delete campaign');
      }
    });
  };

  const filteredCampaigns = campaigns.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          c.accessCode.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesClient = !clientFilter || (clientFilter === 'all' ? true : (clientFilter === 'system' ? !c.clientId : c.clientId === clientFilter));
    const matchesStatus = statusFilter === 'all' ? true : statusFilter === 'active' ? c.isActive : !c.isActive;
    return matchesSearch && matchesClient && matchesStatus;
  });

  useEffect(() => {
    setPageTitle(`${t('campaign.campaigns')} (${filteredCampaigns.length})`);
  }, [filteredCampaigns.length, setPageTitle, t]);

  const paginatedCampaigns = filteredCampaigns.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const getCampaignUrl = (code: string) => {
    return `${window.location.origin}/campaign/${code}`;
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          onNewItem={openNewModal}
          newItemLabel={t('campaign.newCampaign')}
          extraActions={
            <h2 className="hidden sm:flex text-xl font-bold text-slate-800 items-center gap-2 truncate">
              <LinkIcon className="w-5 h-5 text-blue-600 shrink-0" />
              <span>{t('campaign.campaignList')}</span>
              <span className="text-sm font-medium text-slate-500 ml-1">({filteredCampaigns.length})</span>
            </h2>
          }
        />
      }
      bulkActionsSlot={
        <AnimatePresence>
          <StandardBulkBar 
            selectedCount={selectedIds.size}
            onClear={() => setSelectedIds(new Set())}
            onDelete={handleBulkDelete}
            onUpdate={handleBulkUpdate}
            updateLabel="Update Selected"
            isActionsOpen={isBulkActionsOpen}
            setIsActionsOpen={setIsBulkActionsOpen}
            bulkUpdateSlot={
              <div className="grid grid-cols-1 lg:flex lg:flex-row gap-2 w-full lg:max-w-xl relative z-[60]">
                <SearchableSelect
                  className="w-full lg:flex-1"
                  value={bulkClientUpdate}
                  onChange={setBulkClientUpdate}
                  placeholder={`${t('common.update', 'Update')} ${t('category.client', 'Client')}...`}
                  options={[
                    { id: 'system', label: t('common.system', 'System') },
                    ...Object.entries(clientNames).map(([id, name]) => ({ id, label: name }))
                  ]}
                />
                <SearchableSelect
                  className="w-full lg:flex-1"
                  value={bulkStatusUpdate}
                  onChange={setBulkStatusUpdate}
                  placeholder={`${t('common.update', 'Update')} ${t('test.status', 'Status')}...`}
                  options={[
                    { id: 'active', label: t('campaign.active', 'Active') },
                    { id: 'inactive', label: t('campaign.inactive', 'Inactive') }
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
          placeholder={t('campaign.searchCampaigns', 'Search campaigns...')}
        >
          <div className="flex flex-row items-center gap-2 w-full sm:w-auto">
            <div className="flex flex-1 sm:flex-initial items-center gap-2 relative z-[41]">
              <div className="hidden lg:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                <Filter className="w-4 h-4" />
                <span>{t('test.status', 'Status')}:</span>
              </div>
              <SearchableSelect 
                className="w-full sm:w-36"
                value={statusFilter} 
                onChange={(val: any) => setStatusFilter(val)}
                placeholder={t('test.status', 'Status')}
                options={[
                  { id: 'all', label: t('question.allStatus', 'All Status'), isDefault: true },
                  { id: 'active', label: t('campaign.active', 'Active') },
                  { id: 'inactive', label: t('campaign.inactive', 'Inactive') }
                ]}
              />
            </div>

            {!activeClientId && (
              <div className="flex flex-1 sm:flex-initial items-center gap-2 relative z-[40]">
                <div className="hidden lg:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                  <Building2 className="w-4 h-4" />
                  <span>{t('category.client', 'Client')}:</span>
                </div>
                <SearchableSelect 
                  className="w-full sm:w-44"
                  value={clientFilter} 
                  onChange={setClientFilter}
                  placeholder={t('category.client', 'Client')}
                  options={[
                    { id: '', label: 'All', isDefault: true },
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
          totalPages={Math.ceil(filteredCampaigns.length / itemsPerPage)}
          totalItems={filteredCampaigns.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
        />
      }
    >

      {/* Select All on Page - only show if items exist */}
      {paginatedCampaigns.length > 0 && (
        <div className="flex items-center gap-2 mb-2 ml-1">
          <input 
            type="checkbox" 
            id="select-all-page"
            checked={selectedIds.size === paginatedCampaigns.length && paginatedCampaigns.length > 0} 
            onChange={toggleSelectAll} 
            className="w-4 h-4 text-blue-600 rounded border-slate-300 cursor-pointer" 
          />
          <label htmlFor="select-all-page" className="text-sm font-semibold text-slate-500 cursor-pointer">{t('common.selectAllOnPage', 'Select All on Page')}</label>
        </div>
      )}

      {viewMode === 'card' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
           {paginatedCampaigns.map(c => {
               const campaignTestIds = c.testIds || (c.testId ? [c.testId] : []);
               const targetTests = tests.filter(t => campaignTestIds.includes(t.id));
               return (
                <div key={c.id} className={`group bg-white rounded-3xl border ${selectedIds.has(c.id) ? 'border-blue-500 ring-4 ring-blue-500/10' : 'border-slate-200'} shadow-sm flex flex-col hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden`}>
                   
                   <div className="p-5 flex-1 relative">
                     <div className="absolute top-5 right-5 z-10 flex flex-col gap-2 items-end">
                        <span className={`px-2.5 py-1 inline-flex text-[10px] sm:text-xs leading-5 font-bold uppercase tracking-wider rounded-lg border shadow-sm ${c.isActive ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                           {c.isActive ? t('campaign.active', 'Active') : t('campaign.inactive', 'Inactive')}
                        </span>
                        
                        {!activeClientId && (
                          c.clientId ? (
                            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-1 rounded-lg border border-blue-200 shadow-sm max-w-[120px] truncate" title={clientNames[c.clientId]}>
                               <Building2 className="w-3 h-3 min-w-[12px]" />
                               <span className="truncate">{clientNames[c.clientId] || '...'}</span>
                            </div>
                          ) : (
                            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 shadow-sm">{t('common.system', 'System')}</span>
                          )
                        )}
                     </div>

                     <div className="flex items-start gap-3 w-[calc(100%-80px)]">
                        <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => toggleSelect(c.id)} className="w-5 h-5 text-blue-600 rounded-lg border-slate-300 mt-0.5 cursor-pointer" />
                        <div>
                           <h3 className="font-extrabold text-slate-900 text-lg leading-tight group-hover:text-blue-600 transition-colors line-clamp-2">{c.name}</h3>
                           <div className="text-xs font-semibold text-slate-500 mt-2 flex flex-wrap items-center gap-2">
                              {c.startDate || c.endDate ? (
                                 <span className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                                   <Calendar className="w-3 h-3 text-slate-400"/> 
                                   {c.startDate ? new Date(c.startDate).toLocaleDateString() : 'Now'} - {c.endDate ? new Date(c.endDate).toLocaleDateString() : 'Forever'}
                                 </span>
                              ) : (
                                <span className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100 text-slate-400">
                                   <Calendar className="w-3 h-3"/> 
                                   {t('campaign.noTimeLimit', 'No time limit')}
                                </span>
                              )}
                           </div>
                        </div>
                     </div>
                     
                     <div className="mt-5 space-y-3">
                        <div className="flex items-center gap-2">
                           <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center border border-blue-100">
                              <ExternalLink className="w-4 h-4 text-blue-600" />
                           </div>
                           <div className="flex-1 min-w-0">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('test.tests', 'Tests')}</p>
                              {targetTests.length > 0 ? (
                                 <p className="text-sm font-bold text-slate-700 truncate" title={targetTests.map(t => t.title).join('\n')}>
                                    {targetTests.length === 1 ? targetTests[0].title : `${targetTests.length} ${t('campaign.testsSelected', 'tests')}`}
                                 </p>
                              ) : (
                                 <p className="text-sm font-bold text-red-500 truncate">No tests attached</p>
                              )}
                           </div>
                        </div>
                     </div>
                   </div>
                   
                   <div className="p-4 bg-slate-50 border-t border-slate-100/60 mt-auto">
                     <div className="flex flex-col sm:flex-row items-center gap-3 justify-between">
                       <div className="flex bg-white rounded-xl p-1.5 border border-slate-200/60 shadow-sm w-full sm:w-auto items-center flex-1 min-w-0">
                          <span className="font-mono text-sm font-bold text-slate-700 px-2 truncate flex-1">{c.accessCode}</span>
                          <button onClick={() => copyToClipboard(getCampaignUrl(c.accessCode))} className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap" title={t('campaign.copyUrl', 'Copy URL')}>
                            {t('campaign.copyUrl', 'Copy URL')}
                          </button>
                       </div>
                       <div className="flex items-center gap-1.5 shrink-0 ml-auto justify-end w-full sm:w-auto">
                          <button onClick={() => navigate('/campaign/' + c.accessCode)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-white border border-transparent hover:border-indigo-100 rounded-xl transition-all hover:shadow-sm" title="Preview Campaign" >
                             <ExternalLink className="w-[18px] h-[18px]" />
                          </button>
                          <button onClick={() => handleClone(c)} className="p-2 text-slate-400 hover:text-green-600 hover:bg-white border border-transparent hover:border-green-100 rounded-xl transition-all hover:shadow-sm" title="Clone">
                             <Copy className="w-[18px] h-[18px]" />
                          </button>
                          <button onClick={() => openEditModal(c)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-white border border-transparent hover:border-blue-100 rounded-xl transition-all hover:shadow-sm" title="Edit">
                             <Edit2 className="w-[18px] h-[18px]" />
                          </button>
                          <button onClick={() => handleDelete(c.id, c.name)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-white border border-transparent hover:border-red-100 rounded-xl transition-all hover:shadow-sm" title="Delete">
                             <Trash2 className="w-[18px] h-[18px]" />
                          </button>
                       </div>
                     </div>
                   </div>
                </div>
               );
             })}
        </div>
      )}

      {viewMode === 'list' && (
        <div className="space-y-4">
          {paginatedCampaigns.map(c => {
             const campaignTestIds = c.testIds || (c.testId ? [c.testId] : []);
             const targetTests = tests.filter(t => campaignTestIds.includes(t.id));
             return (
              <div key={c.id} className={`bg-white rounded-xl border ${selectedIds.has(c.id) ? 'border-blue-500 bg-blue-50/20' : 'border-slate-200'} p-4 hover:shadow-md transition-all flex flex-col sm:flex-row items-start sm:items-center gap-4`}>
                <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => toggleSelect(c.id)} className="w-4 h-4 text-blue-600 rounded border-slate-300 mt-1 sm:mt-0" />
                <div className="flex-1 min-w-0 w-full sm:w-auto">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="font-bold text-slate-900 text-base">{c.name}</h3>
                    <span className={`px-2 py-0.5 inline-flex text-[10px] leading-5 font-semibold rounded-full ${c.isActive ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-800'}`}>
                       {c.isActive ? t('campaign.active', 'Active') : t('campaign.inactive', 'Inactive')}
                    </span>
                    {!activeClientId && (
                      c.clientId ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 max-w-fit truncate">
                          <Building2 className="w-2.5 h-2.5 min-w-[10px]" />
                          <span className="truncate">{clientNames[c.clientId] || '...'}</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">{t('common.system', 'System')}</span>
                      )
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 w-full truncate">
                    {targetTests.length > 0 ? (
                       <span>{t('test.tests', 'Tests')}: {targetTests.length === 1 ? targetTests[0].title : `${targetTests.length} ${t('campaign.testsSelected', 'tests')}`} | </span>
                    ) : ''}
                    {c.startDate || c.endDate ? (
                       <span>{c.startDate ? new Date(c.startDate).toLocaleDateString() : 'Now'} - {c.endDate ? new Date(c.endDate).toLocaleDateString() : 'Forever'}</span>
                    ) : <span>{t('campaign.noTimeLimit', 'No time limit')}</span>}
                    {' | URL: '} <span className="font-mono text-slate-800 font-bold">{c.accessCode}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0 w-full sm:w-auto mt-3 sm:mt-0 pt-3 sm:pt-0 border-t border-slate-100 sm:border-0 justify-end">
                    <button onClick={() => navigate('/campaign/' + c.accessCode)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Preview Campaign" >
                       <ExternalLink className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleClone(c)} className="p-2 text-slate-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors" title="Clone">
                       <Copy className="w-4 h-4" />
                    </button>
                    <button onClick={() => openEditModal(c)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="Edit">
                       <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(c.id, c.name)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                       <Trash2 className="w-4 h-4" />
                    </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'table' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="py-3 px-4 font-semibold text-slate-600 text-sm w-[40px]">
                    <input type="checkbox" checked={paginatedCampaigns.length > 0 && selectedIds.size === paginatedCampaigns.length} onChange={toggleSelectAll} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
                  </th>
                  <th className="py-3 px-4 font-semibold text-slate-600 text-sm w-auto min-w-[200px]">{t('common.name')}</th>
                  {!activeClientId && <th className="py-3 px-4 font-semibold text-slate-600 text-sm w-[120px]">{t('category.client')}</th>}
                  <th className="py-3 px-4 font-semibold text-slate-600 text-sm w-[180px]">Target test</th>
                  <th className="py-3 px-4 font-semibold text-slate-600 text-sm w-[200px]">Access code / URL</th>
                  <th className="py-3 px-4 font-semibold text-slate-600 text-sm w-[120px]">{t('campaign.status') || 'Status'}</th>
                  <th className="py-3 px-4 font-semibold text-slate-600 text-sm text-right w-[100px]">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedCampaigns.length === 0 ? (
                  <tr>
                    <td colSpan={activeClientId ? 6 : 7} className="py-8">
                       <EmptyState 
                         title={t('campaign.noCampaignsFound')} 
                         message={t('campaign.noCampaignsMsg')} 
                       />
                    </td>
                  </tr>
                ) : paginatedCampaigns.map(c => {
                  const campaignTestIds = c.testIds || (c.testId ? [c.testId] : []);
                  const targetTests = tests.filter(t => campaignTestIds.includes(t.id));
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-4 px-4">
                        <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => toggleSelect(c.id)} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                          {c.startDate || c.endDate ? (
                            <span className="flex items-center gap-1"><Calendar className="w-3 h-3"/> {c.startDate ? new Date(c.startDate).toLocaleDateString() : 'Now'} - {c.endDate ? new Date(c.endDate).toLocaleDateString() : 'Forever'}</span>
                          ) : t('campaign.noTimeLimit', 'No time limit')}
                        </div>
                      </td>
                      {!activeClientId && (
                        <td className="py-4 px-4">
                          {c.clientId ? (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 max-w-fit truncate">
                              <Building2 className="w-2.5 h-2.5 min-w-[10px]" />
                              <span className="truncate">{clientNames[c.clientId] || '...'}</span>
                            </div>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">{t('common.system', 'System')}</span>
                          )}
                        </td>
                      )}
                      <td className="py-4 px-4 font-medium text-slate-700 relative group">
                        {targetTests.length > 0 ? (
                          targetTests.length === 1 ? (
                            <span className="truncate block max-w-[180px]">{targetTests[0].title}</span>
                          ) : (
                            <span className="truncate block max-w-[180px] text-blue-600 cursor-help" title={targetTests.map(t => t.title).join('\n')}>
                              {targetTests.length} {t('campaign.testsSelected', 'tests')} ({t('campaign.randomized', 'Randomized')})
                            </span>
                          )
                        ) : (
                          <span className="text-red-500 text-xs line-through">Test missing</span>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm bg-slate-100 px-2 py-1 rounded text-slate-800 font-bold">{c.accessCode}</span>
                          <button onClick={() => copyToClipboard(getCampaignUrl(c.accessCode))} className="text-blue-600 hover:text-blue-800 text-xs font-bold whitespace-nowrap" title={t('campaign.copyUrl', 'Copy URL')}>{t('campaign.copyUrl', 'Copy URL')}</button>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className={`px-2 py-1 inline-flex text-[10px] leading-5 font-bold uppercase tracking-wider rounded-lg border shadow-sm ${c.isActive ? 'bg-green-50 border-green-200 text-green-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                          {c.isActive ? t('campaign.active', 'Active') : t('campaign.inactive', 'Inactive')}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right space-x-1 whitespace-nowrap">
                        <button onClick={() => navigate('/campaign/' + c.accessCode)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors inline-block" title="Preview Campaign" >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleClone(c)} className="p-2 text-slate-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors inline-block" title="Clone">
                          <Copy className="w-4 h-4" />
                        </button>
                        <button onClick={() => openEditModal(c)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors inline-block" title="Edit">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(c.id, c.name)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors inline-block" title="Delete">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </StandardPageLayout>

      {/* Modal Form */}
      <StandardModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCampaign ? t('campaign.editCampaign') : t('campaign.newCampaign')}
        maxWidthClass={testIds.length > 1 ? 'max-w-4xl' : 'max-w-2xl'}
        bodyClassName="p-0 overflow-hidden flex-1 min-h-0 flex flex-col md:flex-row"
        footerActions={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors whitespace-nowrap">{t('common.cancel')}</button>
            <button type="submit" form="campaign-form" disabled={!name.trim() || testIds.length === 0 || !accessCode} className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-all shadow-md shadow-blue-500/20 active:scale-95 whitespace-nowrap">
              {editingCampaign ? t('common.saveChanges') : t('common.save')}
            </button>
          </>
        }
      >
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 bg-slate-50/50 md:bg-slate-50 slim-scrollbar">
          <form id="campaign-form" onSubmit={handleSave} className="space-y-4">
            
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3 sm:space-y-4">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Basic Details</div>
              
              <div>
                <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5 truncate">{t('common.name')} *</label>
                <input autoFocus required type="text" value={name} onChange={e => setName(e.target.value)} placeholder="..." className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm bg-slate-50 focus:bg-white transition-colors" />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5 truncate">{t('campaign.targetTest', 'Target Test *')}</label>
                <MultiTestSelector 
                  tests={tests}
                  selectedIds={testIds}
                  onChange={setTestIds}
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <div className="flex-1">
                  <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5 truncate">{t('campaign.accessCode', 'Access Code *')}</label>
                  <div className="flex gap-2">
                    <input required type="text" value={accessCode} onChange={e => setAccessCode(e.target.value.toUpperCase().replace(/\s/g, ''))} className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm font-mono font-bold bg-slate-50 focus:bg-white transition-colors" />
                    <button type="button" onClick={generateAccessCode} className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs whitespace-nowrap border border-slate-200 transition-colors">{t('campaign.regenerate', 'Re-generate')}</button>
                  </div>
                </div>
                <div className="shrink-0 flex items-start sm:items-end sm:pb-1">
                   <label className="flex items-center gap-2 sm:gap-3 p-1.5 sm:p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group">
                      <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} className="w-4 h-4 sm:w-4.5 sm:h-4.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                      <span className="text-[13px] sm:text-[14px] font-bold text-slate-700 cursor-pointer">{t('campaign.markAsActive', 'Mark as Active')}</span>
                   </label>
                </div>
              </div>
            </div>

            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3 sm:space-y-4">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">{t('campaign.period')}</div>
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <div className="flex-1">
                  <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5 truncate">{t('campaign.startTime')} ({t('campaign.optional', 'Optional')})</label>
                  <input type="datetime-local" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm bg-slate-50 focus:bg-white transition-colors" />
                </div>
                <div className="flex-1">
                  <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5 truncate">{t('campaign.endTime')} ({t('campaign.optional', 'Optional')})</label>
                  <input type="datetime-local" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm bg-slate-50 focus:bg-white transition-colors" />
                </div>
              </div>
            </div>

          </form>
        </div>
        
        {testIds.length > 1 && (
          <div className="flex-none sm:hidden md:flex flex-col w-full md:w-72 lg:w-80 border-t md:border-t-0 md:border-l border-slate-100 bg-slate-50 shrink-0 min-h-0">
            <div className="p-3 sm:p-4 border-b border-slate-100 bg-white/50 backdrop-blur-sm sticky top-0 shrink-0">
              <h4 className="text-[13px] font-bold text-slate-800 flex items-center gap-1.5">
                <Check className="w-4 h-4 text-blue-600" />
                {t('campaign.selectedTests', 'Selected Tests')} ({testIds.length})
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {t('campaign.randomDescription', 'Candidates will receive a randomly selected assessment from this list.')}
              </p>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-2 slim-scrollbar">
              <AnimatePresence>
                {tests.filter(t => testIds.includes(t.id)).map(t => (
                  <motion.div 
                    key={t.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200 shadow-sm flex items-center gap-2 sm:gap-3 group hover:border-blue-200 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-bold text-slate-800 truncate leading-snug" title={t.title}>{t.title}</div>
                    </div>
                    <button 
                      type="button" 
                      onClick={() => setTestIds(testIds.filter(id => id !== t.id))}
                      className="text-slate-400 hover:text-red-500 transition-colors p-1.5 rounded-lg hover:bg-red-50 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 bg-slate-50 sm:bg-transparent"
                      title="Remove test"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        )}
      </StandardModal>
    </>
  );
};
