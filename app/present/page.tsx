"use client";

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { doc, onSnapshot, collection, query, orderBy, where, limit } from 'firebase/firestore';
import { Session, SESSION_ID, Participant, QuizAnswer, QUIZ_QUESTIONS, Question, Recording } from '@/lib/schema';
import { motion, AnimatePresence } from 'motion/react';
import Image from 'next/image';

export default function PresenterScreen() {
  const [session, setSession] = useState<Session | null>(null);
  const [participantsCount, setParticipantsCount] = useState(0);
  const [recentJoiners, setRecentJoiners] = useState<Participant[]>([]);
  const [leaderboard, setLeaderboard] = useState<Participant[]>([]);
  const [audienceStats, setAudienceStats] = useState<number[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [recordingsCount, setRecordingsCount] = useState(0);
  const [joinUrl, setJoinUrl] = useState('');

  useEffect(() => {
    setJoinUrl(window.location.origin);
  }, []);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    
    const unsubs: (() => void)[] = [];
    
    // Listen Session
    unsubs.push(onSnapshot(doc(db, 'sessions', SESSION_ID), (doc) => {
      setSession({ id: doc.id, ...doc.data() } as Session);
    }));

    // Listen Participants (for Lobby & Leaderboard)
    unsubs.push(onSnapshot(query(collection(db, `sessions/${SESSION_ID}/participants`), orderBy('joinedAt', 'desc')), (snap) => {
      setParticipantsCount(snap.size);
      
      const pts: Participant[] = [];
      snap.forEach(d => pts.push({ id: d.id, ...d.data() } as Participant));
      
      setRecentJoiners(pts.slice(0, 48));
      
      // Compute leaderboard
      const sorted = [...pts].sort((a, b) => b.score - a.score);
      setLeaderboard(sorted.slice(0, 10));
    }));

    // Listen Questions
    unsubs.push(onSnapshot(query(collection(db, `sessions/${SESSION_ID}/questions`), where('isHidden', '==', false)), (snap) => {
      const qs: Question[] = [];
      snap.forEach(d => qs.push({ id: d.id, ...d.data() } as Question));
      qs.sort((a, b) => {
        if (a.upvotes !== b.upvotes) return b.upvotes - a.upvotes;
        return b.submittedAt - a.submittedAt;
      });
      setQuestions(qs.slice(0, 8)); // Show top 8 on screen
    }));
    
    // Listen Recordings Count
    unsubs.push(onSnapshot(collection(db, `sessions/${SESSION_ID}/recordings`), (snap) => {
      setRecordingsCount(snap.size);
    }));

    return () => {
      document.body.style.overflow = 'auto';
      unsubs.forEach(fn => fn());
    };
  }, []);

  // Effect to compute quiz stats when in results state
  useEffect(() => {
    if (session?.quizState !== 'results') {
       setAudienceStats([]);
       return;
    }
    const unsub = onSnapshot(query(collection(db, `sessions/${SESSION_ID}/quizAnswers`), where('questionIndex', '==', session.currentQuestionIndex)), (snap) => {
       const counts = [0, 0, 0, 0];
       snap.forEach(d => {
         const a = d.data() as QuizAnswer;
         if (a.answerIndex >= 0 && a.answerIndex < 4) counts[a.answerIndex]++;
       });
       setAudienceStats(counts);
    });
    return () => unsub();
  }, [session?.quizState, session?.currentQuestionIndex]);


  if (!session) return (
    <div className="flex h-screen items-center justify-center bg-white text-slate-800 text-3xl font-light tracking-tight">
      Waiting for session to initialize...
    </div>
  );

  const renderLobby = () => (
    <div className="flex w-full h-full p-24 bg-white">
      <div className="w-1/2 flex flex-col justify-center pr-16 bg-white border-r-2 border-slate-100">
        <h1 className="text-7xl font-semibold tracking-tight text-slate-900 mb-8 leading-tight">Welcome to Founders Fusion</h1>
        <p className="text-3xl text-slate-500 mb-16">Scan to join the live session.</p>
        <div className="w-80 h-80 bg-slate-100 rounded-3xl flex items-center justify-center p-8 border-4 border-slate-200">
          {/* Quick placeholder for QR using external service, or just text */}
          {/* In production you'd use a real QR generator */}
          {joinUrl && (
            <img src={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(joinUrl)}`} alt="QR" className="w-full h-full mix-blend-multiply" />
          )}
        </div>
      </div>
      <div className="w-1/2 pl-24 flex flex-col pt-12">
        <div className="mb-12 inline-block">
           <div className="bg-blue-50 text-blue-600 px-8 py-4 rounded-full text-4xl font-bold tracking-tight inline-flex items-center shadow-sm">
             {participantsCount} in the room
           </div>
        </div>
        <div className="flex flex-wrap gap-4 content-start flex-1 overflow-hidden">
          <AnimatePresence>
            {recentJoiners.map(p => (
              <motion.div
                key={p.id}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-16 h-16 rounded-full flex items-center justify-center text-white font-bold text-2xl shadow-sm border-2 border-white"
                style={{ backgroundColor: p.avatarColor }}
              >
                {p.displayName.charAt(0).toUpperCase()}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );

  const renderQuizQuestion = () => {
    const q = QUIZ_QUESTIONS[session.currentQuestionIndex];
    return (
      <div className="flex flex-col items-center justify-center w-full h-full p-24 bg-slate-50">
        <span className="text-2xl font-bold text-slate-400 uppercase tracking-widest mb-12">Question {session.currentQuestionIndex + 1}</span>
        <h2 className="text-6xl font-semibold text-slate-900 text-center max-w-5xl leading-tight mb-24">{q.text}</h2>
        <div className="grid grid-cols-2 gap-8 w-full max-w-6xl">
          {q.options.map((opt, i) => (
            <div key={i} className="bg-white border-4 border-slate-200 rounded-3xl p-10 text-center text-4xl font-medium text-slate-700 shadow-sm">
              {opt}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderQuizResults = () => {
    const q = QUIZ_QUESTIONS[session.currentQuestionIndex];
    const total = audienceStats.reduce((a, b) => a + b, 0);
    return (
      <div className="flex flex-col items-center justify-center w-full h-full p-24 bg-slate-50">
        <h2 className="text-5xl font-semibold text-slate-900 text-center max-w-5xl leading-tight mb-16">{q.text}</h2>
        <div className="w-full max-w-6xl space-y-6">
          {q.options.map((opt, i) => {
            const isCorrect = i === q.correctIndex;
            const pct = total > 0 && audienceStats[i] ? Math.round((audienceStats[i]/total)*100) : 0;
            return (
              <div key={i} className={`relative overflow-hidden rounded-3xl border-4 ${isCorrect ? 'bg-emerald-50 border-emerald-500' : 'bg-white border-slate-200'} p-8 flex items-center justify-between`}>
                <div 
                   className={`absolute left-0 top-0 bottom-0 opacity-20 ${isCorrect ? 'bg-emerald-500' : 'bg-slate-300'}`} 
                   style={{ width: `${pct}%`, transition: 'width 1s ease-out' }} 
                />
                <span className={`relative z-10 text-3xl font-medium ${isCorrect ? 'text-emerald-900' : 'text-slate-600'}`}>{opt}</span>
                <span className={`relative z-10 text-4xl font-bold ${isCorrect ? 'text-emerald-700' : 'text-slate-400'}`}>{pct}%</span>
              </div>
            );
          })}
        </div>
        <div className="mt-12 bg-white px-8 py-6 rounded-2xl max-w-4xl border border-slate-200">
           <p className="text-2xl text-slate-600 leading-relaxed"><span className="font-bold text-slate-800">Fact:</span> {q.explanation}</p>
        </div>
      </div>
    );
  };

  const renderQuizLeaderboard = () => (
    <div className="flex flex-col items-center justify-center w-full h-full p-24 bg-slate-50">
      <h2 className="text-7xl font-bold text-slate-900 mb-16 tracking-tight">Leaderboard</h2>
      <div className="w-full max-w-5xl bg-white rounded-3xl border-4 border-slate-100 shadow-xl overflow-hidden shadow-blue-500/5">
        {leaderboard.map((p, i) => (
          <div key={p.id} className="flex items-center px-12 py-6 border-b last:border-0 border-slate-100">
            <div className="w-16 text-4xl font-bold text-slate-300 mr-8 text-right">{i+1}</div>
            <div className="w-16 h-16 rounded-full flex items-center justify-center text-white font-bold text-2xl mr-8 shadow-sm" style={{ backgroundColor: p.avatarColor }}>
              {p.displayName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 text-5xl font-semibold text-slate-800">{p.displayName}</div>
            <div className="text-5xl font-bold text-blue-500">{p.score}</div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderVoice = () => {
    // Generate a visual grid representing captured voices
    const placeholders = Array.from({length: 48}, (_, i) => i);
    // Fill up to recordingsCount
    return (
      <div className="flex flex-col items-center justify-center w-full h-full px-24 py-16 bg-white">
        <h2 className="text-5xl font-semibold text-slate-800 mb-4 max-w-6xl text-center leading-snug tracking-tight">
          &quot;{session.voicePhrase}&quot;
        </h2>
        
        <div className="flex items-center space-x-6 pt-8 mb-16">
          <div className="flex space-x-2">
            <span className="relative flex h-6 w-6">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-6 w-6 bg-red-500"></span>
            </span>
          </div>
          <p className="text-4xl font-bold text-red-500">{recordingsCount} Voices Captured</p>
        </div>

        <div className="w-full max-w-7xl flex-1 mt-8 grid grid-cols-8 gap-4 content-start">
           {placeholders.map((idx) => {
             const active = idx < recordingsCount;
             return (
                <div key={idx} className={`h-20 rounded-xl flex items-center justify-center px-2 transition-all duration-1000 ${active ? 'bg-blue-50 border border-blue-200' : 'bg-slate-50 opacity-30 border border-slate-100'}`}>
                  {active && (
                    <div className="flex items-center space-x-[2px] w-full mx-1">
                      {Array.from({length: 12}).map((_, i) => (
                        <div key={i} className="flex-1 bg-blue-400 rounded-full animate-pulse" style={{ height: `${20 + Math.random() * 80}%`, animationDuration: `${0.5 + Math.random()}s` }} />
                      ))}
                    </div>
                  )}
                </div>
             );
           })}
        </div>
      </div>
    );
  };

  const renderAsk = () => (
    <div className="flex flex-col items-center w-full h-full p-24 bg-slate-50">
      <div className="w-full flex justify-between items-end mb-16">
        <h2 className="text-7xl font-bold text-slate-900 tracking-tight">Q&A</h2>
        <div className="text-3xl text-blue-500 font-medium bg-blue-50 px-8 py-4 rounded-3xl">Ask from your phone</div>
      </div>
      
      <div className="w-full grid grid-cols-2 gap-8 content-start flex-1">
        <AnimatePresence>
          {questions.map((q) => (
            <motion.div 
              key={q.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-10 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between"
            >
              <p className="text-4xl text-slate-800 leading-snug font-medium mb-12">{q.text}</p>
              
              <div className="flex justify-between items-center bg-slate-50 p-6 rounded-2xl">
                 <div className="flex items-center space-x-6">
                    <span className="text-3xl font-semibold text-slate-600">— {q.submittedBy}</span>
                    {q.privacyMode === 'named_with_followup' && (
                      <span className="bg-amber-100 text-amber-700 font-bold px-4 py-2 rounded-full text-xl flex items-center tracking-tight">🎤 Willing to speak</span>
                    )}
                 </div>
                 <div className="flex items-center space-x-3 text-slate-400">
                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" /></svg>
                    <span className="text-3xl font-bold">{q.upvotes}</span>
                 </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );

  return (
    <div className="w-screen h-screen overflow-hidden text-slate-900 bg-white font-sans selection:bg-blue-100">
      <div className="absolute top-12 left-12 flex items-center space-x-4 z-50">
          {/* Logo */}
          <div className="w-12 h-12 rounded-full bg-blue-500 flex items-center justify-center shadow-sm">
            <div className="w-5 h-5 bg-white rounded-full opacity-80" />
          </div>
          <span className="text-3xl font-bold tracking-tight text-slate-800">spirelight</span>
      </div>
      
      {session.activeActivity === 'lobby' && renderLobby()}
      {session.activeActivity === 'quiz' && session.quizState === 'question' && renderQuizQuestion()}
      {session.activeActivity === 'quiz' && session.quizState === 'results' && renderQuizResults()}
      {session.activeActivity === 'quiz' && session.quizState === 'leaderboard' && renderQuizLeaderboard()}
      {session.activeActivity === 'voice' && renderVoice()}
      {session.activeActivity === 'ask' && renderAsk()}
      
      {/* Fallbacks */}
      {session.activeActivity === 'done' && (
        <div className="flex h-full items-center justify-center bg-white">
          <h1 className="text-8xl font-bold text-slate-900">Thank you.</h1>
        </div>
      )}
      {session.activeActivity === 'quiz' && session.quizState === 'idle' && (
        <div className="flex h-full items-center justify-center bg-white"><div className="w-24 h-24 border-8 border-t-blue-500 border-slate-200 rounded-full animate-spin"></div></div>
      )}
    </div>
  );
}
