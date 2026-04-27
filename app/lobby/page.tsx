"use client";

import { useSession } from '@/lib/SessionContext';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, limit, orderBy } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Participant, SESSION_ID } from '@/lib/schema';
import { motion } from 'motion/react';

export default function LobbyScreen() {
  const { participant } = useSession();
  const [recentJoiners, setRecentJoiners] = useState<Participant[]>([]);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    // Listen to participants to get total count and recent joiners
    const q = query(
      collection(db, `sessions/${SESSION_ID}/participants`),
      orderBy('joinedAt', 'desc'),
    );

    const unsub = onSnapshot(q, (snapshot) => {
      setTotalCount(snapshot.size);
      
      const recents: Participant[] = [];
      snapshot.docs.slice(0, 15).forEach(d => {
        recents.push({ id: d.id, ...d.data() } as Participant);
      });
      setRecentJoiners(recents);
    });
    
    return () => unsub();
  }, []);

  if (!participant) return null;

  return (
    <motion.main 
       initial={{ opacity: 0 }}
       animate={{ opacity: 1 }}
       className="flex min-h-screen flex-col items-center justify-center p-6 bg-slate-50"
    >
      <div className="w-full max-w-sm text-center space-y-8">
        
        <div className="space-y-4">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900">You&apos;re in.</h1>
          <p className="text-lg font-medium text-blue-500 bg-blue-50 py-2 px-4 rounded-full inline-block">
            {totalCount} people in the room
          </p>
          <p className="text-slate-500">We&apos;ll start in a moment. Keep this tab open.</p>
        </div>

        <div className="pt-8">
          <div className="flex flex-wrap justify-center gap-2">
            {recentJoiners.map(p => (
              <motion.div
                key={p.id}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-medium text-sm shadow-sm"
                style={{ backgroundColor: p.avatarColor }}
              >
                {p.displayName.charAt(0).toUpperCase()}
              </motion.div>
            ))}
          </div>
        </div>

        <div className="pt-12 text-sm text-slate-400">
           <p>Don&apos;t lock your screen.</p>
        </div>
      </div>
    </motion.main>
  );
}
