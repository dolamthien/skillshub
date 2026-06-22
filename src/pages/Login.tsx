import React, { useState } from 'react';
import { signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { ClipboardList, Mail, Lock, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useTranslation } from 'react-i18next';

export default function Login() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      setError(err.message || 'Failed to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      console.error('Google Auth Error:', err);
      if (err.code === 'auth/network-request-failed') {
        setError('network-request-failed');
      } else if (err.code === 'auth/popup-closed-by-user') {
        setError(t('login.errPopupClosed', 'You closed the auth pop-up before finishing.'));
      } else if (err.code === 'auth/internal-error' && err.message?.includes('iframe')) {
        setError(t('login.errIframeBlocked', 'Iframe environment is blocking auth. Please open the app in a new tab.'));
      } else {
        setError(err.message || t('login.errGoogleLogin', 'Google login failed'));
      }
    } finally {
      setLoading(false);
    }
  };

  const openInNewTab = () => {
    window.open(window.location.href, '_blank');
  };

  const isInIframe = window.self !== window.top;

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm sm:max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-6 sm:p-8"
      >
        <div className="flex flex-col items-center mb-6 sm:mb-8">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-blue-100 rounded-xl sm:rounded-2xl flex items-center justify-center mb-3 sm:mb-4">
            <ClipboardList className="w-7 h-7 sm:w-10 sm:h-10 text-blue-600" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{t('login.welcome')}</h1>
          <p className="text-sm sm:text-base text-slate-500 text-center">{t('login.subtitle')}</p>
        </div>

        {isInIframe && !error && (
          <div className="mb-6 p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-start gap-2.5 text-blue-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {t('login.iframeWarning', 'You are in a preview environment (Iframe). If Google login fails, please ')}
              <button onClick={openInNewTab} className="mx-1 font-bold underline cursor-pointer">{t('login.openInNewTab', 'open app in a new Tab')}</button>.
            </p>
          </div>
        )}

        {error && (
          <div className="mb-6 p-3 sm:p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-2.5 sm:gap-3 text-red-600 text-xs sm:text-sm">
            <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <p className="leading-relaxed">
                {error === 'network-request-failed' ? (
                  <>
                    {t('login.errNetworkIframe', 'Connection error (network-request-failed). Iframe environment may block 3rd party cookies or pop-ups.')}
                    <br />
                    {t('login.please', 'Please ')} <button onClick={openInNewTab} className="font-bold underline cursor-pointer">{t('login.openInNewTab', 'Open app in a new Tab')}</button> {t('login.adblockWarning', ' or disable AdBlocker/Brave Shields.')}
                  </>
                ) : error}
              </p>
            </div>
          </div>
        )}

        <div className="space-y-3 sm:space-y-4">
          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 sm:gap-3 py-2.5 sm:py-3 px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl transition-all shadow-sm text-sm sm:text-base"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
            {t('login.signInGoogle')}
          </button>

          <div className="relative flex items-center py-1 sm:py-2">
            <div className="flex-grow border-t border-slate-100"></div>
            <span className="flex-shrink mx-4 text-[10px] sm:text-xs text-slate-400 font-medium uppercase tracking-wider">{t('login.orEmail')}</span>
            <div className="flex-grow border-t border-slate-100"></div>
          </div>

          <form onSubmit={handleLogin} className="space-y-3 sm:space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs sm:text-sm font-semibold text-slate-700 ml-1">{t('login.email')}</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 sm:pl-11 pr-4 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm sm:text-base"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs sm:text-sm font-semibold text-slate-700 ml-1">{t('login.password')}</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 sm:pl-11 pr-4 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm sm:text-base"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 sm:py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all transform active:scale-95 text-sm sm:text-base mt-2 sm:mt-0"
            >
              {loading ? t('login.processing') : t('login.signIn')}
            </button>
          </form>
        </div>


      </motion.div>
    </div>
  );
}
