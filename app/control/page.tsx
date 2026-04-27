"use client";

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { doc, getDoc, onSnapshot, setDoc, updateDoc, collection, query, orderBy, deleteDoc, getDocs } from 'firebase/firestore';
import { Session, SESSION_ID, Activity, QuizState, QUIZ_QUESTIONS, Question } from '@/lib/schema';
import { useSearchParams } from 'next/navigation';
import { RefreshCw, Play, SkipForward, Users, ArrowRight, EyeOff, Eye, Check } from 'lucide-react';

import { Suspense } from 'react';

function ControlScreenInner() {
  const [session, setSession] = useState<Session | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const searchParams = useSearchParams();
  const key = searchParams.get('key');
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initial fetch to authorize securely before listening
    const checkAuth = async () => {
       const snap = await getDoc(doc(db, 'sessions', SESSION_ID));
       if (snap.exists()) {
          const data = snap.data() as Session;
          if (data.controlKey === key) {
            setAuthorized(true);
          }
       }
       setLoading(false);
    };
    checkAuth();
  }, [key]);

  useEffect(() => {
    if (!authorized) return;
    
    const unsubs: (() => void)[] = [];
    
    unsubs.push(onSnapshot(doc(db, 'sessions', SESSION_ID), (docSnap) => {
      setSession({ id: docSnap.id, ...docSnap.data() } as Session);
    }));

    unsubs.push(onSnapshot(query(collection(db, `sessions/${SESSION_ID}/questions`), orderBy('submittedAt', 'desc')), (snap) => {
      const qs: Question[] = [];
      snap.forEach(d => qs.push({ id: d.id, ...d.data() } as Question));
      setQuestions(qs);
    }));
    
    return () => unsubs.forEach(f => f());
  }, [authorized]);

  // Actions
  const updateSession = async (updates: Partial<Session>) => {
    if (!session || !authorized) return;
    try {
      // Because we bypass strict auth rules here by sending controlKey in payload implicitly validating from client side.
      await updateDoc(doc(db, 'sessions', SESSION_ID), {
         ...updates,
         controlKey: session.controlKey // Pass control key to satisfy our weak rule. 
      });
    } catch (e) {
      console.error(e);
      alert("Error updating session");
    }
  };

  const setActivity = (a: Activity) => updateSession({ activeActivity: a });
  const setQuizState = (qs: QuizState) => updateSession({ activeActivity: 'quiz', quizState: qs });
  const nextQuestion = () => setQuizState('idle'); // Just idle state intermediate
  const runQuestion = (idx: number) => updateSession({ activeActivity: 'quiz', quizState: 'question', currentQuestionIndex: idx });
  
  const toggleQ = async (id: string, isHidden: boolean) => {
    await updateDoc(doc(db, `sessions/${SESSION_ID}/questions`, id), { isHidden: !isHidden });
  };
  const markAnsQ = async (id: string, isAnswered: boolean) => {
    await updateDoc(doc(db, `sessions/${SESSION_ID}/questions`, id), { isAnswered: !isAnswered });
  };

  const resetAll = async () => {
    if (!confirm("Are you sure? This deletes ALL data in the session.")) return;
    
    // Simplistic reset without deep cloud functions
    // We'd normally do this in a batch or cloud function. Setting subcollection docs is slow client side but works.
    const runDelete = async (colName: string) => {
      const q = query(collection(db, `sessions/${SESSION_ID}/${colName}`));
      const snaps = await getDocs(q);
      const px = snaps.docs.map(d => deleteDoc(d.ref));
      await Promise.all(px);
    };
    
    await runDelete('participants');
    await runDelete('quizAnswers');
    await runDelete('recordings');
    await runDelete('questions');
    
    await updateSession({
      activeActivity: 'lobby',
      quizState: 'idle',
      currentQuestionIndex: 0
    });
    
    alert("Reset complete");
  };

  if (loading) return <div>Loading...</div>;
  if (!authorized || !session) return <div className="p-8 text-2xl">Not authorized.</div>;

  return (
    <div className="min-h-screen bg-slate-100 p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        
        <header className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-slate-200">
           <div>
             <h1 className="text-2xl font-bold text-slate-800">Control Panel</h1>
             <p className="text-slate-500">Current Activity: <span className="font-bold uppercase tracking-wider text-blue-600">{session.activeActivity}</span></p>
           </div>
           <button onClick={resetAll} className="flex items-center space-x-2 text-red-600 hover:bg-red-50 px-4 py-2 rounded-lg font-medium">
              <RefreshCw className="w-5 h-5" />
              <span>Full Reset</span>
           </button>
        </header>

        <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
           <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 border-b pb-2">Global Routing</h2>
           <div className="grid grid-cols-5 gap-4">
              <button onClick={() => setActivity('lobby')} className={`py-4 rounded-xl font-medium ${session.activeActivity === 'lobby' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>Lobby</button>
              <button onClick={() => setActivity('quiz')} className={`py-4 rounded-xl font-medium ${session.activeActivity === 'quiz' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>Quiz</button>
              <button onClick={() => setActivity('voice')} className={`py-4 rounded-xl font-medium ${session.activeActivity === 'voice' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>Voice</button>
              <button onClick={() => setActivity('ask')} className={`py-4 rounded-xl font-medium ${session.activeActivity === 'ask' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>Q&A</button>
              <button onClick={() => setActivity('done')} className={`py-4 rounded-xl font-medium ${session.activeActivity === 'done' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>Done</button>
           </div>
        </section>

        {session.activeActivity === 'quiz' && (
          <section className="bg-amber-50 p-6 rounded-xl shadow-sm border border-amber-200">
             <h2 className="text-sm font-bold text-amber-600 uppercase tracking-widest mb-4 border-b border-amber-200 pb-2">Quiz Controls — Q{session.currentQuestionIndex + 1}</h2>
             
             <div className="flex gap-4">
               {session.quizState === 'idle' && (
                  <button onClick={() => runQuestion(session.currentQuestionIndex)} className="flex-1 py-4 bg-amber-500 text-white rounded-xl font-medium shadow-sm hover:bg-amber-600 flex items-center justify-center space-x-2">
                    <Play className="w-5 h-5"/> <span>Start Timer (20s)</span>
                  </button>
               )}
               {session.quizState === 'question' && (
                  <button onClick={() => setQuizState('results')} className="flex-1 py-4 bg-emerald-500 text-white rounded-xl font-medium shadow-sm hover:bg-emerald-600 flex items-center justify-center space-x-2">
                    <Check className="w-5 h-5"/> <span>Show Results</span>
                  </button>
               )}
               {session.quizState === 'results' && (
                  <>
                    <button onClick={() => setQuizState('leaderboard')} className="flex-1 py-4 bg-blue-500 text-white rounded-xl font-medium shadow-sm hover:bg-blue-600 flex items-center justify-center space-x-2">
                      <Users className="w-5 h-5"/> <span>Show Leaderboard</span>
                    </button>
                    {session.currentQuestionIndex < QUIZ_QUESTIONS.length - 1 && (
                      <button onClick={() => updateSession({ currentQuestionIndex: session.currentQuestionIndex + 1, quizState: 'idle' })} className="flex-1 py-4 bg-slate-800 text-white rounded-xl font-medium shadow-sm hover:bg-slate-900 flex items-center justify-center space-x-2">
                        <ArrowRight className="w-5 h-5"/> <span>Next Question</span>
                      </button>
                    )}
                  </>
               )}
               {session.quizState === 'leaderboard' && session.currentQuestionIndex < QUIZ_QUESTIONS.length - 1 && (
                 <button onClick={() => updateSession({ currentQuestionIndex: session.currentQuestionIndex + 1, quizState: 'idle' })} className="flex-1 py-4 bg-slate-800 text-white rounded-xl font-medium shadow-sm hover:bg-slate-900 flex items-center justify-center space-x-2">
                    <ArrowRight className="w-5 h-5"/> <span>Next Question</span>
                 </button>
               )}
             </div>
          </section>
        )}

        {session.activeActivity === 'ask' && (
          <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
             <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 border-b pb-2">Incoming Questions Moderation</h2>
             <div className="space-y-3">
                {questions.length === 0 && <p className="text-slate-400 p-4">No questions yet.</p>}
                {questions.map(q => (
                  <div key={q.id} className={`flex items-center justify-between p-4 rounded-lg border ${q.isHidden ? 'bg-slate-50 border-slate-200 opacity-50' : 'bg-white border-slate-300'}`}>
                     <div className="flex-1">
                        <p className="font-medium text-slate-800">{q.text}</p>
                        <p className="text-sm text-slate-500">{q.submittedBy} • {q.upvotes} upvotes • {q.privacyMode}</p>
                     </div>
                     <div className="flex space-x-2 pl-4">
                        <button onClick={() => toggleQ(q.id!, q.isHidden)} className="p-2 border border-slate-300 rounded hover:bg-slate-100" title={q.isHidden ? "Show" : "Hide"}>
                          {q.isHidden ? <Eye className="w-5 h-5 text-slate-500" /> : <EyeOff className="w-5 h-5 text-slate-500" />}
                        </button>
                        <button onClick={() => markAnsQ(q.id!, q.isAnswered)} className={`p-2 border rounded ${q.isAnswered ? 'bg-emerald-100 border-emerald-300 text-emerald-700' : 'border-slate-300 hover:bg-slate-100 text-slate-500'}`} title="Mark Answered">
                          <Check className="w-5 h-5" />
                        </button>
                     </div>
                  </div>
                ))}
             </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default function ControlScreen() {
  return (
    <Suspense fallback={<div className="p-8">Loading control panel...</div>}>
      <ControlScreenInner />
    </Suspense>
  );
}
