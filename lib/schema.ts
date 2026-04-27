import { User } from 'firebase/auth';

export type Activity = 'lobby' | 'quiz' | 'voice' | 'ask' | 'done';
export type QuizState = 'idle' | 'question' | 'results' | 'leaderboard';
export type PrivacyMode = 'anonymous' | 'named' | 'named_with_followup';

export interface Session {
  id: string; // The doc ID
  createdAt: number;
  activeActivity: Activity;
  currentQuestionIndex: number;
  quizState: QuizState;
  controlKey: string;
  voicePhrase: string;
}

export interface Participant {
  id: string;
  displayName: string;
  isAnonymous: boolean;
  avatarColor: string;
  joinedAt: number;
  score: number;
}

export interface QuizAnswer {
  id?: string;
  participantId: string;
  questionIndex: number;
  answerIndex: number;
  isCorrect: boolean;
  answeredAt: number;
  msTaken: number;
}

export interface Recording {
  id?: string;
  participantId: string;
  storagePath: string;
  durationMs: number;
  waveformPeaks: number[];
  submittedAt: number;
}

export interface Question {
  id?: string;
  text: string;
  submittedBy: string;
  submittedById: string;
  privacyMode: PrivacyMode;
  submittedAt: number;
  upvotes: number;
  upvoters: string[];
  isHidden: boolean;
  isAnswered: boolean;
}

export const QUIZ_QUESTIONS = [
  {
    text: "Roughly how many hours of recorded speech does it take to train a strong, modern voice recognition system?",
    options: ["About 10 hours", "About 100 hours", "Thousands of hours", "About 50 hours"],
    correctIndex: 2,
    explanation: "Modern voice recognition models are typically trained on thousands — sometimes tens of thousands — of hours of speech. The biggest acoustic models in research have used over a million hours."
  },
  {
    text: "Reports have shown that some workers training AI in Kenya were paid as little as how much per hour?",
    options: ["Around $15", "Around $7", "Around $1.32", "Around $0.10"],
    correctIndex: 2,
    explanation: "TIME magazine's investigation revealed OpenAI's Kenyan training data workers were paid between $1.32 and $2 per hour to filter traumatic content for ChatGPT."
  },
  {
    text: "Where does the name 'Siri' actually come from?",
    options: ["A Latin word meaning 'to listen'", "An acronym: Speech Interpretation and Recognition Interface", "A co-worker of Siri's co-founder, named after a Norwegian name", "The name of Steve Jobs's daughter"],
    correctIndex: 2,
    explanation: "Siri co-founder Dag Kittlaus named it after a Norwegian co-worker. The name is a short form of Sigrid, from Old Norse meaning 'beautiful victory.'"
  },
  {
    text: "Which of these languages is currently NOT supported by Apple Intelligence (the AI features behind the new Siri)?",
    options: ["Danish", "Vietnamese", "Swahili", "Korean"],
    correctIndex: 2,
    explanation: "As of iOS 26.1, Apple Intelligence supports 16 languages including Danish, Vietnamese, Korean, Japanese and several European languages — but not Swahili. Languages like Swahili are exactly the kind of underserved markets that need more training data."
  },
  {
    text: "Which language has the most total speakers in the world (native + second-language combined) in 2026?",
    options: ["Mandarin Chinese", "English", "Hindi", "Spanish"],
    correctIndex: 1,
    explanation: "English has around 1.5 billion total speakers worldwide. Mandarin has the most native speakers, but English wins on total count because so many people learn it as a second language."
  }
];

export const AVATAR_COLORS = [
  "#38B2F2", // Spirelight Blue
  "#F5B544", // Amber
  "#E11D48", // Rose
  "#8B5CF6", // Violet
  "#10B981", // Emerald
  "#F97316", // Orange
  "#14B8A6", // Teal
  "#6366F1", // Indigo
];

// Single session ID to rule them all during the presentation
export const SESSION_ID = "rucfounders2026";
