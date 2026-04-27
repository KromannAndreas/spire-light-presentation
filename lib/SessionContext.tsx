"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import { db, auth } from './firebase';
import { doc, onSnapshot, setDoc, getDoc, collection } from 'firebase/firestore';
import { onAuthStateChanged, signInAnonymously, User } from 'firebase/auth';
import { Session, Participant, SESSION_ID } from './schema';
import { useRouter, usePathname } from 'next/navigation';

interface SessionContextType {
  session: Session | null;
  participant: Participant | null;
  user: User | null;
  loading: boolean;
  error: string | null;
}

const SessionContext = createContext<SessionContextType>({
  session: null,
  participant: null,
  user: null,
  loading: true,
  error: null,
});

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        // Authenticate anonymously immediately
        try {
          await signInAnonymously(auth);
        } catch (e: any) {
          setError(e.message);
        }
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    // Listen to session
    const sessionRef = doc(db, 'sessions', SESSION_ID);
    const unsubSession = onSnapshot(sessionRef, (docSnap) => {
      if (docSnap.exists()) {
        setSession({ id: docSnap.id, ...docSnap.data() } as Session);
      } else {
        setError("Session not found. Please ask the presenter to start the server.");
      }
    }, (error) => {
      console.error("Session fetch error:", error);
      setError(error.message);
    });

    return () => unsubSession();
  }, []);

  useEffect(() => {
    if (user && session) {
      // Listen to participant
      const participantRef = doc(db, `sessions/${SESSION_ID}/participants`, user.uid);
      const unsubParticipant = onSnapshot(participantRef, (docSnap) => {
        if (docSnap.exists()) {
          setParticipant({ id: docSnap.id, ...docSnap.data() } as Participant);
        } else {
          setParticipant(null);
        }
      });
      return () => unsubParticipant();
    }
  }, [user, session]);

  // Route control for audience
  useEffect(() => {
    // Exclude presenter and control panel from audience routing
    if (pathname.startsWith('/present') || pathname.startsWith('/control')) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (session) setLoading(false);
      return; 
    }

    if (session) {
      setLoading(false);
      
      const desiredRoute = session.activeActivity === 'lobby' ? '/lobby' :
                           session.activeActivity === 'quiz' ? '/quiz' :
                           session.activeActivity === 'voice' ? '/voice' :
                           session.activeActivity === 'ask' ? '/ask' :
                           session.activeActivity === 'done' ? '/done' : '/';
                           
      if (!participant && pathname !== '/') {
        router.push('/');
      } else if (participant && pathname !== desiredRoute) {
        router.push(desiredRoute);
      }
    }
  }, [session, participant, pathname, router]);

  return (
    <SessionContext.Provider value={{ session, participant, user, loading, error }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}
