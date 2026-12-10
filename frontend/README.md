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

## Turn on the AI teacher (recommended)

1. In the project folder (next to package.json), copy `.env.example` to a new file named `.env.local`.
2. Add these lines, using your own Anthropic API key:

   VITE_ANTHROPIC_API_KEY=your-key-here
   VITE_ANTHROPIC_MODEL=claude-sonnet-5-5

3. Stop the server (Ctrl+C) and run `npm run dev` again.

Without a key the step assistant still works, but only by searching the step's lesson text.
Keep your key private: it is used directly from the browser, which is suitable for local use only.

## Notes

- Authentication, lesson generation, AI evaluation and chat are simulated in the browser.
- Data is stored in localStorage (key `mindforge-ai-v3`).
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
