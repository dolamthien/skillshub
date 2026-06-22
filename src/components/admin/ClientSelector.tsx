import React, { useState, useEffect, useRef } from 'react';
import { ClientService } from '../../services/clientService';
import { Client } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { Building2, ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';

export const ClientSelector: React.FC = () => {
  const { activeClientId, setActiveClientId, user } = useAuth();
  const { t } = useTranslation();
  const [clients, setClients] = useState<Client[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isSystemAdmin = user?.email === 'dolamthien@gmail.com';

  useEffect(() => {
    if (!isSystemAdmin) return;
    const fetchClients = async () => {
      try {
        const clientLogs = await ClientService.fetchClients();
        clientLogs.forEach(c => {
          if (c.name === 'GLOBLAL') {
             c.name = 'Global';
             ClientService.saveClient(c.id, { name: 'Global' }).catch(console.error);
          }
        });
        setClients(clientLogs.sort((a, b) => a.name.localeCompare(b.name)));
      } catch (err) {
        console.error('Failed to fetch clients for selector:', err);
      }
    };
    fetchClients();
  }, [isSystemAdmin]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!isSystemAdmin) return null;

  const selectedClient = clients.find(c => c.id === activeClientId);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-slate-50 border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-slate-700 p-2 sm:px-3 sm:py-1.5 rounded-lg transition-all"
        title="Select Client Workspace"
      >
        <Building2 className="w-5 h-5 sm:w-4 sm:h-4 text-slate-500 sm:text-slate-400" />
        <span className="hidden sm:inline text-xs font-bold truncate max-w-[120px]">
          {selectedClient ? selectedClient.name : t('header.allClients', 'All Clients (System)')}
        </span>
        <ChevronDown className="hidden sm:block w-4 h-4 text-slate-400" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50"
          >
            <div className="px-3 py-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-1">
              Select Workspace
            </div>
            <div className="max-h-60 overflow-y-auto slim-scrollbar">
              <button
                onClick={() => {
                  setActiveClientId(null);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-4 py-2 text-sm transition-colors ${!activeClientId ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
              >
                <span>{t('header.allClients', 'All Clients (System)')}</span>
                {!activeClientId && <Check className="w-4 h-4 text-blue-600" />}
              </button>
              {clients.map(client => (
                <button
                  key={client.id}
                  onClick={() => {
                    setActiveClientId(client.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-2 text-sm transition-colors ${activeClientId === client.id ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
                >
                  <span className="truncate pr-4">{client.name}</span>
                  {activeClientId === client.id && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
