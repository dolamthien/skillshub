import toast from 'react-hot-toast';
import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RoleService } from '../../services/roleService';
import { ClientService } from '../../services/clientService';
import { Role, SYSTEM_PERMISSIONS, CLIENT_PERMISSIONS } from '../../types';
import { Plus, Search, View, Edit, Trash2, Shield, Users, Layers, AlertCircle, X, Check, CheckCircle, FileText, Folder, Activity, Building2, ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { useAuth } from '../../contexts/AuthContext';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardPageLayout } from '../ui/StandardPageLayout';
import { StandardModal } from '../ui/StandardModal';

interface RoleManagerProps {
  type: 'system' | 'client';
  activeClientId?: string | null;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export function RoleManager({ type, activeClientId, showConfirm }: RoleManagerProps) {
  const { t } = useTranslation();
  const { setPageTitle } = useAuth();
  const [items, setItems] = useState<Role[]>([]);
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  
  const [viewMode, setViewMode] = useState<'card' | 'list' | 'table'>('card');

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
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Role | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  
  // Loading State
  const [loading, setLoading] = useState(true);

  // Form State
  const [formData, setFormData] = useState<Partial<Role>>({
    name: '',
    description: '',
    permissions: [],
    clientId: undefined,
  });

  const handleSort = (key: string) => {
    setSortConfig(current => {
      if (!current || current.key !== key) return { key, direction: 'asc' };
      if (current.direction === 'asc') return { key, direction: 'desc' };
      return null;
    });
  };

  const SortIcon = ({ columnKey }: { columnKey: string }) => {
    if (sortConfig?.key !== columnKey) return <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-400 transition-colors" />;
    return sortConfig.direction === 'asc' 
      ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" />
      : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />;
  };

  const availablePermissions = type === 'system' ? [...SYSTEM_PERMISSIONS, ...CLIENT_PERMISSIONS] : CLIENT_PERMISSIONS;

  useEffect(() => {
    if (type === 'client') {
      const fetchClients = async () => {
        try {
          const names = await ClientService.fetchClientNames();
          setClientNames(names);
        } catch (e) {
          console.error("Failed to fetch clients", e);
        }
      };
      fetchClients();
    }
  }, [type]);

  useEffect(() => {
    fetchData();
  }, [type, activeClientId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await RoleService.fetchRoles(type, activeClientId || null);
      setItems(data);
    } catch (error) {
      console.error("Error fetching roles:", error);
    } finally {
      setLoading(false);
    }
  };

  // Derived State (Filters + Search)
  const filteredItems = useMemo(() => {
    let result = items.filter(item => {
      const clientName = clientNames[item.clientId || ''] || '';
      const matchSearch = !search || item.name.toLowerCase().includes(search.toLowerCase()) || 
                          (item.description && item.description.toLowerCase().includes(search.toLowerCase())) ||
                          (type === 'client' && !activeClientId && clientName.toLowerCase().includes(search.toLowerCase()));
                          
      const matchClientFilter = !clientFilter || item.clientId === clientFilter;
                          
      return matchSearch && matchClientFilter;
    });

    if (sortConfig) {
      result.sort((a, b) => {
        let aVal: any = a[sortConfig.key as keyof Role];
        let bVal: any = b[sortConfig.key as keyof Role];

        if (sortConfig.key === 'permissions') {
          aVal = a.permissions?.length || 0;
          bVal = b.permissions?.length || 0;
        } else if (sortConfig.key === 'clientId') {
          aVal = clientNames[a.clientId || ''] || a.clientId || '';
          bVal = clientNames[b.clientId || ''] || b.clientId || '';
        }

        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [items, search, clientNames, type, activeClientId, clientFilter, sortConfig]);

  useEffect(() => {
    const title = type === 'system' ? 'System Roles' : 'Client Roles';
    setPageTitle(`${title} (${filteredItems.length})`);
  }, [filteredItems.length, type, setPageTitle]);

  // Derived State (Pagination)
  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, items.length, clientFilter]);

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedItems.map(item => item.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleDeleteMany = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error("Max limit 500 items for bulk deletion.");
      return;
    }
    
    // Prevent delete system defaults
    const itemsToDelete = items.filter(i => selectedIds.has(i.id));
    if (itemsToDelete.some(i => i.isSystemDefault)) {
      toast.error("Cannot delete system default roles.");
      return;
    }

    showConfirm('Delete Roles', `Are you sure you want to delete ${selectedIds.size} roles?`, async () => {
      try {
        await RoleService.bulkDeleteRoles(Array.from(selectedIds));
        setSelectedIds(new Set());
        fetchData();
      } catch (error: any) {
        toast.error("Delete failed: " + error.message);
      }
    });
  };

  const openForm = (item?: Role) => {
    if (item && item.isSystemDefault) {
       toast.error("Cannot edit system default roles directly. They are read-only.");
    }
    
    if (item) {
      setEditingItem(item);
      setFormData({
        name: item.name,
        description: item.description || '',
        permissions: item.permissions || [],
        clientId: item.clientId,
      });
    } else {
      setEditingItem(null);
      setFormData({
        name: '',
        description: '',
        permissions: [],
        clientId: activeClientId || clientFilter || undefined,
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) return;

    try {
      const isNew = !editingItem;
      
      const payload: any = {
        name: formData.name.trim(),
        description: formData.description?.trim(),
        permissions: formData.permissions,
        type: type,
      };
      
      if (type === 'client') {
        payload.clientId = activeClientId || formData.clientId;
        if (!payload.clientId && isNew) {
          toast.error("Please select a client for this role.");
          return;
        }
      }

      await RoleService.saveRole(editingItem?.id || null, payload);

      setIsModalOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error("Save failed: " + error.message);
    }
  };

  const seedDefaultRoles = () => {
    if (type !== 'client' || !activeClientId) {
      toast.error("Default roles can only be seeded for client contexts.");
      return;
    }
    
    showConfirm('Seed Default Roles', 'Do you want to seed default roles for this client?', async () => {
      setLoading(true);
      try {
        await RoleService.seedDefaultRoles(activeClientId);
        toast.success('Default roles seeded successfully!');
        fetchData();
      } catch (error: any) {
        toast.error("Seed failed: " + error.message);
      } finally {
        setLoading(false);
      }
    });
  };

  const seedSystemRoles = () => {
    if (type !== 'system') {
      toast.error("System roles can only be seeded in system context.");
      return;
    }
    
    showConfirm('Seed System Roles', 'Do you want to seed default system roles?', async () => {
      setLoading(true);
      try {
        await RoleService.seedDefaultSystemRoles();
        toast.success('System roles seeded successfully!');
        fetchData();
      } catch (error: any) {
        toast.error("Seed failed: " + error.message);
      } finally {
        setLoading(false);
      }
    });
  };

  const groupIcons: Record<string, any> = {
    'Questions': <FileText className="w-4 h-4 text-blue-500" />,
    'Tests': <Layers className="w-4 h-4 text-purple-500" />,
    'Library': <Folder className="w-4 h-4 text-amber-500" />,
    'Users & Roles': <Users className="w-4 h-4 text-emerald-500" />,
    'Analytics': <Activity className="w-4 h-4 text-rose-500" />,
    'Tools': <Shield className="w-4 h-4 text-indigo-500" />,
    'Clients': <Users className="w-4 h-4 text-blue-500" />,
    'Roles': <Shield className="w-4 h-4 text-purple-500" />,
    'System': <Shield className="w-4 h-4 text-red-500" />,
  };

  const groupOrder = ['Questions', 'Tests', 'Library', 'Users & Roles', 'Analytics', 'Tools', 'Clients', 'Roles', 'System'];

  const groupedPermissions = useMemo(() => {
    const groups: Record<string, typeof availablePermissions> = {};
    availablePermissions.forEach(perm => {
      const group = (perm as any).group || 'General';
      if (!groups[group]) groups[group] = [];
      groups[group].push(perm);
    });
    
    return Object.entries(groups).sort(([a], [b]) => {
      const idxA = groupOrder.indexOf(a);
      const idxB = groupOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [availablePermissions]);

  const togglePermission = (permId: string) => {
    setFormData(prev => {
      const current = prev.permissions || [];
      const next = current.includes(permId) 
        ? current.filter(id => id !== permId)
        : [...current, permId];
      return { ...prev, permissions: next };
    });
  };

  const isValid = formData.name?.trim().length && (type === 'system' || activeClientId || formData.clientId);

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar
          viewMode={viewMode}
          setViewMode={setViewMode}
          onNewItem={() => openForm()}
          newItemLabel="New Role"
          extraActions={<div className="flex-1" />}
          rightActions={
            <>
              {type === 'system' && (
                <button 
                  onClick={seedSystemRoles}
                  className="h-[36px] sm:h-[40px] px-3 bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-50 rounded-xl font-bold flex items-center gap-2 transition-all shadow-sm text-xs sm:text-sm shrink-0 whitespace-nowrap active:scale-95"
                >
                  <Shield className="w-4 h-4"/>
                  <span className="hidden md:inline">Seed System Roles</span>
                  <span className="md:hidden">Seed</span>
                </button>
              )}
              {type === 'client' && (
                <button 
                  onClick={seedDefaultRoles}
                  className="h-[36px] sm:h-[40px] px-3 bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-50 rounded-xl font-bold flex items-center gap-2 transition-all shadow-sm text-xs sm:text-sm shrink-0 whitespace-nowrap active:scale-95"
                >
                  <Layers className="w-4 h-4"/>
                  <span className="hidden md:inline">Seed Default Roles</span>
                  <span className="md:hidden">Seed</span>
                </button>
              )}
            </>
          }
        />
      }
      bulkActionsSlot={
        <StandardBulkBar
          selectedCount={selectedIds.size}
          onClear={() => setSelectedIds(new Set())}
          onDelete={handleDeleteMany}
        />
      }
      filterSlot={
        <StandardFilterBar
          search={search}
          onSearchChange={setSearch}
          placeholder={t('role.searchRoles', 'Search roles...')}
        >
          {type === 'client' && !activeClientId && (
            <Select value={clientFilter || "all"} onValueChange={(val) => setClientFilter(val === "all" ? "" : val)}>
              <SelectTrigger className="w-full md:w-56 bg-white h-[42px] rounded-xl border-slate-200">
                <SelectValue placeholder={t('common.allClients', 'All Clients')} />
              </SelectTrigger>
              <SelectContent className="z-[105]">
                <SelectItem value="all">All Clients</SelectItem>
                {Object.entries(clientNames).map(([id, name]) => (
                  <SelectItem key={id} value={id}>{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination
          currentPage={currentPage}
          totalPages={totalPages}
          itemsPerPage={itemsPerPage}
          totalItems={filteredItems.length}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(val) => {
            setItemsPerPage(val);
            setCurrentPage(1);
          }}
        />
      }
    >

      {/* Select All Tool */}
        {!loading && paginatedItems.length > 0 && (
          <div className="hidden sm:flex items-center gap-2 mb-4 ml-1">
            <input type="checkbox" checked={selectedIds.size === paginatedItems.length && paginatedItems.length > 0} onChange={toggleSelectAll} className="w-4 h-4 text-indigo-600 rounded border-slate-300" />
            <span className="text-sm font-semibold text-slate-500">Select All on Page</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
          </div>
        ) : paginatedItems.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-slate-200 border-dashed">
            <Shield className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-800">No roles found</h3>
            <p className="text-slate-500 max-w-sm mx-auto mt-2 text-sm leading-relaxed">
              Adjust your search filters or create a new role to get started.
            </p>
          </div>
        ) : (
          <>
            {viewMode === 'card' && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                {paginatedItems.map((item) => {
                  const isSelected = selectedIds.has(item.id);
                  return (
                    <div key={item.id} className={`bg-white rounded-xl border ${isSelected ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/50' : 'border-slate-200'} p-4 sm:p-5 flex flex-col hover:border-indigo-300 transition-colors shadow-sm`}>
                      <div className="flex items-start justify-between mb-4 gap-3">
                        <div className="font-semibold text-slate-800 flex flex-wrap items-center gap-2">
                          {item.name}
                          {item.isSystemDefault && (
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 flex items-center justify-center rounded border border-slate-200">
                              System
                            </span>
                          )}
                        </div>
                        <input 
                          type="checkbox" 
                          disabled={item.isSystemDefault}
                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 disabled:opacity-50 mt-1 shrink-0"
                          checked={isSelected}
                          onChange={() => toggleSelect(item.id)}
                        />
                      </div>

                      <div className="space-y-3 mb-4 flex-1">
                        {!(type === 'client' && activeClientId) && (
                          <div>
                            {item.type === 'system' ? (
                              <span className="px-2.5 py-1 rounded-md text-[10px] font-bold inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-widest">
                                <Layers className="w-3 h-3"/>
                                System
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-md text-[10px] font-bold inline-flex items-center gap-1.5 bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-widest truncate max-w-[200px]">
                                <Users className="w-3 h-3 shrink-0"/>
                                <span className="truncate">{item.clientId ? (clientNames[item.clientId] || 'Client') : 'Client'}</span>
                              </span>
                            )}
                          </div>
                        )}

                        <div>
                          <p className="text-[10px] uppercase font-bold text-slate-400 mb-1 tracking-widest">Permissions</p>
                          <div className="flex flex-wrap gap-1">
                            {item.permissions?.slice(0, 5).map(p => (
                              <span key={p} className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 rounded font-mono">
                                {p.split(':')[0]}
                              </span>
                            ))}
                            {(item.permissions?.length || 0) > 5 && (
                              <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 rounded font-bold">
                                +{(item.permissions?.length || 0) - 5}
                              </span>
                            )}
                            {(!item.permissions || item.permissions.length === 0) && (
                               <span className="text-xs text-slate-400 italic">None</span>
                            )}
                          </div>
                        </div>

                        {item.description && (
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
                        <button 
                          onClick={() => openForm(item)}
                          className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors border border-transparent hover:border-indigo-100 flex items-center gap-1.5"
                        >
                          <Edit className="w-3.5 h-3.5" /> Edit
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {viewMode === 'list' && (
              <div className="space-y-3">
                {paginatedItems.map((item) => {
                  const isSelected = selectedIds.has(item.id);
                  return (
                    <div key={item.id} className={`bg-white rounded-xl border ${isSelected ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200'} p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-indigo-300 transition-colors shadow-sm`}>
                      <div className="flex items-center gap-3">
                        <input 
                          type="checkbox" 
                          disabled={item.isSystemDefault}
                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 disabled:opacity-50 shrink-0"
                          checked={isSelected}
                          onChange={() => toggleSelect(item.id)}
                        />
                        <div className="font-semibold text-slate-800 flex items-center gap-2 pr-4 sm:border-r border-slate-100 min-w-0">
                          <span className="truncate block max-w-[200px]">{item.name}</span>
                          {item.isSystemDefault && (
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 flex items-center justify-center rounded border border-slate-200">
                              System
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex-1 flex flex-wrap sm:flex-nowrap items-center gap-4 min-w-0">
                        {!(type === 'client' && activeClientId) && (
                          <div className="shrink-0">
                            {item.type === 'system' ? (
                              <span className="px-2.5 py-1 rounded-md text-[10px] font-bold inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-widest">
                                <Layers className="w-3 h-3"/> System
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-md text-[10px] font-bold inline-flex items-center gap-1.5 bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-widest truncate max-w-[150px]">
                                <Users className="w-3 h-3 shrink-0"/> <span className="truncate">{item.clientId ? (clientNames[item.clientId] || 'Client') : 'Client'}</span>
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1 shrink-0 w-full sm:w-auto">
                          {item.permissions?.slice(0, 3).map(p => (
                            <span key={p} className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 rounded font-mono">
                              {p.split(':')[0]}
                            </span>
                          ))}
                          {(item.permissions?.length || 0) > 3 && (
                            <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 rounded font-bold">
                              +{(item.permissions?.length || 0) - 3}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-end shrink-0 border-t border-slate-100 sm:border-0 pt-3 sm:pt-0 mt-3 sm:mt-0 w-full sm:w-auto">
                        <button 
                          onClick={() => openForm(item)}
                          className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors flex items-center gap-1.5 border border-transparent hover:border-indigo-100"
                        >
                          <Edit className="w-3.5 h-3.5" /> Edit
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {viewMode === 'table' && (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="p-4 w-12 text-center">
                        <input 
                          type="checkbox" 
                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                          checked={paginatedItems.length > 0 && selectedIds.size === paginatedItems.length}
                          onChange={toggleSelectAll}
                        />
                      </th>
                      <th className="p-4 w-[240px]">
                        <button onClick={() => handleSort('name')} className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 uppercase tracking-wider group transition-colors">
                          Role Name <SortIcon columnKey="name" />
                        </button>
                      </th>
                      {!(type === 'client' && activeClientId) && (
                        <th className="p-4 w-[120px]">
                          <button onClick={() => handleSort(type === 'system' ? 'type' : 'clientId')} className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 uppercase tracking-wider group transition-colors">
                            {type === 'system' ? 'Type' : 'Client'} <SortIcon columnKey={type === 'system' ? 'type' : 'clientId'} />
                          </button>
                        </th>
                      )}
                      <th className="p-4 w-[250px]">
                        <button onClick={() => handleSort('permissions')} className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 uppercase tracking-wider group transition-colors">
                          Permissions <SortIcon columnKey="permissions" />
                        </button>
                      </th>
                      <th className="p-4 w-auto">
                        <button onClick={() => handleSort('description')} className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 uppercase tracking-wider group transition-colors">
                          Description <SortIcon columnKey="description" />
                        </button>
                      </th>
                      <th className="p-4 text-right text-xs font-bold text-slate-500 uppercase tracking-wider w-[100px]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedItems.map(item => (
                      <tr key={item.id} className="hover:bg-slate-50 transition-colors group">
                        <td className="p-4 text-center">
                          <input 
                            type="checkbox" 
                            disabled={item.isSystemDefault}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 disabled:opacity-50"
                            checked={selectedIds.has(item.id)}
                            onChange={() => toggleSelect(item.id)}
                          />
                        </td>
                        <td className="p-4 font-semibold text-slate-800">
                          <div className="flex items-center gap-2">
                            {item.name}
                            {item.isSystemDefault && (
                              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 flex items-center justify-center rounded border border-slate-200">
                                System
                              </span>
                            )}
                          </div>
                        </td>
                        {!(type === 'client' && activeClientId) && (
                          <td className="p-4">
                            <div className="flex flex-col gap-1.5 w-fit">
                              {item.type === 'system' ? (
                                <span className="px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  <Layers className="w-3 h-3"/>
                                  System
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 bg-blue-50 text-blue-700 border border-blue-200">
                                  <Users className="w-3 h-3 shrink-0"/>
                                  <span className="truncate max-w-[120px]">{item.clientId ? (clientNames[item.clientId] || 'Client') : 'Client'}</span>
                                </span>
                              )}
                            </div>
                          </td>
                        )}
                        <td className="p-4">
                          <div className="flex flex-wrap gap-1">
                            {item.permissions?.slice(0, 3).map(p => (
                              <span key={p} className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 rounded">
                                {p.split(':')[0]}
                              </span>
                            ))}
                            {(item.permissions?.length || 0) > 3 && (
                              <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 rounded font-bold">
                                +{(item.permissions?.length || 0) - 3}
                              </span>
                            )}
                            {(!item.permissions || item.permissions.length === 0) && (
                               <span className="text-xs text-slate-400 italic">None</span>
                            )}
                          </div>
                        </td>
                        <td className="p-4 text-sm text-slate-500 max-w-xs truncate">
                          {item.description || '-'}
                        </td>
                        <td className="p-4 text-right">
                          <button 
                            onClick={() => openForm(item)}
                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors border border-transparent hover:border-indigo-100"
                            title="Edit Role"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
    </StandardPageLayout>

      {/* Form Modal */}
      <StandardModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          <>
            {editingItem ? 'Edit Role' : 'Add New Role'}
            {editingItem?.isSystemDefault && (
              <span className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider">Read Only</span>
            )}
          </>
        }
        subtitle={type === 'system' ? 'Define global system roles' : 'Define client-specific roles'}
        maxWidthClass="max-w-6xl"
        footerLeftSlot={null}
        footerActions={
          <>
            <button 
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 sm:px-6 sm:py-2.5 text-slate-600 hover:text-slate-800 hover:bg-slate-200/50 font-bold rounded-xl transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button 
              disabled={!isValid || editingItem?.isSystemDefault}
              onClick={handleSave}
              className="px-4 py-2 sm:px-6 sm:py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow-md shadow-indigo-500/20 transition-all flex items-center gap-2 whitespace-nowrap"
            >
              Save Role
            </button>
          </>
        }
      >
        <div className="space-y-4 sm:space-y-6">
          <div className="space-y-1">
            <label className="text-[13px] font-bold text-slate-700">Role Name</label>
            <input 
              type="text" 
              value={formData.name || ''}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              placeholder="e.g., Content Editor"
              disabled={editingItem?.isSystemDefault}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all text-sm font-medium disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[13px] font-bold text-slate-700">Description</label>
            <textarea 
              value={formData.description || ''}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              placeholder="Role description..."
              rows={2}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all resize-none text-sm font-medium"
            />
          </div>
          
          {type === 'client' && !activeClientId && (
            <div className="space-y-1">
              <label className="text-[13px] font-bold text-slate-700">Target Client <span className="text-rose-500">*</span></label>
              <Select 
                value={formData.clientId || ""} 
                onValueChange={(val) => setFormData({...formData, clientId: val})}
                disabled={!!editingItem} // typically don't change client after role is created
              >
                <SelectTrigger className="w-full bg-slate-50 min-h-[38px] rounded-xl border-slate-200 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 px-3 py-2 text-sm font-medium">
                  <SelectValue placeholder="Select a client..." />
                </SelectTrigger>
                <SelectContent className="z-[200]">
                  {Object.entries(clientNames).map(([id, name]) => (
                    <SelectItem key={id} value={id}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!editingItem && <p className="text-[11px] text-slate-500">Pick which client this role belongs to.</p>}
            </div>
          )}

          <div className="space-y-3 pt-2">
            <label className="text-[13px] font-bold text-slate-700 flex items-center justify-between">
              Permissions
              <span className="text-xs font-normal text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                {formData.permissions?.length || 0} selected
              </span>
            </label>
            
            <div className="space-y-6 sm:space-y-8">
              {groupedPermissions.map(([groupName, perms]) => (
                <div key={groupName} className="space-y-3 sm:space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="p-1.5 bg-slate-50 rounded-lg shadow-sm border border-slate-100">
                      {groupIcons[groupName] || <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />}
                    </div>
                    <h3 className="text-xs sm:text-sm font-black text-slate-800 uppercase tracking-widest">
                      {groupName}
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {perms.map(perm => {
                      const isSelected = formData.permissions?.includes(perm.id);
                      return (
                        <div 
                          key={perm.id}
                          onClick={() => !editingItem?.isSystemDefault && togglePermission(perm.id)}
                          className={`
                            p-3 sm:p-4 rounded-xl border-2 flex items-start sm:items-center gap-3 sm:gap-4 transition-all select-none group/perm
                            ${editingItem?.isSystemDefault ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:-translate-y-0.5 active:scale-[0.98]'}
                            ${isSelected 
                              ? 'border-indigo-600 bg-indigo-50/80 shadow-md shadow-indigo-500/10' 
                              : 'border-slate-300 bg-white shadow-sm hover:border-indigo-400'}
                          `}
                        >
                          <div className={`
                            w-5 h-5 sm:w-6 sm:h-6 mt-0.5 sm:mt-0 rounded-lg flex items-center justify-center shrink-0 transition-all duration-300
                            ${isSelected ? 'bg-indigo-600 shadow-md shadow-indigo-500/40 scale-110' : 'border-2 border-slate-300 bg-white group-hover/perm:border-indigo-400'}
                          `}>
                            {isSelected && <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 relative">
                              <p className={`text-[13px] sm:text-sm font-black truncate leading-tight transition-colors pr-6 sm:pr-0 ${isSelected ? 'text-indigo-900' : 'text-slate-700 group-hover/perm:text-indigo-900'}`}>
                                {perm.label}
                              </p>
                              {isSelected && (
                                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute sm:relative right-0 top-0">
                                  <CheckCircle className="w-4 h-4 sm:w-4 sm:h-4 text-indigo-500 opacity-80" />
                                </motion.div>
                              )}
                            </div>
                            <p className={`text-[10px] font-mono tracking-tighter truncate transition-opacity mt-0.5 sm:mt-0 ${isSelected ? 'text-indigo-500/80' : 'text-slate-400 group-hover/perm:text-indigo-400'}`}>
                              {perm.id}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </StandardModal>
    </>
  );
}
