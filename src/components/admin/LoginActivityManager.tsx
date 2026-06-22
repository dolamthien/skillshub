import React, { useState, useEffect, useCallback } from 'react';
import { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { ActivityService } from '../../services/activityService';
import { Clock, RefreshCw, Activity, Smartphone, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

import { StandardToolbar } from '../ui/StandardToolbar';
import { StandardPagination } from '../ui/StandardPagination';
import { StandardFilterBar } from '../ui/StandardFilterBar';
import { StandardPageLayout } from '../ui/StandardPageLayout';

interface LoginActivityEntry {
  id: string;
  userId: string;
  email: string;
  timestamp: any;
  userAgent: string;
}

interface LoginActivityManagerProps {
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export const LoginActivityManager: React.FC<LoginActivityManagerProps> = ({ showConfirm }) => {
  const { setPageTitle, activeRole } = useAuth();
  const [activities, setActivities] = useState<LoginActivityEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [totalRecords, setTotalRecords] = useState(0);
  const [viewMode, setViewMode] = useState<'card' | 'list' | 'table'>('list');
  
  // Set default view mode based on screen width
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setViewMode('card');
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Store the last document of each page to support forward pagination
  const [lastDocs, setLastDocs] = useState<QueryDocumentSnapshot<DocumentData>[]>([]);

  const fetchTotalCount = async () => {
    try {
      const count = await ActivityService.fetchActivityCount();
      setTotalRecords(count);
    } catch (e) {
      console.error('Error fetching total count', e);
    }
  };

  const fetchActivities = useCallback(async (pageNum: number, limitVal: number) => {
    setLoading(true);
    try {
      const lastDoc = pageNum > 1 && lastDocs[pageNum - 2] ? lastDocs[pageNum - 2] : null;
      const snapshot = await ActivityService.fetchActivities(limitVal, lastDoc);
      const docs = snapshot.docs;
      
      const parsed = docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as LoginActivityEntry[];
      
      setActivities(parsed);

      if (docs.length > 0) {
        setLastDocs(prev => {
          const next = [...prev];
          next[pageNum - 1] = docs[docs.length - 1];
          return next;
        });
      }
    } catch (error) {
      console.error('Error fetching activities:', error);
    } finally {
      setLoading(false);
    }
  }, [lastDocs]);

  useEffect(() => {
    fetchTotalCount();
  }, []);

  useEffect(() => {
    fetchActivities(page, itemsPerPage);
  }, [page, itemsPerPage]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPageTitle(`Login Activity (${totalRecords})`);
  }, [totalRecords, setPageTitle]);

  const handleRefresh = () => {
    setPage(1);
    setLastDocs([]);
    fetchTotalCount();
    fetchActivities(1, itemsPerPage);
  };

  const totalPages = Math.ceil(totalRecords / itemsPerPage) || 1;

  const handlePageChange = (newPage: number) => {
    if (newPage === 1) {
      setLastDocs([]);
    }
    setPage(newPage);
  };

  const handleClearLogs = () => {
    showConfirm('Clear System Logs', 'Are you sure you want to permanently delete all login activity logs? This action cannot be undone.', async () => {
      setLoading(true);
      try {
        await ActivityService.clearAllActivities();
        handleRefresh();
      } catch (e) {
        console.error('Failed to clear logs:', e);
      } finally {
        setLoading(false);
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
          extraActions={
            <div className="flex-1 flex items-center justify-start overflow-hidden gap-2">
              <h2 className="hidden sm:flex text-xl font-bold text-slate-800 items-center gap-2 truncate">
                <Activity className="w-5 h-5 text-blue-600 shrink-0" />
                <span>System Login Activity</span>
                <span className="text-sm font-medium text-slate-500 ml-1">({totalRecords})</span>
              </h2>
              <button
                onClick={handleRefresh}
                className="p-2 text-slate-400 hover:bg-slate-100 rounded-xl transition-colors h-[36px] sm:h-[40px] w-[36px] sm:w-[40px] flex items-center justify-center border border-slate-200 bg-white shrink-0"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          }
        />
      }
      filterSlot={
        <StandardFilterBar 
          search="" 
          onSearchChange={() => {}} 
          placeholder="Filter logs..."
        >
          <div className="flex items-center gap-2">
            {activeRole === 'admin' && (
              <button
                onClick={handleClearLogs}
                disabled={loading || totalRecords === 0}
                className="flex items-center justify-center gap-2 px-4 h-[42px] bg-white text-red-600 border border-slate-200 rounded-xl hover:bg-red-50 hover:border-red-200 transition-all font-bold text-xs"
                title="Clear All Logs"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Clear Logs</span>
              </button>
            )}
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="flex items-center justify-center gap-2 px-4 h-[42px] bg-white text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-blue-600 transition-all font-bold text-xs"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </StandardFilterBar>
      }
      paginationSlot={
        <StandardPagination 
          currentPage={page}
          totalPages={totalPages}
          totalItems={totalRecords}
          itemsPerPage={itemsPerPage}
          onPageChange={handlePageChange}
          onItemsPerPageChange={(val) => { setItemsPerPage(val); setPage(1); setLastDocs([]); }}
        />
      }
    >

      <div className="flex-1 min-h-0 flex flex-col">
        {loading && activities.length === 0 ? (
          <div className="flex items-center justify-center h-48 bg-white rounded-3xl border border-slate-100 shadow-sm">
            <RefreshCw className="w-8 h-8 text-blue-500 animate-spin" />
          </div>
        ) : activities.length > 0 ? (
          <div className={viewMode === 'list' ? "space-y-3" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"}>
            {activities.map((entry) => (
              <div 
                key={entry.id} 
                className={`flex border border-slate-200 bg-white hover:border-blue-200 hover:shadow-sm transition-all relative overflow-hidden group 
                  ${viewMode === 'list' 
                    ? 'flex-col sm:flex-row gap-4 p-4 rounded-2xl' 
                    : 'flex-col gap-3 p-4 rounded-2xl'
                  }`}
              >
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-slate-200 group-hover:bg-blue-400 transition-colors"></div>
                
                <div className={`flex items-center gap-3 ${viewMode === 'list' ? 'sm:w-1/3' : 'w-full'}`}>
                  <div className="p-2 bg-blue-50 rounded-lg border border-blue-100 group-hover:scale-105 transition-transform shrink-0">
                    <Clock className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate text-sm">{entry.email || 'Unknown User'}</p>
                    <p className="text-slate-500 font-mono mt-0.5 truncate text-[10px]">{entry.userId}</p>
                  </div>
                </div>
                
                <div className={`flex-1 flex flex-col justify-center min-w-0 
                  ${viewMode === 'list' 
                    ? 'border-t sm:border-t-0 sm:border-l border-slate-100 pt-1.5 sm:pt-0 sm:pl-4' 
                    : 'border-t border-slate-100 pt-2'
                  }`}>
                   <p className="font-black text-slate-700 tracking-tight text-sm mb-1">
                      {entry.timestamp?.toDate?.().toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) || new Date(entry.timestamp).toLocaleString('vi-VN')}
                   </p>
                   <div className="flex items-start gap-2 max-w-full">
                     <Smartphone className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                     <p className="text-slate-400 font-medium truncate font-mono bg-slate-50 px-1.5 py-0.5 rounded inline-block max-w-full overflow-hidden text-ellipsis text-[10px]">
                      {entry.userAgent || 'Legacy/Unknown'}
                     </p>
                   </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-12 text-center text-slate-500 bg-white rounded-3xl border border-slate-100 shadow-sm">
             <Activity className="w-12 h-12 text-slate-200 mb-3" />
             <p className="text-lg font-bold text-slate-700">No Login Activity Found</p>
             <p className="text-sm mt-1">There are no recorded login sessions in the system yet.</p>
          </div>
        )}
      </div>

    </StandardPageLayout>
    </>
  );
};
