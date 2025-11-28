
import React, { useState, useRef } from 'react';
import { Smile, Frown, Coffee, Home, Heart, Meh, Send, Camera, Image as ImageIcon, Volume2, Sparkles, Loader2, X } from 'lucide-react';
import { generateSocialAdvice } from '../services/geminiService';

const EMOTION_CARDS = [
  { id: 'happy', label: 'سعيد', icon: Smile, color: 'bg-green-600', text: 'أنا سعيد اليوم!' },
  { id: 'sad', label: 'حزين', icon: Frown, color: 'bg-blue-600', text: 'أشعر بالحزن.' },
  { id: 'thirsty', label: 'أريد ماء', icon: Coffee, color: 'bg-cyan-600', text: 'أريد شرب الماء.' },
  { id: 'home', label: 'البيت', icon: Home, color: 'bg-orange-600', text: 'أريد الذهاب للبيت.' },
  { id: 'love', label: 'أحب هذا', icon: Heart, color: 'bg-pink-600', text: 'أنا أحب هذا الشيء.' },
  { id: 'confused', label: 'لا أفهم', icon: Meh, color: 'bg-purple-600', text: 'أنا لا أفهم، هل يمكنك المساعدة؟' },
];

export const AutismSupport = () => {
  const [inputText, setInputText] = useState('');
  const [response, setResponse] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Simple TTS function using Browser API for immediate feedback (AAC)
  const speakImmediate = (text: string) => {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  const handleAsk = async () => {
    if ((!inputText.trim() && !selectedImage) || isLoading) return;
    
    setIsLoading(true);
    setResponse(null);
    
    try {
      // Use the specific social advice function
      const reply = await generateSocialAdvice(inputText, selectedImage ? selectedImage.split(',')[1] : undefined);
      setResponse(reply);
      speakImmediate(reply);
    } catch (e) {
      console.error(e);
      setResponse("حدث خطأ بسيط. حاول مرة أخرى.");
    } finally {
      setIsLoading(false);
      setInputText('');
      setSelectedImage(null);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200 overflow-y-auto pb-20">
      {/* Header */}
      <div className="p-6 bg-gradient-to-r from-teal-900 to-slate-900 border-b border-slate-800 text-center">
        <h2 className="text-2xl font-bold text-teal-100 flex items-center justify-center gap-2">
          <Heart className="fill-current text-pink-500" />
          رفيق - صديقك المساعد
        </h2>
        <p className="text-slate-400 text-sm mt-2">أنا هنا لمساعدتك في التواصل وفهم العالم.</p>
      </div>

      <div className="p-4 space-y-8 max-w-2xl mx-auto w-full">
        
        {/* Section 1: AAC Cards (Communication Board) */}
        <section>
          <h3 className="text-lg font-bold text-slate-300 mb-4 flex items-center gap-2">
             <Volume2 size={20} />
             لوحة التواصل السريع
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {EMOTION_CARDS.map((card) => (
              <button
                key={card.id}
                onClick={() => speakImmediate(card.text)}
                className={`${card.color} hover:brightness-110 active:scale-95 transition-all p-4 rounded-2xl flex flex-col items-center justify-center gap-2 shadow-lg aspect-square border-2 border-white/10`}
              >
                <card.icon size={32} className="text-white drop-shadow-md" />
                <span className="font-bold text-white text-lg">{card.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Section 2: Social Situation Solver */}
        <section className="bg-slate-900 p-5 rounded-2xl border border-slate-700 shadow-xl">
          <h3 className="text-lg font-bold text-slate-300 mb-4 flex items-center gap-2">
             <Sparkles size={20} className="text-yellow-400" />
             كيف أتصرف؟ (مساعد اجتماعي)
          </h3>
          
          <div className="space-y-4">
            {response && (
               <div className="bg-gradient-to-br from-slate-800 to-slate-700 p-4 rounded-xl border-r-4 border-teal-500 animate-fade-in text-white leading-relaxed whitespace-pre-wrap">
                  {response}
               </div>
            )}

            {selectedImage && (
                <div className="relative w-fit mx-auto bg-slate-800 p-1 rounded-lg border border-slate-700">
                  <img src={selectedImage} alt="Preview" className="h-32 rounded" />
                  <button 
                    onClick={() => setSelectedImage(null)}
                    className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-1 shadow-md hover:bg-red-500 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
            )}

            <div className="flex flex-col gap-2">
              <label className="text-xs text-slate-400">اكتب الموقف أو ارفع صورة لتعابير الوجه:</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="مثلاً: صديقي لا يريد اللعب معي..."
                  className="flex-1 bg-black border border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-teal-500 outline-none transition-all"
                  onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-slate-800 text-slate-300 p-3 rounded-xl hover:bg-slate-700 border border-slate-700"
                >
                  <ImageIcon size={20} />
                </button>
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept="image/*"
                    onChange={handleImageSelect}
                />
                <button
                  onClick={handleAsk}
                  disabled={isLoading}
                  className="bg-teal-600 text-white p-3 rounded-xl hover:bg-teal-500 transition-all shadow-lg shadow-teal-900/20 disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="animate-spin" /> : <Send size={20} />}
                </button>
              </div>
            </div>
          </div>
        </section>

      </div>
    </div>
  );
};
