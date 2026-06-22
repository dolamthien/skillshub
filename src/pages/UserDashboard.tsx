import React, { useState, useEffect, useMemo } from 'react';
import { collection, getDocs, query, orderBy, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Test, QuestionCategory } from '../types';
import { useNavigate } from 'react-router-dom';
import * as LucideIcons from 'lucide-react';
import { FileText, Clock, ChevronRight, BookOpen, LayoutDashboard, Play, Sparkles, Target, ArrowRight, Folder, Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { GridSkeleton } from '../components/ui/Skeletons';
import { useAuth } from '../contexts/AuthContext';

import { useTranslation } from 'react-i18next';

export default function UserDashboard() {
  const { setPageTitle } = useAuth();
  const { t } = useTranslation();
  const [tests, setTests] = useState<Test[]>([]);
  const [categories, setCategories] = useState<Record<string, QuestionCategory>>({});
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    setPageTitle(t('userDashboard.available', 'Available Tests'));
  }, [setPageTitle, t]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [testSnap, catSnap] = await Promise.all([
        getDocs(query(collection(db, 'tests'), where('status', '==', 'published'), orderBy('createdAt', 'desc'))),
        getDocs(collection(db, 'categories'))
      ]);
      
      const catsData: Record<string, QuestionCategory> = {};
      catSnap.docs.forEach(doc => {
        catsData[doc.id] = { id: doc.id, ...doc.data() } as QuestionCategory;
      });
      setCategories(catsData);
      
      setTests(testSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Test)));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filteredTests = useMemo(() => {
    if (!searchQuery.trim()) return tests;
    const q = searchQuery.toLowerCase().trim();
    return tests.filter(test => 
      test.title.toLowerCase().includes(q) || 
      (test.description && test.description.toLowerCase().includes(q))
    );
  }, [tests, searchQuery]);

  const groupedTests = useMemo(() => {
    const groups: Record<string, { tests: Test[], categoryId?: string }> = { 
      [t('common.uncategorized', 'Uncategorized')]: { tests: [] } 
    };
    filteredTests.forEach(test => {
      if (test.categoryId && categories[test.categoryId]) {
        const catName = categories[test.categoryId].name;
        if (!groups[catName]) groups[catName] = { tests: [], categoryId: test.categoryId };
        groups[catName].tests.push(test);
      } else {
        groups[t('common.uncategorized', 'Uncategorized')].tests.push(test);
      }
    });

    // Remove empty groups and sort categories alphabetically (Uncategorized at the end)
    const sortedGroupKeys = Object.keys(groups).filter(k => groups[k].tests.length > 0).sort((a, b) => {
      if (a === t('common.uncategorized', 'Uncategorized')) return 1;
      if (b === t('common.uncategorized', 'Uncategorized')) return -1;
      return a.localeCompare(b);
    });
    
    return sortedGroupKeys.map(key => ({ name: key, tests: groups[key].tests, categoryId: groups[key].categoryId }));
  }, [filteredTests, categories, t]);

  if (loading) return (
    <div className="space-y-8 pt-8">
      <GridSkeleton count={6} />
    </div>
  );

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-[2rem] bg-slate-900 shadow-2xl p-6 sm:p-8">
        {/* Abstract Background Elements */}
        <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-blue-500/20 blur-3xl pointer-events-none transform translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 left-0 w-80 h-80 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none transform -translate-x-1/3 translate-y-1/3" />
        
        <div className="relative z-10 max-w-2xl">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-bold tracking-widest uppercase mb-4 sm:mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              {t('userDashboard.evaluations')}
            </div>
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-tight lg:leading-[1.15] mb-3 sm:mb-4">
              {t('userDashboard.readyToShowcase')} <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400 pb-1.5 pt-1 inline-block">{t('userDashboard.potential')}</span>
            </h1>
            <p className="text-slate-400 text-[15px] sm:text-base font-medium leading-relaxed max-w-xl">
              {t('userDashboard.testIntro')}
            </p>
          </motion.div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 px-2 sm:px-0">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2 sm:gap-3 shrink-0">
          {t('userDashboard.yourTests')}
          <span className="flex items-center justify-center bg-blue-100 text-blue-700 text-xs sm:text-sm font-bold w-6 h-6 sm:w-7 sm:h-7 rounded-full">{filteredTests.length}</span>
        </h2>
        
        <div className="flex items-center justify-end gap-3 sm:gap-6 flex-1 min-w-0">
          {/* Desktop Search Bar - Moved to the right */}
          <form 
            onSubmit={(e) => e.preventDefault()}
            className="relative group max-w-[320px] w-full hidden sm:block"
          >
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Search className={`w-4 h-4 transition-colors duration-200 ${searchQuery ? 'text-blue-500' : 'text-slate-400 group-focus-within:text-blue-500'}`} />
            </div>
            <input
              type="text"
              placeholder={t('userDashboard.searchEvaluations')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-100/50 border border-slate-200/60 rounded-2xl py-2.5 pl-10 pr-10 text-sm font-medium placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-300 focus:ring-4 focus:ring-blue-500/5 transition-all duration-300"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-300 hover:text-slate-500 transition-colors"
                title="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Mobile Search */}
          <form 
            onSubmit={(e) => e.preventDefault()}
            className="relative group flex-1 max-w-[180px] sm:hidden"
          >
             <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
               <Search className="w-3.5 h-3.5 text-slate-400" />
             </div>
             <input
               type="text"
               placeholder={t('userDashboard.search')}
               value={searchQuery}
               onChange={(e) => setSearchQuery(e.target.value)}
               className="w-full bg-slate-100/80 border-transparent rounded-xl py-2 pl-8 pr-8 text-[12px] font-medium placeholder:text-slate-500/70 focus:outline-none focus:bg-white focus:border-blue-300 transition-all"
             />
             {searchQuery && (
               <button type="button" onClick={() => setSearchQuery('')} className="absolute inset-y-0 right-0 pr-2 flex items-center text-slate-400">
                 <X className="w-3.5 h-3.5" />
               </button>
             )}
          </form>

          {tests.length > 0 && (
          <div className="hidden sm:flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              onClick={() => setViewMode('card')}
              className={`flex items-center justify-center p-2 rounded-lg transition-all ${viewMode === 'card' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              title="Grid View"
            >
              <LayoutDashboard className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center justify-center p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              title="List View"
            >
              <div className="flex flex-col gap-0.5 items-center">
                <div className="w-4 h-0.5 bg-current rounded-full" />
                <div className="w-4 h-0.5 bg-current rounded-full" />
                <div className="w-4 h-0.5 bg-current rounded-full" />
              </div>
            </button>
          </div>
        )}
      </div>
    </div>

      {tests.length === 0 ? (
        <div className="bg-white rounded-[2rem] p-12 sm:p-20 text-center border-2 border-dashed border-slate-200 relative overflow-hidden group">
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-br from-slate-50 to-slate-100 rounded-3xl flex items-center justify-center shadow-inner mb-6 rotate-3 group-hover:-rotate-3 transition-transform duration-500">
              <BookOpen className="w-8 h-8 sm:w-10 sm:h-10 text-slate-300" />
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 mb-3 tracking-tight">{t('userDashboard.allCaughtUp')}</h3>
            <p className="text-slate-500 max-w-md mx-auto text-sm sm:text-base">{t('userDashboard.noTestsMsg')}</p>
          </div>
        </div>
      ) : filteredTests.length === 0 ? (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-[2rem] p-12 sm:p-20 text-center border-2 border-dashed border-slate-200"
        >
          <div className="flex flex-col items-center">
             <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-6">
                <Search className="w-8 h-8 text-slate-300" />
             </div>
             <h3 className="text-xl font-black text-slate-900 mb-2">{t('userDashboard.noMatchingTests')}</h3>
             <p className="text-slate-500 text-sm sm:text-base">{t('userDashboard.noMatchMsg')} "<span className="text-blue-600 font-bold">{searchQuery}</span>".</p>
             <button 
               onClick={() => setSearchQuery('')}
               className="mt-6 text-blue-600 font-bold text-sm hover:underline"
             >
               {t('userDashboard.clearSearch')}
             </button>
          </div>
        </motion.div>
      ) : (
    <div className="space-y-10 sm:space-y-12">
      {groupedTests.map((group, groupIdx) => {
        const themeGradients: Record<string, any> = {
          'blue': {
            gradient: 'from-blue-500 to-indigo-600',
            shadowHover: 'hover:shadow-blue-500/10',
            borderColor: 'group-hover:border-blue-300',
            btnBg: 'bg-white text-blue-600 border border-blue-200 hover:bg-blue-50 hover:border-blue-300',
            badgeText: 'text-blue-700',
            badgeBg: 'bg-blue-50 hover:bg-blue-100',
            titleHover: 'group-hover:text-blue-600',
            iconColor: 'text-blue-500'
          },
          'indigo': {
            gradient: 'from-indigo-500 to-violet-600',
            shadowHover: 'hover:shadow-indigo-500/10',
            borderColor: 'group-hover:border-indigo-300',
            btnBg: 'bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-50 hover:border-indigo-300',
            badgeText: 'text-indigo-700',
            badgeBg: 'bg-indigo-50 hover:bg-indigo-100',
            titleHover: 'group-hover:text-indigo-600',
            iconColor: 'text-indigo-500'
          },
          'violet': {
            gradient: 'from-violet-500 to-purple-600',
            shadowHover: 'hover:shadow-violet-500/10',
            borderColor: 'group-hover:border-violet-300',
            btnBg: 'bg-white text-violet-600 border border-violet-200 hover:bg-violet-50 hover:border-violet-300',
            badgeText: 'text-violet-700',
            badgeBg: 'bg-violet-50 hover:bg-violet-100',
            titleHover: 'group-hover:text-violet-600',
            iconColor: 'text-violet-500'
          },
          'fuchsia': {
            gradient: 'from-fuchsia-500 to-pink-600',
            shadowHover: 'hover:shadow-fuchsia-500/10',
            borderColor: 'group-hover:border-fuchsia-300',
            btnBg: 'bg-white text-fuchsia-600 border border-fuchsia-200 hover:bg-fuchsia-50 hover:border-fuchsia-300',
            badgeText: 'text-fuchsia-700',
            badgeBg: 'bg-fuchsia-50 hover:bg-fuchsia-100',
            titleHover: 'group-hover:text-fuchsia-600',
            iconColor: 'text-fuchsia-500'
          },
          'pink': {
            gradient: 'from-pink-500 to-rose-600',
            shadowHover: 'hover:shadow-pink-500/10',
            borderColor: 'group-hover:border-pink-300',
            btnBg: 'bg-white text-pink-600 border border-pink-200 hover:bg-pink-50 hover:border-pink-300',
            badgeText: 'text-pink-700',
            badgeBg: 'bg-pink-50 hover:bg-pink-100',
            titleHover: 'group-hover:text-pink-600',
            iconColor: 'text-pink-500'
          },
          'rose': {
            gradient: 'from-rose-400 to-pink-500',
            shadowHover: 'hover:shadow-rose-500/10',
            borderColor: 'group-hover:border-rose-300',
            btnBg: 'bg-white text-rose-600 border border-rose-200 hover:bg-rose-50 hover:border-rose-300',
            badgeText: 'text-rose-700',
            badgeBg: 'bg-rose-50 hover:bg-rose-100',
            titleHover: 'group-hover:text-rose-600',
            iconColor: 'text-rose-500'
          },
          'orange': {
            gradient: 'from-orange-400 to-amber-500',
            shadowHover: 'hover:shadow-orange-500/10',
            borderColor: 'group-hover:border-orange-300',
            btnBg: 'bg-white text-orange-600 border border-orange-200 hover:bg-orange-50 hover:border-orange-300',
            badgeText: 'text-orange-700',
            badgeBg: 'bg-orange-50 hover:bg-orange-100',
            titleHover: 'group-hover:text-orange-600',
            iconColor: 'text-orange-500'
          },
          'amber': {
            gradient: 'from-amber-400 to-orange-500',
            shadowHover: 'hover:shadow-amber-500/10',
            borderColor: 'group-hover:border-amber-300',
            btnBg: 'bg-white text-amber-600 border border-amber-200 hover:bg-amber-50 hover:border-amber-300',
            badgeText: 'text-amber-700',
            badgeBg: 'bg-amber-50 hover:bg-amber-100',
            titleHover: 'group-hover:text-amber-600',
            iconColor: 'text-amber-500'
          },
          'emerald': {
            gradient: 'from-emerald-400 to-teal-500',
            shadowHover: 'hover:shadow-emerald-500/10',
            borderColor: 'group-hover:border-emerald-300',
            btnBg: 'bg-white text-emerald-600 border border-emerald-200 hover:bg-emerald-50 hover:border-emerald-300',
            badgeText: 'text-emerald-700',
            badgeBg: 'bg-emerald-50 hover:bg-emerald-100',
            titleHover: 'group-hover:text-emerald-600',
            iconColor: 'text-emerald-500'
          },
          'teal': {
            gradient: 'from-teal-400 to-emerald-500',
            shadowHover: 'hover:shadow-teal-500/10',
            borderColor: 'group-hover:border-teal-300',
            btnBg: 'bg-white text-teal-600 border border-teal-200 hover:bg-teal-50 hover:border-teal-300',
            badgeText: 'text-teal-700',
            badgeBg: 'bg-teal-50 hover:bg-teal-100',
            titleHover: 'group-hover:text-teal-600',
            iconColor: 'text-teal-500'
          },
          'sky': {
            gradient: 'from-sky-400 to-blue-500',
            shadowHover: 'hover:shadow-sky-500/10',
            borderColor: 'group-hover:border-sky-300',
            btnBg: 'bg-white text-sky-600 border border-sky-200 hover:bg-sky-50 hover:border-sky-300',
            badgeText: 'text-sky-700',
            badgeBg: 'bg-sky-50 hover:bg-sky-100',
            titleHover: 'group-hover:text-sky-600',
            iconColor: 'text-sky-500'
          }
        };

        const defaultThemes = ['blue', 'emerald', 'violet', 'amber', 'rose', 'sky'];
        
        let themeKey = defaultThemes[groupIdx % defaultThemes.length];
        
        if (group.categoryId && categories[group.categoryId]?.color) {
          themeKey = categories[group.categoryId].color!;
        }
        
        const theme = themeGradients[themeKey] || themeGradients['blue'];

        const getCategoryIcon = () => {
          if (!group.categoryId || !categories[group.categoryId]?.icon) return Folder;
          const iconName = categories[group.categoryId].icon;
          const IconComp = (LucideIcons as any)[iconName as string];
          return IconComp || Folder;
        };
        const CategoryIcon = getCategoryIcon();

        return (
        <motion.div 
          key={group.name}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(groupIdx * 0.1, 0.5) }}
          className="space-y-4 sm:space-y-6"
        >
          <div className="flex items-center gap-3 px-2 sm:px-0">
            <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${theme.gradient} flex items-center justify-center text-white shadow-sm`}>
              <CategoryIcon className="w-4 h-4 shrink-0" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 tracking-tight">{group.name}</h3>
            <div className="h-px bg-slate-200 flex-1 ml-4" />
          </div>

          <div className={viewMode === 'card' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6" : "space-y-3 sm:space-y-4"}>
            {group.tests.map((test, idx) => {
              const now = new Date();
              const isTooEarly = test.startDate && now < new Date(test.startDate);
              const isTooLate = test.endDate && now > new Date(test.endDate);
              const isAvailable = !isTooEarly && !isTooLate;

              return (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: Math.min(idx * 0.05, 0.3) }}
                key={test.id}
                onClick={() => isAvailable && viewMode === 'card' && navigate(`/test/${test.id}`)}
                className={`group relative bg-white rounded-3xl shadow-[0_2px_12px_rgba(0,0,0,0.04)] border border-slate-200/80 overflow-hidden transition-all duration-300 flex ${viewMode === 'card' ? `flex-col sm:cursor-pointer hover:shadow-xl ${theme.shadowHover} ${theme.borderColor} hover:-translate-y-1` : 'items-center justify-between p-4 sm:p-5 hover:shadow-lg hover:border-blue-300 sm:cursor-pointer'} ${!isAvailable ? 'opacity-60 grayscale' : ''}`}
                onClickCapture={() => isAvailable && viewMode === 'list' && navigate(`/test/${test.id}`)}
              >
                {/* Card View Layout */}
                {viewMode === 'card' ? (
                  <div className="p-4 sm:p-5 flex-1 flex flex-col relative z-10 w-full pt-6">
                    {/* Top gradient border accent */}
                    <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${theme.gradient} opacity-80`} />
                    <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl ${theme.gradient} opacity-[0.03] group-hover:opacity-[0.08] rounded-bl-full transition-opacity duration-500 pointer-events-none`} />

                    <div className="flex justify-between items-start mb-3 gap-4 relative z-10">
                       <h3 className={`text-[17px] sm:text-[18px] font-black text-slate-800 leading-tight tracking-tight ${theme.titleHover} transition-colors ${!isAvailable ? 'line-through opacity-70' : ''}`} title={test.title}>
                         {test.title}
                       </h3>
                       <div className={`shrink-0 px-2.5 py-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider rounded-full shadow-sm border ${isAvailable ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                         {isTooEarly ? t('userDashboard.upcoming') : isTooLate ? t('userDashboard.expired') : t('userDashboard.available')}
                       </div>
                    </div>
                    
                    <p className="text-[13px] font-medium text-slate-500 mb-4 pb-4 border-b border-slate-100 flex-1 line-clamp-2 leading-relaxed relative z-10">
                      {test.description || t('userDashboard.standardAssessment')}
                    </p>

                    <div className="flex items-start justify-between gap-3 relative z-10">
                       <div className="flex flex-col gap-2">
                         <div className={`flex items-center gap-1.5 font-bold text-[11px] sm:text-xs ${theme.badgeBg} ${theme.badgeText} transition-colors px-2.5 py-1 rounded-lg w-fit`}>
                            <Clock className={`w-3.5 h-3.5 ${theme.iconColor}`} />
                            {test.durationMinutes} {t('userDashboard.min')}
                         </div>
                         <div className={`flex items-center gap-1.5 font-bold text-[11px] sm:text-xs ${theme.badgeBg} ${theme.badgeText} transition-colors px-2.5 py-1 rounded-lg w-fit`}>
                            <BookOpen className={`w-3.5 h-3.5 ${theme.iconColor}`} />
                            {test.questionIds.length} {t('userDashboard.qs')}
                         </div>
                       </div>

                       <div className={`transition-all ${isAvailable ? 'opacity-100' : 'opacity-0'}`}>
                         <div className={`${theme.btnBg} rounded-xl px-4 py-2.5 sm:px-5 sm:py-3 flex items-center justify-center gap-1.5 font-bold text-[13px] shadow-sm hover:shadow-md transition-all duration-300`}>
                           {t('userDashboard.beginTest')} <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                         </div>
                       </div>
                    </div>
                  </div>
                ) : (
                  /* List View Layout */
                      <>
                        <div className="flex items-center gap-4 sm:gap-5 flex-1 pr-4 sm:pr-5 min-w-0">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-slate-50 rounded-xl flex items-center justify-center shrink-0 border border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100 group-hover:scale-105 transition-all duration-300">
                            <Target className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400 group-hover:text-blue-600 transition-colors" />
                          </div>
                          
                          <div className="flex-1 min-w-0 flex flex-col gap-1">
                            <div className="flex items-center gap-2.5">
                              <h3 className={`text-base sm:text-lg font-black text-slate-800 truncate tracking-tight group-hover:text-blue-600 transition-colors ${!isAvailable ? 'line-through' : ''}`} title={test.title}>
                                {test.title}
                              </h3>
                              <div className={`hidden sm:flex px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-full border ${isAvailable ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                                {isTooEarly ? t('userDashboard.upcoming') : isTooLate ? t('userDashboard.expired') : t('userDashboard.available')}
                              </div>
                            </div>
                            
                            <div className="flex flex-wrap items-center gap-3 sm:gap-4 mt-0.5">
                               <div className="flex items-center gap-1.5 text-blue-700 font-bold text-[11px] sm:text-xs">
                                  <Clock className="w-3.5 h-3.5 text-blue-500" />
                                  {test.durationMinutes} {t('userDashboard.min')}
                               </div>
                               <div className="w-1 h-1 rounded-full bg-slate-300" />
                               <div className="flex items-center gap-1.5 text-indigo-700 font-bold text-[11px] sm:text-xs">
                                  <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                                  {test.questionIds.length} {t('userDashboard.qs')}
                               </div>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-3 sm:gap-4">
                          {!isAvailable && (
                            <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest hidden sm:block">
                              {isTooEarly ? t('userDashboard.upcoming') : t('userDashboard.expired')}
                            </span>
                          )}
                          <button
                            disabled={!isAvailable}
                            className={`relative overflow-hidden flex items-center justify-center gap-2 px-4 py-2 sm:px-6 sm:py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm ${isAvailable ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-500/20 active:scale-95' : 'bg-slate-100 text-slate-400 cursor-not-allowed'}`}
                          >
                            <span className="relative z-10 whitespace-nowrap">{isTooEarly ? t('userDashboard.locked') : isTooLate ? t('userDashboard.closed') : t('userDashboard.select')}</span>
                            {isAvailable && <ArrowRight className="w-3.5 h-3.5 ml-0.5 relative z-10 group-hover:translate-x-1 transition-transform hidden sm:block" />}
                          </button>
                        </div>
                      </>
                    )}
                  </motion.div>
                  );
                })}
              </div>
            </motion.div>
          );
        })}
        </div>
      )}
    </div>
  );
}
