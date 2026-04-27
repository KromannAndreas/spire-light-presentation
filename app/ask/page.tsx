"use client";

import { useSession } from '@/lib/SessionContext';
import { db } from '@/lib/firebase';
import { doc, setDoc, onSnapshot, collection, query, orderBy, where } from 'firebase/firestore';
import { useState, useEffect } from 'react';
import { SESSION_ID, Question, PrivacyMode } from '@/lib/schema';
import { motion } from 'motion/react';
import { Loader2, ThumbsUp } from 'lucide-react';

export default function AskScreen() {
  const { session, participant, user } = useSession();
  const [text, setText] = useState('');
  const [privacy, setPrivacy] = useState<PrivacyMode>('anonymous');
  const [submitting, setSubmitting] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);

  useEffect(() => {
    if (!participant) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (participant.isAnonymous) setPrivacy('anonymous');
  }, [participant]);

  useEffect(() => {
    // Listen to recent questions for the feed
    const q = query(
      collection(db, `sessions/${SESSION_ID}/questions`),
      where('isHidden', '==', false),
      orderBy('submittedAt', 'desc')
    );
    
    const unsub = onSnapshot(q, (snapshot) => {
      const qs: Question[] = [];
      snapshot.forEach(doc => qs.push({ id: doc.id, ...doc.data() } as Question));
      // Set to front-end sort if necessary, but strictly we want most recent logic
      setQuestions(qs.slice(0, 10)); // just show top 10 recent locally
    });
    return () => unsub();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !user || !participant || submitting) return;
    
    setSubmitting(true);
    
    const submittedBy = privacy === 'anonymous' ? 'Anonymous' : participant.displayName;
    
    const qRef = doc(collection(db, `sessions/${SESSION_ID}/questions`));
    const newQ: Question = {
      text: text.trim(),
      submittedBy,
      submittedById: user.uid,
      privacyMode: privacy,
      submittedAt: Date.now(),
      upvotes: 0,
      upvoters: [],
      isHidden: false,
      isAnswered: false,
    };
    
    try {
      await setDoc(qRef, newQ);
      setText('');
      // Keep privacy same
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (question: Question) => {
    if (!user || question.upvoters.includes(user.uid)) return;
    
    try {
      const newUpvoters = [...question.upvoters, user.uid];
      await setDoc(doc(db, `sessions/${SESSION_ID}/questions`, question.id!), {
        upvotes: question.upvotes + 1,
        upvoters: newUpvoters
      }, { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  if (!session || !participant) return null;

  return (
    <main className="flex min-h-screen flex-col items-center bg-slate-50 p-6 pt-12">
      <div className="w-full max-w-md space-y-10">
        
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 mb-2">Ask us anything.</h1>
          <p className="text-slate-500 text-sm">Questions are sent straight to the screen.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="relative">
            <textarea
              className="w-full bg-white border border-slate-300 rounded-xl p-4 pr-12 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-32 resize-none disabled:opacity-50"
              placeholder="What's on your mind?"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 280))}
              disabled={submitting}
            />
            <div className="absolute bottom-4 right-4 text-xs font-semibold text-slate-400">
              {text.length}/280
            </div>
          </div>

          <div className="space-y-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-sm font-semibold text-slate-700 mb-2">Privacy</p>
            
            <label className="flex items-center space-x-3 cursor-pointer">
              <input type="radio" checked={privacy === 'anonymous'} onChange={() => setPrivacy('anonymous')} className="text-blue-500 focus:ring-blue-500 w-4 h-4" />
              <span className="text-sm text-slate-700">Stay anonymous</span>
            </label>
            
            <label className={`flex items-center space-x-3 ${participant.isAnonymous ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
              <input type="radio" checked={privacy === 'named'} onChange={() => !participant.isAnonymous && setPrivacy('named')} disabled={participant.isAnonymous} className="text-blue-500 focus:ring-blue-500 w-4 h-4" />
              <div className="flex flex-col">
                <span className="text-sm text-slate-700">Show my name</span>
                {participant.isAnonymous && <span className="text-xs text-slate-400">You joined as Anonymous</span>}
              </div>
            </label>
            
            <label className={`flex items-center space-x-3 ${participant.isAnonymous ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
              <input type="radio" checked={privacy === 'named_with_followup'} onChange={() => !participant.isAnonymous && setPrivacy('named_with_followup')} disabled={participant.isAnonymous} className="text-blue-500 focus:ring-blue-500 w-4 h-4" />
              <span className="text-sm text-slate-700">Show my name + open to live follow-up</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || !text.trim()}
            className="w-full flex items-center justify-center py-4 rounded-xl shadow-sm font-medium text-white bg-blue-500 hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition-colors"
          >
            {submitting ? <Loader2 className="animate-spin w-5 h-5" /> : "Submit Question"}
          </button>
        </form>

        {questions.length > 0 && (
          <div className="pt-8 space-y-4">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 border-b pb-2">Recent Questions</h2>
            <div className="space-y-3">
              {questions.map(q => (
                <div key={q.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-start space-x-3">
                   <button 
                     onClick={() => handleUpvote(q)}
                     disabled={!!(user && q.upvoters.includes(user.uid!))}
                     className={`flex flex-col items-center justify-center pt-1 min-w-[32px] ${user && q.upvoters.includes(user.uid!) ? 'text-blue-500 cursor-default' : 'text-slate-400 hover:text-slate-600'}`}
                   >
                     <ThumbsUp className="w-5 h-5 mb-1" />
                     <span className="text-xs font-bold">{q.upvotes}</span>
                   </button>
                   <div className="flex-1">
                     <p className="text-slate-800 text-sm leading-relaxed mb-2">{q.text}</p>
                     <p className="text-xs font-medium text-slate-400">— {q.submittedBy}</p>
                   </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
      </div>
    </main>
  );
}
