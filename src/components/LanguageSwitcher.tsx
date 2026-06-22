import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';

export const LanguageSwitcher: React.FC = () => {
  const { i18n } = useTranslation();

  const toggleLanguage = () => {
    const nextLang = i18n.language === 'vi' ? 'en' : 'vi';
    i18n.changeLanguage(nextLang);
  };

  return (
    <button
      onClick={toggleLanguage}
      className="flex items-center gap-1 p-2 sm:p-2.5 text-slate-500 hover:text-blue-600 transition-all rounded-xl hover:bg-slate-100 hover:scale-105 active:scale-95"
      title={i18n.language === 'vi' ? 'Chuyển sang Tiếng Anh' : 'Switch to Vietnamese'}
    >
      <Globe className="w-4 h-4 sm:w-5 sm:h-5" />
      <span className="text-[10px] sm:text-xs font-bold uppercase leading-none">{i18n.language}</span>
    </button>
  );
};
