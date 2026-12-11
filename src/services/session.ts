import { api, fromRemoteInterview, fromRemoteJourney, fromRemoteReminder, fromRemoteUser, setAuthLostHandler, setToken } from './api';
import { DEFAULT_PREFERENCES, setState } from '../store';

// Sign-in, sign-out and loading the signed-in user's data from the backend.

// If the server rejects the saved sign-in, clear the local session so the user signs in again.
setAuthLostHandler(() => signOut());

// Replaces the browser copy of this user's data with the server's copy.
export async function loadRemoteData(): Promise<void> {
  const [user, prefs, journeys, reminders, interviews] = await Promise.all([
    api.me(),
    api.getPreferences(),
    api.listJourneys(),
    api.listReminders(),
    api.listInterviews(),
  ]);

  setState((s) => {
    const email = user.email;
    const localJourneys = new Map(s.journeys.map((j) => [j.id, j]));
    return {
      ...s,
      session: email,
      accounts: [fromRemoteUser(user, s.accounts.find((a) => a.email === email))],
      preferences: { ...DEFAULT_PREFERENCES, ...prefs },
      journeys: journeys.map((j) => fromRemoteJourney(j, email, localJourneys.get(j.id))),
      reminders: reminders.map((r) => fromRemoteReminder(r, email)),
      interviews: interviews.map((i) => fromRemoteInterview(i, email)),
    };
  });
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
    accounts: s.accounts.map((a) => (a.email === user.email ? fromRemoteUser(user, a) : a)),
  }));
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await api.changePassword(currentPassword, newPassword);
}

export async function deleteAccount(): Promise<void> {
  await api.deleteMe();
  signOut();
}
