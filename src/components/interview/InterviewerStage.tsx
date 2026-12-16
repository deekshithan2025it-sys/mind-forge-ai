import { InterviewerAvatar } from './InterviewerAvatar';
import { RoomBackdrop } from './RoomBackdrop';

interface Props {
  name: string;
  current: number;
  total: number;
  speaking?: boolean;
}

/** The interviewer room at the top of the session: the animated interviewer beside a question counter. */
export function InterviewerStage({ name, current, total, speaking = false }: Props) {
  return (
    <div className="relative isolate overflow-hidden rounded-2xl border border-line/70 bg-surface-2 shadow-card">
      <RoomBackdrop />
      {/* desk / floor line */}
      <div className="relative grid items-end justify-items-center gap-4 px-6 pt-8 sm:grid-cols-[auto_1fr] sm:justify-items-start sm:px-8">
        <div className="relative">
          <div aria-hidden="true" className={`absolute inset-x-4 bottom-4 top-10 rounded-full blur-2xl transition duration-500 ${speaking ? 'bg-accent/20' : 'bg-accent/[0.06]'}`} />
          <InterviewerAvatar className="relative h-60 w-48 sm:h-64 sm:w-52" speaking={speaking} />
        </div>
        <div className="w-full max-w-sm space-y-3 pb-7 text-center sm:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-xs font-semibold text-fg-muted backdrop-blur">
            <span className="relative flex h-2 w-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-danger/70" />
              <span className="relative h-2 w-2 rounded-full bg-danger" />
            </span>
            Live session
          </span>
          <div className="rounded-2xl rounded-bl-sm border border-line bg-surface/90 p-4 text-left shadow-card backdrop-blur">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Question {current} of {total}</p>
            <p className="mt-1 text-sm text-fg">Take your time. Speak or type your answer when you are ready.</p>
          </div>
          <div>
            <div className="font-display text-lg font-semibold text-fg">{name}</div>
            <div className="text-xs text-fg-muted">Your interviewer</div>
          </div>
        </div>
      </div>
    </div>
  );
}
