
import React from 'react';
import { Brain, Hash, Phone, Video } from 'lucide-react';
import { UserProfile } from '../types';

interface HeaderProps {
  questionCount: number;
  onLiveStart: (videoMode: boolean) => void;
  user: UserProfile | null;
  onLogin: () => void;
}

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" xmlns="http://www.w3.org/2000/svg" className="flex-shrink-0">
    <g transform="matrix(1, 0, 0, 1, 27.009001, -39.238998)">
      <path fill="#4285F4" d="M -3.264 51.509 C -3.264 50.719 -3.334 49.969 -3.454 49.239 L -14.754 49.239 L -14.754 53.749 L -8.284 53.749 C -8.574 55.229 -9.424 56.479 -10.684 57.329 L -10.684 60.329 L -6.824 60.329 C -4.564 58.239 -3.264 55.159 -3.264 51.509 Z" />
      <path fill="#34A853" d="M -14.754 63.239 C -11.514 63.239 -8.804 62.159 -6.824 60.329 L -10.684 57.329 C -11.764 58.049 -13.134 58.489 -14.754 58.489 C -17.884 58.489 -20.534 56.379 -21.484 53.529 L -25.464 53.529 L -25.464 56.619 C -23.494 60.539 -19.444 63.239 -14.754 63.239 Z" />
      <path fill="#FBBC05" d="M -21.484 53.529 C -21.734 52.809 -21.864 52.039 -21.864 51.239 C -21.864 50.439 -21.734 49.669 -21.484 48.949 L -21.484 45.859 L -25.464 45.859 C -26.284 47.489 -26.754 49.299 -26.754 51.239 C -26.754 53.179 -26.284 54.989 -25.464 56.619 L -21.484 53.529 Z" />
      <path fill="#EA4335" d="M -14.754 43.989 C -12.984 43.989 -11.404 44.599 -10.154 45.789 L -6.734 42.369 C -8.804 40.429 -11.514 39.239 -14.754 39.239 C -19.444 39.239 -23.494 41.939 -25.464 45.859 L -21.484 48.949 C -20.534 46.099 -17.884 43.989 -14.754 43.989 Z" />
    </g>
  </svg>
);

export const Header: React.FC<HeaderProps> = ({ questionCount, onLiveStart, user, onLogin }) => {
  return (
    <header className="bg-slate-900 sticky top-0 z-10 px-3 py-3 flex items-center justify-between shadow-md border-b border-b-slate-700">
      {/* Decorative Line */}
      <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-indigo-500 to-transparent opacity-50"></div>

      {/* Left Side: Logo */}
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 bg-gradient-to-br from-indigo-600 to-violet-700 rounded-lg flex items-center justify-center text-white shadow-lg border border-indigo-500/30">
          <Brain size={20} />
        </div>
        <div className="flex flex-col">
          <h1 className="font-bold text-base text-slate-100 flex items-center gap-1 leading-none">
            Arabi09
            <span className="px-1.5 py-0 bg-gradient-to-b from-gray-100 via-slate-200 to-gray-400 text-slate-900 text-[9px] font-extrabold rounded-full border border-gray-300 shadow-[0_0_8px_rgba(255,255,255,0.4)]">AI</span>
          </h1>
          <p className="text-[9px] text-slate-400 font-bold tracking-wide mt-0.5">Ahmed Adam EN-Nouiouira</p>
        </div>
      </div>
      
      {/* Right Side: Controls & Login */}
      <div className="flex items-center gap-2">
        
        {/* Login Button or User Profile */}
        {user?.isAnonymous ? (
          <button 
            onClick={onLogin}
            className="flex items-center gap-2 bg-white text-slate-900 px-2 py-1 rounded-full hover:bg-slate-100 transition-colors shadow-sm text-[10px] font-bold border border-slate-300"
          >
            <GoogleIcon />
            <span>دخول</span>
          </button>
        ) : (
          <div className="flex items-center gap-1 pl-1 pr-1 bg-slate-800 rounded-full border border-slate-700">
             <img src={user?.avatar} alt={user?.name} className="w-6 h-6 rounded-full bg-slate-700" />
          </div>
        )}

        {/* Live Video Call Button */}
        <button 
          onClick={() => onLiveStart(true)}
          className="flex items-center justify-center w-8 h-8 bg-slate-800 text-slate-300 rounded-full hover:bg-slate-700 transition-all border border-slate-700"
          title="مكالمة فيديو"
        >
          <Video size={14} className="fill-current" />
        </button>

        {/* Live Audio Call Button */}
        <button 
          onClick={() => onLiveStart(false)}
          className="flex items-center justify-center w-8 h-8 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-full shadow-lg hover:brightness-110 transition-all hover:scale-105 border border-indigo-500/30"
          title="مكالمة صوتية"
        >
          <Phone size={14} className="fill-current" />
        </button>
      </div>
    </header>
  );
};
