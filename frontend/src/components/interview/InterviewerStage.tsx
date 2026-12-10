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
    <div className="relative isolate overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-surface-2 via-surface to-canvas">
      <RoomBackdrop />
      <div className="relative grid items-end justify-items-center gap-6 px-6 pt-8 sm:grid-cols-[auto_1fr] sm:justify-items-start sm:px-10">
        <InterviewerAvatar className="h-64 w-52 sm:h-72 sm:w-60" speaking={speaking} />
        <div className="w-full max-w-md space-y-4 pb-8 text-center sm:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-xs font-medium text-fg-muted backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-success" />
            In session
          </span>
          <div className="rounded-2xl rounded-bl-sm border border-line bg-surface/90 p-4 text-left shadow-card backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Question {current} of {total}</p>
            <p className="mt-1 text-sm text-fg">Take your time. Speak or type your answer when you are ready.</p>
          </div>
          <div>
            <div className="text-base font-semibold text-fg">{name}</div>
            <div className="text-xs text-fg-muted">Your interviewer</div>
          </div>
        </div>
      </div>
    </div>
  );
}
