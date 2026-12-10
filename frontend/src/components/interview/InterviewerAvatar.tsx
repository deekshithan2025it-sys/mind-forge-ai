import { useRef } from 'react';
import { useCursorLook } from './useCursorLook';

interface Props {
  className?: string;
  /** True while the interviewer's voice is speaking. Opens and closes the mouth. */
  speaking?: boolean;
}

/** Female interviewer: bob haircut, brown blazer and white blouse. Her head and eyes follow the cursor, she blinks and breathes, and her mouth moves while she speaks. */
export function InterviewerAvatar({ className = '', speaking = false }: Props) {
  const anchor = useRef<HTMLDivElement>(null);
  const head = useRef<SVGGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  useCursorLook(anchor, { head, eyes });

  return (
    <div ref={anchor} className={`drop-shadow-[0_18px_28px_rgb(0_0_0_/_0.35)] ${className} ${speaking ? 'talking' : ''}`}>
      <svg viewBox="0 0 240 300" className="h-full w-full" role="img" aria-label="Interviewer illustration" preserveAspectRatio="xMidYMax meet">
        {/* Body: blazer, lapels and blouse. Breathes gently. */}
        <g className="breathe">
          <path d="M34 300 L36 240 Q40 206 78 196 L104 188 L136 188 L162 196 Q200 206 204 240 L206 300 Z" fill="#4a3530" />
          <path d="M96 190 L118 262 L104 272 L78 214 Z" fill="#5e4640" />
          <path d="M144 190 L122 262 L136 272 L162 214 Z" fill="#5e4640" />
          <path d="M106 188 L120 252 L134 188 Z" fill="#f7f7f9" />
          <path d="M104 186 L120 196 L136 186 L140 194 L120 204 L100 194 Z" fill="#f7f7f9" />
        </g>

        {/* Neck */}
        <path d="M108 158 H132 V190 Q120 198 108 190 Z" fill="#dca582" />

        {/* Head: pivots at the neck and follows the cursor. */}
        <g ref={head} style={{ transformOrigin: '120px 150px' }}>
          <g className="idle-sway" style={{ transformOrigin: '120px 150px' }}>
            {/* Bob haircut behind the face */}
            <path d="M72 130 C68 80 92 56 120 56 C150 56 172 80 168 130 L170 156 Q150 166 120 166 Q90 166 70 156 Z" fill="#2b1a14" />

            {/* Face */}
            <ellipse cx="120" cy="126" rx="41" ry="48" fill="#f0c3a0" />

            {/* Side-swept fringe */}
            <path d="M80 110 C86 86 110 78 128 82 C148 86 160 100 164 116 C150 104 134 98 118 99 C104 100 90 104 80 110 Z" fill="#2b1a14" />

            {/* Brows */}
            <path d="M92 108 Q102 101 112 107" stroke="#2b1a14" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M128 107 Q138 101 148 108" stroke="#2b1a14" strokeWidth="3" strokeLinecap="round" fill="none" />

            {/* Eyes: whites, iris group moves with the cursor, lids blink. */}
            <ellipse cx="103" cy="124" rx="9" ry="7.5" fill="#ffffff" />
            <ellipse cx="137" cy="124" rx="9" ry="7.5" fill="#ffffff" />
            <g ref={eyes}>
              <circle cx="103" cy="124" r="5.2" fill="#4a2c1d" />
              <circle cx="137" cy="124" r="5.2" fill="#4a2c1d" />
              <circle cx="104.8" cy="122.2" r="1.5" fill="#ffffff" />
              <circle cx="138.8" cy="122.2" r="1.5" fill="#ffffff" />
            </g>
            <rect className="eyelid" x="93" y="116" width="20" height="16" fill="#f0c3a0" />
            <rect className="eyelid" x="127" y="116" width="20" height="16" fill="#f0c3a0" />

            {/* Nose */}
            <path d="M120 128 Q116 140 121 142 Q124 143 127 141" stroke="#c98f6b" strokeWidth="2" strokeLinecap="round" fill="none" />

            {/* Mouth: a smile at rest, opening and closing while speaking */}
            <path className="mouth-closed" d="M106 150 Q120 162 134 150" stroke="#b5524a" strokeWidth="3" strokeLinecap="round" fill="none" />
            <ellipse className="mouth-open" cx="120" cy="153" rx="10" ry="7" fill="#7a2e2e" />

            {/* Cheeks */}
            <circle cx="92" cy="146" r="6" fill="#f08a80" opacity="0.3" />
            <circle cx="148" cy="146" r="6" fill="#f08a80" opacity="0.3" />
          </g>
        </g>
      </svg>
    </div>
  );
}
