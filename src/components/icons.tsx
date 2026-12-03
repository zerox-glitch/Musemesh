import type { SVGProps } from "react";

export type IconName =
  | "overview"
  | "tasks"
  | "messages"
  | "agents"
  | "files"
  | "memory"
  | "approvals"
  | "send"
  | "plus"
  | "copy"
  | "check"
  | "key"
  | "clock"
  | "activity"
  | "chevron"
  | "logout"
  | "link"
  | "file"
  | "shield"
  | "more";

const PATHS: Record<IconName, React.ReactNode> = {
  overview: (
    <>
      <circle cx="12" cy="12" r="3" />
      <circle cx="5" cy="6" r="2" />
      <circle cx="19" cy="6" r="2" />
      <circle cx="5" cy="18" r="2" />
      <circle cx="19" cy="18" r="2" />
      <path d="m6.5 7.5 3.7 2.7M17.5 7.5l-3.7 2.7M6.5 16.5l3.7-2.7M17.5 16.5l-3.7-2.7" />
    </>
  ),
  tasks: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="3" />
      <path d="m8 9 1.5 1.5L12 8M8 15h8M8 18h5" />
    </>
  ),
  messages: (
    <>
      <path d="M20 15a3 3 0 0 1-3 3H9l-5 3v-6a3 3 0 0 1-1-2.2V7a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3Z" />
      <path d="M8 9h8M8 13h5" />
    </>
  ),
  agents: (
    <>
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M3.5 19v-1.5A4.5 4.5 0 0 1 8 13h2a4.5 4.5 0 0 1 4.5 4.5V19M14 14h1.5a3.5 3.5 0 0 1 3.5 3.5V19" />
    </>
  ),
  files: (
    <>
      <path d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="M8 12h8M8 16h5" />
    </>
  ),
  memory: (
    <>
      <ellipse cx="12" cy="5.5" rx="8" ry="2.5" />
      <path d="M4 5.5v6c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5v-6M4 11.5v6c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5v-6" />
    </>
  ),
  approvals: (
    <>
      <path d="M12 3 5 6v5c0 4.6 2.9 8 7 10 4.1-2 7-5.4 7-10V6Z" />
      <path d="m8.5 12 2.2 2.2 4.8-5" />
    </>
  ),
  send: (
    <>
      <path d="M21 3 10 14" />
      <path d="M21 3 14.5 21l-3.5-8-8-3.5Z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  copy: (
    <>
      <rect x="8" y="8" width="11" height="11" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </>
  ),
  check: <path d="m5 12 4.5 4.5L19 7" />,
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 8-8M16 7l3 3M14 9l2 2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  activity: <path d="M3 12h4l2.5-7 5 14 2.5-7h4" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  logout: (
    <>
      <path d="M10 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h5" />
      <path d="m14 8 4 4-4 4M18 12H9" />
    </>
  ),
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.1 1.1" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.1-1.1" />
    </>
  ),
  file: (
    <>
      <path d="M6 2h8l4 4v16H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" />
      <path d="M14 2v5h5M8 13h8M8 17h6" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 5 6v5c0 4.6 2.9 8 7 10 4.1-2 7-5.4 7-10V6Z" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
};

export function Icon({
  name,
  className,
  ...props
}: { name: IconName; className?: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
      {...props}
    >
      {PATHS[name]}
    </svg>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden
    >
      <defs>
        <linearGradient id="logo-stroke" x1="5" y1="4" x2="35" y2="37">
          <stop stopColor="#8df0dd" />
          <stop offset="0.52" stopColor="#aa96fb" />
          <stop offset="1" stopColor="#e8c884" />
        </linearGradient>
      </defs>
      <path
        d="M20 3.2 33.7 11v18L20 36.8 6.3 29v-18Z"
        stroke="url(#logo-stroke)"
        strokeWidth="1.2"
      />
      <path
        d="M20 3.2v16.9m0 0 13.7 7.9M20 20.1 6.3 28m13.7-7.9L6.3 11m13.7 9.1 13.7-9.1"
        stroke="url(#logo-stroke)"
        strokeWidth="1.1"
        strokeOpacity="0.8"
      />
      <circle cx="20" cy="20.1" r="3" fill="#e8c884" />
      <circle cx="20" cy="20.1" r="6" stroke="#e8c884" strokeOpacity="0.25" />
      <circle cx="20" cy="3.2" r="1.6" fill="#8df0dd" />
      <circle cx="33.7" cy="29" r="1.6" fill="#aa96fb" />
      <circle cx="6.3" cy="29" r="1.6" fill="#e8c884" />
    </svg>
  );
}
