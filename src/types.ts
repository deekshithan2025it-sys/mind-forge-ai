export type StepStatus = 'pending' | 'in_progress' | 'completed';
export type AssessStatus = 'not_attempted' | 'in_progress' | 'completed' | 'skipped';

export type DiagramId =
  | 'ai-nested' | 'rules' | 'ml-learning' | 'neural-layers' | 'data-split' | 'workflow'
  | 'spam-pipeline' | 'training-loop' | 'confusion-matrix' | 'chatbot-flow' | 'bias-groups' | 'project-pipeline';

export interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
  diagram?: DiagramId;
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

export interface Journey {
  id: string;
  ownerEmail?: string;
  topic: string;
  description: string;
  difficulty: string;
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

// One account per email address. Passwords are stored in plain text in this
// browser-only prototype; a FastAPI backend must store salted hashes instead.
export interface Account {
  email: string;
  password: string;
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
}

export interface AppState {
  session: string | null;
  preferences: UserPreferences;
  accounts: Account[];
  journeys: Journey[];
  reminders: Reminder[];
  settings: Settings;
}
