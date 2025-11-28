
import { GoogleGenAI, Modality } from "@google/genai";
import { MODEL_TEXT_VISION, MODEL_TTS, SYSTEM_INSTRUCTION, MODEL_VIDEO, MODEL_IMAGE_GEN } from "../constants";
import { Message } from "../types";

// Singleton instance
let aiClient: GoogleGenAI | null = null;

export const getClient = () => {
  if (!aiClient) {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      console.error("API_KEY is missing");
      throw new Error("API Key not found");
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
};

// Ensure API Key is selected for Paid models (Veo)
export const ensureApiKeySelected = async () => {
  const win = window as any;
  if (win.aistudio) {
    const hasKey = await win.aistudio.hasSelectedApiKey();
    if (!hasKey) {
      await win.aistudio.openSelectKey();
      aiClient = null; 
    }
  }
};

export interface ChatRequestParams {
  text?: string;
  imageBase64?: string; // Raw base64
  audioBase64?: string; // Raw base64
  audioMimeType?: string;
  useSearch?: boolean; // Enable Google Search
  history?: Message[]; // New: Chat History for Context
}

export interface ChatResponse {
  text: string;
  generatedImage?: string;
  groundingLinks?: { title: string; url: string }[];
}

/**
 * Sends text/image/audio to Gemini Flash.
 * Supports Google Search grounding and Full Conversation Context (History).
 */
export async function generateResponse(params: ChatRequestParams): Promise<ChatResponse> {
  const client = getClient();
  
  // 1. Build the History (Previous Turns)
  const contents: any[] = [];

  if (params.history && params.history.length > 0) {
    params.history.forEach(msg => {
      // Skip system welcome messages or empty ones if necessary, 
      // but generally we want to pass user/model turns.
      // We assume images in history are not re-sent as base64 to save bandwidth/tokens, 
      // unless it's the immediate previous context, but for simple text context:
      
      const role = msg.role === 'model' ? 'model' : 'user';
      const parts: any[] = [];
      
      // If history message had text
      if (msg.text) {
        parts.push({ text: msg.text });
      }
      
      // Note: We are strictly sending text history here for context. 
      // Sending past base64 images repeatedly is heavy, so we rely on text context 
      // unless it's the current request.
      
      if (parts.length > 0) {
        contents.push({ role, parts });
      }
    });
  }

  // 2. Build the Current Request
  const currentParts: any[] = [];

  if (params.imageBase64) {
    currentParts.push({
      inlineData: {
        mimeType: 'image/jpeg', 
        data: params.imageBase64,
      },
    });
  }

  if (params.audioBase64 && params.audioMimeType) {
    currentParts.push({
      inlineData: {
        mimeType: params.audioMimeType,
        data: params.audioBase64,
      },
    });
  }

  if (params.text) {
    currentParts.push({
      text: params.text,
    });
  } else if (currentParts.length === 0) {
    currentParts.push({ text: "مرحباً" }); // Fallback
  }

  // Add current turn to contents
  contents.push({
    role: 'user',
    parts: currentParts
  });

  // 3. Configure Tools
  const tools: any[] = [];
  // Enable search if requested OR if specific keywords are present indicating need for external info
  const needsSearch = params.useSearch || 
                      (params.text && /ابحث|سعر|طقس|أخبار|متى|أين|من هو/.test(params.text));

  if (needsSearch) {
    tools.push({ googleSearch: {} });
  }

  try {
    const response = await client.models.generateContent({
      model: MODEL_TEXT_VISION,
      contents: contents, // Sending full history + current message
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.7, // Slightly creative but focused
        tools: tools.length > 0 ? tools : undefined,
      },
    });

    let text = response.text || "";
    let generatedImage: string | undefined;
    let groundingLinks: { title: string; url: string }[] = [];

    // Extract Grounding Metadata (Search Links)
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks) {
      chunks.forEach((chunk: any) => {
        if (chunk.web?.uri) {
          groundingLinks.push({
            title: chunk.web.title || 'مصدر ويب',
            url: chunk.web.uri
          });
        }
      });
    }

    // Check for inline images
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        generatedImage = part.inlineData.data;
      }
    }

    if (!text && !generatedImage) {
        text = "عذراً، لم أستطع معالجة الطلب.";
    }

    return { text, generatedImage, groundingLinks };

  } catch (error) {
    console.error("Gemini Generate Content Error:", error);
    return { text: "حدث خطأ أثناء الاتصال بـ Arabi09. يرجى المحاولة مرة أخرى." };
  }
}

/**
 * Explicitly generates an image based on a prompt using the Image model.
 */
export async function generateImage(prompt: string): Promise<string | null> {
  const client = getClient();
  try {
    const response = await client.models.generateContent({
      model: MODEL_IMAGE_GEN, // gemini-2.5-flash-image
      contents: {
        parts: [{ text: prompt }]
      },
      // No responseMimeType for this model
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return part.inlineData.data;
      }
    }
    return null;
  } catch (error) {
    console.error("Image Generation Error:", error);
    return null;
  }
}

/**
 * Converts text to speech using Gemini TTS model.
 */
export async function generateSpeech(text: string): Promise<string | null> {
  const client = getClient();

  try {
    // Read the full text without truncation
    const textToSpeak = text;

    const response = await client.models.generateContent({
      model: MODEL_TTS,
      contents: [{ parts: [{ text: textToSpeak }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Puck' }, 
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || null;
  } catch (error) {
    console.error("Gemini TTS Error:", error);
    return null;
  }
}

/**
 * Generates a video from text using Veo model.
 */
export async function generateVideo(prompt: string): Promise<string | null> {
  await ensureApiKeySelected();
  const client = getClient();

  try {
    let operation = await client.models.generateVideos({
      model: MODEL_VIDEO,
      prompt: prompt,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    });

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      operation = await client.operations.getVideosOperation({ operation: operation });
    }

    const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (videoUri) {
      return `${videoUri}&key=${process.env.API_KEY}`;
    }
    return null;

  } catch (error) {
    console.error("Veo Video Generation Error:", error);
    throw error;
  }
}

/**
 * Generates an Anime version (Legacy function, kept for compatibility).
 */
export async function generateAnimeVersion(imageBase64: string): Promise<string | null> {
  const client = getClient();
  try {
    const response = await client.models.generateContent({
      model: MODEL_IMAGE_GEN,
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: imageBase64 } },
          { text: 'Transform this image into a high-quality Anime style illustration.' },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return part.inlineData.data;
    }
    return null;
  } catch (error) {
    console.error("Anime Generation Error:", error);
    return null;
  }
}

export async function generateSocialAdvice(text: string, imageBase64?: string): Promise<string> {
  const client = getClient();
  const parts: any[] = [];
  if (imageBase64) {
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: imageBase64 } });
  }
  const systemPrompt = `
أنت "رفيق"، صديق متخصص في الدعم العاطفي والاجتماعي.
اشرح المواقف الاجتماعية والمشاعر بأسلوب بسيط ومباشر وداعم.
`;
  parts.push({ text: text || "اشرح لي هذه الصورة." });
  try {
    const response = await client.models.generateContent({
      model: MODEL_TEXT_VISION,
      contents: { parts: parts },
      config: { systemInstruction: systemPrompt, temperature: 0.5 },
    });
    return response.text || "لم أستطع فهم الموقف تماماً.";
  } catch (error) {
    return "حدث خطأ أثناء الاتصال بـ رفيق.";
  }
}
