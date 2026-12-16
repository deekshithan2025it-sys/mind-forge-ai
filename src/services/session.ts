import { api, fromRemoteInterview, fromRemoteJourney, fromRemoteQuestion, fromRemoteReminder, fromRemoteUser, setAuthLostHandler, setToken } from './api';
import { DEFAULT_PREFERENCES, DEFAULT_SETTINGS, getState, setState } from '../store';
import { setAiFlags } from './llm';
import { setQuestionBank } from './interview/questionBank';
import { setContent } from './content';

// Sign-in, sign-out and loading the signed-in user's data from the backend.

// If the server rejects the saved sign-in, clear the local session so the user signs in again.
setAuthLostHandler(() => signOut());

// Replaces the browser copy of this user's data with the server's copy.
export async function loadRemoteData(): Promise<void> {
  const [user, prefs, journeys, reminders, interviews, ai, questions, content] = await Promise.all([
    api.me(),
    api.getPreferences(),
    api.listJourneys(),
    api.listReminders(),
    api.listInterviews(),
    // If this check fails, the app keeps its built-in offline behaviour.
    api.aiStatus().catch(() => ({ enabled: false, decisionEnabled: false, visionEnabled: false })),
    api.listQuestions(),
    api.listContent(),
  ]);
  // A server older than the visionEnabled flag only had the Anthropic model, which reads screenshots.
  setAiFlags({ enabled: ai.enabled, decisionEnabled: ai.decisionEnabled, visionEnabled: ai.visionEnabled ?? ai.enabled });
  setQuestionBank(questions.map(fromRemoteQuestion));
  setContent(content);

  const { language, fontSize, fontFamily, ...display } = prefs;
  const email = user.email;
  const localJourneys = new Map(getState().journeys.map((j) => [j.id, j]));

  // An attempt closed in this browser before the server stored closing may still be open there.
  // Close it on the server too, in the background.
  for (const j of journeys) {
    if (!j.closed && localJourneys.get(j.id)?.closed === true) {
      api.closeJourney(j.id).catch(() => undefined);
    }
  }

  setState((s) => ({
    ...s,
    session: email,
    accounts: [fromRemoteUser(user)],
    preferences: { ...DEFAULT_PREFERENCES, ...display },
    settings: { ...DEFAULT_SETTINGS, language, fontSize, fontFamily },
    journeys: journeys.map((j) => fromRemoteJourney(j, email, localJourneys.get(j.id))),
    reminders: reminders.map((r) => fromRemoteReminder(r, email)),
    interviews: interviews.map((i) => fromRemoteInterview(i, email)),
  }));
}

export async function signIn(email: string, password: string): Promise<void> {
  const result = await api.login(email, password);
  setToken(result.accessToken);
  await loadRemoteData();
}

export async function register(name: string, email: string, password: string): Promise<void> {
  const result = await api.register(name, email, password);
  setToken(result.accessToken);
  await loadRemoteData();
}

// Clears the sign-in and this user's data from the browser. Device settings stay.
export function signOut(): void {
  setToken(null);
  setState((s) => ({ ...s, session: null, accounts: [], journeys: [], reminders: [], interviews: [] }));
}

export async function updateProfile(patch: { name: string; country: string; mobile: string; dob: string; gender: string }): Promise<void> {
  const user = await api.updateMe(patch);
  setState((s) => ({
    ...s,
    accounts: s.accounts.map((a) => (a.email === user.email ? fromRemoteUser(user) : a)),
  }));
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await api.changePassword(currentPassword, newPassword);
}

export async function deleteAccount(): Promise<void> {
  await api.deleteMe();
  signOut();
}
