import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User as UserIcon, 
  Mail, 
  Fingerprint, 
  Shield, 
  Globe, 
  Calendar, 
  Clock,
  ExternalLink,
  ChevronRight,
  Monitor,
  Layout,
  Info,
  BarChart2,
  Brain,
  Settings
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import ProfileAnalytics from '../components/profile/ProfileAnalytics';
import ProfessionalInsights from '../components/profile/ProfessionalInsights';

type ProfileTab = 'personal' | 'analytics' | 'insights';

export default function AccountSettings() {
  const { user, profile, activeRole, setPageTitle, isFluidLayout, setIsFluidLayout } = useAuth();
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');

  const toggleLanguage = () => {
    const nextLang = i18n.language === 'vi' ? 'en' : 'vi';
    i18n.changeLanguage(nextLang);
  };

  useEffect(() => {
    setPageTitle(t('nav.profile', 'Account Settings'));
  }, [setPageTitle, t]);

  if (!user || !profile) return null;

  const lastLogin = profile.lastLogin?.toDate ? profile.lastLogin.toDate() : new Date();

  const sections = [
    {
      id: 'personal',
      title: t('profile.settings.personalInformation', 'Personal Information'),
      icon: UserIcon,
      items: [
        { label: t('profile.settings.emailAddress', 'Email Address'), value: user.email, icon: Mail, secondary: t('profile.settings.verified', 'Verified') },
        { label: t('profile.settings.userId', 'User ID'), value: user.uid, icon: Fingerprint, secondary: t('profile.settings.immutable', 'Immutable'), truncate: true },
      ]
    },
    {
      id: 'system',
      title: t('profile.settings.platformRole', 'Platform Role'),
      icon: Shield,
      items: [
        { label: t('profile.settings.assignedRole', 'Assigned Role'), value: activeRole?.toUpperCase(), icon: Shield, highlight: true },
        { label: t('profile.settings.workspaceId', 'Workspace ID'), value: profile.clientId || 'Global / Default', icon: Globe },
      ]
    },
    {
      id: 'activity',
      title: t('profile.settings.accessActivity', 'Access Activity'),
      icon: Clock,
      items: [
        { label: t('profile.settings.lastLogin', 'Last Login'), value: format(lastLogin, 'PPP p'), icon: Calendar },
        { label: t('profile.settings.userAgent', 'User Agent'), value: navigator.userAgent.split(')')[0] + ')', icon: Monitor, truncate: true },
      ]
    }
  ];

  const tabs = [
    { id: 'personal', label: t('profile.tabs.personal'), icon: UserIcon },
    { id: 'analytics', label: t('profile.tabs.analytics'), icon: BarChart2 },
    { id: 'insights', label: t('profile.tabs.insights'), icon: Brain },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-4 sm:space-y-6 w-full pb-6 sm:pb-0">
      {/* Profile Header Card */}
      <div className="bg-white rounded-[1.5rem] sm:rounded-[2.5rem] shadow-xl shadow-slate-200/60 border border-slate-100 overflow-hidden">
        <div className="h-24 sm:h-40 bg-gradient-to-r from-blue-700 via-indigo-600 to-blue-800 relative">
           <div className="absolute inset-0 bg-white/10 backdrop-blur-[1px]" />
           {/* Decorative elements */}
           <div className="absolute top-0 right-0 w-64 h-full bg-white/5 skew-x-[30deg] translate-x-32" />
        </div>
        <div className="px-4 sm:px-10 pb-4 sm:pb-6 flex flex-col sm:flex-row items-center sm:items-end gap-3 sm:gap-8 -mt-12 sm:-mt-12 relative z-10">
          <div className="w-24 h-24 sm:w-32 sm:h-32 bg-white rounded-[1.25rem] sm:rounded-3xl shadow-2xl border-4 border-white flex items-center justify-center text-blue-600 ring-1 ring-slate-100 overflow-hidden shrink-0">
            {user.photoURL ? (
              <img src={user.photoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <UserIcon className="w-16 h-16" />
            )}
          </div>
          <div className="flex-1 min-w-0 flex flex-col items-center sm:items-start text-center sm:text-left mt-2 sm:mt-0">
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tighter leading-none mb-2 sm:mb-3 truncate max-w-full">
              {user.email?.split('@')[0]}
            </h1>
            <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4">
               <p className="text-slate-500 font-bold flex items-center gap-1.5 text-[13px] sm:text-sm truncate max-w-full">
                 <Mail className="w-4 h-4 text-slate-300 shrink-0" />
                 <span className="truncate">{user.email}</span>
               </p>
               <span className="hidden sm:block w-1.5 h-1.5 rounded-full bg-slate-200" />
               <span className="px-3 sm:px-4 py-1 sm:py-1.5 bg-blue-50 text-blue-600 text-[10px] font-black uppercase tracking-[0.2em] rounded-full border border-blue-100 shadow-sm shrink-0">
                 {activeRole === 'admin' ? t('profile.settings.strategicAdmin', 'Strategic Admin') : t('profile.settings.talentUser', 'Talent User')}
               </span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="px-1 sm:px-10 border-t border-slate-100 bg-slate-50/50 flex items-center gap-1 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ProfileTab)}
              className={`relative flex-1 sm:flex-none justify-center px-2 sm:px-6 py-4 sm:py-5 text-[13px] sm:text-[15px] font-black tracking-tight flex items-center gap-1.5 sm:gap-2.5 transition-all whitespace-nowrap shrink-0 ${activeTab === tab.id ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'}`}
            >
              <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? 'text-blue-600' : 'text-slate-400'}`} />
              {tab.label}
              {activeTab === tab.id && (
                <motion.div 
                  layoutId="activeTab"
                  className="absolute bottom-0 left-0 right-0 h-1 bg-blue-600 rounded-t-full" 
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
           key={activeTab}
           className="w-full"
           initial={{ opacity: 0, x: 20 }}
           animate={{ opacity: 1, x: 0 }}
           exit={{ opacity: 0, x: -20 }}
           transition={{ duration: 0.2 }}
        >
          {activeTab === 'personal' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-8">
              {/* Left Column: Details */}
              <div className="lg:col-span-2 space-y-4 sm:space-y-6">
                {sections.map((section) => (
                  <section key={section.id} className="bg-white rounded-[1.5rem] sm:rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden">
                    <div className="px-5 sm:px-6 py-3 sm:py-4 border-b border-slate-100 flex items-center gap-3.5">
                      <div className="p-1.5 sm:p-2 bg-blue-50 rounded-xl">
                        <section.icon className="w-5 h-5 text-blue-600" />
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-800 tracking-tight uppercase">{section.title}</h2>
                    </div>
                    <div className="p-2 sm:p-3">
                      {section.items.map((item, idx) => (
                        <div 
                          key={idx}
                          className="flex flex-row items-center justify-between p-2 sm:p-3 hover:bg-slate-50 rounded-2xl transition-colors group gap-4 overflow-hidden"
                        >
                          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                            <div className="w-9 h-9 sm:w-10 sm:h-10 bg-slate-100/50 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-500 transition-colors shrink-0">
                              <item.icon className="w-4 h-4 sm:w-5 sm:h-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] sm:text-xs text-slate-500 font-normal uppercase mb-0.5 sm:mb-1">{item.label}</p>
                              <p 
                                className={`text-[14px] sm:text-[15px] text-slate-600 font-bold ${item.truncate ? 'truncate' : 'break-all line-clamp-1'}`}
                                title={item.value}
                              >
                                {item.value}
                              </p>
                            </div>
                          </div>
                          {item.secondary && (
                            <span className="shrink-0 text-[10px] font-black text-green-600 bg-green-50 px-3 py-1 rounded-full uppercase tracking-widest border border-green-100">
                              {item.secondary}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>

              {/* Right Column: Preferences & Support */}
              <div className="space-y-4 sm:space-y-6">
                {/* Preferences Card */}
                <div className="bg-white rounded-[1.5rem] sm:rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden">
                  <div className="px-5 sm:px-6 py-3 sm:py-4 border-b border-slate-100 flex items-center gap-3.5">
                    <div className="p-1.5 sm:p-2 bg-blue-50 rounded-xl">
                      <Settings className="w-5 h-5 text-blue-600" />
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-800 tracking-tight uppercase">{t('header.accountSettings', 'Preferences')}</h2>
                  </div>
                  <div className="p-2 sm:p-3 space-y-1">
                    <button 
                      onClick={toggleLanguage}
                      className="w-full flex items-center justify-between p-2 sm:p-3 hover:bg-slate-50 rounded-2xl transition-all group"
                      title={t('common.language')}
                    >
                      <div className="flex items-center gap-3 sm:gap-4">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 bg-slate-100/50 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-blue-100 group-hover:text-blue-600 transition-colors">
                          <Globe className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="text-left min-w-0 flex-1">
                          <p className="text-[11px] sm:text-xs text-slate-500 font-normal uppercase mb-0.5 sm:mb-1">{t('header.language', 'Language')}</p>
                          <p className="text-[14px] sm:text-[15px] text-slate-600 font-bold truncate">{i18n.language === 'vi' ? 'Tiếng Việt' : 'English'}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-500 transition-colors" />
                    </button>

                    <button 
                      onClick={() => setIsFluidLayout(!isFluidLayout)}
                      className="w-full flex items-center justify-between p-2 sm:p-3 hover:bg-slate-50 rounded-2xl transition-all group"
                      title="Toggle Layout"
                    >
                      <div className="flex items-center gap-3 sm:gap-4">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 bg-slate-100/50 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-blue-100 group-hover:text-blue-600 transition-colors">
                          <Layout className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="text-left min-w-0 flex-1">
                          <p className="text-[11px] sm:text-xs text-slate-500 font-normal uppercase mb-0.5 sm:mb-1">{t('profile.settings.displayModes', 'Display Modes')}</p>
                          <p className="text-[14px] sm:text-[15px] text-slate-600 font-bold truncate">{isFluidLayout ? t('profile.settings.fluid', 'Fluid') : t('profile.settings.contained', 'Contained')}</p>
                        </div>
                      </div>
                      <div className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${isFluidLayout ? 'bg-blue-600' : 'bg-slate-200'}`}>
                        <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all duration-300 ${isFluidLayout ? 'left-6' : 'left-1'}`} />
                      </div>
                    </button>
                  </div>
                </div>

                {/* Support Box */}
                <div className="bg-slate-900 rounded-[1.5rem] sm:rounded-[2rem] p-6 sm:p-8 text-white shadow-2xl shadow-slate-950/20 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-all" />
                  <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center text-blue-400 mb-6">
                    <Info className="w-7 h-7" />
                  </div>
                  <h3 className="text-lg font-black tracking-tight mb-2">{t('profile.settings.technicalCore', 'Technical Core')}</h3>
                  <p className="text-slate-400 text-sm mb-8 leading-relaxed">
                    {t('profile.settings.supportMsg', 'Access our system support or learn more about the SkillHub assessment architecture.')}
                  </p>
                  <a 
                    href="mailto:support@skillhub.com" 
                    className="flex items-center justify-center gap-2 w-full py-3 bg-blue-600 hover:bg-white hover:text-slate-900 text-white font-black rounded-2xl transition-all active:scale-95 shadow-lg shadow-blue-600/20 text-xs uppercase tracking-widest"
                  >
                    {t('profile.settings.contactSupport', 'Contact Support')}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && <ProfileAnalytics userId={user.uid} />}
          
          {activeTab === 'insights' && <ProfessionalInsights userId={user.uid} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
