import { useEffect, useState } from 'react';
import { getHealth } from '../services/api';

function Header({ onOpenActsSearch }) {
  const [status, setStatus] = useState({ label: 'Checking AI...', tone: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' });

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      try {
        const res = await getHealth();
        if (!mounted) return;
        const aiStatus = res?.aiService?.status;
        if (aiStatus === 'healthy') {
          setStatus({ label: 'AI & Backend Ready', tone: 'bg-green-50 text-green-700', dot: 'bg-green-500 animate-pulse' });
        } else {
          setStatus({ label: 'AI Service Unavailable', tone: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' });
        }
      } catch {
        if (!mounted) return;
        setStatus({ label: 'Backend Offline', tone: 'bg-red-50 text-red-700', dot: 'bg-red-500' });
      }
    };
    check();
    const timer = setInterval(check, 20000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">LegalDoc AI</h1>
              <p className="text-xs text-gray-500 hidden sm:block">Qwen 2.5 LoRA + Indian Acts Explorer</p>
            </div>
          </div>

          <nav className="flex items-center gap-3">
            {onOpenActsSearch && (
              <button
                type="button"
                onClick={onOpenActsSearch}
                className="text-xs sm:text-sm font-medium text-primary-700 hover:text-primary-800 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-lg transition-colors"
              >
                Search Indian Acts
              </button>
            )}
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${status.tone}`}>
              <span className={`w-2 h-2 rounded-full ${status.dot}`} />
              {status.label}
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}

export default Header;
