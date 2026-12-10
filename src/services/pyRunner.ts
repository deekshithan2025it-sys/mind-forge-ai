// Runs Python in the browser with Pyodide (loaded on first use from a CDN).
const VERSION = '0.26.2';
const BASE = `https://cdn.jsdelivr.net/pyodide/v${VERSION}/full/`;

interface PyodideLike {
  setStdout: (opts: { batched: (s: string) => void }) => void;
  setStderr: (opts: { batched: (s: string) => void }) => void;
  runPython: (code: string) => unknown;
}
declare global {
  interface Window {
    loadPyodide?: (opts: { indexURL: string }) => Promise<PyodideLike>;
  }
}

let runtime: Promise<PyodideLike> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load the Python runtime'));
    document.head.appendChild(script);
  });
}

function getRuntime(): Promise<PyodideLike> {
  if (!runtime) {
    runtime = loadScript(`${BASE}pyodide.js`).then(() => {
      if (!window.loadPyodide) throw new Error('Python runtime unavailable');
      return window.loadPyodide({ indexURL: BASE });
    });
    runtime.catch(() => { runtime = null; });
  }
  return runtime;
}

export async function runPython(code: string): Promise<{ output: string; error: string }> {
  const py = await getRuntime();
  const lines: string[] = [];
  py.setStdout({ batched: (s) => lines.push(s) });
  py.setStderr({ batched: (s) => lines.push(s) });
  try {
    py.runPython(code);
    return { output: lines.join('\n'), error: '' };
  } catch (err) {
    return { output: lines.join('\n'), error: String(err) };
  }
}
