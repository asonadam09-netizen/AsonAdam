import React, { useState } from 'react';
import { Brain, Loader2, ArrowRight } from 'lucide-react';
import { UserProfile } from '../types';

interface LoginScreenProps {
  onLogin: (user: UserProfile) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [name, setName] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsLoading(true);
    // Simulate generation delay
    setTimeout(() => {
      // Create User Profile based on input name
      const mockUser: UserProfile = {
        name: name,
        email: `${name.toLowerCase().replace(/\s+/g, '.')}@arabi09.edu`, // Edu domain for flavor
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`,
        uniqueId: Math.floor(100000 + Math.random() * 900000).toString(), // Random 6 digit ID
        isOnline: true
      };
      
      // Save to local storage to persist session
      try {
        localStorage.setItem('arabi09_user', JSON.stringify(mockUser));
      } catch (e) {
        console.error("Storage error", e);
      }
      
      onLogin(mockUser);
      setIsLoading(false);
    }, 800);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-slate-900 to-gray-900 flex flex-col items-center justify-center p-4 relative text-slate-200">
      <div className="bg-slate-900/80 backdrop-blur-md w-full max-w-md rounded-3xl shadow-2xl overflow-hidden p-8 text-center z-10 border border-slate-800 relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-violet-500"></div>
        
        <div className="w-24 h-24 bg-gradient-to-br from-indigo-600 to-violet-700 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-indigo-900/40 rotate-6 border border-white/10">
          <Brain size={48} className="text-white" />
        </div>
        
        <h1 className="text-4xl font-black text-white mb-2 tracking-tight">Arabi09</h1>
        <p className="text-slate-400 font-bold text-sm mb-6 tracking-wide">Ahmed Adam EN-Nouiouira</p>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="text-right">
             <label className="text-sm font-bold text-slate-400 mb-1 block">الاسم الكامل</label>
             <input 
               type="text" 
               value={name}
               onChange={(e) => setName(e.target.value)}
               placeholder="أدخل اسمك هنا..."
               className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-black text-white focus:ring-2 focus:ring-indigo-500 outline-none text-right placeholder-slate-600 transition-colors"
               required
             />
          </div>

          <button 
            type="submit"
            disabled={isLoading || !name.trim()}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold py-3 px-4 rounded-xl transition-all shadow-lg shadow-indigo-900/30 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02]"
          >
            {isLoading ? (
              <Loader2 className="animate-spin text-white" size={24} />
            ) : (
              <>
                <span>ابدأ الآن</span>
                <ArrowRight size={20} className="rotate-180" />
              </>
            )}
          </button>
        </form>

        <p className="text-xs text-slate-500 mt-6">
            سوف تحصل على رقم تعريفي خاص بك للتواصل مع الآخرين.
        </p>
      </div>
      
      <div className="mt-8 text-slate-500 text-xs font-mono text-center">
         Powered by <span className="text-indigo-400 font-bold">Arabi09 AI</span>
      </div>
    </div>
  );
};