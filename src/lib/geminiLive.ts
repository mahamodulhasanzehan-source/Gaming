import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

let currentSessionPromise: any = null;
let currentSession: any = null;
let aiInstance: GoogleGenAI | null = null;
let audioContext: AudioContext | null = null;
let mediaStream: MediaStream | null = null;
let audioInputNode: MediaStreamAudioSourceNode | null = null;
let workletNode: AudioWorkletNode | null = null;

export interface LiveConnectionConfig {
  apiKey: string;
  voiceName: string;
  objective: string;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onAudioOutput?: (audioData: string) => void;
  onError?: (err: any) => void;
}

export const connectLiveAI = async (config: LiveConnectionConfig) => {
  if (currentSessionPromise) {
    await disconnectLiveAI();
  }

  aiInstance = new GoogleGenAI({ apiKey: config.apiKey });
  audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });

  // Get microphone access
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: {
      channelCount: 1,
      sampleRate: 16000
    } });
  } catch (err: any) {
    if (config.onError) config.onError(new Error("Microphone access denied: " + err.message));
    return;
  }

  const systemInstruction = `You are an AI assistant designed to be extremely concise and direct. Do not write paragraphs.
If explaining steps, provide ONE step at a time and wait for the user state they are done before giving the next step.
If the user provides an image, it represents their current screen state. Guide them based on that state.
The user's objective is: ${config.objective}`;

  currentSessionPromise = aiInstance.live.connect({
    model: "gemini-3.1-flash-live-preview",
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: config.voiceName }
        }
      },
      systemInstruction: systemInstruction,
      tools: [{ googleSearch: {} }]
    },
    callbacks: {
      onopen: () => {
        if (config.onConnect) config.onConnect();
        startAudioProcessing();
      },
      onmessage: (message: LiveServerMessage) => {
        const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          if (config.onAudioOutput) config.onAudioOutput(base64Audio);
          playAudio(base64Audio);
        }
        if (message.serverContent?.interrupted) {
          clearPlaybackQueue();
        }
      },
      onerror: (err: any) => {
        console.error("Live AI Error:", err);
        if (config.onError) config.onError(err);
      },
      onclose: () => {
        if (config.onDisconnect) config.onDisconnect();
        cleanupLogic();
      }
    }
  });

  currentSession = await currentSessionPromise;
  return currentSession;
};

// --- AUDIO RECORDING (INPUT) ---
const startAudioProcessing = async () => {
  if (!audioContext || !mediaStream) return;

  const script = `
    class PCMProcessor extends AudioWorkletProcessor {
      process(inputs, outputs, parameters) {
        const input = inputs[0];
        if (input && input.length > 0) {
          const channelData = input[0];
          // Convert Float32Array to PCM16
          const pcm16 = new Int16Array(channelData.length);
          for (let i = 0; i < channelData.length; i++) {
            let s = Math.max(-1, Math.min(1, channelData[i]));
            pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
          }
          this.port.postMessage(pcm16.buffer, [pcm16.buffer]);
        }
        return true;
      }
    }
    registerProcessor('pcm-processor', PCMProcessor);
  `;
  
  const blob = new Blob([script], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);
  
  await audioContext.audioWorklet.addModule(url);
  
  audioInputNode = audioContext.createMediaStreamSource(mediaStream);
  workletNode = new AudioWorkletNode(audioContext, 'pcm-processor');

  workletNode.port.onmessage = (event) => {
    // We get PCM16 ArrayBuffer
    const buffer = event.data;
    if (currentSessionPromise && isMicMuted === false) {
      // base64 encode
      const bytes = new Uint8Array(buffer);
      const binary = Array.from(bytes).map(byte => String.fromCharCode(byte)).join('');
      const base64Data = btoa(binary);
      currentSessionPromise.then((session: any) => {
         session.sendRealtimeInput({
             audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
         });
      });
    }
  };

  audioInputNode.connect(workletNode);
};

let isMicMuted = false;
export const setMicMuted = (muted: boolean) => {
  isMicMuted = muted;
};

// --- AUDIO PLAYBACK (OUTPUT) ---
let nextPlayTime = 0;
const playAudio = (base64Audio: string) => {
  if (!audioContext) return;
  
  const binary = atob(base64Audio);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  
  // Base64 is PCM16. Need to convert to Float32
  const pcm16 = new Int16Array(bytes.buffer);
  const audioBuffer = audioContext.createBuffer(1, pcm16.length, 24000); // Live output is 24kHz
  const channelData = audioBuffer.getChannelData(0);
  
  for (let i = 0; i < pcm16.length; i++) {
    channelData[i] = pcm16[i] / 32768.0; 
  }

  const source = audioContext.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioContext.destination);
  
  if (nextPlayTime < audioContext.currentTime) {
    nextPlayTime = audioContext.currentTime;
  }
  
  source.start(nextPlayTime);
  nextPlayTime += audioBuffer.duration;
};

const clearPlaybackQueue = () => {
  nextPlayTime = 0;
  // Note: hard to stop in-flight buffer nodes in WebAudio without tracking each source node.
};

// --- IMAGE SNAPSHOT ---
export const sendImageSnapshot = (base64DataUrl: string) => {
  if (!currentSessionPromise) return;
  // DataURL looks like "data:image/png;base64,iVBORw0..."
  const parts = base64DataUrl.split(',');
  if (parts.length < 2) return;
  const mimeTypeMatch = parts[0].match(/:(.*?);/);
  const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : 'image/jpeg';
  const base64Data = parts[1];

  currentSessionPromise.then((session: any) => {
    session.sendRealtimeInput({
      video: { data: base64Data, mimeType: mimeType }
    });
  });
};

const cleanupLogic = () => {
  if (workletNode) workletNode.disconnect();
  if (audioInputNode) audioInputNode.disconnect();
  if (mediaStream) mediaStream.getTracks().forEach(track => track.stop());
  if (audioContext) audioContext.close();
  
  workletNode = null;
  audioInputNode = null;
  mediaStream = null;
  audioContext = null;
  currentSessionPromise = null;
  currentSession = null;
};

export const disconnectLiveAI = async () => {
  if (currentSession) {
    try {
      // Close the websocket using the officially supported close mechanism
      if (typeof currentSession.close === 'function') {
        currentSession.close();
      }
    } catch(e) {}
  }
  cleanupLogic();
};
