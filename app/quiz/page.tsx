"use client";

import { useSession } from '@/lib/SessionContext';
import { db } from '@/lib/firebase';
import { doc, setDoc, onSnapshot, collection, query, where, getDocs } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { QUIZ_QUESTIONS, SESSION_ID, QuizAnswer, Participant } from '@/lib/schema';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Loader2 } from 'lucide-react';

export default function QuizScreen() {
  const { session, participant, user } = useSession();
  const [lockedAnswer, setLockedAnswer] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(20);
  const [audienceStats, setAudienceStats] = useState<number[]>([]);
  const [leaderboard, setLeaderboard] = useState<Participant[]>([]);
  const [myRank, setMyRank] = useState<number>(-1);

  const idx = session?.currentQuestionIndex || 0;
  const question = QUIZ_QUESTIONS[idx];
  const state = session?.quizState || 'idle';

  // Timer logic for "question" state
  useEffect(() => {
    if (state === 'question') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTimeLeft(20);
      const interval = setInterval(() => {
        setTimeLeft(t => Math.max(0, t - 1));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [state, idx]);

  // Reset local state when question changes
  useEffect(() => {
    if (state === 'question') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLockedAnswer(null);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAudienceStats([]);
    }
  }, [idx, state]);

  // Fetch results when state changes to results
  useEffect(() => {
    if (state === 'results') {
      const fetchStats = async () => {
        const q = query(
          collection(db, `sessions/${SESSION_ID}/quizAnswers`),
          where('questionIndex', '==', idx)
        );
        const snaps = await getDocs(q);
        const counts = [0, 0, 0, 0];
        snaps.forEach(doc => {
          const data = doc.data() as QuizAnswer;
          if (data.answerIndex >= 0 && data.answerIndex < 4) {
             counts[data.answerIndex]++;
          }
        });
        setAudienceStats(counts);
      };
      fetchStats();
    }
  }, [state, idx]);

  // Fetch leaderboard when state changes to leaderboard
  useEffect(() => {
    if (state === 'leaderboard') {
      const unsubs = onSnapshot(collection(db, `sessions/${SESSION_ID}/participants`), (snapshot) => {
        const pts: Participant[] = [];
        snapshot.forEach(doc => pts.push(doc.data() as Participant));
        pts.sort((a, b) => b.score - a.score);
        setLeaderboard(pts.slice(0, 10)); // Top 10
        const rank = pts.findIndex(p => p.id === user?.uid) + 1;
        setMyRank(rank);
      });
      return () => unsubs();
    }
  }, [state, user?.uid]);

  const handleAnswer = async (index: number) => {
    if (lockedAnswer !== null || state !== 'question' || timeLeft === 0 || !user || submitting) return;
    setSubmitting(true);
    
    // Score calculation
    const msTaken = (20 - timeLeft) * 1000;
    const isCorrect = index === question.correctIndex;
    const pointsEarned = isCorrect ? Math.min(1000, 500 + Math.floor((20000 - msTaken) / 40)) : 0;
    
    const ans: QuizAnswer = {
      participantId: user.uid,
      questionIndex: idx,
      answerIndex: index,
      isCorrect,
      // eslint-disable-next-line react-hooks/purity
      answeredAt: Date.now(),
      msTaken
    };

    try {
      await setDoc(doc(db, `sessions/${SESSION_ID}/quizAnswers`, `${user.uid}_${idx}`), ans);
      
      // Update participant score
      if (pointsEarned > 0 && participant) {
        await setDoc(doc(db, `sessions/${SESSION_ID}/participants`, user.uid), {
           score: participant.score + pointsEarned
        }, { merge: true });
      }
      
      setLockedAnswer(index);
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  if (!session || !participant) return null;

  return (
    <main className="flex min-h-screen flex-col items-center bg-slate-50 p-6 pt-12">
      <div className="w-full max-w-lg space-y-8">

        {state === 'idle' && (
          <div className="text-center py-20">
             <Loader2 className="animate-spin w-10 h-10 text-blue-500 mx-auto mb-4" />
             <p className="text-slate-600 font-medium">Getting question ready...</p>
          </div>
        )}

        {(state === 'question' || state === 'results') && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            
            <div className="flex justify-between items-center text-sm font-medium text-slate-500 mb-2">
              <span>Question {idx + 1} of 5</span>
              {state === 'question' && (
                <div className={`px-3 py-1 rounded-full ${timeLeft <= 5 ? 'bg-red-100 text-red-600' : 'bg-slate-200 text-slate-700'}`}>
                  {timeLeft}s
                </div>
              )}
            </div>

            <h2 className="text-2xl font-semibold text-slate-900 leading-snug">
              {question.text}
            </h2>

            <div className="space-y-3 pt-4">
              {question.options.map((opt, i) => {
                
                const isSelected = lockedAnswer === i;
                const isCorrectAns = state === 'results' && i === question.correctIndex;
                const isWrongSelected = state === 'results' && isSelected && !isCorrectAns;
                
                // Colors calculation based on design constraints
                const baseColors = [
                  "bg-white border-slate-200 text-slate-700",
                  "bg-white border-slate-200 text-slate-700",
                  "bg-white border-slate-200 text-slate-700",
                  "bg-white border-slate-200 text-slate-700",
                ];
                
                let btnStyle = baseColors[i];
                let ringStyle = "";
                
                if (state === 'question') {
                  if (isSelected) {
                    btnStyle = "bg-blue-50 border-blue-500 text-blue-800";
                    ringStyle = "ring-2 ring-blue-500";
                  } else if (lockedAnswer !== null) {
                    btnStyle = "bg-slate-50 border-slate-200 text-slate-400 opacity-60";
                  }
                } else if (state === 'results') {
                   if (isCorrectAns) {
                     btnStyle = "bg-emerald-50 border-emerald-500 text-emerald-800";
                     ringStyle = "ring-2 ring-emerald-500";
                   } else if (isWrongSelected) {
                     btnStyle = "bg-red-50 border-red-500 text-red-800";
                     ringStyle = "ring-1 ring-red-500";
                   } else {
                     btnStyle = "bg-slate-50 border-slate-200 text-slate-400 opacity-40";
                   }
                }

                // calculating width for results bar chart
                const totalAnswers = audienceStats.reduce((a, b) => a + b, 0);
                const percent = totalAnswers > 0 && audienceStats[i] ? Math.round((audienceStats[i] / totalAnswers) * 100) : 0;

                return (
                  <button
                    key={i}
                    onClick={() => handleAnswer(i)}
                    disabled={lockedAnswer !== null || state !== 'question'}
                    className={`relative w-full text-left p-4 rounded-xl border-2 transition-all active:scale-[0.98] ${btnStyle} ${ringStyle}`}
                  >
                    {state === 'results' && (
                      <div 
                         className={`absolute left-0 top-0 bottom-0 rounded-l-xl opacity-20 ${isCorrectAns ? 'bg-emerald-500' : 'bg-slate-500'}`} 
                         style={{ width: `${percent}%` }}
                      />
                    )}
                    
                    <div className="relative flex justify-between items-center z-10">
                      <span className="font-medium text-lg">{opt}</span>
                      {state === 'results' && <span className="text-sm font-bold opacity-70">{percent}%</span>}
                      {state === 'question' && isSelected && <Check className="w-5 h-5 text-blue-600" />}
                    </div>
                  </button>
                )
              })}
            </div>

            <AnimatePresence>
              {state === 'results' && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="bg-blue-50 text-blue-900 border border-blue-100 p-4 rounded-xl mt-6 text-sm leading-relaxed"
                >
                  <p><span className="font-bold block mb-1">Explanation:</span> {question.explanation}</p>
                </motion.div>
              )}
            </AnimatePresence>
            
          </motion.div>
        )}

        {state === 'leaderboard' && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
            <h2 className="text-3xl font-bold text-center text-slate-900 mb-8">Leaderboard</h2>
            
            <div className="bg-white border rounded-2xl shadow-sm overflow-hidden">
              {leaderboard.map((p, i) => (
                <div key={p.id} className={`flex items-center px-4 py-3 border-b last:border-0 ${p.id === user?.uid ? 'bg-blue-50' : ''}`}>
                  <div className="w-8 text-center font-bold text-slate-400 mr-2">{i + 1}</div>
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-medium text-xs mr-3 shadow-sm" style={{ backgroundColor: p.avatarColor }}>
                    {p.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className={`flex-1 font-medium ${p.id === user?.uid ? 'text-blue-900' : 'text-slate-800'}`}>
                    {p.displayName} {p.id === user?.uid && '(You)'}
                  </div>
                  <div className="font-bold text-slate-600">{p.score}</div>
                </div>
              ))}
            </div>

            {myRank > 10 && (
              <div className="bg-white border-2 border-slate-200 rounded-xl px-4 py-3 mt-4 flex justify-between items-center shadow-sm">
                <span className="font-medium text-slate-500">Your Rank</span>
                <span className="font-bold text-slate-700">#{myRank} • {participant.score} pts</span>
              </div>
            )}
            
            <p className="text-center text-sm text-slate-400 pt-4">Look up at the screen.</p>
          </motion.div>
        )}

      </div>
    </main>
  );
}
