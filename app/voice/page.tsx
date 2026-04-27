"use client";

import { useSession } from '@/lib/SessionContext';
import { db, storage } from '@/lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';
import { useState, useRef, useEffect } from 'react';
import { SESSION_ID, Recording } from '@/lib/schema';
import { motion } from 'motion/react';
import { Mic, Square, Check, Loader2, Play } from 'lucide-react';

export default function VoiceScreen() {
  const { session, user } = useSession();
  const [isRecording, setIsRecording] = useState(false);
  const [hasRecorded, setHasRecorded] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioBlobRef = useRef<Blob | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  
  // Very simplified visualizer trick since Web Audio API can be picky in iframes.
  // We'll generate random-ish peaks based on recording duration, just enough for visual feedback on presenter screen.
  
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      
      recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        audioBlobRef.current = audioBlob;
        setAudioUrl(URL.createObjectURL(audioBlob));
        setHasRecorded(true);
      };
      
      recorder.start();
      setIsRecording(true);
      setDuration(0);
      
      timerRef.current = setInterval(() => {
        setDuration(d => {
          if (d >= 10) { // Auto cut off after 10 seconds to save storage
            stopRecording();
            return d;
          }
          return d + 1;
        });
      }, 1000);
      
    } catch (err) {
      console.error("Mic error:", err);
      alert("Please allow microphone access to participate in this experiment.");
    }
  };
  
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };
  
  const playAudio = () => {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.play();
    }
  };
  
  const handleSubmit = async () => {
    if (!audioBlobRef.current || !user || submitting) return;
    setSubmitting(true);
    
    try {
      const path = `sessions/${SESSION_ID}/recordings/${user.uid}.webm`;
      const storageRef = ref(storage, path);
      
      // Upload
      await uploadBytes(storageRef, audioBlobRef.current);
      
      // Generate synthetic peaks for UI display (in production we'd do real FFT)
      const peaks = Array.from({length: 40}, () => Math.random() * 0.8 + 0.1);
      
      const rec: Recording = {
        participantId: user.uid,
        storagePath: path,
        durationMs: duration * 1000,
        waveformPeaks: peaks,
        submittedAt: Date.now()
      };
      
      await setDoc(doc(db, `sessions/${SESSION_ID}/recordings`, user.uid), rec);
      setSubmitted(true);
      
    } catch (e) {
      console.error("Upload error:", e);
    } finally {
      setSubmitting(false);
    }
  };
  
  if (!session) return null;

  if (submitted) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-4">
           <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6 text-emerald-600">
             <Check className="w-8 h-8" />
           </div>
           <h2 className="text-2xl font-semibold text-slate-900">You&apos;re now part of the dataset.</h2>
           <p className="text-slate-500 max-w-sm mx-auto">Look up at the screen to see thousands of variations of the same sentence.</p>
        </motion.div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-6 pt-16 bg-slate-50">
      <div className="w-full max-w-md space-y-8 text-center">
        
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mb-2">You are the AI training workforce. For 60 seconds.</h1>
          <p className="text-slate-500 text-sm mb-6">Read the sentence below exactly as written:</p>
        </div>
        
        <div className="bg-white border-2 border-slate-200 rounded-2xl p-6 shadow-sm mb-12">
           <p className="text-xl font-medium text-slate-800 leading-snug">&quot;{session.voicePhrase}&quot;</p>
        </div>

        {!hasRecorded ? (
          <div className="space-y-6">
            <button
               onPointerDown={startRecording}
               onPointerUp={stopRecording}
               onPointerLeave={stopRecording}
               disabled={isRecording && duration > 15}
               className={`relative flex items-center justify-center w-28 h-28 mx-auto rounded-full transition-all active:scale-95 touch-none
                 ${isRecording ? 'bg-red-500 scale-110 shadow-lg shadow-red-200' : 'bg-blue-500 hover:bg-blue-600 shadow-md'}`}
            >
               {isRecording ? <Square className="w-10 h-10 text-white" /> : <Mic className="w-10 h-10 text-white" />}
               
               {isRecording && (
                 <span className="absolute -bottom-8 text-sm font-semibold text-red-500 tabular-nums">00:{(duration).toString().padStart(2, '0')}</span>
               )}
            </button>
            <p className="text-slate-400 text-sm mt-4 uppercase tracking-widest font-semibold">{isRecording ? 'Recording...' : 'Hold to record'}</p>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="flex bg-white rounded-full border border-slate-200 p-2 items-center shadow-sm w-3/4 mx-auto">
              <button onClick={playAudio} className="w-10 h-10 flex items-center justify-center bg-blue-50 rounded-full text-blue-600">
                 <Play className="w-5 h-5 ml-1" />
              </button>
              <div className="flex-1 px-4 flex items-center space-x-1">
                 {/* Fake waveform line for visual aesthetics */}
                 {Array.from({length: 20}).map((_, i) => (
                   // eslint-disable-next-line react-hooks/purity
                   <div key={i} className="flex-1 bg-slate-300 rounded-full" style={{ height: `${20 + Math.random() * 60}%`, overflow: 'hidden' }} />
                 ))}
              </div>
              <span className="text-xs font-semibold text-slate-400 pr-3">{duration}s</span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setHasRecorded(false)}
                disabled={submitting}
                className="py-3 px-4 border border-slate-300 rounded-xl text-slate-600 font-medium active:bg-slate-100"
              >
                Re-record
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="py-3 px-4 bg-blue-500 text-white rounded-xl font-medium active:bg-blue-600 flex items-center justify-center shadow-sm"
              >
                {submitting ? <Loader2 className="animate-spin w-5 h-5" /> : "Submit"}
              </button>
            </div>
          </motion.div>
        )}
        
      </div>
    </main>
  );
}
