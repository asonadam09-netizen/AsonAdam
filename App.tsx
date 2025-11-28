import React, { useState, useRef, useEffect } from 'react';
import { Header } from './components/Header';
import { ChatBubble } from './components/ChatBubble';
import { Message, UserProfile } from './types';
import { generateResponse, generateSpeech, getClient, generateVideo, generateImage } from './services/geminiService';
import { decodeBase64, decodeAudioData, playAudioBuffer, blobToBase64, float32ToPcm16Base64 } from './utils/audioUtils';
import { Mic, Send, Image as ImageIcon, Loader2, X, StopCircle, Camera, PhoneOff, MicOff, Film, Bot, Video, BookOpen, Globe, Palette, Code, Maximize2, ShieldAlert } from 'lucide-react';
import { LiveServerMessage, Modality } from '@google/genai';
import { MODEL_LIVE } from './constants';

export default function App() {
  // --- Auth & User State ---
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    const initSession = () => {
      try {
        const savedUser = localStorage.getItem('arabi09_user');
        if (savedUser) {
          const parsedUser = JSON.parse(savedUser);
          if (parsedUser && parsedUser.uniqueId) {
              setUser(parsedUser);
              return;
          }
        }
      } catch (e) {
        console.error("Failed to load user session", e);
        localStorage.removeItem('arabi09_user');
      }

      const randomId = Math.floor(100000 + Math.random() * 900000).toString();
      const newUser: UserProfile = {
        name: `زائر ${randomId}`,
        email: `visitor.${randomId}@arabi09.edu`,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${randomId}&backgroundColor=b6e3f4`,
        uniqueId: randomId,
        isOnline: true,
        isAnonymous: true
      };

      try {
        localStorage.setItem('arabi09_user', JSON.stringify(newUser));
      } catch(e) { console.error("Storage save error", e); }
      
      setUser(newUser);
    };

    initSession();
  }, []);

  const handleGoogleLogin = () => {
    const fakeGoogleUser: UserProfile = {
      name: "Ahmed Adam",
      email: "ahmed.adam@gmail.com",
      avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=AhmedAdam&backgroundColor=c0aede",
      uniqueId: user?.uniqueId || Math.floor(100000 + Math.random() * 900000).toString(),
      isOnline: true,
      isAnonymous: false
    };

    setUser(fakeGoogleUser);
    try {
      localStorage.setItem('arabi09_user', JSON.stringify(fakeGoogleUser));
    } catch (e) {
      console.error("Failed to save login", e);
    }
  };

  // --- Standard App State ---
  // LOAD MESSAGES FROM LOCAL STORAGE
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const savedMessages = localStorage.getItem('arabi09_chat_history');
      if (savedMessages) {
        return JSON.parse(savedMessages);
      }
    } catch (e) {
      console.error("Failed to load chat history", e);
    }
    // Default Welcome Message if no history found
    return [{
      id: 'welcome',
      role: 'model',
      text: 'مرحباً بك في Arabi09 المتطور! 🧠✨\nأنا هنا لأسمعك، وأفهمك، ونعاونك فكل ما يخص قرايتك أو حياتك اليومية.\nشنو اللي شاغل بالك اليوم؟',
      timestamp: Date.now(),
    }];
  });

  // SAVE MESSAGES TO LOCAL STORAGE ON CHANGE
  useEffect(() => {
    try {
      // We limit history to last 50 messages to prevent LocalStorage quota issues with images
      const recentMessages = messages.length > 50 ? messages.slice(messages.length - 50) : messages;
      localStorage.setItem('arabi09_chat_history', JSON.stringify(recentMessages));
    } catch (e) {
      console.error("Failed to save chat history", e);
    }
  }, [messages]);

  const [input, setInput] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [questionCount, setQuestionCount] = useState(0);
  
  // Specialized Modes
  const [useSearch, setUseSearch] = useState(false);

  // Code Preview State
  const [previewCode, setPreviewCode] = useState<string | null>(null);

  // Camera State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Live Call State
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isLiveVideo, setIsLiveVideo] = useState(false);
  const [liveStatus, setLiveStatus] = useState<'connecting' | 'connected' | 'error' | 'closed'>('closed');
  const [isLiveMicMuted, setIsLiveMicMuted] = useState(false);
  const liveSessionRef = useRef<any>(null); 
  
  // Live Video Refs
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement>(null);
  const videoIntervalRef = useRef<any>(null);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textFileInputRef = useRef<HTMLInputElement>(null); // New for text files
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const stopAudioPlaybackRef = useRef<(() => void) | null>(null);
  const liveAudioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextLiveAudioStartTimeRef = useRef<number>(0);
  
  // Retry Logic Ref
  const lastRequestRef = useRef<{text: string; image: string | null; useSearch: boolean}>({ text: '', image: null, useSearch: false });

  // Initialize AudioContext
  const initAudioContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    } else if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // --- Live API Implementation ---
  const startLiveSession = async (videoMode: boolean = false) => {
    initAudioContext();
    setIsLiveActive(true);
    setIsLiveVideo(videoMode);
    setLiveStatus('connecting');

    try {
      const client = getClient();
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      
      const constraints = {
         audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true, noiseSuppression: true },
         video: videoMode ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      if (videoMode && liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          liveVideoRef.current.play().catch(e => console.log("Video play error", e));
      }

      const sessionPromise = client.live.connect({
        model: MODEL_LIVE,
        callbacks: {
          onopen: () => {
            setLiveStatus('connected');
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
               if (isLiveMicMuted) return; 
               const inputData = e.inputBuffer.getChannelData(0);
               const base64Data = float32ToPcm16Base64(inputData);
               sessionPromise.then(session => {
                 session.sendRealtimeInput({ media: { mimeType: 'audio/pcm;rate=16000', data: base64Data } });
               });
            };

            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
            
            if (videoMode) {
               const FPS = 2; 
               videoIntervalRef.current = setInterval(() => {
                   if (liveVideoRef.current && liveCanvasRef.current) {
                       const v = liveVideoRef.current;
                       const c = liveCanvasRef.current;
                       if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
                       const ctx = c.getContext('2d');
                       if (ctx) {
                           ctx.drawImage(v, 0, 0, c.width, c.height);
                           c.toBlob(async (blob) => {
                               if (blob) {
                                   const base64Img = await blobToBase64(blob);
                                   sessionPromise.then(session => {
                                       session.sendRealtimeInput({ media: { mimeType: 'image/jpeg', data: base64Img } });
                                   });
                               }
                           }, 'image/jpeg', 0.5);
                       }
                   }
               }, 1000 / FPS);
            }

            liveSessionRef.current = {
               close: () => {
                 source.disconnect();
                 scriptProcessor.disconnect();
                 stream.getTracks().forEach(t => t.stop());
                 inputCtx.close();
                 if (videoIntervalRef.current) clearInterval(videoIntervalRef.current);
               }
            };
          },
          onmessage: async (message: LiveServerMessage) => {
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && audioContextRef.current) {
                const ctx = audioContextRef.current;
                nextLiveAudioStartTimeRef.current = Math.max(nextLiveAudioStartTimeRef.current, ctx.currentTime);
                try {
                    const audioBytes = decodeBase64(base64Audio);
                    const audioBuffer = await decodeAudioData(audioBytes, ctx);
                    const source = ctx.createBufferSource();
                    source.buffer = audioBuffer;
                    source.connect(ctx.destination);
                    source.onended = () => { liveAudioSourcesRef.current.delete(source); };
                    source.start(nextLiveAudioStartTimeRef.current);
                    nextLiveAudioStartTimeRef.current += audioBuffer.duration;
                    liveAudioSourcesRef.current.add(source);
                } catch (e) { console.error("Error decoding live audio", e); }
            }
            if (message.serverContent?.interrupted) {
                liveAudioSourcesRef.current.forEach(source => { try { source.stop(); } catch(e){} });
                liveAudioSourcesRef.current.clear();
                nextLiveAudioStartTimeRef.current = 0;
            }
          },
          onclose: () => { setLiveStatus('closed'); setIsLiveActive(false); },
          onerror: (err) => { setLiveStatus('error'); }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } },
          systemInstruction: "أنت Arabi09. تحدث بصوت رجولي واثق. عند بدء الاتصال، ابدأ بالترحيب بالمستخدم فوراً بعبارة ترحيبية قصيرة بالدارجة المغربية.",
        }
      });
      
      const originalClose = liveSessionRef.current?.close;
      liveSessionRef.current = { ...liveSessionRef.current, sessionPromise, fullClose: () => { if (originalClose) originalClose(); sessionPromise.then(s => s.close()); } };

    } catch (e) { console.error("Failed to start live session", e); setLiveStatus('error'); }
  };

  const endLiveSession = () => {
    if (liveSessionRef.current?.fullClose) liveSessionRef.current.fullClose();
    if (liveVideoRef.current?.srcObject) (liveVideoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
    if (videoIntervalRef.current) clearInterval(videoIntervalRef.current);
    liveAudioSourcesRef.current.forEach(s => { try { s.stop(); } catch(e){} });
    liveAudioSourcesRef.current.clear();
    setIsLiveActive(false);
    setLiveStatus('closed');
    setIsLiveVideo(false);
  };

  // --- Standard Chat Functions ---
  const startCamera = async () => {
    try {
      setIsCameraOpen(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) { alert("لا يمكن الوصول إلى الكاميرا."); setIsCameraOpen(false); }
  };

  const stopCamera = () => {
    if (streamRef.current) { streamRef.current.getTracks().forEach(track => track.stop()); streamRef.current = null; }
    setIsCameraOpen(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        setSelectedImage(canvas.toDataURL('image/jpeg'));
        stopCamera();
      }
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => { setSelectedImage(reader.result as string); };
      reader.readAsDataURL(file);
    }
  };

  // Handler for Text Files (Reading Docs)
  const handleTextFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result;
            if (typeof text === 'string') {
                setInput(prev => prev + `\n\n[محتوى الملف: ${file.name}]\n${text}\n\n`);
            }
        };
        reader.readAsText(file);
    }
  };

  // Main Submit Handler
  const handleSubmit = async (overrideInput?: string, isRetry: boolean = false) => {
    const textToSend = overrideInput || input;
    const imageToSend = selectedImage;

    if ((!textToSend.trim() && !imageToSend) || isProcessing) return;

    // Save for Retry (Only if not already a retry)
    if (!isRetry) {
        lastRequestRef.current = {
            text: textToSend,
            image: imageToSend,
            useSearch: useSearch
        };
    }

    initAudioContext();
    setIsProcessing(true);
    setQuestionCount(prev => prev + 1);

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend,
      image: imageToSend || undefined,
      timestamp: Date.now(),
    };
    
    // Only update UI if not a background retry or special case
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);

    // Reset Inputs
    setInput('');
    setSelectedImage(null);
    
    // Determine search intent
    const shouldSearch = useSearch || textToSend.includes('ابحث') || textToSend.includes('أخبار') || textToSend.includes('Search');
    setUseSearch(false); 

    try {
      const response = await generateResponse({
        text: userMsg.text,
        imageBase64: imageToSend ? imageToSend.split(',')[1] : undefined,
        useSearch: shouldSearch,
        history: newMessages.slice(0, -1)
      });

      const botMsgId = (Date.now() + 1).toString();
      const botMsg: Message = {
        id: botMsgId,
        role: 'model',
        text: response.text,
        image: response.generatedImage,
        groundingLinks: response.groundingLinks,
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, botMsg]);

      setIsProcessing(false);

      // Trigger audio generation in background
      playResponseAudio(response.text, botMsgId);

    } catch (error) {
      console.error("Error processing request", error);
      setIsProcessing(false);
      // Fallback message handled by service usually, but if exception throws:
      setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'model',
          text: "حدث خطأ أثناء الاتصال بـ Arabi09. يرجى المحاولة مرة أخرى.",
          timestamp: Date.now()
      }]);
    }
  };

  const handleRetry = () => {
      const { text, image, useSearch: wasSearch } = lastRequestRef.current;
      if (text || image) {
          // Restore state conceptually for the request
          if (wasSearch) setUseSearch(true);
          if (image) setSelectedImage(image);
          // We pass isRetry=true to avoid double-saving (though saving again is harmless)
          handleSubmit(text, true);
      }
  };

  const handleExplicitImageGen = async () => {
      if (!input.trim() || isProcessing) return;
      setIsProcessing(true);
      const userMsg: Message = { id: Date.now().toString(), role: 'user', text: `🎨 رسم: ${input}`, timestamp: Date.now() };
      setMessages(prev => [...prev, userMsg]);
      const prompt = input;
      setInput('');

      try {
          const imageBase64 = await generateImage(prompt);
          if (imageBase64) {
              const botMsg: Message = {
                  id: (Date.now() + 1).toString(), role: 'model', text: "تم إنشاء الصورة بنجاح! ✨", image: imageBase64, timestamp: Date.now()
              };
              setMessages(prev => [...prev, botMsg]);
              setIsProcessing(false);
              playResponseAudio("إليك الصورة التي طلبتها", botMsg.id);
          } else {
              throw new Error("Failed");
          }
      } catch(e) {
          setMessages(prev => [...prev, { id: Date.now().toString(), role: 'model', text: "عذراً، لم أستطع توليد الصورة.", timestamp: Date.now() }]);
          setIsProcessing(false);
      }
  };

  const handleVideoGeneration = async () => {
    if (!input.trim() || isProcessing) return;
    setIsProcessing(true);
    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: `🎬 فيديو: ${input}`, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    const prompt = input;
    setInput('');

    try {
      const videoUri = await generateVideo(prompt);
      if (videoUri) {
         const botMsg: Message = { id: (Date.now() + 1).toString(), role: 'model', text: "تم إنشاء الفيديو بنجاح! 🎥", video: videoUri, timestamp: Date.now() };
         setMessages(prev => [...prev, botMsg]);
      } else { throw new Error("Video missing"); }
    } catch (e) {
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'model', text: "عذراً، فشل إنشاء الفيديو.", timestamp: Date.now() }]);
    } finally { setIsProcessing(false); }
  };

  const toggleRecording = async () => {
    initAudioContext();
    if (isRecording) { mediaRecorderRef.current?.stop(); setIsRecording(false); } 
    else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];
        mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
        mediaRecorder.onstop = async () => {
            const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            await handleAudioInput(audioBlob);
            stream.getTracks().forEach(t => t.stop());
        };
        mediaRecorder.start();
        setIsRecording(true);
      } catch (err) { alert("لا يمكن الوصول إلى الميكروفون."); }
    }
  };

  const handleAudioInput = async (audioBlob: Blob) => {
    setIsProcessing(true);
    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: "🎤 (رسالة صوتية)", image: selectedImage || undefined, timestamp: Date.now() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    
    const currentImage = selectedImage;
    setSelectedImage(null);
    try {
        const base64Audio = await blobToBase64(audioBlob);
        const response = await generateResponse({
            text: input || undefined,
            imageBase64: currentImage ? currentImage.split(',')[1] : undefined,
            audioBase64: base64Audio,
            audioMimeType: 'audio/webm',
            history: newMessages.slice(0, -1)
        });
        const botMsg: Message = { id: (Date.now()+1).toString(), role: 'model', text: response.text, image: response.generatedImage, groundingLinks: response.groundingLinks, timestamp: Date.now() };
        setMessages(prev => [...prev, botMsg]);
        setInput('');
        
        setIsProcessing(false);
        playResponseAudio(response.text, botMsg.id);

    } catch (error) { console.error("Audio error", error); setIsProcessing(false); } 
  };

  const playResponseAudio = async (text: string, msgId: string) => {
      // If already speaking this message, stop it
      if (speakingMessageId === msgId) {
         if (stopAudioPlaybackRef.current) stopAudioPlaybackRef.current();
         setSpeakingMessageId(null);
         return;
      }
      
      // Stop any other playback
      if (stopAudioPlaybackRef.current) stopAudioPlaybackRef.current();

      setSpeakingMessageId(msgId);
      const pcmBase64 = await generateSpeech(text);
      if (pcmBase64 && audioContextRef.current) {
          try {
              const pcmData = decodeBase64(pcmBase64);
              const audioBuffer = await decodeAudioData(pcmData, audioContextRef.current);
              if (stopAudioPlaybackRef.current) stopAudioPlaybackRef.current();
              stopAudioPlaybackRef.current = playAudioBuffer(audioContextRef.current, audioBuffer, () => { setSpeakingMessageId(null); stopAudioPlaybackRef.current = null; });
          } catch (e) { setSpeakingMessageId(null); }
      } else { setSpeakingMessageId(null); }
  };

  if (!user) return <div className="h-screen bg-black flex items-center justify-center"><Loader2 className="animate-spin text-slate-400" size={40} /></div>;

  return (
    <div className="flex flex-col h-screen bg-black text-right font-tajawal w-full max-w-[375px] mx-auto relative shadow-2xl overflow-hidden border-x border-slate-800">
      
      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative flex flex-col">
          
          <div className="flex flex-col h-full relative">
            <Header questionCount={questionCount} onLiveStart={startLiveSession} user={user} onLogin={handleGoogleLogin} />

            <main className="flex-1 overflow-y-auto p-4 bg-black">
              <div className="max-w-3xl mx-auto pb-32">
                {messages.map((msg) => (
                  <div key={msg.id} className="relative">
                      <ChatBubble 
                        message={msg} 
                        isSpeaking={speakingMessageId === msg.id} 
                        onPlay={() => playResponseAudio(msg.text, msg.id)}
                        onPreview={(code) => setPreviewCode(code)}
                        onRetry={handleRetry}
                      />
                      
                      {/* Grounding Links (Search Sources) */}
                      {msg.groundingLinks && msg.groundingLinks.length > 0 && (
                          <div className="mr-12 mb-6 -mt-4 flex flex-wrap gap-2 animate-fade-in">
                              {msg.groundingLinks.map((link, i) => (
                                  <a key={i} href={link.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 bg-slate-800/50 text-indigo-300 px-3 py-1 rounded-full text-[10px] hover:bg-slate-800 border border-slate-700 transition-colors">
                                      <Globe size={10} /> {link.title.length > 30 ? link.title.substring(0, 30) + '...' : link.title}
                                  </a>
                              ))}
                          </div>
                      )}
                  </div>
                ))}
                {isProcessing && (
                  <div className="flex justify-start w-full mb-4"><div className="bg-slate-800 p-4 rounded-2xl rounded-bl-none flex items-center gap-3 border border-slate-700"><Loader2 className="animate-spin text-slate-500" size={20} /><span className="text-slate-400 text-sm">جاري المعالجة...</span></div></div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </main>

            {/* Input Area with Toolbar */}
            <div className="absolute bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 p-2 z-20 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
              <div className="max-w-3xl mx-auto flex flex-col gap-2">
                
                {/* Features Toolbar (Expanded) */}
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar mask-fade-right">
                    
                    {/* App Code Helper (Renamed) - Primary */}
                    <button onClick={() => setInput("اكتب كود برمجي لـ: ")} className="flex items-center gap-1.5 bg-slate-800 text-green-300 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-700 whitespace-nowrap border border-slate-700 transition-all active:scale-95">
                      <Code size={14} /> إنشاء كود
                    </button>
                    
                     {/* Search Toggle - Secondary */}
                    <button onClick={() => setUseSearch(!useSearch)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border transition-all active:scale-95 ${useSearch ? 'bg-indigo-600 text-white border-indigo-500' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                      <Globe size={14} /> {useSearch ? 'بحث مفعل' : 'بحث ويب'}
                    </button>
                    
                    {/* Read File */}
                    <button onClick={() => textFileInputRef.current?.click()} className="flex items-center gap-1.5 bg-slate-800 text-slate-300 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-700 whitespace-nowrap border border-slate-700 transition-all active:scale-95">
                      <BookOpen size={14} /> قراءة ملف
                    </button>
                    
                     {/* Security Check */}
                    <button onClick={() => setInput("كيف يمكنني حماية نفسي من الفيروسات؟")} className="flex items-center gap-1.5 bg-slate-800 text-red-300 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-700 whitespace-nowrap border border-slate-700 transition-all active:scale-95">
                      <ShieldAlert size={14} /> فحص أمني
                    </button>
                </div>
                
                {/* Hidden Inputs */}
                <input type="file" ref={textFileInputRef} className="hidden" accept=".txt,.md,.json,.csv,.js,.py,.html,.css" onChange={handleTextFileSelect} />
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageSelect} />

                {selectedImage && (
                  <div className="relative w-fit bg-slate-800 p-1 rounded-lg border border-slate-700">
                    <img src={selectedImage} alt="Preview" className="h-16 rounded" />
                    <button onClick={() => setSelectedImage(null)} className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-1 shadow-md hover:bg-red-500 transition-colors"><X size={12} /></button>
                  </div>
                )}

                <div className="flex items-end gap-1.5">
                  <div className="flex-1 bg-black rounded-2xl flex items-center px-2 py-2 focus-within:ring-1 focus-within:ring-indigo-500/50 transition-all border border-slate-700">
                    <input 
                      type="text" 
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                      placeholder="اسأل Arabi09..."
                      className="bg-transparent border-none outline-none w-full text-white placeholder:text-slate-500 py-2 text-sm"
                      disabled={isProcessing || isRecording}
                    />
                    
                    {/* Quick Actions inside input */}
                    {input.length > 0 && !selectedImage && (
                        <div className="flex gap-1">
                          <button onClick={handleVideoGeneration} className="text-slate-500 hover:text-pink-400 p-1 transition-colors" title="فيديو"><Film size={16} /></button>
                          <button onClick={handleExplicitImageGen} className="text-slate-500 hover:text-purple-400 p-1 transition-colors" title="صورة"><Palette size={16} /></button>
                        </div>
                    )}

                    <button onClick={startCamera} className="text-slate-500 hover:text-slate-300 p-1 transition-colors" title="كاميرا"><Camera size={18} /></button>
                    <button onClick={() => fileInputRef.current?.click()} className="text-slate-500 hover:text-slate-300 p-1 ml-1 transition-colors" title="إرفاق صورة"><ImageIcon size={18} /></button>
                  </div>

                  <div className="flex items-center gap-1.5">
                      <button onClick={toggleRecording} disabled={isProcessing} className={`p-3 rounded-full shadow-md transition-all ${isRecording ? 'bg-red-600 animate-pulse' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>{isRecording ? <StopCircle size={20} /> : <Mic size={20} />}</button>
                      <button onClick={() => handleSubmit()} disabled={(!input && !selectedImage) || isProcessing || isRecording} className={`p-3 rounded-full shadow-md transition-all ${(!input && !selectedImage) || isProcessing ? 'bg-slate-800 text-slate-600' : 'bg-indigo-600 text-white hover:bg-indigo-500'}`}><Send size={20} /></button>
                  </div>
                </div>
              </div>
            </div>
          </div>
      </div>

      {/* Code Preview Modal */}
      {previewCode && (
          <div className="absolute inset-0 z-50 bg-black flex flex-col animate-fade-in">
             <div className="flex items-center justify-between p-3 bg-slate-900 border-b border-slate-800">
                 <h3 className="font-bold text-white flex items-center gap-2">
                    <Maximize2 size={16} className="text-green-500" /> معاينة الكود
                 </h3>
                 <button onClick={() => setPreviewCode(null)} className="p-2 bg-red-600/20 hover:bg-red-600 text-red-500 hover:text-white rounded-full transition-colors">
                     <X size={18} />
                 </button>
             </div>
             <div className="flex-1 bg-white">
                 <iframe 
                   srcDoc={previewCode} 
                   className="w-full h-full border-none" 
                   title="Preview" 
                   sandbox="allow-scripts"
                 />
             </div>
          </div>
      )}

      {/* Camera Overlay */}
      {isCameraOpen && (
        <div className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center overflow-hidden">
            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <div className="absolute bottom-10 flex gap-8">
                <button onClick={stopCamera} className="bg-slate-800 text-white p-4 rounded-full hover:bg-slate-700"><X size={24} /></button>
                <button onClick={capturePhoto} className="bg-white p-1 rounded-full border-4 border-slate-500 hover:scale-105 transition-transform"><div className="w-16 h-16 bg-white rounded-full border-2 border-black" /></button>
            </div>
            <canvas ref={canvasRef} className="hidden" />
        </div>
      )}

      {/* Live Overlay */}
      {isLiveActive && (
         <div className="absolute inset-0 z-50 bg-gradient-to-br from-slate-900 to-black flex flex-col items-center justify-between overflow-hidden">
            {isLiveVideo && <video ref={liveVideoRef} autoPlay playsInline muted className="absolute inset-0 w-full h-full object-cover opacity-50" />}
            <canvas ref={liveCanvasRef} className="hidden" />
            <div className="z-10 pt-20 text-center text-white">
               {!isLiveVideo && <div className="w-32 h-32 rounded-full bg-slate-800 flex items-center justify-center animate-pulse mb-8 mx-auto border border-slate-600"><Bot size={40} /></div>}
               <h2 className="text-3xl font-bold mb-2">Arabi09 Live</h2>
               <p className="text-slate-400 bg-slate-900/50 px-4 py-1 rounded-full inline-block">{liveStatus === 'connecting' ? 'جاري الاتصال...' : 'متصل'}</p>
            </div>
            <div className="z-10 pb-20 flex gap-6">
               <button onClick={() => setIsLiveMicMuted(!isLiveMicMuted)} className={`p-5 rounded-full shadow-lg transition-transform active:scale-95 ${isLiveMicMuted ? 'bg-white text-red-600' : 'bg-slate-800 text-white'}`}>{isLiveMicMuted ? <MicOff size={32} /> : <Mic size={32} />}</button>
               <button onClick={endLiveSession} className="p-5 rounded-full bg-red-600 text-white shadow-lg transition-transform active:scale-95"><PhoneOff size={36} /></button>
            </div>
         </div>
      )}
    </div>
  );
}