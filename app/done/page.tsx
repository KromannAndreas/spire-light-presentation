"use client";

import { useSession } from '@/lib/SessionContext';
import { motion } from 'motion/react';

export default function DoneScreen() {
  const { participant } = useSession();

  if (!participant) return null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-sm">
        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 text-blue-600">
           <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
           </svg>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Thank you.</h1>
        <p className="text-slate-500">The session has ended. We appreciate your participation in Founders Fusion.</p>
        
        <div className="pt-8">
           <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
             <p className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Final Score</p>
             <p className="text-4xl font-bold text-blue-500">{participant.score}</p>
             <p className="text-xs text-slate-400 mt-2">Well played, {participant.displayName}.</p>
           </div>
        </div>
      </motion.div>
    </main>
  );
}
