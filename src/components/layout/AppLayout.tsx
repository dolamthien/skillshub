import React, { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LogOut, LayoutDashboard, History, ClipboardList, PenTool, Maximize2, Minimize2, User as UserIcon, Settings, Home, Menu, X, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useAuth, signOut } from '../../contexts/AuthContext';
import { useMenu } from '../../contexts/MenuContext';
import { ClientSelector } from '../admin/ClientSelector';
import { LanguageSwitcher } from '../LanguageSwitcher';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const { user, activeRole, setActiveRole, isFluidLayout, setIsFluidLayout, pageTitle } = useAuth();
  const { isMobileMenuOpen, setIsMobileMenuOpen } = useMenu();
  const navigate = useNavigate();
  const location = useLocation();
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  const getPageTitle = () => {
    if (pageTitle) return pageTitle;
    if (location.pathname.startsWith('/admin')) return 'SkillHub';
    if (location.pathname === '/dashboard') return t('nav.myTests', 'My Tests');
    if (location.pathname === '/history') return t('nav.activity', 'Activity');
    if (location.pathname === '/login') return 'Login';
    return 'SkillHub';
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setIsAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const isDolamthien = user?.email === 'dolamthien@gmail.com';

  if (!user || location.pathname === '/') return <>{children}<Toaster position="top-right" /></>;

  return (
    <div className="min-h-screen flex flex-col">
      <Toaster position="top-right" />
      
      {/* Global Mobile Drawer for Non-Admin pages */}
      <AnimatePresence>
        {isMobileMenuOpen && !location.pathname.startsWith('/admin') && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[150]"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 left-0 h-full w-[280px] bg-white z-[160] shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <span className="font-black text-slate-800 tracking-tight text-lg uppercase">SkillHub</span>
                </div>
                <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 bg-slate-100 text-slate-500 rounded-xl active:bg-slate-200 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-4 flex-1 overflow-y-auto space-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-3 mb-2">{t('nav.navigation', 'Navigation')}</p>
                
                {activeRole === 'admin' ? (
                  <Link 
                    to="/admin" 
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors"
                  >
                    <LayoutDashboard className="w-5 h-5 text-slate-400" />
                    {t('common.dashboard', 'Admin Dashboard')}
                  </Link>
                ) : (
                  <>
                    <Link 
                      to="/dashboard" 
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 text-sm font-bold rounded-xl transition-colors ${location.pathname === '/dashboard' ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-50'}`}
                    >
                      <PenTool className="w-5 h-5 opacity-70" />
                      {t('nav.myTests', 'My Tests')}
                    </Link>
                    <Link 
                      to="/history" 
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 text-sm font-bold rounded-xl transition-colors ${location.pathname === '/history' ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-50'}`}
                    >
                      <History className="w-5 h-5 opacity-70" />
                      {t('nav.activity', 'Activity')}
                    </Link>
                  </>
                )}
                
                <div className="pt-4 mt-4 border-t border-slate-100 space-y-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-3 mb-2">{t('nav.account', 'Account')}</p>
                  <div className="px-4 py-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-600">{t('common.language', 'Language')}</span>
                    <LanguageSwitcher />
                  </div>
                  <Link 
                    to="/profile" 
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 text-sm font-bold rounded-xl transition-colors ${location.pathname === '/profile' ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                    <Settings className="w-5 h-5 opacity-70" />
                    {t('nav.accountSettings', 'Account Settings')}
                  </Link>
                  <button 
                    onClick={() => { setIsMobileMenuOpen(false); handleLogout(); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                  >
                    <LogOut className="w-5 h-5 opacity-70" />
                    {t('header.logoutProfile', 'Logout')}
                  </button>
                </div>
              </div>
              
              <div className="p-6 bg-slate-50 border-t border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white border border-slate-200 rounded-full flex items-center justify-center overflow-hidden">
                    {user.photoURL ? (
                      <img src={user.photoURL} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <UserIcon className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{user.email}</p>
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">{activeRole} {t('nav.profile', 'Profile')}</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-[100]">
        <div className={`${isFluidLayout ? 'px-4 lg:px-6 w-full' : 'max-w-7xl mx-auto px-4 lg:px-6'} h-16 flex items-center justify-between`}>
        
          {/* Brand & Desktop Nav */}
          <div className="flex items-center gap-2 sm:gap-6 min-w-0 flex-1">
            <button 
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="flex lg:hidden items-center justify-center p-2 text-slate-500 hover:text-blue-600 transition-colors bg-slate-50 rounded-xl shrink-0"
              title="Toggle Menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="flex flex-col min-w-0">
              <span className="font-black text-slate-900 leading-[1.1] tracking-tight text-[12px] sm:text-sm lg:text-xl line-clamp-2 uppercase">
                {getPageTitle()}
              </span>
            </div>

            <nav className="hidden lg:flex items-center gap-1 ml-6">
              {activeRole === 'admin' ? (
                <Link to="/admin" className="px-4 py-2 text-sm font-bold text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all flex items-center gap-2">
                  <Home className="w-4 h-4" />
                  {t('header.home')}
                </Link>
              ) : (
                <div className="flex items-center gap-1">
                  <Link to="/dashboard" className="px-4 py-2 text-sm font-bold text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all flex items-center gap-2">
                    <PenTool className="w-4 h-4" />
                    {t('nav.myTests', 'My Tests')}
                  </Link>
                  <Link to="/history" className="px-4 py-2 text-sm font-bold text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all flex items-center gap-2">
                    <History className="w-4 h-4" />
                    {t('nav.activity', 'Activity')}
                  </Link>
                </div>
              )}
            </nav>
          </div>

          {/* Right Area Actions */}
          <div className="flex items-center gap-2 sm:gap-4">
            
            <Link 
              to="/"
              className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-full font-bold text-[11px] sm:text-sm transition-all shadow border border-blue-500/30 hover:shadow-lg hover:shadow-blue-500/25 active:scale-95 shrink-0"
              title="Quay về trang giới thiệu SkillHub"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Về</span> SkillHub
            </Link>

            {/* Home icon for quick access to dashboard/available tests */}
            <Link 
              to={activeRole === 'admin' ? '/admin' : '/dashboard'}
              className="p-2 sm:p-2.5 text-slate-500 hover:text-blue-600 transition-all rounded-xl hover:bg-slate-100 hover:scale-105 active:scale-95 shrink-0"
              title="Home / Available Tests"
            >
              <Home className="w-5 h-5 sm:w-5.5 sm:h-5.5" />
            </Link>

            {/* Client Selector (Consolidated mobile as requested) */}
            {isDolamthien && (
              <div className="border-l border-slate-200 pl-2 lg:pl-4">
                <ClientSelector />
              </div>
            )}

            <div className="hidden lg:block">
              <LanguageSwitcher />
            </div>

            {/* Layout Toggle (Hidden on very small mobile to save space) */}
            <div className="hidden sm:block">
              <button
                onClick={() => setIsFluidLayout(!isFluidLayout)}
                className="p-2 sm:p-2.5 text-slate-500 hover:text-blue-600 transition-all rounded-xl hover:bg-slate-100 hover:scale-105 active:scale-95"
                title={isFluidLayout ? "Fixed Width" : "Fluid Width"}
              >
                {isFluidLayout ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
              </button>
            </div>

            {/* Profile Menu Dropdown */}
            <div className="relative" ref={accountRef}>
              <button 
                onClick={() => setIsAccountOpen(!isAccountOpen)}
                className={`flex items-center gap-2 p-1 sm:pl-3 sm:pr-1 sm:py-1 rounded-full border transition-all ${isAccountOpen ? 'bg-blue-50 border-blue-200 ring-2 ring-blue-500/10' : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-slate-300'}`}
              >
                <div className="hidden sm:block text-right">
                  <p className="text-[10px] font-bold text-blue-600 uppercase leading-none mb-0.5 tracking-wider">
                    {activeRole}
                  </p>
                  <p className="text-xs font-bold text-slate-700 leading-none truncate max-w-[100px]">
                    {user.email?.split('@')[0]}
                  </p>
                </div>
                <div className="w-9 h-9 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-600 shadow-sm overflow-hidden group-hover:border-blue-200">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <UserIcon className="w-5 h-5" />
                  )}
                </div>
              </button>

              <AnimatePresence>
                {isAccountOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-3 w-72 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-[101]"
                  >
                    {/* Account Header */}
                    <div className="p-5 bg-gradient-to-br from-slate-50 to-white border-b border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20 overflow-hidden">
                          {user.photoURL ? (
                            <img src={user.photoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <UserIcon className="w-6 h-6" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{user.email}</p>
                          <p className="text-xs font-medium text-slate-500">ID: {user.uid.substring(0, 8)}...</p>
                        </div>
                      </div>
                    </div>

                    <div className="p-2 space-y-1">
                      {/* Mobile Navigation Links */}
                      <div className="lg:hidden p-1 space-y-0.5 border-b border-slate-100 mb-1 pb-1">
                        {activeRole === 'admin' ? (
                          <Link 
                            to="/admin" 
                            onClick={() => setIsAccountOpen(false)}
                            className="flex items-center gap-3 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors"
                          >
                            <Home className="w-4 h-4 text-slate-400" />
                            {t('header.home')}
                          </Link>
                        ) : (
                          <>
                            <Link 
                              to="/dashboard" 
                              onClick={() => setIsAccountOpen(false)}
                              className="flex items-center gap-3 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors"
                            >
                              <PenTool className="w-4 h-4 text-slate-400" />
                              {t('nav.myTests', 'My Tests')}
                            </Link>
                            <Link 
                              to="/history" 
                              onClick={() => setIsAccountOpen(false)}
                              className="flex items-center gap-3 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors"
                            >
                              <History className="w-4 h-4 text-slate-400" />
                              {t('nav.activity', 'Activity')}
                            </Link>
                          </>
                        )}
                      </div>

                      {/* Admin/User Role Switch (Dolamthien only as requested) */}
                      {isDolamthien && (
                        <div className="px-3 py-2">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">{t('header.switchViewport', 'Switch Viewport')}</p>
                          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                            <button
                              onClick={() => { setActiveRole('admin'); navigate('/admin'); setIsAccountOpen(false); }}
                              className={`px-3 py-2 text-xs font-black rounded-lg transition-all ${activeRole === 'admin' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                              {t('header.admin')}
                            </button>
                            <button
                              onClick={() => { setActiveRole('user'); navigate('/dashboard'); setIsAccountOpen(false); }}
                              className={`px-3 py-2 text-xs font-black rounded-lg transition-all ${activeRole === 'user' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                              {t('header.user')}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="border-t border-slate-100 mt-1 pt-1">
                        <div className="lg:hidden px-3 py-1">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-600">{t('header.language', 'Language')}</span>
                            <LanguageSwitcher />
                          </div>
                        </div>
                        <button
                          onClick={() => { navigate('/profile'); setIsAccountOpen(false); }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 rounded-xl transition-colors"
                        >
                          <Settings className="w-4 h-4 text-slate-400" />
                          {t('header.accountSettings', 'Account Settings')}
                        </button>
                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                        >
                          <LogOut className="w-4 h-4 text-red-400" />
                          {t('header.logoutProfile', 'Logout')}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      <main className={`flex-1 bg-slate-50 flex flex-col ${location.pathname.startsWith('/test/') ? 'p-0' : 'p-3 sm:p-4 lg:p-4'}`}>
        <div className={`mx-auto w-full flex-1 flex flex-col transition-all duration-300 ${isFluidLayout || location.pathname.startsWith('/test/') ? 'max-w-none px-0 sm:px-4' : 'max-w-7xl'}`}>
          {children}
        </div>
      </main>
    </div>
  );
}
