import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { Campaign, Test } from '../types';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';

export const CampaignLanding = () => {
  const { t } = useTranslation();
  const { code } = useParams();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [test, setTest] = useState<Test | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  useEffect(() => {
    const fetchCampaignData = async () => {
      try {
        setLoading(true);
        if (!code) throw new Error(t('campaignLanding.invalidCode', "Invalid access code."));
        
        const cSnap = await getDoc(doc(db, 'campaigns', code.toUpperCase()));
        
        if (!cSnap.exists()) {
          throw new Error(t('campaignLanding.notFound', "Campaign not found or invalid access code."));
        }
        
        const cData = { id: cSnap.id, ...cSnap.data() } as Campaign;
        
        if (!cData.isActive) {
          throw new Error(t('campaignLanding.inactive', "This campaign is currently inactive."));
        }

        const now = new Date();
        if (cData.startDate && now < new Date(cData.startDate)) {
          throw new Error(t('campaignLanding.notStarted', 'This campaign has not started yet. Starts at: {{date}}', { date: new Date(cData.startDate).toLocaleString() }));
        }
        if (cData.endDate && now > new Date(cData.endDate)) {
          throw new Error(t('campaignLanding.ended', 'This campaign has ended. Ended at: {{date}}', { date: new Date(cData.endDate).toLocaleString() }));
        }

        setCampaign(cData);

        // Fetch Test Details
        let targetTestId = cData.testId;
        
        if (cData.testIds && cData.testIds.length > 0) {
          // Select a random test from the list
          const randomIndex = Math.floor(Math.random() * cData.testIds.length);
          targetTestId = cData.testIds[randomIndex];
        }

        if (!targetTestId) {
          throw new Error(t('campaignLanding.noTests', "Target assessment not properly configured. No tests available."));
        }

        const testSnap = await getDoc(doc(db, 'tests', targetTestId));
        if (!testSnap.exists()) {
          throw new Error(t('campaignLanding.testNotFound', "Target assessment not found."));
        }
        setTest({ id: testSnap.id, ...testSnap.data() } as Test);
        
      } catch (err: any) {
        console.error(err);
        setError(err.message || t('common.errorOccurred', 'An error occurred.'));
      } finally {
        setLoading(false);
      }
    };
    
    fetchCampaignData();
  }, [code]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || !guestEmail.trim() || !campaign || !test) return;

    // We can store guest details in session storage
    sessionStorage.setItem('guestName', guestName.trim());
    sessionStorage.setItem('guestEmail', guestEmail.trim());
    sessionStorage.setItem('campaignId', campaign.id);

    navigate(`/test/${test.id}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
      </div>
    );
  }

  if (error || !campaign || !test) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4 sm:p-6">
        <div className="bg-white p-6 sm:p-8 rounded-xl sm:rounded-2xl shadow-xl max-w-md w-full text-center space-y-3 sm:space-y-4">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-2 sm:mb-4">
             <svg className="w-6 h-6 sm:w-8 sm:h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{t('campaignLanding.denied', 'Access Denied')}</h2>
          <p className="text-sm sm:text-base text-slate-500 font-medium">{error}</p>
          <button onClick={() => navigate('/')} className="mt-4 sm:mt-6 w-full py-2.5 sm:py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition text-sm sm:text-base">{t('header.home', 'Return Home')}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4 sm:p-6">
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bg-white p-5 sm:p-8 rounded-2xl sm:rounded-3xl shadow-xl max-w-md w-full"
      >
        <div className="text-center space-y-1 sm:space-y-2 mb-6 sm:mb-8">
          <span className="inline-block px-2.5 py-1 bg-blue-50 text-blue-700 font-bold text-[10px] sm:text-xs uppercase tracking-wider rounded-full mb-1 sm:mb-2">{t('campaignLanding.onboarding', 'Campaign Onboarding')}</span>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">{campaign.name}</h1>
          <p className="text-slate-500 text-xs sm:text-sm font-medium leading-relaxed">{t('campaignLanding.invitationMsg', 'You have been invited to complete the following assessment:')} <br/><strong className="text-slate-800">{test.title}</strong></p>
        </div>

        <form onSubmit={handleStart} className="space-y-4 sm:space-y-5">
           <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1 sm:mb-1.5">{t('campaignLanding.fullName', 'Full Name')} *</label>
              <input 
                required 
                type="text" 
                placeholder="John Doe" 
                value={guestName} 
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all font-medium text-sm sm:text-base whitespace-normal"
              />
           </div>
           <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1 sm:mb-1.5">{t('campaignLanding.email', 'Email Address')} *</label>
              <input 
                required 
                type="email" 
                placeholder="john@example.com" 
                value={guestEmail} 
                onChange={(e) => setGuestEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all font-medium text-sm sm:text-base"
              />
           </div>

           <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 sm:p-4 text-xs sm:text-sm text-slate-600 font-medium flex items-start gap-2.5 sm:gap-3 mt-4 sm:mt-6">
              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <p>{t('campaignLanding.timedDesc', 'Your assessment will be timed ({{min}} minutes). Ensure you have a stable internet connection before proceeding.', { min: test.durationMinutes })}</p>
           </div>

           <button type="submit" disabled={!guestName.trim() || !guestEmail.trim()} className="w-full py-3 sm:py-3.5 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-blue-500/20 active:scale-95 transition-all text-base sm:text-lg mt-4 sm:mt-6">
              {t('campaignLanding.startTest', 'Start Assessment')}
           </button>
        </form>
      </motion.div>
    </div>
  );
};
