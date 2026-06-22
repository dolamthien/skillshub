import toast from 'react-hot-toast';
import { EmptyState } from '../ui/EmptyState';
import React, { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { auth } from '../../lib/firebase';
import { UserProfile, UserRole, Role } from '../../types';
import { Users, Clock, Edit2, Trash2, Shield, User as UserIcon, X, Plus, Search, ChevronLeft, ChevronRight, CheckCircle, Building2, Filter } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { SearchableSelect } from '../ui/SearchableSelect';

import { RoleService } from '../../services/roleService';
import { ClientService } from '../../services/clientService';
import { UserService } from '../../services/userService';

import { StandardPagination } from '../ui/StandardPagination';
import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardBulkBar } from '../ui/StandardBulkBar';
import { StandardPageLayout } from '../ui/StandardPageLayout';

interface UsersManagerProps {
  users: UserProfile[];
  fetchData: () => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export const UsersManager: React.FC<UsersManagerProps> = ({
  users,
  fetchData,
  showConfirm
}) => {
  const { t } = useTranslation();
  const { activeClientId, setPageTitle } = useAuth();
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
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [userForHistory, setUserForHistory] = useState<UserProfile | null>(null);

  const [userFormEmail, setUserFormEmail] = useState('');
  const [userFormRole, setUserFormRole] = useState<UserRole>('user');
  const [userFormUid, setUserFormUid] = useState('');
  const [userFormCustomRoles, setUserFormCustomRoles] = useState<string[]>([]);
  const [availableRoles, setAvailableRoles] = useState<Role[]>([]);

  React.useEffect(() => {
    const fetchRoles = async () => {
      try {
        const roles = await RoleService.fetchRoles(activeClientId ? 'client' : 'system', activeClientId || null);
        if (activeClientId) {
          setAvailableRoles(roles.filter(r => r.clientId === activeClientId || r.type === 'client'));
        } else {
          setAvailableRoles(roles);
        }
      } catch (err) {
        console.error("Failed to fetch roles:", err);
      }
    };
    fetchRoles();
  }, [activeClientId]);

  const [searchTerm, setSearchTerm] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  const [viewMode, setViewMode] = useState<'card' | 'list' | 'table'>('card');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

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

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const matchesSearch = u.email.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            u.uid.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesClient = !clientFilter || (clientFilter === 'all' ? true : (clientFilter === 'system' ? !u.clientId : u.clientId === clientFilter));
      return matchesSearch && matchesClient;
    });
  }, [users, searchTerm, clientFilter]);

  useEffect(() => {
    setPageTitle(`Users (${filteredUsers.length})`);
  }, [filteredUsers.length, setPageTitle]);

  const sortedUsers = useMemo(() => {
    return [...filteredUsers].sort((a, b) => (a.email || '').localeCompare(b.email || ''));
  }, [filteredUsers]);

  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedUsers.slice(start, start + itemsPerPage);
  }, [sortedUsers, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(sortedUsers.length / itemsPerPage);

  // Reset pagination
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, users.length, clientFilter]);

  const resetUserForm = () => {
    setEditingUser(null);
    setUserFormEmail('');
    setUserFormRole('user');
    setUserFormUid('');
    setUserFormCustomRoles([]);
  };

  const openNewUserModal = () => {
    resetUserForm();
    setIsModalOpen(true);
  };

  const openEditUserModal = (user: UserProfile) => {
    setEditingUser(user);
    setUserFormEmail(user.email);
    setUserFormRole(user.role);
    setUserFormUid(user.uid);
    setUserFormCustomRoles(user.customRoleIds || []);
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e?: React.FormEvent, manualData?: any) => {
    e?.preventDefault();
    try {
      const uid = manualData?.uid || editingUser?.uid || userFormUid || `manual-${Date.now()}`;
      const isNew = !editingUser && !manualData?.uid;
      const userData = manualData || {
        uid,
        email: userFormEmail,
        role: userFormRole,
        customRoleIds: userFormCustomRoles,
      };
      
      if (activeClientId && !userData.clientId) {
        userData.clientId = activeClientId;
      }
      
      await UserService.saveUser(uid, userData, isNew);
      setIsModalOpen(false);
      resetUserForm();
      fetchData();
      if (manualData) toast.success('Profile synced successfully!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to save user');
    }
  };

  const handleDeleteUser = async (uid: string) => {
    showConfirm(
      'Delete User Profile',
      'Are you sure you want to delete this profile? Authoritative auth account remains intact.',
      async () => {
        try {
          await UserService.deleteUser(uid);
          fetchData();
        } catch (err) {
          console.error(err);
        }
      }
    );
  };

  const [bulkRoleUpdate, setBulkRoleUpdate] = useState<string>('');

  const handleBulkUpdate = async () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size > 500) {
      toast.error(t('common.bulkLimit', 'Max limit 500 items per action.'));
      return;
    }

    if (!bulkRoleUpdate) {
      toast.error(t('common.reqRole', 'Please select a Role to update!'));
      return;
    }

    showConfirm('Bulk Role Update', `Update role to ${bulkRoleUpdate.toUpperCase()} for ${selectedIds.size} users?`, async () => {
      try {
        await UserService.bulkUpdateRole(Array.from(selectedIds), bulkRoleUpdate as UserRole);
        setSelectedIds(new Set());
        setBulkRoleUpdate('');
        fetchData();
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
      toast.error('Limit 500 records');
      return;
    }
    showConfirm('Bulk Delete Profiles', `Delete ${selectedIds.size} user profiles?`, async () => {
      try {
        await UserService.bulkDeleteUsers(Array.from(selectedIds));
        setSelectedIds(new Set());
        fetchData();
      } catch (err) {
        console.error(err);
        toast.error('Failed bulk delete.');
      }
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedUsers.length && paginatedUsers.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedUsers.map(u => u.uid)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const syncProfile = () => {
    const authUser = auth.currentUser;
    if (!authUser) {
      toast.error('Logged in user required.');
      return;
    }
    const existing = users.find(u => u.email === authUser.email);
    if (existing) {
       toast.error('Profile already exists.');
       return;
    }
    toast.error('Syncing profile for ' + authUser.email);
    handleSaveUser(undefined, { uid: authUser.uid, email: authUser.email, role: 'admin' });
  };

  const [isBulkActionsOpen, setIsBulkActionsOpen] = useState(false);

  return (
    <>
    <StandardPageLayout
      toolbarSlot={
        <StandardToolbar 
          viewMode={viewMode}
          setViewMode={setViewMode}
          onNewItem={openNewUserModal}
          newItemLabel={t('user.newUser', 'New User')}
          extraActions={<div className="flex-1" />}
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
              <div className="grid grid-cols-1 lg:flex lg:flex-row gap-2 w-full lg:max-w-md relative z-[60]">
                <SearchableSelect
                  className="w-full lg:flex-1"
                  value={bulkRoleUpdate}
                  onChange={setBulkRoleUpdate}
                  placeholder="New Role..."
                  options={[
                    { id: 'user', label: 'USER' },
                    { id: 'admin', label: 'ADMIN' }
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
          placeholder={t('user.searchUsers', 'Search users...')}
        >
          <div className="flex flex-row items-center gap-2 w-full sm:w-auto">
            {!activeClientId && (
              <div className="flex-1 sm:flex-initial flex items-center gap-2 relative z-[40]">
                <div className="hidden lg:flex items-center gap-2 text-slate-500 text-sm font-medium shrink-0">
                   <Building2 className="w-4 h-4" />
                   <span>Source:</span>
                </div>
                <SearchableSelect 
                  className="w-full sm:w-44"
                  value={clientFilter || "all"} 
                  onChange={(val: any) => setClientFilter(val === "all" ? "" : val)}
                  placeholder="Source"
                  options={[
                    { id: 'all', label: 'All Sources', isDefault: true },
                    { id: 'system', label: 'System (Default)' },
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
          totalItems={sortedUsers.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
        />
      }
    >

      {viewMode === 'card' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {paginatedUsers.map((user) => {
            const isSelected = selectedIds.has(user.uid);
            return (
              <div key={user.uid} className={`bg-white rounded-2xl border ${isSelected ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'} shadow-sm p-4 flex flex-col hover:border-blue-300 transition-colors gap-3`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 border border-blue-100 shrink-0">
                      <UserIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm truncate" title={user.email}>{user.email}</p>
                      <p className="text-[10px] text-slate-400 font-mono tracking-tight truncate opacity-70" title={user.uid}>{user.uid}</p>
                    </div>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={isSelected} 
                    onChange={() => toggleSelect(user.uid)} 
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 shrink-0 cursor-pointer" 
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-hidden">
                  {!activeClientId && (
                    <div className="shrink-0 max-w-[100px]">
                      {user.clientId ? (
                        <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 truncate" title={clientNames[user.clientId]}>
                          <Building2 className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{clientNames[user.clientId] || '...'}</span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">System</span>
                      )}
                    </div>
                  )}

                  <div className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-widest font-mono ${user.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'}`}>
                    {user.role === 'admin' && <Shield className="w-2 h-2" />}
                    {user.role}
                  </div>

                  {user.customRoleIds && user.customRoleIds.length > 0 && (
                    <div className="flex gap-1 shrink-0 overflow-hidden">
                      {user.customRoleIds.slice(0, 1).map(rid => {
                        const r = availableRoles.find(ar => ar.id === rid);
                        return (
                          <span key={rid} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-[9px] font-bold uppercase rounded border border-blue-100 truncate max-w-[60px]">
                            {r ? r.name : rid}
                          </span>
                        );
                      })}
                      {user.customRoleIds.length > 1 && (
                        <span className="text-[9px] font-bold text-slate-400">+{user.customRoleIds.length - 1}</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-50 flex items-center justify-between gap-2 mt-auto">
                  <div className="min-w-0">
                    {user.lastLogin ? (
                      <div className="text-[9px] text-slate-400 font-medium truncate flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-slate-300 shrink-0" />
                        <div className="flex flex-col leading-none gap-0.5">
                          <span className="truncate">{user.lastLogin.toDate?.().toLocaleDateString('vi-VN') || new Date(user.lastLogin).toLocaleDateString('vi-VN')}</span>
                          <span className="text-[8px] text-slate-300 font-mono opacity-80 select-all">127.0.0.1</span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-[9px] text-slate-300 font-bold uppercase italic tracking-widest">Pending</span>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => {
                        setUserForHistory(user);
                        setIsHistoryModalOpen(true);
                      }}
                      className="p-1.5 text-slate-300 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                      title="Login History"
                    >
                      <Clock className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEditUserModal(user)}
                      className="p-1.5 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Edit Profile"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteUser(user.uid)}
                      className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete Profile"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'list' && (
        <div className="space-y-3">
          {paginatedUsers.map((user) => {
            const isSelected = selectedIds.has(user.uid);
            return (
              <div key={user.uid} className={`bg-white rounded-xl border ${isSelected ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'} p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-blue-300 transition-colors`}>
                <div className="flex items-center gap-3 min-w-0">
                  <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(user.uid)} className="w-4 h-4 text-blue-600 rounded border-slate-300 shrink-0" />
                  <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 border border-blue-100 shrink-0 hidden sm:flex">
                    <UserIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate" title={user.email}>{user.email}</p>
                    <p className="text-[10px] text-slate-400 font-mono tracking-tight truncate">{user.uid}</p>
                  </div>
                </div>

                <div className="flex-1 flex flex-wrap sm:flex-nowrap items-center gap-4 min-w-0">
                  {!activeClientId && (
                    <div className="w-full sm:w-auto shrink-0 flex items-center h-5">
                      {user.clientId ? (
                        <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 max-w-fit truncate">
                          <Building2 className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{clientNames[user.clientId] || 'Loading...'}</span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">System</span>
                      )}
                    </div>
                  )}

                  <div className="w-full sm:w-auto shrink-0 flex items-center gap-2">
                    <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-widest font-mono ${user.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'}`}>
                      {user.role === 'admin' && <Shield className="w-2.5 h-2.5" />}
                      {user.role}
                    </div>
                    {user.customRoleIds && user.customRoleIds.length > 0 && (
                       <span className="text-[10px] text-slate-500">+{user.customRoleIds.length} custom</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-2 sm:mt-0 pt-3 sm:pt-0 border-t border-slate-100 sm:border-0 justify-end w-full sm:w-auto">
                    {user.lastLogin ? (
                      <div className="text-[10px] text-slate-600 mr-2 text-right hidden lg:block">
                        <p className="font-bold text-slate-800">{user.lastLogin.toDate?.().toLocaleString('vi-VN') || new Date(user.lastLogin).toLocaleString('vi-VN')}</p>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-bold uppercase italic tracking-widest mr-2 hidden lg:block">Pending Login</span>
                    )}
                    <button onClick={() => { setUserForHistory(user); setIsHistoryModalOpen(true); }} className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors" title="Login History">
                      <Clock className="w-4 h-4" />
                    </button>
                    <button onClick={() => openEditUserModal(user)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit Profile" >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDeleteUser(user.uid)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Delete Profile" >
                      <Trash2 className="w-4 h-4" />
                    </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'table' && (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-4 py-4 w-[40px]">
                   <div className="flex items-center justify-center">
                    <input type="checkbox" checked={selectedIds.size === paginatedUsers.length && paginatedUsers.length > 0} onChange={toggleSelectAll} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                  </div>
                </th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest w-auto min-w-[250px]">User Details</th>
                {!activeClientId && <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest w-[120px]">Client</th>}
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest w-[120px]">Role</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest w-[200px]">Recorded Info</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-right w-[100px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {paginatedUsers.map((user) => {
                const isSelected = selectedIds.has(user.uid);
                return (
                  <tr key={user.uid} className={`hover:bg-slate-50/50 transition-colors ${isSelected ? 'bg-yellow-50' : ''}`}>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-center">
                        <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(user.uid)} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 border border-blue-100">
                          <UserIcon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{user.email}</p>
                          <p className="text-[10px] text-slate-400 font-mono tracking-tight truncate">{user.uid}</p>
                        </div>
                      </div>
                    </td>
                    {!activeClientId && (
                      <td className="px-6 py-4">
                        {user.clientId ? (
                          <div className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 max-w-fit truncate">
                            <Building2 className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{clientNames[user.clientId] || 'Loading...'}</span>
                          </div>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">System</span>
                        )}
                      </td>
                    )}
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1.5">
                        <div className={`inline-flex w-fit items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest font-mono ${user.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'}`}>
                          {user.role === 'admin' ? <Shield className="w-3 h-3" /> : null}
                          {user.role}
                        </div>
                        {user.customRoleIds && user.customRoleIds.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {user.customRoleIds.map(rid => {
                              const r = availableRoles.find(ar => ar.id === rid);
                              return (
                                <span key={rid} className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[9px] font-bold uppercase rounded border border-blue-100">
                                  {r ? r.name : rid}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {user.lastLogin ? (
                        <div className="text-xs text-slate-600">
                          <p className="font-bold text-slate-800">{user.lastLogin.toDate?.().toLocaleString('vi-VN') || new Date(user.lastLogin).toLocaleString('vi-VN')}</p>
                          <p className="text-[10px] text-slate-400 uppercase tracking-tighter opacity-70 mt-0.5">IP Trace Enabled</p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 font-bold uppercase italic opacity-50 tracking-widest">Pending Login</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setUserForHistory(user);
                            setIsHistoryModalOpen(true);
                          }}
                          className="p-2 text-slate-400 hover:text-amber-600 transition-colors"
                          title="Login History"
                        >
                          <Clock className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditUserModal(user)}
                          className="p-2 text-slate-400 hover:text-blue-600 transition-colors"
                          title="Edit Profile"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user.uid)}
                          className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                          title="Delete Profile"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {paginatedUsers.length === 0 && (
                <tr>
                  <td colSpan={activeClientId ? 5 : 6} className="py-8">
                     <EmptyState 
                       title="No users found" 
                       message="Try adjusting your search or create a new user profile." 
                     />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {paginatedUsers.length === 0 && viewMode !== 'table' && (
        <div className="py-8">
           <EmptyState 
             title="No users found" 
             message="Try adjusting your search or create a new user profile." 
           />
        </div>
      )}
    </StandardPageLayout>

      {/* User Form Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
               <div className="flex items-center justify-between p-6 border-b border-slate-100 shrink-0 bg-white">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Shield className="w-5 h-5 text-blue-600"/>
                  {editingUser ? 'Edit User Profile' : 'Add New User'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-400"><X className="w-5 h-5"/></button>
              </div>
              <div className="flex-1 overflow-y-auto slim-scrollbar p-6 space-y-6">
                <form id="user-form" onSubmit={handleSaveUser} className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">User UID (Auth ID)</label>
                    <input
                      type="text"
                      value={userFormUid}
                      onChange={e => setUserFormUid(e.target.value)}
                      disabled={!!editingUser}
                      placeholder="Optional for new manual profiles"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-medium disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">Email Address</label>
                    <input
                      type="email"
                      required
                      value={userFormEmail}
                      onChange={e => setUserFormEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">Base Role</label>
                    <div className="grid grid-cols-2 gap-3">
                      {['user', 'admin'].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setUserFormRole(r as any)}
                          className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 font-black transition-all uppercase tracking-widest text-xs h-[52px] ${userFormRole === r ? 'border-blue-600 bg-blue-50 text-blue-600 shadow-sm' : 'border-slate-100 text-slate-400 bg-slate-50/50 hover:bg-slate-50'}`}
                        >
                          {r === 'admin' && <Shield className="w-4 h-4" />}
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wide">Custom Roles</label>
                    {availableRoles.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {availableRoles.map(role => {
                          const isSelected = userFormCustomRoles.includes(role.id!);
                          return (
                            <button
                              key={role.id}
                              type="button"
                              onClick={() => {
                                setUserFormCustomRoles(prev => 
                                  isSelected ? prev.filter(r => r !== role.id) : [...prev, role.id!]
                                );
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                isSelected 
                                  ? 'bg-blue-50 border-blue-300 text-blue-700' 
                                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <div className={`w-3 h-3 rounded-sm border flex items-center justify-center ${isSelected ? 'bg-blue-600 border-blue-600' : 'border-slate-300'}`}>
                                  {isSelected && <CheckCircle className="w-2.5 h-2.5 text-white" />}
                                </div>
                                {role.name}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 italic">No custom roles defined yet.</p>
                    )}
                  </div>
                </form>
              </div>
              <div className="p-6 border-t border-slate-100 flex justify-end gap-3 shrink-0 bg-slate-50">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-200 transition-colors">Cancel</button>
                <button type="submit" form="user-form" className="px-8 py-2.5 rounded-xl font-black text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20 active:scale-95 uppercase tracking-widest">{editingUser ? 'Update Profile' : 'Create Profile'}</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* User History Modal - Standard structure */}
      <AnimatePresence>
        {isHistoryModalOpen && userForHistory && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsHistoryModalOpen(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
               <div className="flex items-center justify-between p-6 border-b border-slate-100 shrink-0">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">Login Activity</h3>
                  <div className="flex items-center gap-1.5 mt-1">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                    <p className="text-sm font-medium text-slate-500">{userForHistory.email}</p>
                  </div>
                </div>
                <button onClick={() => setIsHistoryModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-400"><X className="w-5 h-5"/></button>
              </div>
              <div className="flex-1 overflow-y-auto slim-scrollbar p-6 bg-slate-50/50">
                  <div className="space-y-3">
                    {userForHistory.loginHistory && userForHistory.loginHistory.length > 0 ? (
                      [...userForHistory.loginHistory].reverse().map((entry, idx) => (
                        <div key={idx} className="flex gap-4 p-4 rounded-2xl border border-slate-200 bg-white hover:border-blue-200 hover:shadow-sm transition-all group">
                          <div className="p-3 bg-blue-50 rounded-xl h-fit border border-blue-100 group-hover:scale-110 transition-transform">
                            <Clock className="w-5 h-5 text-blue-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-black text-slate-800 text-base">
                              {entry.timestamp?.toDate?.().toLocaleString('vi-VN', { dateStyle: 'full', timeStyle: 'short' }) || new Date(entry.timestamp).toLocaleString('vi-VN')}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                               <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Device Fingerprint</span>
                               <p className="text-xs text-slate-400 font-medium truncate font-mono">
                                {entry.userAgent || 'Legacy/Unknown'}
                              </p>
                            </div>
                          </div>
                          <div className="text-[10px] font-black text-green-600 bg-green-50 px-3 py-1 rounded-full h-fit border border-green-100 shadow-sm uppercase tracking-widest whitespace-nowrap">
                            Authorized
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-16 bg-white rounded-3xl border-2 border-dashed border-slate-200">
                        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                           <Clock className="w-10 h-10 text-slate-200" />
                        </div>
                        <h4 className="text-lg font-bold text-slate-800 mb-1">No Activity Data</h4>
                        <p className="text-slate-400 max-w-xs mx-auto text-sm">Security logs for this user haven't been generated yet.</p>
                      </div>
                    )}
                  </div>
              </div>
              <div className="p-6 border-t border-slate-100 flex justify-end shrink-0 bg-white shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.02)]">
                <button onClick={() => setIsHistoryModalOpen(false)} className="px-8 py-2.5 bg-slate-900 text-white font-black rounded-xl hover:bg-slate-800 transition-all uppercase tracking-widest active:scale-95 shadow-lg shadow-slate-200">Close Activity Log</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default UsersManager;
