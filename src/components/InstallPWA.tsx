import { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';

export function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Chỉ hiện trên mobile
      if (window.matchMedia('(max-width: 768px)').matches) {
        setShowPrompt(true);
      }
    };

    const isInstalled = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;

    if (!isInstalled) {
       window.addEventListener('beforeinstallprompt', handler);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setShowPrompt(false);
    }
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 bg-slate-900 border border-blue-500/30 rounded-2xl p-4 shadow-2xl z-[100] flex items-center justify-between sm:left-auto sm:w-[400px]">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shrink-0">
          <Download className="w-5 h-5 text-white" />
        </div>
        <div>
          <h4 className="text-white font-bold text-[13px] sm:text-sm leading-tight mb-0.5">Cài đặt ứng dụng</h4>
          <p className="text-slate-400 text-[11px] sm:text-xs">Thêm vào màn hình chính</p>
        </div>
      </div>
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          onClick={handleInstallClick}
          className="px-3 py-1.5 sm:px-4 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs sm:text-sm font-bold transition-colors"
        >
          Cài đặt
        </button>
        <button
          onClick={() => setShowPrompt(false)}
          className="p-1.5 sm:p-2 text-slate-400 hover:bg-slate-800 rounded-lg transition-colors"
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
      </div>
    </div>
  );
}
