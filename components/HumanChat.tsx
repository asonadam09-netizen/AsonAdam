
import React, { useState, useRef, useEffect } from 'react';
import { UserProfile, HumanMessage } from '../types';
import { Search, Send, User, MoreVertical, Phone, Video, Mic, Image as ImageIcon, Paperclip, X, StopCircle, Play, ArrowLeft, Plus, CheckCheck, UserPlus, Copy, Share2, PhoneIncoming, PhoneOff, MicOff } from 'lucide-react';
import { blobToBase64 } from '../utils/audioUtils';
import Peer from 'peerjs';

interface HumanChatProps {
  currentUser: UserProfile;
}

interface ChatContact {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  time: number;
  unread: number;
  isOnline: boolean;
}

export const HumanChat: React.FC<HumanChatProps> = ({ currentUser }) => {
  const [view, setView] = useState<'list' | 'chat' | 'add_contact'>('list');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeContact, setActiveContact] = useState<ChatContact | null>(null);
  
  // --- Persistent State (LocalStorage) ---
  const [chats, setChats] = useState<ChatContact[]>(() => {
    try {
        const saved = localStorage.getItem('arabi09_chats');
        return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [messages, setMessages] = useState<HumanMessage[]>(() => {
    try {
        const saved = localStorage.getItem('arabi09_messages');
        return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  // Save changes
  useEffect(() => { localStorage.setItem('arabi09_chats', JSON.stringify(chats)); }, [chats]);
  useEffect(() => { localStorage.setItem('arabi09_messages', JSON.stringify(messages)); }, [messages]);

  // --- Add Contact Inputs ---
  const [targetId, setTargetId] = useState('');
  const [targetName, setTargetName] = useState('');

  // --- Chat Inputs ---
  const [input, setInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<{ type: 'image' | 'video'; content: string } | null>(null);
  
  // --- Voice Call State (PeerJS) ---
  const [peer, setPeer] = useState<any>(null); // Type is any to support CDN import
  const [callStatus, setCallStatus] = useState<'idle' | 'calling' | 'incoming' | 'connected'>('idle');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [activeCall, setActiveCall] = useState<any>(null);
  const [incomingCall, setIncomingCall] = useState<any>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [incomingCallerId, setIncomingCallerId] = useState<string>("");
  
  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  // --- PeerJS Initialization ---
  useEffect(() => {
    if (!currentUser?.uniqueId) return;

    // Use a prefix to ensure uniqueness on the public PeerJS cloud
    const myPeerId = `arabi09-${currentUser.uniqueId}`;
    let newPeer: any;

    try {
        // Initialize Peer
        newPeer = new Peer(myPeerId);

        newPeer.on('open', (id: string) => {
            console.log('My Peer ID is:', id);
        });

        newPeer.on('call', (call: any) => {
            console.log('Incoming call from:', call.peer);
            setIncomingCall(call);
            setIncomingCallerId(call.peer.replace('arabi09-', ''));
            setCallStatus('incoming');
        });

        newPeer.on('error', (err: any) => {
            console.error('PeerJS Error:', err);
        });

        setPeer(newPeer);
    } catch (e) {
        console.error("PeerJS initialization failed", e);
    }

    return () => {
        if (newPeer) newPeer.destroy();
    };
  }, [currentUser.uniqueId]);

  // --- Voice Call Functions ---
  const startCall = async () => {
    if (!activeChatId || !peer) return;
    
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setLocalStream(stream);
        
        const remoteId = `arabi09-${activeChatId}`;
        const call = peer.call(remoteId, stream);
        
        setCallStatus('calling');
        setActiveCall(call);
        
        call.on('stream', (remoteStream: MediaStream) => {
             // Play remote audio
             if (remoteAudioRef.current) {
                 remoteAudioRef.current.srcObject = remoteStream;
                 remoteAudioRef.current.play().catch(e => console.error(e));
             }
             setCallStatus('connected');
        });
        
        call.on('close', endCall);
        call.on('error', (err: any) => {
             console.error(err);
             alert("فشل الاتصال. تأكد من أن الطرف الآخر متصل.");
             endCall();
        });

    } catch (e) {
        console.error("Error starting call", e);
        alert("لا يمكن الوصول إلى الميكروفون.");
    }
  };

  const acceptCall = async () => {
     if (!incomingCall) return;
     
     try {
         const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
         setLocalStream(stream);
         
         incomingCall.answer(stream);
         setActiveCall(incomingCall);
         setCallStatus('connected');
         setIncomingCall(null);
         
         incomingCall.on('stream', (remoteStream: MediaStream) => {
             if (remoteAudioRef.current) {
                 remoteAudioRef.current.srcObject = remoteStream;
                 remoteAudioRef.current.play().catch(e => console.error(e));
             }
         });
         
         incomingCall.on('close', endCall);
         
     } catch (e) {
         console.error("Error answering call", e);
     }
  };

  const endCall = () => {
      if (activeCall) activeCall.close();
      if (incomingCall) incomingCall.close();
      
      if (localStream) {
          localStream.getTracks().forEach(track => track.stop());
      }
      
      setLocalStream(null);
      setActiveCall(null);
      setIncomingCall(null);
      setCallStatus('idle');
      setIsMuted(false);
  };
  
  const toggleMute = () => {
      if (localStream) {
          localStream.getAudioTracks().forEach(track => {
              track.enabled = !track.enabled;
          });
          setIsMuted(!isMuted);
      }
  };

  // --- Chat Functions ---
  useEffect(() => {
    if (view === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, view]);

  const openChat = (contact: ChatContact) => {
    setActiveChatId(contact.id);
    setActiveContact(contact);
    setView('chat');
    // Mark as read
    setChats(prev => prev.map(c => c.id === contact.id ? { ...c, unread: 0 } : c));
  };

  const handleAddContact = () => {
    if (!targetId.trim()) return;
    
    const cleanId = targetId.trim();

    if (cleanId === currentUser.uniqueId) {
        alert("لا يمكنك إضافة نفسك!");
        return;
    }

    const existing = chats.find(c => c.id === cleanId);
    if (existing) {
        openChat(existing);
        setTargetId('');
        setTargetName('');
        return;
    }

    const newChat: ChatContact = {
        id: cleanId,
        name: targetName.trim() || `مستخدم ${cleanId}`,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${cleanId}`,
        lastMessage: '',
        time: Date.now(),
        unread: 0,
        isOnline: true // Default to true for demo purposes
    };

    setChats([newChat, ...chats]);
    setTargetId('');
    setTargetName('');
    openChat(newChat);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      const isVideo = file.type.startsWith('video/');
      reader.onloadend = () => {
        setSelectedMedia({
            type: isVideo ? 'video' : 'image',
            content: reader.result as string
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const sendMessage = (textOverride?: string, type: 'text' | 'image' | 'video' | 'audio' = 'text', contentOverride?: string) => {
    const textToSend = textOverride !== undefined ? textOverride : input;
    const mediaToSend = contentOverride || selectedMedia?.content;
    const typeToSend = type !== 'text' ? type : (selectedMedia ? selectedMedia.type : 'text');

    if ((!textToSend.trim() && !mediaToSend) || !activeChatId) return;

    const newMsg: HumanMessage = {
      id: Date.now().toString(),
      senderId: currentUser.uniqueId,
      receiverId: activeChatId,
      text: textToSend,
      mediaType: typeToSend,
      mediaContent: mediaToSend,
      timestamp: Date.now(),
      isMe: true
    };

    setMessages(prev => [...prev, newMsg]);
    
    setChats(prev => prev.map(c => c.id === activeChatId ? { 
        ...c, 
        lastMessage: typeToSend === 'text' ? textToSend : (typeToSend === 'image' ? '📷 صورة' : (typeToSend === 'audio' ? '🎤 رسالة صوتية' : '🎥 فيديو')), 
        time: Date.now() 
    } : c).sort((a, b) => b.time - a.time));

    setInput('');
    setSelectedMedia(null);
  };

  const toggleRecording = async () => {
     if (isRecording) {
         mediaRecorderRef.current?.stop();
         setIsRecording(false);
     } else {
         try {
             const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
             const mediaRecorder = new MediaRecorder(stream);
             mediaRecorderRef.current = mediaRecorder;
             audioChunksRef.current = [];
             mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
             mediaRecorder.onstop = async () => {
                 const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                 const base64Audio = await blobToBase64(audioBlob);
                 sendMessage(undefined, 'audio', `data:audio/webm;base64,${base64Audio}`);
                 stream.getTracks().forEach(t => t.stop());
             };
             mediaRecorder.start();
             setIsRecording(true);
         } catch (err) { alert("لا يمكن الوصول للميكروفون"); }
     }
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const copyMyId = () => {
    navigator.clipboard.writeText(currentUser.uniqueId);
    alert("تم نسخ رقمك الخاص!");
  };

  // --- UI Renders ---

  // Call Overlay
  if (callStatus !== 'idle') {
      const isIncoming = callStatus === 'incoming';
      const isConnected = callStatus === 'connected';
      const displayId = isIncoming ? incomingCallerId : activeChatId;
      const displayName = isIncoming 
          ? (chats.find(c => c.id === incomingCallerId)?.name || displayId) 
          : (activeContact?.name || displayId);
      const displayAvatar = isIncoming 
          ? (chats.find(c => c.id === incomingCallerId)?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${incomingCallerId}`)
          : activeContact?.avatar;

      return (
          <div className="absolute inset-0 z-50 bg-gradient-to-br from-slate-900 to-black flex flex-col items-center justify-between py-12 px-6">
               <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
               
               <div className="flex flex-col items-center mt-10">
                   <div className="relative mb-6">
                       <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-slate-700 shadow-2xl relative z-10 bg-slate-800">
                           <img src={displayAvatar} alt="Avatar" className="w-full h-full object-cover" />
                       </div>
                       {!isConnected && <div className="absolute inset-0 rounded-full border-4 border-indigo-500 animate-pulse-ring"></div>}
                       {!isConnected && <div className="absolute inset-0 rounded-full border-4 border-indigo-500 animate-pulse-ring delay-75"></div>}
                   </div>
                   
                   <h2 className="text-2xl font-bold text-white mb-2">{displayName}</h2>
                   <p className="text-indigo-400 font-medium animate-pulse">
                       {isIncoming ? 'مكالمة واردة...' : (isConnected ? 'متصل' : 'جاري الاتصال...')}
                   </p>
               </div>

               <div className="w-full max-w-xs flex items-center justify-around mb-10">
                   {isIncoming ? (
                       <>
                           <div className="flex flex-col items-center gap-2">
                               <button onClick={endCall} className="p-4 bg-red-600 rounded-full text-white shadow-lg hover:bg-red-500 transition-transform hover:scale-110">
                                   <PhoneOff size={32} />
                               </button>
                               <span className="text-white font-bold text-sm">رفض</span>
                           </div>
                           
                           <div className="flex flex-col items-center gap-2">
                               <button onClick={acceptCall} className="p-4 bg-green-600 rounded-full text-white shadow-lg hover:bg-green-500 transition-transform hover:scale-110 animate-bounce">
                                   <PhoneIncoming size={32} />
                               </button>
                               <span className="text-white font-bold text-sm">رد</span>
                           </div>
                       </>
                   ) : (
                       <>
                           {isConnected && (
                               <div className="flex flex-col items-center gap-2">
                                   <button onClick={toggleMute} className={`p-4 rounded-full text-white shadow-lg transition-transform hover:scale-105 ${isMuted ? 'bg-white text-slate-900' : 'bg-slate-800'}`}>
                                       {isMuted ? <MicOff size={28} /> : <Mic size={28} />}
                                   </button>
                                   <span className="text-white font-bold text-xs">{isMuted ? 'تفعيل' : 'كتم'}</span>
                               </div>
                           )}
                           <div className="flex flex-col items-center gap-2">
                               <button onClick={endCall} className="p-4 bg-red-600 rounded-full text-white shadow-lg hover:bg-red-500 transition-transform hover:scale-110">
                                   <PhoneOff size={32} />
                               </button>
                               <span className="text-white font-bold text-sm">إنهاء</span>
                           </div>
                       </>
                   )}
               </div>
          </div>
      );
  }

  // View: Add Contact
  if (view === 'add_contact') {
      return (
          <div className="flex flex-col h-full bg-slate-900 text-slate-200">
             <div className="p-4 flex items-center gap-3 border-b border-slate-800 bg-slate-900 sticky top-0 z-10">
                 <button onClick={() => setView('list')} className="p-2 hover:bg-slate-800 rounded-full"><ArrowLeft size={24} /></button>
                 <div>
                    <h2 className="font-bold text-lg">إضافة محادثة جديدة</h2>
                 </div>
             </div>
             
             <div className="p-6 flex flex-col gap-6">
                 {/* My ID Card */}
                 <div className="bg-gradient-to-br from-indigo-900 to-slate-800 p-6 rounded-2xl border border-indigo-500/30 text-center shadow-lg">
                    <p className="text-indigo-300 text-sm font-bold mb-2">رقمك الخاص (شاركه مع أصدقائك)</p>
                    <div className="bg-black/40 p-3 rounded-xl border border-white/10 flex items-center justify-between">
                        <span className="text-2xl font-mono font-bold tracking-widest text-white">{currentUser.uniqueId}</span>
                        <button onClick={copyMyId} className="p-2 hover:bg-white/10 rounded-lg text-indigo-400">
                            <Copy size={20} />
                        </button>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-2">أي شخص يمتلك هذا الرقم يمكنه مراسلتك.</p>
                 </div>

                 {/* Add Form */}
                 <div className="space-y-4">
                     <div>
                        <label className="text-sm font-bold text-slate-400 mb-1 block">رقم الصديق (ID)</label>
                        <input 
                          type="tel" 
                          value={targetId}
                          onChange={(e) => setTargetId(e.target.value)}
                          placeholder="أدخل الرقم هنا..."
                          className="w-full bg-black border border-slate-700 rounded-xl px-4 py-3 text-white focus:border-indigo-500 outline-none"
                        />
                     </div>
                     <div>
                        <label className="text-sm font-bold text-slate-400 mb-1 block">الاسم (اختياري)</label>
                        <input 
                          type="text" 
                          value={targetName}
                          onChange={(e) => setTargetName(e.target.value)}
                          placeholder="اسم الصديق..."
                          className="w-full bg-black border border-slate-700 rounded-xl px-4 py-3 text-white focus:border-indigo-500 outline-none"
                        />
                     </div>
                     <button 
                       onClick={handleAddContact}
                       disabled={!targetId}
                       className="w-full bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl shadow-lg transition-colors flex items-center justify-center gap-2"
                     >
                        <UserPlus size={20} />
                        ابدأ المحادثة
                     </button>
                 </div>
             </div>
          </div>
      );
  }

  // View: Chat List
  if (view === 'list') {
      return (
          <div className="flex flex-col h-full bg-black text-slate-200 relative">
             <audio ref={remoteAudioRef} className="hidden" />
             {/* Header */}
             <div className="p-4 flex items-center justify-between bg-slate-900 border-b border-slate-800 sticky top-0 z-10 shadow-md">
                 <h1 className="text-xl font-bold text-slate-200">المجتمع</h1>
                 <div className="flex gap-4 text-slate-400">
                     <Search size={22} />
                     <MoreVertical size={22} />
                 </div>
             </div>

             {/* List */}
             <div className="flex-1 overflow-y-auto">
                 {chats.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-slate-500 pb-20">
                        <div className="w-20 h-20 bg-slate-900 rounded-full flex items-center justify-center mb-4">
                           <UserPlus size={32} className="opacity-50" />
                        </div>
                        <p className="font-bold text-lg">لا توجد محادثات</p>
                        <p className="text-xs text-center max-w-[200px] mt-2">اضغط على الزر + لإضافة صديق باستخدام رقمه الخاص.</p>
                    </div>
                 ) : (
                    chats.map(chat => (
                        <div key={chat.id} onClick={() => openChat(chat)} className="flex items-center gap-3 p-4 hover:bg-slate-900 cursor-pointer border-b border-slate-900/50 active:bg-slate-800 transition-colors">
                            <div className="relative">
                                <img src={chat.avatar} alt={chat.name} className="w-12 h-12 rounded-full bg-slate-800 object-cover" />
                                {chat.isOnline && (
                                    <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-black rounded-full"></div>
                                )}
                            </div>
                            <div className="flex-1 overflow-hidden">
                                <div className="flex justify-between items-center mb-1">
                                    <h3 className="font-bold text-slate-200 truncate">{chat.name}</h3>
                                    <span className={`text-[10px] ${chat.unread > 0 ? 'text-green-500 font-bold' : 'text-slate-500'}`}>{chat.lastMessage ? formatTime(chat.time) : ''}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <p className="text-sm text-slate-400 truncate w-[85%]">{chat.lastMessage || 'ابدأ المحادثة الآن'}</p>
                                    {chat.unread > 0 && (
                                        <div className="w-5 h-5 bg-green-600 rounded-full flex items-center justify-center text-[10px] font-bold text-black">
                                            {chat.unread}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))
                 )}
                 <div className="h-24"></div>
             </div>

             {/* FAB */}
             <button 
                onClick={() => setView('add_contact')}
                className="absolute bottom-6 left-6 w-14 h-14 bg-green-600 hover:bg-green-500 text-white rounded-2xl shadow-xl shadow-green-900/40 flex items-center justify-center transition-transform active:scale-95 z-20"
             >
                 <Plus size={28} />
             </button>
          </div>
      );
  }

  // View: Chat Room
  return (
    <div className="flex flex-col h-full bg-[#0b141a] relative">
      <audio ref={remoteAudioRef} className="hidden" />
      {/* Header */}
      <div className="bg-slate-900 p-2 py-2 flex items-center justify-between border-b border-slate-800 sticky top-0 z-10 shadow-sm">
         <div className="flex items-center gap-1 overflow-hidden">
            <button onClick={() => setView('list')} className="text-slate-300 hover:bg-slate-800 p-1 rounded-full flex-shrink-0">
              <ArrowLeft size={20} />
            </button>
            <div className="flex items-center gap-2 overflow-hidden">
                <div className="relative">
                    <img src={activeContact?.avatar} className="w-8 h-8 rounded-full bg-slate-800 flex-shrink-0" alt="Avatar" />
                    {activeContact?.isOnline && (
                        <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-slate-900 rounded-full"></div>
                    )}
                </div>
                <div className="flex flex-col justify-center overflow-hidden">
                   <span className="text-sm font-bold text-slate-100 truncate">{activeContact?.name}</span>
                   <div className="flex items-center gap-1 text-[10px] text-slate-400 truncate">
                        {activeContact?.isOnline && <span className="text-green-500 font-bold">متصل</span>}
                        <span>ID: {activeContact?.id}</span>
                   </div>
                </div>
            </div>
         </div>
         <div className="flex gap-2 text-slate-300 pr-1 flex-shrink-0">
            {/* Video Call (Simulated/Placeholder for now) */}
            <button className="p-1 opacity-50 cursor-not-allowed"><Video size={20} /></button>
            {/* Voice Call Button */}
            <button onClick={startCall} className="p-1 hover:bg-slate-800 rounded-full text-indigo-400"><Phone size={18} /></button>
            <button className="p-1"><MoreVertical size={18} /></button>
         </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[#0b141a] bg-opacity-95" style={{backgroundImage: "url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')", backgroundBlendMode: 'overlay'}}>
         {messages.filter(m => m.receiverId === activeChatId || m.senderId === activeChatId).map((msg) => (
            <div key={msg.id} className={`flex w-full ${msg.isMe ? 'justify-end' : 'justify-start'}`}>
               <div className={`relative max-w-[80%] px-2 py-1.5 rounded-lg shadow-sm text-sm ${
                  msg.isMe 
                  ? 'bg-[#005c4b] text-white rounded-tr-none'
                  : 'bg-[#202c33] text-white rounded-tl-none'
               }`}>
                  <div className="px-1 pt-1 pb-4">
                      {msg.mediaType === 'image' && <img src={msg.mediaContent} className="rounded-lg mb-1 w-full max-h-64 object-cover" />}
                      {msg.mediaType === 'video' && <video src={msg.mediaContent} controls className="rounded-lg mb-1 w-full max-h-64" />}
                      {msg.mediaType === 'audio' && (
                          <div className="flex items-center gap-2 min-w-[140px] py-2">
                              <Play size={18} fill="currentColor" className="text-slate-300" />
                              <div className="h-1 bg-slate-500/50 flex-1 rounded-full"><div className="w-1/3 h-full bg-slate-300 rounded-full"></div></div>
                          </div>
                      )}
                      {msg.text && <p className="leading-relaxed whitespace-pre-wrap text-[15px]">{msg.text}</p>}
                  </div>

                  <div className="absolute bottom-1 left-2 flex items-center gap-1 opacity-70">
                      <span className="text-[10px] text-slate-300">{formatTime(msg.timestamp)}</span>
                      {msg.isMe && (
                          <span className="text-blue-400">
                              <CheckCheck size={14} />
                          </span>
                      )}
                  </div>
               </div>
            </div>
         ))}
         <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-[#202c33] px-2 py-2 flex items-end gap-2 pb-safe">
         <div className="flex-1 bg-[#2a3942] rounded-2xl flex items-center px-2 py-2 min-h-[45px]">
             <button onClick={() => fileInputRef.current?.click()} className="text-slate-400 mr-2 hover:text-slate-200">
                <Paperclip size={20} className="transform -rotate-45" />
             </button>
             <button onClick={() => fileInputRef.current?.click()} className="text-slate-400 mr-2 hover:text-slate-200">
                <ImageIcon size={20} />
             </button>
             <input 
                type="text" 
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                placeholder="مراسلة"
                className="flex-1 bg-transparent border-none outline-none text-white text-base placeholder-slate-500 mx-2"
                style={{ direction: 'rtl' }}
             />
             <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileSelect} accept="image/*,video/*" />
         </div>
         
         <button 
           onClick={() => input.trim() || selectedMedia ? sendMessage() : toggleRecording()}
           className={`w-11 h-11 rounded-full flex items-center justify-center shadow-md transition-all ${
               input.trim() || selectedMedia ? 'bg-[#00a884] text-white' : (isRecording ? 'bg-red-500 animate-pulse text-white' : 'bg-[#00a884] text-white')
           }`}
         >
             {input.trim() || selectedMedia ? <Send size={20} className="ml-0.5" /> : (isRecording ? <StopCircle size={20} /> : <Mic size={20} />)}
         </button>
      </div>

      {selectedMedia && (
         <div className="absolute bottom-16 left-4 right-4 bg-[#202c33] p-2 rounded-xl border border-slate-700 flex justify-between items-center shadow-2xl z-20">
             <div className="flex items-center gap-3">
                 {selectedMedia.type === 'image' ? <ImageIcon className="text-green-400" /> : <Video className="text-pink-400" />}
                 <span className="text-sm text-white">تم تحديد ملف</span>
             </div>
             <button onClick={() => setSelectedMedia(null)} className="p-1 bg-slate-700 rounded-full text-red-400"><X size={16} /></button>
         </div>
      )}
    </div>
  );
};
