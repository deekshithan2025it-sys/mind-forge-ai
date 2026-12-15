# MindForge AI

Learn it. Build it. Prove it.

## Run on Windows

1. Extract the ZIP.
2. Open the extracted `mindforge-ai` folder in Visual Studio Code.
3. Open the integrated terminal (Terminal > New Terminal).
4. Run `npm install`.
5. Run `npm run dev`.
6. Open the local URL shown in the terminal (usually http://localhost:5173).

Requires Node.js 18 or newer.

## What's included

- Each step has a teaching lesson (overview, key points, worked example, takeaways).
- Each step has an MCQ assessment (5 questions) and a practical assessment (5 application questions). Both are optional and can be skipped.
- All steps are open at all times; nothing is locked between steps.
- Step summaries and a final comprehensive assessment (available once every step is completed).

## Connect to the backend

1. Start the backend first (see `backend/README.md`).
2. Copy `.env.example` to `.env` in this folder. It sets `VITE_API_URL`, the address of the backend. The default is `http://127.0.0.1:8000/api/v1`.
3. Run `npm run dev`.

## Turn on the AI teacher (recommended)

The AI key is set on the backend, not here. The browser never sees it.

1. Open `backend/.env` and set `ANTHROPIC_API_KEY` to your Anthropic API key.
2. Restart the backend.

Without a key the app still works. The step assistant searches the lesson text, lessons use the built-in outline, and tasks cannot be marked.

## Notes

- Accounts, journeys, reminders, interviews, preferences and active time are saved on the backend.
- The browser keeps a copy of the signed-in user's data for fast loading. The backend is the source of truth.
- Lesson generation, task marking and the AI teacher use the backend's AI endpoints.
- Connect FastAPI, MySQL and an AI API later through `src/services/simulatedAI.ts` and `src/store.ts`.

## Accounts and data

- Each email can have only one account and one password.
- Journeys, marks, certificates, notes, bookmarks and reminders belong to the signed-in account.
- Profile: name, country, mobile, date of birth (age is calculated), gender, password change, account deletion.
- Settings: language preference, font size and font type (applied immediately).

## Known limits of this version

- Data lives in the browser (localStorage). Clearing site data removes it. FastAPI + MySQL is the next step.
- Passwords are stored in plain text in the browser, which is acceptable only for this prototype. A backend must store salted password hashes.
- Language choice is saved, but the interface is still English. Translation is a later release.
- Voice search uses the browser's speech recognition (Chrome or Edge work best).
- Certificates are printed or saved as PDF from the browser; they are not digitally signed.
