import React, { useState } from 'react';
import Markdown from 'react-markdown';
import { Message } from '../types';
import { Bot, User, Volume2, Film, Copy, Check, StopCircle, Download, RefreshCw, Share2, Play } from 'lucide-react';

interface ChatBubbleProps {
  message: Message;
  isSpeaking: boolean;
  onPlay: () => void;
  onPreview: (code: string) => void;
  onRetry?: () => void; // New prop for retry capability
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({ message, isSpeaking, onPlay, onPreview, onRetry }) => {
  const isBot = message.role === 'model';
  const isError = message.text.includes("حدث خطأ أثناء الاتصال");
  const [isCopied, setIsCopied] = useState(false);
  
  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownload = (code: string, language: string) => {
      const blob = new Blob([code], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `code.${language === 'html' ? 'html' : language === 'python' ? 'py' : 'txt'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
  };
  
  const handleShare = async (title: string, text: string) => {
      if (navigator.share) {
          try {
              await navigator.share({ title, text });
          } catch (e) { console.log('Share failed', e); }
      } else {
          handleCopy(text);
          alert('تم نسخ النص للمشاركة');
      }
  };

  return (
    <div className={`flex w-full mb-6 ${isBot ? 'justify-start' : 'justify-end'}`}>
      <div className={`flex max-w-[95%] md:max-w-[85%] ${isBot ? 'flex-row' : 'flex-row-reverse'} gap-3 items-end`}>
        
        {/* Avatar */}
        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center shadow-lg border 
          ${isBot ? 'bg-gradient-to-br from-slate-400 to-slate-600 text-white border-slate-300 shadow-slate-500/20' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
          {isBot ? <Bot size={18} /> : <User size={18} />}
        </div>

        {/* Message Body */}
        <div className={`relative px-4 py-3 rounded-2xl shadow-md text-sm md:text-base leading-relaxed overflow-hidden border
          ${isBot 
            ? 'bg-gradient-to-br from-gray-200 via-slate-300 to-gray-400 text-slate-900 rounded-bl-none border-white/20' 
            : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-br-none shadow-indigo-900/20 border-transparent'
          }`}>
          
          {/* Decorative shine for AI (Metallic effect) */}
          {isBot && (
             <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-white/40 to-transparent pointer-events-none mix-blend-overlay"></div>
          )}
          
          {/* Image Attachment */}
          {message.image && (
            <div className="mb-3 rounded-lg overflow-hidden border border-white/10 bg-black/50 relative z-10">
              <img src={message.image.startsWith('data:') ? message.image : `data:image/png;base64,${message.image}`} alt="Attachment" className="w-full h-auto max-h-64 object-cover" />
            </div>
          )}

          {/* Video Attachment */}
          {message.video && (
             <div className="mb-3 rounded-lg overflow-hidden border border-white/10 bg-black relative z-10">
                <video controls className="w-full h-auto max-h-64" src={message.video}>
                  Your browser does not support the video tag.
                </video>
                <div className="flex items-center gap-1 text-[10px] text-slate-500 p-1">
                  <Film size={10} />
                  <span>تم الإنشاء بواسطة Veo</span>
                </div>
             </div>
          )}

          {/* Text Content with Markdown Support */}
          <div className={`relative z-10 markdown-content ${isBot ? 'text-slate-900' : 'text-white'} ${isError ? 'text-red-700 font-bold' : ''}`} style={{ direction: 'rtl' }}>
             <Markdown
                components={{
                    p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
                    a: ({node, ...props}) => <a className="text-blue-600 hover:underline font-bold" target="_blank" rel="noopener noreferrer" {...props} />,
                    ul: ({node, ...props}) => <ul className="list-disc list-inside mb-2" {...props} />,
                    ol: ({node, ...props}) => <ol className="list-decimal list-inside mb-2" {...props} />,
                    h1: ({node, ...props}) => <h1 className="text-xl font-bold mb-2 mt-4" {...props} />,
                    h2: ({node, ...props}) => <h2 className="text-lg font-bold mb-2 mt-3" {...props} />,
                    h3: ({node, ...props}) => <h3 className="text-base font-bold mb-1 mt-2" {...props} />,
                    code(props) {
                        const {children, className, node, ...rest} = props
                        const match = /language-(\w+)/.exec(className || '')
                        const isMultiLine = match || String(children).includes('\n');
                        const language = match ? match[1] : 'text';
                        const codeText = String(children).replace(/\n$/, '');

                        if (!isMultiLine) {
                             return <code {...rest} className={`px-1 py-0.5 rounded font-mono text-sm ${isBot ? 'bg-slate-200 text-red-600' : 'bg-white/20 text-white'}`}>{children}</code>
                        }

                        // Determine if we can preview this language
                        const canPreview = language === 'html' || language === 'javascript' || language === 'css';

                        return (
                            <div className="relative my-4 rounded-lg overflow-hidden bg-[#1e1e1e] border border-slate-700 text-left shadow-lg" dir="ltr">
                                <div className="flex items-center justify-between px-3 py-2 bg-[#2d2d2d] border-b border-white/10">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-slate-400 font-mono uppercase">{language}</span>
                                        {/* PREVIEW BUTTON AT THE BEGINNING (Right side in Arabic context, but here visually next to lang) */}
                                        {canPreview && (
                                            <button 
                                              onClick={() => onPreview(codeText)} 
                                              className="flex items-center gap-1.5 bg-green-600 hover:bg-green-500 text-white text-[10px] font-bold px-2 py-1 rounded shadow-md transition-all active:scale-95"
                                            >
                                                <Play size={10} fill="currentColor" /> تشغيل / معاينة
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button onClick={() => handleShare('Code Snippet', codeText)} className="text-slate-400 hover:text-white transition-colors" title="مشاركة">
                                            <Share2 size={14} />
                                        </button>
                                        
                                        <button onClick={() => handleDownload(codeText, language)} className="text-slate-400 hover:text-blue-400 transition-colors" title="تحميل ملف">
                                            <Download size={14} />
                                        </button>
                                        <button onClick={() => handleCopy(codeText)} className="text-slate-400 hover:text-white transition-colors" title="نسخ الكود">
                                            {isCopied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                                        </button>
                                    </div>
                                </div>
                                <div className="overflow-x-auto p-3">
                                    <pre {...rest} className="font-mono text-xs md:text-sm text-[#d4d4d4] whitespace-pre">
                                        {children}
                                    </pre>
                                </div>
                            </div>
                        )
                    }
                }}
             >
                 {message.text}
             </Markdown>
             
             {/* Retry Button specifically for Errors */}
             {isError && onRetry && (
                 <button 
                    onClick={onRetry}
                    className="flex items-center gap-2 bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold mt-2 hover:bg-red-700 transition-colors shadow-sm"
                 >
                     <RefreshCw size={14} /> إعادة المحاولة
                 </button>
             )}
          </div>

          {/* Actions Footer (Copy & Play) */}
          {isBot && !isError && (
             <div className="flex items-center gap-3 mt-2 pt-2 border-t border-slate-400/20 justify-end relative z-20">
                 <button onClick={onPlay} className="text-slate-600 hover:text-slate-900 transition-colors p-1 rounded-full hover:bg-black/5" title="استماع">
                     {isSpeaking ? <StopCircle size={16} /> : <Volume2 size={16} />}
                 </button>
                 <button onClick={() => handleCopy(message.text)} className="text-slate-600 hover:text-slate-900 transition-colors p-1 rounded-full hover:bg-black/5" title="نسخ النص كامل">
                     {isCopied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                 </button>
             </div>
          )}

          {/* Speaking Indicator for Bot (Floating) */}
          {isBot && isSpeaking && (
             <div className="absolute -top-2 -right-2 bg-pink-500 text-white p-1 rounded-full shadow-lg shadow-pink-500/40 animate-pulse z-30">
                <Volume2 size={12} />
             </div>
          )}
        </div>
      </div>
    </div>
  );
};