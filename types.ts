
export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  image?: string; // Base64 data URI
  video?: string; // Video URL
  audio?: boolean; // If true, message has associated audio playing
  timestamp: number;
  groundingLinks?: { title: string; url: string }[]; // For web search results
}

export interface ChatState {
  messages: Message[];
  isRecording: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
}

export type AudioEncoding = 'audio/webm' | 'audio/mp3' | 'audio/wav';

export interface UserProfile {
  name: string;
  email: string;
  avatar: string;
  uniqueId: string; // The "Phone Number" or ID
  isOnline: boolean;
  isAnonymous?: boolean; // To distinguish guests from logged-in users
}

export interface HumanMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text?: string;
  mediaType?: 'text' | 'image' | 'video' | 'audio';
  mediaContent?: string; // Base64 or URL
  timestamp: number;
  isMe: boolean;
}
