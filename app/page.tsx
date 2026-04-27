"use client";

import { useEffect, useState } from 'react';
import { useSession } from '@/lib/SessionContext';
import { db } from '@/lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { AVATAR_COLORS, SESSION_ID } from '@/lib/schema';
import { Loader2 } from 'lucide-react';
import { motion } from 'motion/react';

export default function JoinScreen() {
  const { user, loading: sessionLoading, participant } = useSession();
  const [name, setName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [colorIndex, setColorIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColorIndex(Math.floor(Math.random() * AVATAR_COLORS.length));
  }, []);

  if (sessionLoading) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin text-blue-500" /></div>;
  }

  // Already joined, shouldn't be here practically but covered by context router
  if (participant) return null;

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    setSubmitting(true);
    
    const finalName = isAnonymous ? "Anonymous" : (name.trim() || "Anonymous");
    
    try {
      await setDoc(doc(db, `sessions/${SESSION_ID}/participants`, user.uid), {
        displayName: finalName,
        isAnonymous: isAnonymous || finalName === "Anonymous",
        avatarColor: AVATAR_COLORS[colorIndex],
        joinedAt: Date.now(),
        score: 0
      });
    } catch (err) {
      console.error("Failed to join", err);
      setSubmitting(false);
    }
  };

  return (
    <motion.main 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex min-h-screen flex-col items-center justify-center p-6 bg-white"
    >
      <div className="w-full max-w-md space-y-8">
        
        <div className="flex items-center justify-center space-x-2 mb-12">
          {/* Logo abstract */}
          <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
            <div className="w-4 h-4 bg-white rounded-full opacity-80" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-800">spirelight</span>
        </div>

        <div className="text-center space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Welcome to Founders Fusion.</h1>
          <p className="text-slate-500">Join the live audience. Pick how you want to show up.</p>
        </div>

        <form onSubmit={handleJoin} className="space-y-6 pt-4">
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Your name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isAnonymous}
                placeholder="e.g. Andreas"
                className="mt-1 block w-full rounded-md border border-slate-300 py-3 px-4 focus:border-blue-500 focus:ring-blue-500 disabled:opacity-50 disabled:bg-slate-50"
              />
            </label>

            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="rounded border-slate-300 text-blue-500 focus:ring-blue-500 h-5 w-5"
              />
              <span className="text-sm text-slate-600">Stay anonymous instead</span>
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-700 block">Avatar color</span>
            <div className="flex space-x-3">
              {AVATAR_COLORS.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColorIndex(i)}
                  className={`w-8 h-8 rounded-full transition-transform ${i === colorIndex ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || (!isAnonymous && !name.trim())}
            className="w-full flex items-center justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition-colors"
          >
            {submitting ? <Loader2 className="animate-spin w-5 h-5" /> : "Join the room"}
          </button>
        </form>
      </div>
    </motion.main>
  );
}
