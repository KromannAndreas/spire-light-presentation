import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { SESSION_ID } from '@/lib/schema';

export async function GET(request: NextRequest) {
  try {
    const sessionRef = doc(db, 'sessions', SESSION_ID);
    const snap = await getDoc(sessionRef);

    if (!snap.exists()) {
      await setDoc(sessionRef, {
        createdAt: Date.now(),
        activeActivity: 'lobby',
        currentQuestionIndex: 0,
        quizState: 'idle',
        controlKey: 'spire123', // Hardcoded for simplified RUC presentation MVP
        voicePhrase: "Hey Siri, what's the weather like in Roskilde today?"
      });
      return NextResponse.json({ message: "Seed successful. Presentation key: spire123" });
    } else {
      return NextResponse.json({ message: "Session already exists" });
    }
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
