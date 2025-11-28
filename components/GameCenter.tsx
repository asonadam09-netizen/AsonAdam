import React, { useState } from 'react';
import { Play, BookOpen, Trophy, Gamepad2, Star, Languages, BrainCircuit } from 'lucide-react';

export const GameCenter = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleStartGame = () => {
    setIsLoading(true);
    // Simulate connection/loading delay
    setTimeout(() => {
        setIsLoggedIn(true);
        setIsLoading(false);
    }, 1500);
  };

  return (
    <div className="p-4 space-y-6 pb-32">
      <div className="text-center space-y-2 mb-6">
        <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-slate-200 to-slate-400 flex items-center justify-center gap-2">
          <Gamepad2 className="text-indigo-400" />
          مركز الألعاب
        </h2>
        <p className="text-slate-500 text-sm">تعلم واستمتع في آن واحد</p>
      </div>

      {/* English Master Card */}
      <div className="relative overflow-hidden rounded-2xl border border-indigo-500/30 shadow-2xl transform transition-all hover:scale-[1.01] group">
        
        {/* Background */}
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-900 via-blue-950 to-slate-900"></div>
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cube-coat.png')] opacity-10"></div>
        
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 p-3">
             <div className="bg-indigo-600/20 p-2 rounded-lg border border-indigo-500/30">
                <Languages className="text-indigo-400" size={24} />
             </div>
        </div>

        {/* Content */}
        <div className="relative p-6 flex flex-col items-center text-slate-100 z-10">
           
           <div className="text-center mb-8 mt-2">
             <h3 className="text-3xl font-black uppercase tracking-tight mb-2 drop-shadow-md text-white">
               English Master
             </h3>
             <p className="text-sm font-medium text-indigo-300 tracking-wider uppercase bg-indigo-900/40 px-3 py-1 rounded-full border border-indigo-500/30">
               Learn & Conquer
             </p>
           </div>

           {isLoggedIn ? (
             <div className="w-full bg-slate-900/80 rounded-xl p-5 text-white border border-slate-700 backdrop-blur-md animate-fade-in shadow-xl">
                <div className="flex items-center justify-between mb-5 border-b border-slate-700 pb-3">
                   <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-lg">
                         <Trophy size={20} />
                      </div>
                      <div>
                         <div className="text-sm font-bold text-white">Level 1</div>
                         <div className="text-[10px] text-slate-400">Beginner</div>
                      </div>
                   </div>
                   <div className="text-right">
                      <div className="text-yellow-400 font-mono font-bold text-lg flex items-center gap-1 justify-end">
                          0 <Star size={14} fill="currentColor" />
                      </div>
                      <div className="text-[10px] text-slate-400">XP Points</div>
                   </div>
                </div>
                
                <div className="grid grid-cols-2 gap-3 mb-4">
                    <button className="bg-indigo-600/20 border border-indigo-500/50 p-3 rounded-lg text-center hover:bg-indigo-600/30 transition-colors">
                        <BookOpen size={20} className="mx-auto mb-1 text-indigo-400" />
                        <span className="text-xs font-bold block">Vocabulary</span>
                    </button>
                    <button className="bg-purple-600/20 border border-purple-500/50 p-3 rounded-lg text-center hover:bg-purple-600/30 transition-colors">
                        <BrainCircuit size={20} className="mx-auto mb-1 text-purple-400" />
                        <span className="text-xs font-bold block">Grammar</span>
                    </button>
                </div>

                <button className="w-full py-3 bg-gradient-to-r from-indigo-600 to-blue-600 rounded-lg font-bold flex items-center justify-center gap-2 hover:brightness-110 transition-all shadow-lg text-white">
                   <Play size={20} fill="currentColor" />
                   Start Quiz
                </button>
             </div>
           ) : (
             <div className="w-full space-y-4">
               <div className="flex items-center gap-3 text-xs text-indigo-200 bg-indigo-900/30 p-4 rounded-xl border border-indigo-500/30 backdrop-blur-sm">
                  <BookOpen size={20} className="flex-shrink-0" />
                  <p>حسن لغتك الإنجليزية من خلال تحديات ممتعة وجوائز يومية.</p>
               </div>
               
               <button 
                 onClick={handleStartGame}
                 disabled={isLoading}
                 className="w-full py-4 bg-white text-indigo-900 rounded-xl font-bold text-lg flex items-center justify-center gap-3 hover:bg-indigo-50 hover:scale-[1.02] transition-all shadow-xl shadow-indigo-900/20"
               >
                 {isLoading ? (
                    <>
                       <div className="w-5 h-5 border-2 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin"></div>
                       جاري التحميل...
                    </>
                 ) : (
                    <>
                       <Play size={20} fill="currentColor" />
                       ابدأ اللعب الآن
                    </>
                 )}
               </button>
             </div>
           )}
        </div>
      </div>

      {/* Decorative Text */}
      <div className="text-center py-4">
          <p className="text-[10px] text-slate-600 uppercase tracking-widest font-mono">
              Powered by Arabi09 Engine
          </p>
      </div>

      {/* Other Games Grid */}
      <h3 className="text-slate-300 font-bold mt-8 mb-4 flex items-center gap-2">
          <Gamepad2 size={16} />
          ألعاب أخرى (قريباً)
      </h3>
      <div className="grid grid-cols-2 gap-3 opacity-60">
         <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex flex-col items-center justify-center gap-3 h-32 relative overflow-hidden">
             <div className="absolute inset-0 bg-indigo-900/10"></div>
             <Gamepad2 className="text-slate-600" size={32} />
             <span className="text-xs text-slate-500 font-bold">سباق الرياضيات</span>
         </div>
         <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex flex-col items-center justify-center gap-3 h-32 relative overflow-hidden">
             <div className="absolute inset-0 bg-purple-900/10"></div>
             <Gamepad2 className="text-slate-600" size={32} />
             <span className="text-xs text-slate-500 font-bold">لغز الكلمات</span>
         </div>
      </div>
    </div>
  );
};