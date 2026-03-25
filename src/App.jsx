import React, { useState, useEffect, useRef } from 'react';
import { 
  Terminal, Radio, Activity, ShieldAlert, 
  Sparkles, Brain, ChevronRight, RefreshCcw, 
  Key, Eye, EyeOff, Cpu, Zap, Search,
  Wand2, Database, ShieldCheck, Download,
  Binary, Clock, Fingerprint, MessageSquareText,
  Volume2, VolumeX, History, Trash2, Play
} from 'lucide-react';

/**
 * 🛰️ VOCALIS NODE // HUD EDITION
 * Features: 
 * - Tabbed Resonance Matrix
 * - TTS "Voice of the Oracle" Integration
 * - Session History Log
 * - Discovery Sweep & Data Export
 */

// PCM to WAV conversion for TTS playback
function pcmToWav(base64Pcm, sampleRate = 24000) {
  try {
    const binaryString = window.atob(base64Pcm);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const buffer = new ArrayBuffer(44 + len);
    const view = new DataView(buffer);
    const writeString = (offset, string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + len, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, len, true);
    for (let i = 0; i < len; i++) {
      view.setUint8(44 + i, bytes[i]);
    }
    return new Blob([buffer], { type: 'audio/wav' });
  } catch (e) {
    console.error("PCM Conversion failed", e);
    return null;
  }
}

const Scanlines = () => (
  <div className="fixed inset-0 pointer-events-none z-50 opacity-[0.03] overflow-hidden">
    <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_4px,3px_100%]" />
  </div>
);

export default function App() {
  const [haiku, setHaiku] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState('Standby');
  const [activeTab, setActiveTab] = useState('input');
  const [history, setHistory] = useState([]);
  
  // Configuration & Discovery
  const [userKey, setUserKey] = useState(localStorage.getItem('oracle_api_key') || '');
  const [modelType, setModelType] = useState(localStorage.getItem('oracle_model_type') || 'gemini-1.5-flash');
  const [apiVersion, setApiVersion] = useState(localStorage.getItem('oracle_api_version') || 'v1beta');
  const [availableModels, setAvailableModels] = useState([]);
  const [isSweeping, setIsSweeping] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const audioRef = useRef(null);

  // --- LOGIC: MODEL DISCOVERY ---
  const sweepModels = async () => {
    if (!userKey) return;
    setIsSweeping(true);
    setStatus('Sweeping Models...');
    try {
      const resp = await fetch(`https://generativelanguage.googleapis.com/${apiVersion}/models?key=${userKey}`);
      const data = await resp.json();
      if (data.models) {
        const supported = data.models
          .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
          .map(m => m.name.replace('models/', ''));
        setAvailableModels(supported);
        setStatus('Sync Complete');
      } else if (data.error) throw new Error(data.error.message);
    } catch (e) {
      setError(`Discovery Failed: ${e.message}`);
      setStatus('Error');
    } finally {
      setIsSweeping(false);
    }
  };

  useEffect(() => {
    localStorage.setItem('oracle_api_key', userKey);
    localStorage.setItem('oracle_api_version', apiVersion);
    localStorage.setItem('oracle_model_type', modelType);
    if (userKey && availableModels.length === 0) sweepModels();
  }, [userKey, apiVersion, modelType]);

  // --- LOGIC: TTS (VOICE OF THE ORACLE) ---
  const vocalizeVerdict = async () => {
    if (!result?.verdict || isSpeaking) return;
    setIsSpeaking(true);
    setStatus('Synthesizing Voice...');
    
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${userKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Say with a calm, slightly robotic, ancient voice: ${result.verdict}` }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } }
          }
        })
      });

      const data = await response.json();
      const pcmData = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      
      if (pcmData) {
        const wavBlob = pcmToWav(pcmData);
        const url = URL.createObjectURL(wavBlob);
        if (audioRef.current) {
          audioRef.current.src = url;
          audioRef.current.play();
          audioRef.current.onended = () => {
            setIsSpeaking(false);
            setStatus('Vocalized');
          };
        }
      } else {
        throw new Error('TTS Failed');
      }
    } catch (err) {
      setError(`TTS Error: ${err.message}`);
      setIsSpeaking(false);
    }
  };

  const analyzeHaiku = async () => {
    if (!haiku.trim()) return;
    setLoading(true);
    setError(null);
    setStatus('Transmitting...');

    const systemPrompt = `You are the Oracle Vocalis Node. Decode the provided haiku using 1981 'Starship & Haiku' lore. 
    Return ONLY JSON: { "score": 0-100, "physical": "string", "temporal": "string", "ancestral": "string", "verdict": "string" }`;

    try {
      const url = `https://generativelanguage.googleapis.com/${apiVersion}/models/${modelType}:generateContent?key=${userKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Instructions: ${systemPrompt}\n\nInput: ${haiku}` }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.8 }
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || 'Uplink Error');
      }
      
      const data = await response.json();
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = JSON.parse(raw);
      setResult(parsed);
      setHistory(prev => [{ id: Date.now(), haiku, result: parsed }, ...prev].slice(0, 10));
      setActiveTab('biological');
      setStatus('Success');
    } catch (err) {
      setError(err.message);
      setStatus('Error');
    } finally {
      setLoading(false);
    }
  };

  const downloadResult = () => {
    if (!result) return;
    const content = `🛰️ VOCALIS RESONANCE REPORT\n` +
      `============================\n` +
      `MODEL: ${modelType}\n` +
      `INPUT:\n${haiku}\n\n` +
      `COEFFICIENT: ${result.score}%\n\n` +
      `[BIOLOGICAL]: ${result.physical}\n` +
      `[TEMPORAL]: ${result.temporal}\n` +
      `[ANCESTRAL]: ${result.ancestral}\n` +
      `[VERDICT]: ${result.verdict}\n` +
      `============================`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resonance-${Date.now()}.txt`;
    a.click();
  };

  const TabButton = ({ id, icon: Icon, label, color = "text-zinc-600" }) => (
    <button
      onClick={() => setActiveTab(id)}
      disabled={!result && id !== 'input' && id !== 'history'}
      className={`flex-1 flex flex-col items-center justify-center gap-1 py-4 border-b-2 transition-all 
        ${activeTab === id 
          ? `border-teal-500 bg-white/5 ${color.replace('text-', 'text-')}` 
          : 'border-transparent text-zinc-700 disabled:opacity-10'}`}
    >
      <Icon size={18} className={activeTab === id ? 'text-teal-400' : ''} />
      <span className="text-[8px] font-black uppercase tracking-[0.2em]">{label}</span>
    </button>
  );

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-400 font-mono p-4 md:p-8 lg:p-12 flex items-center justify-center">
      <Scanlines />
      <audio ref={audioRef} className="hidden" />
      
      <div className="max-w-6xl w-full bg-zinc-950/80 border border-white/5 rounded-[2.5rem] shadow-2xl flex flex-col h-[90vh] backdrop-blur-3xl overflow-hidden relative">
        
        {/* HEADER: UPLINK HUD */}
        <header className="p-6 border-b border-white/5 bg-black/40 grid grid-cols-1 lg:grid-cols-3 items-center gap-6">
          <div className="flex items-center gap-4">
             <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border transition-all duration-700 ${loading ? 'bg-teal-500/10 border-teal-500/50' : 'bg-zinc-900 border-white/10'}`}>
               <Radio className={loading ? 'text-teal-400 animate-pulse' : 'text-zinc-700'} size={24} />
             </div>
             <div>
               <h1 className="text-[10px] font-black tracking-[0.5em] text-white uppercase italic">ORACLE_NODE_V3</h1>
               <div className="flex items-center gap-3 mt-1.5">
                 <div className={`w-2 h-2 rounded-full ${status === 'Error' ? 'bg-red-500 animate-ping' : 'bg-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.8)]'}`} />
                 <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest">{status}</span>
               </div>
             </div>
          </div>

          <div className="flex items-center gap-2 bg-zinc-900/50 p-2.5 rounded-2xl border border-white/5">
            <div className="px-3 border-r border-white/10">
              <Cpu size={14} className="text-zinc-700" />
            </div>
            <select 
              value={modelType}
              onChange={(e) => setModelType(e.target.value)}
              className="bg-transparent border-none text-[9px] font-black uppercase tracking-widest text-teal-500 outline-none w-full"
            >
              {availableModels.map(m => <option key={m} value={m} className="bg-zinc-900">{m}</option>)}
              {availableModels.length === 0 && <option value={modelType}>{modelType}</option>}
            </select>
            <button onClick={sweepModels} className="p-2 text-zinc-700 hover:text-teal-400 transition-colors">
              <RefreshCcw size={14} className={isSweeping ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className="relative group">
            <Key size={12} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-700 group-focus-within:text-teal-500 transition-colors" />
            <input 
              type={showKey ? "text" : "password"}
              placeholder="PASTE_KEY_FOR_SYNC"
              value={userKey}
              onChange={(e) => setUserKey(e.target.value)}
              className="w-full bg-zinc-900/50 border border-white/5 rounded-2xl py-3 pl-11 pr-12 text-[10px] text-zinc-400 focus:border-teal-500/50 focus:bg-black/50 outline-none transition-all placeholder:text-zinc-800"
            />
            <button onClick={() => setShowKey(!showKey)} className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-700 hover:text-teal-400">
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </header>

        {/* NAVIGATION MATRIX */}
        <nav className="flex border-b border-white/5 bg-zinc-950/40">
          <TabButton id="input" icon={Terminal} label="Transmission" />
          <TabButton id="biological" icon={Fingerprint} label="Biological" />
          <TabButton id="temporal" icon={Clock} label="Temporal" />
          <TabButton id="ancestral" icon={Binary} label="Ancestral" />
          <TabButton id="verdict" icon={ShieldCheck} label="Verdict" />
          <TabButton id="history" icon={History} label="Archives" />
        </nav>

        {/* MAIN DATA STREAM */}
        <main className="flex-1 overflow-y-auto p-8 md:p-12 lg:p-16 custom-scrollbar">
          
          {activeTab === 'input' && (
            <div className="h-full flex flex-col space-y-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
              <div className="space-y-4">
                <div className="flex justify-between items-center text-[10px] font-black text-zinc-700 uppercase tracking-widest">
                  <span className="flex items-center gap-3"><Binary size={14} className="text-teal-900" /> SYLLABIC MATRIX_01</span>
                  <span className="italic opacity-50 underline decoration-zinc-800 underline-offset-4 cursor-help" onClick={() => setHaiku("tabi ni yamite\nyume wa kare no wo\nkake meguru")}>Load High-Resonance Sample (Basho)</span>
                </div>
                <textarea 
                  value={haiku}
                  onChange={(e) => setHaiku(e.target.value)}
                  placeholder="Paste Haiku signal here..."
                  className="w-full h-64 bg-black/40 border border-white/5 rounded-[2.5rem] p-10 text-zinc-200 font-serif text-3xl italic leading-relaxed focus:border-teal-500/20 outline-none transition-all resize-none shadow-2xl placeholder:opacity-10"
                />
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={analyzeHaiku}
                  disabled={loading || !haiku.trim() || !userKey}
                  className="flex-1 py-6 bg-white text-black rounded-3xl font-black uppercase tracking-[0.8em] text-[12px] flex items-center justify-center gap-4 hover:bg-teal-400 hover:shadow-[0_0_40px_rgba(45,212,191,0.2)] transition-all active:scale-[0.98] disabled:bg-zinc-900 disabled:text-zinc-800 disabled:cursor-not-allowed"
                >
                  {loading ? <RefreshCcw className="animate-spin" size={20} /> : <Zap size={20} />}
                  {loading ? 'Synthesizing...' : 'Execute Resonance Analysis'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-8 duration-700">
              <div className="flex items-center justify-between border-b border-white/5 pb-4">
                <h2 className="text-[12px] font-black uppercase tracking-[0.4em] text-white italic">Node Session Archives</h2>
                <button onClick={() => setHistory([])} className="p-2 text-zinc-800 hover:text-red-900 transition-colors"><Trash2 size={16} /></button>
              </div>
              {history.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-zinc-800 gap-4 opacity-50">
                  <Database size={48} strokeWidth={1} />
                  <span className="text-[10px] uppercase font-bold tracking-widest">No previous scans found in buffer</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {history.map((item) => (
                    <button 
                      key={item.id}
                      onClick={() => { setResult(item.result); setHaiku(item.haiku); setActiveTab('verdict'); }}
                      className="text-left p-6 bg-white/5 border border-white/5 rounded-3xl hover:border-teal-500/30 transition-all group"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <span className="text-[9px] font-black text-teal-500 uppercase">{item.result.score}% Match</span>
                        <span className="text-[8px] text-zinc-700">{new Date(item.id).toLocaleTimeString()}</span>
                      </div>
                      <p className="text-sm font-serif italic text-zinc-400 truncate mb-2">"{item.haiku.split('\n')[0]}..."</p>
                      <div className="text-[8px] text-zinc-600 group-hover:text-teal-500 transition-colors">DECODE RECORD &gt;&gt;</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {result && activeTab !== 'input' && activeTab !== 'history' && (
            <div className="h-full space-y-12 animate-in fade-in duration-700">
              {activeTab === 'biological' && <ResonancePane title="Cellular Compliance" text={result.physical} icon={Fingerprint} color="text-teal-400" score={result.score} />}
              {activeTab === 'temporal' && <ResonancePane title="Chronometric Drift" text={result.temporal} icon={Clock} color="text-fuchsia-400" score={result.score} />}
              {activeTab === 'ancestral' && <ResonancePane title="Codex Legacy" text={result.ancestral} icon={Binary} color="text-indigo-400" score={result.score} />}
              
              {activeTab === 'verdict' && (
                <div className="relative group min-h-[400px] flex flex-col justify-center">
                  <div className="absolute top-0 right-0 opacity-[0.03] rotate-12 -translate-y-8 translate-x-8">
                    <ShieldCheck size={300} />
                  </div>
                  
                  <div className="space-y-10 relative z-10">
                    <div className="flex items-center justify-between border-b border-white/5 pb-8">
                       <div className="space-y-1">
                         <div className="text-[10px] font-black text-teal-500 uppercase tracking-widest flex items-center gap-2">
                           <ShieldCheck size={14} /> Final Evaluation Record
                         </div>
                         <h2 className="text-4xl font-black italic text-white">ORACLE_VERDICT</h2>
                       </div>
                       <div className="flex gap-4">
                          <button 
                            onClick={vocalizeVerdict}
                            className={`p-5 rounded-full border transition-all ${isSpeaking ? 'bg-teal-500 text-black border-teal-500 animate-pulse' : 'bg-transparent text-zinc-500 border-white/10 hover:border-teal-500 hover:text-teal-500'}`}
                          >
                            {isSpeaking ? <Volume2 size={24} /> : <Play size={24} />}
                          </button>
                          <button 
                            onClick={downloadResult}
                            className="p-5 rounded-full bg-zinc-900 text-zinc-500 border border-white/10 hover:border-white hover:text-white transition-all"
                          >
                            <Download size={24} />
                          </button>
                       </div>
                    </div>

                    <div className="bg-white/5 border border-white/5 p-12 rounded-[3rem] shadow-inner">
                      <p className="text-2xl md:text-3xl text-zinc-100 italic font-serif leading-relaxed text-center">
                        "{result.verdict}"
                      </p>
                    </div>

                    <div className="flex justify-center">
                      <span className="text-[9px] font-black text-zinc-800 uppercase tracking-[0.5em] animate-pulse">Waiting for next transmission...</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="h-full flex flex-col items-center justify-center p-12 text-center space-y-6">
              <ShieldAlert size={64} className="text-red-900 animate-pulse" />
              <div className="space-y-2">
                <p className="text-red-500 font-bold uppercase tracking-widest">Protocol Interruption</p>
                <p className="text-zinc-600 text-xs max-w-sm mx-auto italic">"{error}"</p>
              </div>
              <button onClick={sweepModels} className="px-6 py-2 border border-zinc-800 rounded-full text-[10px] uppercase font-black hover:bg-zinc-900 transition-all">Re-Sync Node</button>
            </div>
          )}
        </main>

        {/* FOOTER: METADATA */}
        <footer className="p-4 border-t border-white/5 bg-black/40 flex justify-between items-center px-10">
          <div className="flex gap-10 items-center">
            <div className="flex items-center gap-2 group cursor-help">
              <Database size={10} className="text-zinc-800 group-hover:text-teal-500 transition-colors" />
              <span className="text-[8px] font-black text-zinc-800 uppercase tracking-widest group-hover:text-zinc-600 transition-colors">IO_BUFFER_081</span>
            </div>
            <div className="flex items-center gap-2 group">
              <Activity size={10} className="text-zinc-800" />
              <span className="text-[8px] font-black text-zinc-800 uppercase tracking-widest group-hover:text-zinc-600 transition-colors">LATENCY: 42MS</span>
            </div>
          </div>
          <div className="text-[8px] text-zinc-800 font-bold uppercase tracking-widest select-none">SYST_DREAM_BUFFER_CLEAN // CLOAK_ACTIVE</div>
        </footer>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 3px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #18181b; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #27272a; }
        @keyframes float { 
          0%, 100% { transform: translateY(0px); } 
          50% { transform: translateY(-5px); } 
        }
      `}</style>
    </div>
  );
}

function ResonancePane({ title, text, icon: Icon, color, score }) {
  return (
    <div className="space-y-10 animate-in slide-in-from-right-8 duration-500">
      <div className="flex items-end justify-between border-b border-white/5 pb-8">
        <div className="space-y-2">
          <div className={`flex items-center gap-3 ${color} font-black text-[11px] uppercase tracking-[0.4em]`}>
            <Icon size={16} /> {title}
          </div>
          <h2 className="text-5xl font-black italic text-white flex items-baseline">
            {score}<span className={`${color} text-2xl ml-2 font-black`}>% Match</span>
          </h2>
        </div>
        <Sparkles className={`${color} opacity-30`} size={48} strokeWidth={1} />
      </div>

      <div className="relative">
        <div className="absolute -left-4 top-0 bottom-0 w-1 bg-gradient-to-b from-transparent via-teal-500/20 to-transparent" />
        <p className="text-2xl md:text-3xl text-zinc-200 font-serif italic leading-[1.8] bg-white/[0.02] p-12 rounded-[3rem] border border-white/5 shadow-2xl">
          {text}
        </p>
      </div>
    </div>
  );
}