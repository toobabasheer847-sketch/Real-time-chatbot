import { MessageSquareCode, Sparkles } from 'lucide-react';

const SIZES = {
  sm: {
    box: 'h-9 w-9 rounded-xl',
    icon: 'h-4 w-4',
    sparkle: 'h-2.5 w-2.5 -right-0.5 -top-0.5',
  },
  md: {
    box: 'h-11 w-11 rounded-xl',
    icon: 'h-5 w-5',
    sparkle: 'h-3 w-3 -right-0.5 -top-0.5',
  },
  lg: {
    box: 'h-16 w-16 rounded-2xl',
    icon: 'h-8 w-8',
    sparkle: 'h-4 w-4 -right-1 -top-1',
  },
  xl: {
    box: 'h-20 w-20 rounded-2xl',
    icon: 'h-10 w-10',
    sparkle: 'h-5 w-5 -right-1 -top-1',
  },
};

export default function TalkFlowLogo({
  size = 'md',
  animated = false,
  className = '',
}) {
  const s = SIZES[size] ?? SIZES.md;

  return (
    <div
      className={`relative shrink-0 ${animated ? 'animate-logo-float' : ''} ${className}`}
    >
      <div
        className={`flex items-center justify-center bg-linear-to-br from-indigo-500 via-indigo-600 to-purple-600 shadow-lg shadow-indigo-500/30 ring-1 ring-white/20 ${s.box}`}
      >
        <MessageSquareCode
          className={`text-white ${s.icon}`}
          strokeWidth={2.25}
        />
      </div>
      <span
        className={`absolute flex items-center justify-center rounded-full bg-linear-to-br from-violet-400 to-fuchsia-500 shadow-md ring-2 ring-white ${s.sparkle}`}
      >
        <Sparkles className="h-[55%] w-[55%] text-white" strokeWidth={2.5} />
      </span>
    </div>
  );
}
