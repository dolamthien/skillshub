import toast from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Client, CLIENT_PERMISSIONS, Role } from '../../types';
import { Building2, Plus, Search, MoreVertical, Edit2, Trash2, X, CheckCircle, AlertCircle, RefreshCw, LayoutGrid, List as ListIcon, Table as TableIcon, Globe, Lock, Layers, ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ClientService } from '../../services/clientService';
import { RoleService } from '../../services/roleService';
import { useAuth } from '../../contexts/AuthContext';


import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardModal } from '../ui/StandardModal';
import { StandardPageLayout } from '../ui/StandardPageLayout';

interface ClientsManagerProps {
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export const ClientsManager: React.FC<ClientsManagerProps> = ({ showConfirm }) => {
  const { t } = useTranslation();
  const { setPageTitle } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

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
  
  // View & Pagination
  const [viewMode, setViewMode] = useState<'card' | 'list' | 'table'>(typeof window !== 'undefined' && window.innerWidth < 768 ? 'card' : 'table');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [clientRoles, setClientRoles] = useState<Role[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState({ name: '', description: '', status: 'active' as 'active' | 'inactive', isPublic: false });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchClientRoles = async (clientId: string) => {
    setLoadingRoles(true);
    try {
      const roles = await RoleService.fetchRolesByClient(clientId);
      setClientRoles(roles);
    } catch (err) {
      console.error("Error fetching client roles:", err);
    } finally {
      setLoadingRoles(false);
    }
  };

  useEffect(() => {
    if (editingClient) {
      fetchClientRoles(editingClient.id);
    } else {
      setClientRoles([]);
    }
  }, [editingClient]);

  const fetchClients = async () => {
    setLoading(true);
    try {
      const data = await ClientService.fetchClients();
      setClients(data);
    } catch (err) {
      console.error("Error fetching clients:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPageTitle(`Clients (${clients.length})`);
  }, [clients.length, setPageTitle]);

  useEffect(() => {
    fetchClients();
  }, []);

  const handleOpenModal = (client?: Client) => {
    if (client) {
      setEditingClient(client);
      setFormData({ name: client.name, description: client.description || '', status: client.status, isPublic: client.isPublic || false });
    } else {
      setEditingClient(null);
      setFormData({ name: '', description: '', status: 'active', isPublic: false });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingClient(null);
  };

  const seedDefaultRoles = () => {
    if (!editingClient) return;
    
    showConfirm('Seed Default Roles', 'Do you want to seed default roles for this client?', async () => {
      setIsSubmitting(true);
      const defaults = [
        {
          name: 'Client Admin',
          description: 'Full access to all client features',
          type: 'client',
          permissions: CLIENT_PERMISSIONS.map(p => p.id),
        },
        {
          name: 'Content Creator',
          description: 'Can manage questions, tests, categories, and smart content',
          type: 'client',
          permissions: [
            'questions:read', 'questions:create', 'questions:update', 'questions:delete',
            'categories:manage', 'tags:manage', 'levels:manage', 'skills:manage',
            'tests:read', 'tests:create', 'tests:update', 'tests:delete',
            'smart_content:manage'
          ]
        },
        {
          name: 'Test Reviewer',
          description: 'Can view questions, tests, and reports without editing',
          type: 'client',
          permissions: [
            'questions:read', 'tests:read', 'reports:view'
          ]
        },
        {
          name: 'Test Coordinator',
          description: 'Can manage users, schedule tests, and view reports',
          type: 'client',
          permissions: [
            'tests:read', 'users:read', 'users:manage', 'reports:view'
          ]
        }
      ];

      try {
        await RoleService.seedDefaultRoles(editingClient.id);
        await fetchClientRoles(editingClient.id);
      } catch (error: any) {
        console.error(error);
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    
    setIsSubmitting(true);
    try {
      await ClientService.saveClient(editingClient?.id || null, {
        name: formData.name.trim(),
        description: formData.description.trim(),
        status: formData.status,
        isPublic: formData.isPublic,
      });
      await fetchClients();
      handleCloseModal();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (id: string, name: string) => {
    showConfirm('Delete Client', `Are you sure you want to delete "${name}"? This action cannot be undone.`, async () => {
      try {
        await ClientService.deleteClient(id);
        fetchClients();
        const next = new Set(selectedIds);
        next.delete(id);
        setSelectedIds(next);
      } catch (err) {
        console.error(err);
      }
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'Max limit 500 items per action.'));
      return;
    }
    showConfirm('Bulk Delete Clients', `Are you sure you want to delete ${selectedIds.size} clients?`, async () => {
      try {
        await ClientService.bulkDeleteClients(Array.from(selectedIds));
        fetchClients();
        setSelectedIds(new Set());
      } catch (err) {
        console.error(err);
      }
    });
  };

  const getSortedFilteredClients = () => {
    let result = clients.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
    
    if (sortConfig) {
      result.sort((a, b) => {
        let aVal: any = a[sortConfig.key as keyof Client];
        let bVal: any = b[sortConfig.key as keyof Client];

        if (sortConfig.key === 'createdAt') {
          aVal = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          bVal = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        }

        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return result;
  };

  const filteredClients = getSortedFilteredClients();

  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds(new Set());
  }, [search, clients.length, sortConfig]);

  const totalPages = Math.ceil(filteredClients.length / itemsPerPage);
  const paginatedClients = filteredClients.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const toggleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
       setSelectedIds(new Set(paginatedClients.map(c => c.id)));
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
          onNewItem={() => handleOpenModal()}
          newItemLabel="New Client"
          extraActions={
            <div className="flex-1 flex items-center justify-start overflow-hidden gap-2">
              <h2 className="hidden sm:flex text-xl font-bold text-slate-800 items-center gap-2 truncate">
                <Building2 className="w-5 h-5 text-blue-600 shrink-0" />
                <span>Manage Clients</span>
                <span className="text-sm font-medium text-slate-500 ml-1">({filteredClients.length})</span>
              </h2>
              <button
                onClick={() => fetchClients()}
                className="p-2 text-slate-400 hover:bg-slate-100 rounded-xl transition-colors h-[36px] sm:h-[40px] w-[36px] sm:w-[40px] flex items-center justify-center border border-slate-200 bg-white shrink-0"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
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
          />
        </AnimatePresence>
      }
      filterSlot={
        <StandardFilterBar 
          search={search}
          onSearchChange={setSearch}
          placeholder={t('client.searchClients', 'Search clients...')}
        />
      }
      paginationSlot={
        <StandardPagination 
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredClients.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
        />
      }
    >

      {/* Main Content Area */}
      <div className={`flex-1 min-h-0 flex flex-col ${viewMode === 'table' ? 'sm:bg-white sm:rounded-3xl border-transparent sm:border-slate-100 sm:shadow-sm sm:pt-4' : ''}`}>
        {loading ? (
          <div className="flex justify-center items-center h-48 bg-white rounded-3xl border border-slate-100 shadow-sm">
            <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center text-slate-500 bg-white rounded-3xl border border-slate-100 shadow-sm">
             <Building2 className="w-12 h-12 text-slate-200 mb-3" />
             <p className="text-lg font-bold text-slate-700">No clients found</p>
             <p className="text-sm mt-1">Try to create a new one or clear filters.</p>
          </div>
        ) : (
          <div className={viewMode === 'table' ? "" : ""}>
            {viewMode === 'card' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {paginatedClients.map(client => {
                  const isSelected = selectedIds.has(client.id);
                  return (
                  <div 
                    key={client.id} 
                    onClick={() => {
                        const next = new Set(selectedIds);
                        if (next.has(client.id)) next.delete(client.id);
                        else next.add(client.id);
                        setSelectedIds(next);
                    }}
                    className={`bg-white rounded-2xl border transition-all cursor-pointer flex flex-col justify-between hover:shadow-md ${isSelected ? 'border-blue-500 ring-1 ring-blue-500/10 bg-blue-50/30' : 'border-slate-100 shadow-sm'} p-5`}
                  >
                    <div className="flex-1">
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="text-[15px] font-bold text-slate-900 pr-4 leading-tight">{client.name}</h3>
                        <div className="shrink-0 pt-0.5">
                           <div className={`w-5 h-5 rounded flex items-center justify-center border transition-colors ${isSelected ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300'}`}>
                             {isSelected && <CheckCircle className="w-3.5 h-3.5" />}
                           </div>
                        </div>
                      </div>
                      
                      {client.description && (
                        <div className="flex items-start gap-2 mb-3">
                          <Building2 className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                          <p className="text-[13px] text-slate-500 line-clamp-2">{client.description}</p>
                        </div>
                      )}
                      
                      <div className="flex items-center gap-2 mt-2">
                        {client.isPublic ? (
                          <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                            <Globe className="w-3.5 h-3.5" /> Public Access
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                            <Lock className="w-3.5 h-3.5" /> Private Access
                          </span>
                        )}
                        <span className="text-slate-300">•</span>
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${client.status === 'active' ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {client.status}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-50" onClick={e => e.stopPropagation()}>
                      <button onClick={() => handleOpenModal(client)} className="p-2 text-slate-400 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 rounded-lg transition-all" title="Edit">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(client.id, client.name)} className="p-2 text-slate-400 hover:text-red-500 bg-slate-50 hover:bg-red-50 rounded-lg transition-all" title="Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )})}
              </div>
            )}

            {viewMode === 'list' && (
              <div className="space-y-3">
                {paginatedClients.map(client => (
                  <div key={client.id} className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-indigo-300 hover:shadow-sm transition-all flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="p-3 bg-slate-50 rounded-xl shrink-0">
                      <Building2 className="w-5 h-5 text-slate-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-bold text-slate-800 truncate">{client.name}</h3>
                      {client.description && <p className="text-sm text-slate-600 truncate mt-0.5">{client.description}</p>}
                      <p className="text-xs text-slate-500 font-mono mt-1">ID: {client.id.substring(0, 8)}... | Created At: {client.createdAt?.toDate ? client.createdAt.toDate().toLocaleDateString() : 'N/A'}</p>
                    </div>
                    <div className="flex px-4 shrink-0 sm:flex-col sm:items-end sm:justify-center gap-2">
                       {client.isPublic ? (
                          <span className="px-2.5 py-1 text-[10px] font-bold uppercase rounded-lg border bg-blue-50 text-blue-600 border-blue-100 flex items-center gap-1 w-fit" title="Public tests accessible without login">
                            <Globe className="w-3 h-3" /> Public
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 text-[10px] font-bold uppercase rounded-lg border bg-slate-50 text-slate-500 border-slate-200 flex items-center gap-1 w-fit" title="Internal access only">
                            <Lock className="w-3 h-3" /> Private
                          </span>
                        )}
                        <span className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-lg border w-fit text-center ${client.status === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                          {client.status}
                        </span>
                    </div>
                    <div className="flex items-center gap-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                      <button onClick={() => handleOpenModal(client)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(client.id, client.name)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {viewMode === 'table' && (
              <div className="border border-slate-200 rounded-2xl overflow-hidden overflow-x-auto slim-scrollbar">
                <table className="w-full text-left bg-white">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-bold">
                    <tr>
                      <th className="px-6 py-4 w-12 text-center">
                        <input type="checkbox" checked={selectedIds.size === paginatedClients.length && paginatedClients.length > 0} onChange={toggleSelectAll} className="w-4 h-4 text-indigo-600 rounded border-slate-300" />
                      </th>
                      <th className="px-4 py-4 min-w-[150px]">
                        <button onClick={() => handleSort('name')} className="flex items-center gap-1.5 font-bold hover:text-slate-800 transition-colors group">
                          Client Name <SortIcon columnKey="name" />
                        </button>
                      </th>
                      <th className="px-4 py-4 min-w-[200px]">
                        <button onClick={() => handleSort('description')} className="flex items-center gap-1.5 font-bold hover:text-slate-800 transition-colors group">
                          Description <SortIcon columnKey="description" />
                        </button>
                      </th>
                      <th className="px-4 py-4 w-[120px]">
                        <button onClick={() => handleSort('id')} className="flex items-center gap-1.5 font-bold hover:text-slate-800 transition-colors group">
                          ID <SortIcon columnKey="id" />
                        </button>
                      </th>
                      <th className="px-4 py-4 w-[120px]">
                        <button onClick={() => handleSort('isPublic')} className="flex items-center gap-1.5 font-bold hover:text-slate-800 transition-colors group">
                          Visibility <SortIcon columnKey="isPublic" />
                        </button>
                      </th>
                      <th className="px-4 py-4 w-[100px]">
                        <button onClick={() => handleSort('status')} className="flex items-center gap-1.5 font-bold hover:text-slate-800 transition-colors group">
                          Status <SortIcon columnKey="status" />
                        </button>
                      </th>
                      <th className="px-4 py-4 w-[130px]">
                        <button onClick={() => handleSort('createdAt')} className="flex items-center gap-1.5 font-bold hover:text-slate-800 transition-colors group whitespace-nowrap">
                          Created At <SortIcon columnKey="createdAt" />
                        </button>
                      </th>
                      <th className="px-4 py-4 text-right w-[100px]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {paginatedClients.map(client => (
                      <tr key={client.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.has(client.id) ? 'bg-indigo-50/50' : ''}`}>
                        <td className="px-6 py-4 text-center">
                           <input type="checkbox" checked={selectedIds.has(client.id)} onChange={() => { const next = new Set(selectedIds); if (next.has(client.id)) next.delete(client.id); else next.add(client.id); setSelectedIds(next); }} className="w-4 h-4 text-indigo-600 rounded border-slate-300" />
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                               <Building2 className="w-4 h-4" />
                            </div>
                            <span className="font-bold text-slate-800 line-clamp-1">{client.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-slate-500 max-w-[200px] truncate" title={client.description}>
                          {client.description || '-'}
                        </td>
                        <td className="px-4 py-4">
                            <span className="font-mono text-[11px] text-slate-500 bg-slate-100 px-1.5 py-1 rounded-md">{client.id.substring(0, 8)}...</span>
                        </td>
                        <td className="px-4 py-4">
                           {client.isPublic ? (
                            <span className="px-2 py-1 text-[10px] font-bold uppercase rounded-lg border bg-blue-50 text-blue-600 border-blue-100 inline-flex items-center gap-1" title="Public tests accessible without login">
                              <Globe className="w-3 h-3" /> Public
                            </span>
                          ) : (
                            <span className="px-2 py-1 text-[10px] font-bold uppercase rounded-lg border bg-slate-50 text-slate-500 border-slate-200 inline-flex items-center gap-1" title="Internal access only">
                              <Lock className="w-3 h-3" /> Private
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <span className={`px-2 py-1 text-[10px] font-bold uppercase rounded-lg border ${client.status === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                            {client.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-slate-500 whitespace-nowrap">
                          {client.createdAt?.toDate ? client.createdAt.toDate().toLocaleDateString() : 'N/A'}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button onClick={() => handleOpenModal(client)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDelete(client.id, client.name)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </StandardPageLayout>

          {/* Form Modal */}
      <StandardModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingClient ? 'Edit Client' : 'New Client'}
        maxWidthClass={editingClient ? 'max-w-7xl' : 'max-w-md'}
        bodyClassName={`p-0 overflow-hidden flex-1 min-h-0 flex ${editingClient ? 'flex-col md:flex-row' : 'flex-col'}`}
        footerLeftSlot={
          editingClient && (
            <button
              type="button"
              onClick={seedDefaultRoles}
              disabled={isSubmitting}
              className="w-full sm:w-auto flex-1 sm:flex-none px-4 py-2 text-sm font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 rounded-xl transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Layers className="w-4 h-4" />
              Seed Default Roles
            </button>
          )
        }
        footerActions={
          <>
            <button
              type="button"
              onClick={handleCloseModal}
              className="flex-1 sm:flex-none px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200 bg-slate-100 rounded-xl transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="client-form"
              disabled={isSubmitting || !formData.name.trim()}
              className="flex-1 sm:flex-none px-4 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {isSubmitting && <RefreshCw className="w-4 h-4 animate-spin shrink-0" />}
              {editingClient ? 'Save Changes' : 'Create Client'}
            </button>
          </>
        }
      >
        {/* Left Side (Form) */}
        <div className={`p-4 sm:p-5 overflow-y-auto space-y-4 sm:space-y-5 ${editingClient ? 'md:flex-none md:w-[320px] border-r border-slate-100 flex-shrink-0' : 'flex-1 w-full'}`}>
          <form id="client-form" onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
            <div>
              <label className="block text-[13px] font-bold text-slate-700 mb-1">Client Name <span className="text-red-500">*</span></label>
              <input
                type="text"
                required
                value={formData.name || ''}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 text-sm font-medium rounded-xl border border-slate-200 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
                placeholder="e.g. Acme Corp"
              />
            </div>

            <div>
              <label className="block text-[13px] font-bold text-slate-700 mb-1">Description</label>
              <textarea
                value={formData.description || ''}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 text-sm font-medium rounded-xl border border-slate-200 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all resize-none h-20"
                placeholder="Brief description of the client..."
              />
            </div>
            
            <div className="p-3 rounded-xl border border-blue-100 bg-blue-50/50 space-y-2">
              <div className="flex items-start gap-3">
                <div className="pt-0.5">
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="sr-only peer"
                      checked={formData.isPublic}
                      onChange={(e) => setFormData({...formData, isPublic: e.target.checked})}
                    />
                    <div className="w-8 h-4.5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                <div className="flex-1">
                  <h4 className="text-[13px] font-bold text-slate-800 flex items-center gap-1.5"><Globe className="w-3.5 h-3.5 text-blue-600" /> Public Access</h4>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    If enabled, users from this client can run tests without an account (guests).
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-bold text-slate-700 mb-1">Status</label>
              <select
                value={formData.status}
                onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full px-3 py-2 bg-slate-50 text-sm font-medium rounded-xl border border-slate-200 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </form>
        </div>

        {/* Right Side (Roles) */}
        {editingClient && (
          <div className="p-4 sm:p-5 flex-1 bg-slate-50/50 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-[13px] font-black text-slate-800 uppercase tracking-widest">Roles & Permissions</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Manage what users in this client can do.</p>
              </div>
            </div>

            {loadingRoles ? (
              <div className="flex justify-center p-8">
                <RefreshCw className="w-5 h-5 animate-spin text-slate-400" />
              </div>
            ) : clientRoles.length === 0 ? (
              <div className="text-center p-6 bg-white border border-slate-200 border-dashed rounded-xl">
                <Layers className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-500 mb-0">No custom roles defined yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {clientRoles.map(role => (
                  <div key={role.id} className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-col h-full hover:shadow-md hover:border-indigo-200 transition-all">
                    <div className="flex items-start justify-between mb-2 pb-2 border-b border-slate-100">
                      <div>
                        <h5 className="text-[13px] font-bold text-slate-800 flex items-center gap-1.5">
                          {role.name}
                        </h5>
                        {role.description && <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{role.description}</p>}
                      </div>
                      <span className="text-[9px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 shrink-0">
                        {role.permissions.length} PERMS
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {role.permissions.slice(0, 5).map(permId => {
                        const perm = CLIENT_PERMISSIONS.find(p => p.id === permId);
                        return (
                          <span key={permId} className="text-[9px] font-medium text-slate-600 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200 whitespace-nowrap">
                            {perm ? perm.label : permId}
                          </span>
                        );
                      })}
                      {role.permissions.length > 5 && (
                        <span className="text-[9px] font-medium text-slate-400 px-1 py-0.5 italic">+{role.permissions.length - 5}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </StandardModal>
    </>
  );
};
