export type StepStatus = 'pending' | 'in_progress' | 'completed';
export type AssessStatus = 'not_attempted' | 'in_progress' | 'completed' | 'skipped';

export type DiagramId =
  | 'ai-nested' | 'rules' | 'ml-learning' | 'neural-layers' | 'data-split' | 'workflow'
  | 'spam-pipeline' | 'training-loop' | 'confusion-matrix' | 'chatbot-flow' | 'bias-groups' | 'project-pipeline';

// A source an AI answer cited: a passage of a lesson, the course library, the interview bank or the app guide.
export interface SourceRef {
  n: number;
  title: string;
  kind: string;
  journeyId?: string;
  step?: number;
}

export interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
  diagram?: DiagramId;
  // Nova's private notes about the learner after this reply. Not shown; fed back into the next reply.
  memory?: string;
  // The sources this answer cited, shown under it.
  sources?: SourceRef[];
}

export interface Mcq {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface LessonSection {
  heading: string;
  body: string;
}

export interface Faq {
  q: string;
  a: string;
  diagram?: DiagramId;
}

export interface Lesson {
  overview: string;
  sections: LessonSection[];
  keyPoints: string[];
  example: string;
  takeaways: string[];
  diagram?: DiagramId;
  faqs?: Faq[];
  // The language the lesson was written in (English when missing).
  language?: string;
}

export type TaskFormat = 'code' | 'screenshot' | 'text';

export interface LessonTask {
  title: string;
  criteria: string[];
  artifact: TaskFormat;
}

export interface Step {
  id: string;
  number: number;
  title: string;
  objective: string;
  lesson: Lesson;
  activity: string;
  instructions: string[];
  expectedOutput: string;
  skills: string[];
  status: StepStatus;
  completedAt?: string;
  bookmarked?: boolean;
  notes?: string;
  mcq: Mcq[];
  mcqStatus: AssessStatus;
  mcqScore?: number;        // out of 5
  mcqAttempts: number;
  tasks?: LessonTask[];
  taskNotes?: string[];
  taskScore?: number;       // out of 10
  taskFeedback?: string[];
  taskAttempts: number;
  summary?: string;
  chat: ChatMessage[];
}

/** Calculated by the backend from the stored scores; the source of truth for the grade. */
export interface CertificateInfo {
  earned: number;
  maximum: number;
  percentage: number;
  completed: boolean;
  eligible: boolean;
  grade: string | null;
}

export interface Journey {
  id: string;
  ownerEmail?: string;
  topic: string;
  description: string;
  difficulty: string;
  certificate?: CertificateInfo;
  /** Language the lessons were written in, recorded at creation. Undefined for older journeys. */
  language?: string;
  createdAt: string;
  steps: Step[];
  finalScore?: number;        // final MCQ marks, out of 20
  finalTaskNotes?: string[];
  finalTaskScore?: number;    // final tasks marks, out of 30
  finalTaskFeedback?: string[];
  finalAttempts: number;
  bucket?: 'skill' | 'subject' | 'object';
  track?: string;
  certified?: boolean;
  taskFormat?: TaskFormat;
  attempt?: number;            // 1 for the first enrolment, +1 for each re-enrolment
  previousAttemptId?: string;
  closed?: boolean;            // closed attempts cannot be resubmitted
  closedAt?: string;
  finalMcqAttempts?: number;
  finalTaskAttempts?: number;
}

// The signed-in user's profile, loaded from the backend. Passwords are never stored in the browser.
export interface Account {
  email: string;
  name: string;
  country: string;
  mobile: string;
  dob: string;
  gender: string;
  createdAt: string;
  activeSeconds?: number;
}

export interface Reminder {
  id: string;
  ownerEmail: string;
  title: string;
  at: string;
}

export type FontFamilyKey = 'default' | 'serif' | 'palatino' | 'verdana' | 'trebuchet' | 'arial' | 'mono' | 'courier';

export interface Settings {
  language: string;
  fontSize: number;
  fontFamily: FontFamilyKey;
}

export type ReadAloudAccent = 'en-US' | 'en-GB' | 'en-IN' | 'en-AU';

export interface UserPreferences {
  theme: 'dark' | 'light';
  readAloud: boolean;
  voiceSearch: boolean;
  largeText: boolean;
  readAloudAccent: ReadAloudAccent;
  interviewVoice: boolean;   // the mock interviewer reads questions aloud
}

export interface AppState {
  session: string | null;
  preferences: UserPreferences;
  accounts: Account[];
  journeys: Journey[];
  reminders: Reminder[];
  settings: Settings;
  interviews: InterviewRecord[];
}

// ---- AI Mock Interview ----
// Evaluations are mock placeholders until a real AI service is connected.
export type InterviewCategory = 'technical' | 'hr' | 'behavioral' | 'general';
export type InterviewDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type InterviewRole = 'python' | 'java' | 'frontend' | 'backend' | 'fullstack' | 'aiml' | 'data';

// Resolved settings stored with each interview. Labels hold the student's own text for
// "Others" choices. Older records have no labels, so the preset labels are used.
export interface InterviewConfig {
  category: InterviewCategory;       // which question bank is used
  categoryLabel?: string;            // what the student asked for, if custom
  difficulty: InterviewDifficulty;
  difficultyLabel?: string;
  role: InterviewRole | null;        // null when no job role applies or none matched
  roleLabel?: string | null;
  count: number;
  notes?: string[];                  // fallback notes, shown to the student when present
}

export interface InterviewQuestion {
  id: string;
  text: string;
  category: InterviewCategory;
  difficulty: InterviewDifficulty;
  role?: InterviewRole;      // set for role-specific technical questions
  modelAnswer: string;       // reference answer shown as a stronger example
}

export interface QuestionEvaluation {
  relevance: number;         // 0 to 10
  accuracy: number | null;   // null for non-technical questions
  completeness: number;      // 0 to 10
  clarity: number;           // 0 to 10
  overall: number;           // 0 to 10
  strengths: string[];
  missingConcepts: string[];
  suggestions: string[];
  strongerExample: string;
  irrelevant?: boolean;      // the answer does not address the question
}

export interface InterviewAnswer {
  questionId: string;
  text: string;
  timedOut: boolean;
  evaluation?: QuestionEvaluation;
}

export interface InterviewRecord {
  id: string;
  ownerEmail: string;
  config: InterviewConfig;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  startedAt: string;
  completedAt?: string;
  overall?: number;          // average of question scores, 0 to 10
  progress?: { index: number; reviewing: boolean };  // where the student is, kept across refreshes
  abandonedAt?: string;      // set when a newer interview replaces this unfinished one
  evaluator: 'mock' | 'ai';         // 'ai' once a real evaluation service is connected
}
