/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Address of the FastAPI backend, including /api/v1. Example: http://127.0.0.1:8000/api/v1
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
