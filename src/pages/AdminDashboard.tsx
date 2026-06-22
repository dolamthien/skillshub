import React, { useState, useEffect, useMemo } from 'react';
import { collection, getDocs, doc, updateDoc, serverTimestamp, query, orderBy, onSnapshot, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Question, Test, QuestionCategory, QuestionTag, QuestionLevel, QuestionSkill, TestSession, UserProfile, TestBlueprint, PromptTemplate } from '../types';
import { normalizeQuestion } from '../lib/utils';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { CheckCircle, ListTodo, FileText, RefreshCw, ChevronRight, ChevronLeft, ChevronDown, Folder, Tag, LayoutDashboard, Users, Menu, Wand2, Activity, Building2, Shield, Megaphone, X, ClipboardList, BellRing } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useMenu } from '../contexts/MenuContext';
import { useTranslation } from 'react-i18next';
import { TagsManager } from '../components/admin/TagsManager';
import { SkillsManager } from '../components/admin/SkillsManager';
import { LevelsManager } from '../components/admin/LevelsManager';
import { UsersManager } from '../components/admin/UsersManager';
import { TestsManager } from '../components/admin/TestsManager';
import { QuestionsManager } from '../components/admin/QuestionsManager';
import { CategoriesManager } from '../components/admin/CategoriesManager';
import { SmartContentManager } from '../components/admin/SmartContentManager';
import { CampaignsManager } from '../components/admin/CampaignsManager';
import { TestBlueprintManager } from '../components/admin/TestBlueprintManager';
import { SmartImportModal } from '../components/admin/SmartImportModal';
import { TestBuilderModal } from '../components/admin/TestBuilderModal';
import { LoginActivityManager } from '../components/admin/LoginActivityManager';
import { ClientsManager } from '../components/admin/ClientsManager';
import { RoleManager } from '../components/admin/RoleManager';
import { NotificationsManager } from '../components/admin/NotificationsManager';
import { HistoryManager } from '../components/admin/HistoryManager';
import DashboardOverview from '../components/DashboardOverview';
import { TableSkeleton, GridSkeleton } from '../components/ui/Skeletons';

import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export default function AdminDashboard() {
  const { t } = useTranslation();
  const { activeClientId, setPageTitle } = useAuth();
  const { isMobileMenuOpen, setIsMobileMenuOpen } = useMenu();
  
  const getQueryForCollection = (colName: string) => {
    let q: any = collection(db, colName);
    if (activeClientId) {
      return query(q, where('clientId', '==', activeClientId));
    }
    return q;
  };

  // Navigation State
  const location = useLocation();
  const navigate = useNavigate();

  const activeMenu: any = useMemo(() => {
    const path = location.pathname.replace(/^\/admin\//, '').replace(/^\/admin/, '');
    return path || 'dashboard';
  }, [location.pathname]);
  
  useEffect(() => {
    const titleMap: Record<string, string> = {
      dashboard: t('nav.overview'),
      questions: t('nav.questions'),
      categories: t('nav.categories'),
      levels: t('nav.levels'),
      tags: t('nav.tags'),
      skills: t('nav.skills'),
      blueprints: t('nav.blueprints'),
      smartContent: t('nav.smartContent'),
      tests: t('nav.tests'),
      campaigns: t('nav.campaigns'),
      users: t('nav.users'),
      loginActivity: t('nav.loginActivity'),
      history: t('nav.history'),
      clients: t('nav.clients'),
      systemRoles: t('nav.systemRoles'),
      notifications: t('nav.notifications'),
      clientRoles: t('nav.clientRoles')
    };
    setPageTitle(titleMap[activeMenu] || 'SkillHub');
  }, [activeMenu, setPageTitle, t]);

  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({ assessment: true, users: true, clientAdmin: true, systemAdmin: true });

  const toggleMenu = (menu: string) => setExpandedMenus(prev => ({ ...prev, [menu]: !prev[menu] }));

  const [questions, setQuestions] = useState<Question[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  const [testSessionCounts, setTestSessionCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'card' | 'list' | 'table'>(typeof window !== 'undefined' && window.innerWidth < 768 ? 'card' : 'table');

  // Smart Import Modal
  const [isSmartImportModalOpen, setIsSmartImportModalOpen] = useState(false);
  
  const [categories, setCategories] = useState<QuestionCategory[]>([]);
  const [tags, setTags] = useState<QuestionTag[]>([]);
  const [levels, setLevels] = useState<QuestionLevel[]>([]);
  const [skills, setSkills] = useState<QuestionSkill[]>([]);

  const clientLevels = useMemo(() => {
    const filtered = levels.filter(l => !activeClientId || !l.clientId || l.clientId === activeClientId);
    if (!activeClientId) return filtered;
    
    // Deduplicate: prefer client-specific levels over system levels
    const clientSpecific = filtered.filter(l => l.clientId === activeClientId);
    const systemLevels = filtered.filter(l => !l.clientId);
    
    const clientValues = new Set(clientSpecific.map(l => l.value));
    const clientNames = new Set(clientSpecific.map(l => l.name));
    
    const filteredSystem = systemLevels.filter(l => !clientValues.has(l.value) && !clientNames.has(l.name));
    
    return [...filteredSystem, ...clientSpecific].sort((a,b) => (a.zOrder || 0) - (b.zOrder || 0) || a.name.localeCompare(b.name));
  }, [levels, activeClientId]);
  const clientCategories = useMemo(() => categories.filter(c => !activeClientId || !c.clientId || c.clientId === activeClientId), [categories, activeClientId]);
  const clientTags = useMemo(() => tags.filter(t => !activeClientId || !t.clientId || t.clientId === activeClientId), [tags, activeClientId]);
  const clientSkills = useMemo(() => skills.filter(s => !activeClientId || !s.clientId || s.clientId === activeClientId), [skills, activeClientId]);

  const [isTestBuilderOpen, setIsTestBuilderOpen] = useState(false);
  const [editingTestBlueprint, setEditingTestBlueprint] = useState<TestBlueprint | null>(null);

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  useEffect(() => {
    fetchData();
    
    // Using filtered collections based on activeClientId
    const unsubscribeUsers = onSnapshot(getQueryForCollection('users'), (snapshot) => {
      const usersData = snapshot.docs.map(doc => ({ ...doc.data() } as UserProfile));
      setUsers(usersData);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'users'));

    const filterMetadata = <T extends { clientId?: string }>(items: T[]) => {
      if (!activeClientId) return items;
      return items.filter(item => !item.clientId || item.clientId === activeClientId);
    };

    const unsubscribeCategories = onSnapshot(collection(db, 'categories'), (snapshot) => {
      setCategories(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as QuestionCategory)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'categories'));

    const unsubscribeTags = onSnapshot(collection(db, 'tags'), (snapshot) => {
      setTags(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as QuestionTag)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'tags'));

    const unsubscribeLevels = onSnapshot(collection(db, 'levels'), (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as QuestionLevel));
      setLevels(docs.sort((a,b) => (a.zOrder || 0) - (b.zOrder || 0) || a.name.localeCompare(b.name)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'levels'));

    const unsubscribeSkills = onSnapshot(collection(db, 'skills'), (snapshot) => {
      setSkills(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as QuestionSkill)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'skills'));

    return () => {
      unsubscribeUsers();
      unsubscribeCategories();
      unsubscribeTags();
      unsubscribeLevels();
      unsubscribeSkills();
    };
  }, [activeClientId]);

  const [testSessions, setTestSessions] = useState<TestSession[]>([]);

  const fetchData = async (showLoading: boolean = true) => {
    if (showLoading) setLoading(true);
    try {
      const qSnap = await getDocs(getQueryForCollection('questions'));
      const questionsData = qSnap.docs.map((doc: any) => normalizeQuestion({ id: doc.id, ...(doc.data() as any) }))
        .sort((a, b) => {
          const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return bTime - aTime;
        });
      setQuestions(questionsData);

      const tSnap = await getDocs(getQueryForCollection('tests'));
      const testsData = tSnap.docs.map((doc: any) => ({ id: doc.id, ...(doc.data() as any) } as Test))
        .sort((a, b) => {
          const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return bTime - aTime;
        });
      setTests(testsData);

      const sSnap = await getDocs(getQueryForCollection('testSessions'));
      const counts: Record<string, number> = {};
      const allSessions: TestSession[] = [];
      sSnap.forEach(doc => {
        const data = doc.data() as TestSession;
        allSessions.push({ ...data, id: doc.id });
        if (data.testId) {
          counts[data.testId] = (counts[data.testId] || 0) + 1;
        }
      });
      allSessions.sort((a, b) => {
        const aTime = a.completedAt?.toMillis ? a.completedAt.toMillis() : 0;
        const bTime = b.completedAt?.toMillis ? b.completedAt.toMillis() : 0;
        return bTime - aTime;
      });
      setTestSessionCounts(counts);
      setTestSessions(allSessions);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'Multiple');
    } finally {
      setLoading(false);
    }
  };

  const openSmartImportModal = () => setIsSmartImportModalOpen(true);

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      onConfirm
    });
  };

  const [editingTest, setEditingTest] = useState<Test | null>(null);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const handleMenuAction = (menu: string) => {
    navigate(menu === 'dashboard' ? '/admin' : `/admin/${menu}`);
    if (window.innerWidth < 768) {
      setIsMobileMenuOpen(false);
    }
  };

  useEffect(() => {
    if (isTestBuilderOpen || isSmartImportModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isTestBuilderOpen, isSmartImportModalOpen]);

  return (
    <div className="flex flex-col gap-0 flex-1 h-full">
      {/* Mobile Drawer Backdrop */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <div className="flex flex-col md:flex-row gap-6 items-stretch relative flex-1 h-full min-h-0">
      {/* Sidebar - Precision alignment and sticky behavior */}
      <aside 
        className={`shrink-0 transition-all duration-300 md:sticky md:top-2 z-[110] self-start
          ${isSidebarCollapsed ? 'md:w-16' : 'md:w-64'}
          fixed top-0 left-0 h-full w-[300px] md:relative md:h-[calc(100vh-5rem)] md:translate-x-0
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Toggle Button - MOVED OUTSIDE overflow container to prevent clipping */}
        <button 
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className="absolute -right-3.5 top-8 hidden md:flex items-center justify-center w-7 h-7 bg-white border border-slate-200 text-slate-500 rounded-full hover:text-blue-600 hover:border-blue-300 shadow-lg transition-all z-[120] cursor-pointer hover:scale-110 active:scale-95 group/toggle"
          title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {isSidebarCollapsed ? (
            <ChevronRight className="w-5 h-5 group-hover/toggle:translate-x-0.5 transition-transform" />
          ) : (
            <ChevronLeft className="w-5 h-5 group-hover/toggle:-translate-x-0.5 transition-transform" />
          )}
        </button>

        {/* Sidebar Content Container */}
        <div className="h-full w-full bg-white md:rounded-2xl md:border md:border-slate-200/60 md:shadow-xl md:shadow-slate-200/20 flex flex-col overflow-hidden">
          {/* Mobile Header in Sidebar */}
          <div className="md:hidden flex items-center justify-between p-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
               <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <ClipboardList className="w-4 h-4 text-white" />
               </div>
               <span className="font-black text-slate-800 text-lg tracking-tight uppercase">SkillHub</span>
            </div>
            <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 bg-slate-100 text-slate-600 rounded-xl">
              <X className="w-5 h-5"/>
            </button>
          </div>

          {/* Scrollable Navigation Area */}
          <nav className="flex-1 overflow-y-auto overflow-x-hidden slim-scrollbar p-3 space-y-5">
            <div>
              <div className={`mb-1 px-3 ${isSidebarCollapsed ? 'flex justify-center' : ''}`}>
                 <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">SkillHub</p>
              </div>
              <button 
                onClick={() => handleMenuAction('dashboard')} 
                className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-xl transition-all cursor-pointer group ${activeMenu === 'dashboard' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-slate-600 hover:bg-slate-50 font-medium'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                title={isSidebarCollapsed ? t('nav.overview') : ""}
              >
                <LayoutDashboard className={`w-5 h-5 shrink-0 transition-colors ${activeMenu === 'dashboard' ? 'text-white' : 'text-slate-400 group-hover:text-blue-500'}`} />
                {!isSidebarCollapsed && <span className="font-bold text-sm">{t('nav.overview')}</span>}
              </button>
            </div>

            <div className="space-y-0.5">
              <button 
                onClick={() => toggleMenu('assessment')} 
                className={`flex items-center w-full px-3 py-1.5 text-[9px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors cursor-pointer ${isSidebarCollapsed ? 'justify-center' : 'justify-between'}`}
                title={isSidebarCollapsed ? t('nav.engine') : ""}
              >
                {!isSidebarCollapsed ? <span>{t('nav.engine')}</span> : <span className="text-[8px]">{t('nav.engineShort')}</span>}
                {!isSidebarCollapsed && (expandedMenus.assessment ? <ChevronDown className="w-3.5 h-3.5 opacity-50" /> : <ChevronRight className="w-3.5 h-3.5 opacity-50" />)}
              </button>
              <AnimatePresence>
                {expandedMenus.assessment && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="space-y-1 overflow-hidden"
                  >
                    {[
                      { id: 'questions', icon: FileText, label: t('nav.questions') },
                      { id: 'categories', icon: Folder, label: t('nav.categories') },
                      { id: 'skills', icon: CheckCircle, label: t('nav.skills') },
                      { id: 'levels', icon: Shield, label: t('nav.levels') },
                      { id: 'tags', icon: Tag, label: t('nav.tags') },
                      { id: 'tests', icon: ListTodo, label: t('nav.tests') },
                      { id: 'campaigns', icon: Megaphone, label: t('nav.campaigns') },
                      { id: 'blueprints', icon: Wand2, label: t('nav.blueprints') },
                    ].map((item) => (
                      <button 
                        key={item.id}
                        onClick={() => handleMenuAction(item.id as any)} 
                        className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-xl transition-all cursor-pointer group ${activeMenu === item.id ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-500 hover:text-blue-600 hover:bg-slate-50'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                        title={isSidebarCollapsed ? item.label : ""}
                      >
                        <item.icon className={`w-5 h-5 shrink-0 transition-colors ${activeMenu === item.id ? 'text-blue-600' : 'text-slate-300 group-hover:text-blue-400'}`} />
                        {!isSidebarCollapsed && <span className="text-sm truncate">{item.label}</span>}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="space-y-0.5">
              <button 
                onClick={() => toggleMenu('clientAdmin')} 
                className={`flex items-center w-full px-3 py-1.5 text-[9px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors cursor-pointer ${isSidebarCollapsed ? 'justify-center' : 'justify-between'}`}
                title={isSidebarCollapsed ? t('nav.management') : ""}
              >
                {!isSidebarCollapsed ? <span>{t('nav.management')}</span> : <span className="text-[8px]">{t('nav.managementShort')}</span>}
                {!isSidebarCollapsed && (expandedMenus.clientAdmin ? <ChevronDown className="w-3.5 h-3.5 opacity-50" /> : <ChevronRight className="w-3.5 h-3.5 opacity-50" />)}
              </button>
              <AnimatePresence>
                {expandedMenus.clientAdmin && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="space-y-1 overflow-hidden"
                  >
                    {[
                      { id: 'users', icon: Users, label: t('nav.users') },
                      { id: 'clientRoles', icon: Shield, label: t('nav.clientRoles') },
                      { id: 'history', icon: Activity, label: t('nav.history') },
                    ].map((item) => (
                      <button 
                        key={item.id}
                        onClick={() => handleMenuAction(item.id as any)} 
                        className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-xl transition-all cursor-pointer group ${activeMenu === item.id ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-500 hover:text-blue-600 hover:bg-slate-50'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                        title={isSidebarCollapsed ? item.label : ""}
                      >
                        <item.icon className={`w-5 h-5 shrink-0 transition-colors ${activeMenu === item.id ? 'text-blue-600' : 'text-slate-300 group-hover:text-blue-400'}`} />
                        {!isSidebarCollapsed && <span className="text-sm truncate">{item.label}</span>}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="space-y-0.5">
              <button 
                onClick={() => toggleMenu('systemAdmin')} 
                className={`flex items-center w-full px-3 py-1.5 text-[9px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors cursor-pointer ${isSidebarCollapsed ? 'justify-center' : 'justify-between'}`}
                title={isSidebarCollapsed ? t('nav.system') : ""}
              >
                {!isSidebarCollapsed ? <span>{t('nav.system')}</span> : <span className="text-[8px]">{t('nav.systemShort')}</span>}
                {!isSidebarCollapsed && (expandedMenus.systemAdmin ? <ChevronDown className="w-3.5 h-3.5 opacity-50" /> : <ChevronRight className="w-3.5 h-3.5 opacity-50" />)}
              </button>
              <AnimatePresence>
                {expandedMenus.systemAdmin && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="space-y-1 overflow-hidden"
                  >
                    {[
                      { id: 'clients', icon: Building2, label: t('nav.clients') },
                      { id: 'systemRoles', icon: Shield, label: t('nav.systemRoles') },
                      { id: 'smartContent', icon: Wand2, label: t('nav.smartContent') },
                      { id: 'notifications', icon: BellRing, label: t('nav.notifications') },
                      { id: 'loginActivity', icon: Activity, label: t('nav.loginActivity') },
                    ].map((item) => (
                      <button 
                        key={item.id}
                        onClick={() => handleMenuAction(item.id as any)} 
                        className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-xl transition-all cursor-pointer group ${activeMenu === item.id ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-500 hover:text-blue-600 hover:bg-slate-50'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                        title={isSidebarCollapsed ? item.label : ""}
                      >
                        <item.icon className={`w-5 h-5 shrink-0 transition-colors ${activeMenu === item.id ? 'text-blue-600' : 'text-slate-300 group-hover:text-blue-400'}`} />
                        {!isSidebarCollapsed && <span className="text-sm truncate">{item.label}</span>}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 space-y-4 sm:space-y-0 flex flex-col">
        {/* Professional Header Section */}
        <div className="hidden sm:flex items-center justify-between pb-2">
          {/* Breadcrumbs */}
          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            <Link to="/admin" className="hover:text-blue-600 transition-colors">SkillHub</Link>
            <ChevronRight className="w-3 h-3 opacity-50" />
            <button onClick={() => fetchData(true)} className="text-blue-500 hover:text-blue-700 transition-colors uppercase">
              {activeMenu === 'dashboard' ? t('nav.overview').toUpperCase() : (t(`nav.${activeMenu}`) as string).toUpperCase()}
            </button>
            {loading && (
              <>
                <ChevronRight className="w-3 h-3 opacity-50" />
                <div className="flex items-center gap-1 text-blue-500 animate-pulse">
                  <div className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                  SYNCING...
                </div>
              </>
            )}
          </div>
        </div>

        {loading ? (
          <div className="pt-8">
            {viewMode === 'table' ? <TableSkeleton rows={15} columns={6} /> : <GridSkeleton count={8} />}
          </div>
        ) : activeMenu === 'dashboard' ? (
          <DashboardOverview 
            questions={questions} 
            tests={tests} 
            users={users} 
            testSessions={testSessions} 
            categories={categories} 
            levels={levels} 
            skills={skills} 
          />
        ) : activeMenu === 'questions' ? (
        <QuestionsManager 
          questions={questions}
          categories={categories}
          levels={levels}
          tags={tags}
          skills={skills}
          fetchData={fetchData}
          showConfirm={showConfirm}
          onSmartImport={openSmartImportModal}
        />
      ) : activeMenu === 'tests' ? (
        <TestsManager 
          tests={tests}
          skills={clientSkills}
          categories={clientCategories}
          testSessionCounts={testSessionCounts}
          viewMode={viewMode}
          setViewMode={setViewMode}
          showConfirm={showConfirm}
          onEditTest={(test) => {
            setEditingTest(test);
            setEditingTestBlueprint(null);
            setIsTestBuilderOpen(true);
          }}
          fetchData={fetchData}
        />
      ) : activeMenu === 'campaigns' ? (
        <CampaignsManager tests={tests} activeClientId={activeClientId} showConfirm={showConfirm} />
      ) : activeMenu === 'users' ? (
        <UsersManager users={users} fetchData={fetchData} showConfirm={showConfirm} />
      ) : activeMenu === 'history' ? (
        <HistoryManager testSessions={testSessions} users={users} isSystemAdmin={!activeClientId} showConfirm={showConfirm} onRefresh={fetchData} />
      ) : activeMenu === 'systemRoles' ? (
        <RoleManager type="system" activeClientId={activeClientId} showConfirm={showConfirm} />
      ) : activeMenu === 'clientRoles' ? (
        <RoleManager type="client" activeClientId={activeClientId} showConfirm={showConfirm} />
      ) : activeMenu === 'smartContent' ? (
        <SmartContentManager 
          categories={clientCategories}
          skills={clientSkills}
          levels={clientLevels}
          tags={clientTags}
          fetchData={fetchData}
          showConfirm={showConfirm}
        />
      ) : activeMenu === 'levels' ? (
        <LevelsManager levels={clientLevels} viewMode={viewMode} setViewMode={setViewMode} showConfirm={showConfirm} />
      ) : activeMenu === 'categories' ? (
        <CategoriesManager categories={clientCategories} questions={questions} viewMode={viewMode} setViewMode={setViewMode} showConfirm={showConfirm} />
      ) : activeMenu === 'tags' ? (
        <TagsManager tags={clientTags} viewMode={viewMode} setViewMode={setViewMode} showConfirm={showConfirm} />
      ) : activeMenu === 'skills' ? (
        <SkillsManager skills={clientSkills} questions={questions} viewMode={viewMode} setViewMode={setViewMode} showConfirm={showConfirm} fetchData={fetchData} />
      ) : activeMenu === 'blueprints' ? (
        <TestBlueprintManager 
          categories={clientCategories}
          levels={clientLevels}
          skills={clientSkills}
          tags={clientTags}
          showConfirm={showConfirm}
          onCreateTestFromBlueprint={(blueprint) => {
             setEditingTestBlueprint(blueprint);
             setIsTestBuilderOpen(true);
             handleMenuAction('tests');
          }}
        />
      ) : activeMenu === 'loginActivity' ? (
        <LoginActivityManager showConfirm={showConfirm} />
      ) : activeMenu === 'clients' ? (
        <ClientsManager showConfirm={showConfirm} />
      ) : activeMenu === 'notifications' ? (
        <NotificationsManager />
      ) : null}
      </main>
    </div>


      {/* Smart Import Modal */}
      <SmartImportModal
        isOpen={isSmartImportModalOpen}
        onClose={() => setIsSmartImportModalOpen(false)}
        onImportSuccess={fetchData}
        categories={clientCategories}
        levels={clientLevels}
        tags={clientTags}
      />

      {/* Forms & Modals */}
      <TestBuilderModal 
        isOpen={isTestBuilderOpen}
        questions={questions.filter(q => q.status !== 'draft')}
        categories={clientCategories}
        levels={clientLevels}
        skills={clientSkills}
        tags={clientTags}
        initialBlueprint={editingTestBlueprint}
        editingTest={editingTest}
        onSaveSuccess={fetchData}
        onClose={() => {
           setIsTestBuilderOpen(false);
           setEditingTest(null);
           setEditingTestBlueprint(null);
        }}
      />
        <ConfirmDialog
          isOpen={confirmDialog.isOpen}
          title={confirmDialog.title}
          message={confirmDialog.message}
          onConfirm={() => {
            confirmDialog.onConfirm();
            setConfirmDialog(d => ({ ...d, isOpen: false }));
          }}
          onCancel={() => setConfirmDialog(d => ({ ...d, isOpen: false }))}
        />
    </div>
  );
}
