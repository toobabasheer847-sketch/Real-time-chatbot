import UserAvatar from './UserAvatar';
import { displayName } from '../utils/avatarUrl';

export default function TypingIndicator({ user }) {
  const name = displayName(user);

  return (
    <div
      className="flex items-end gap-3 animate-fade-in-up px-1"
      aria-live="polite"
      aria-label={`${name} is typing`}
    >
      <UserAvatar user={user} size="sm" />
      <div className="rounded-2xl rounded-bl-md border border-slate-200/80 bg-slate-50 px-4 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full bg-slate-400 animate-bounce-dot"
            style={{ animationDelay: '0ms' }}
          />
          <span
            className="h-2 w-2 rounded-full bg-slate-400 animate-bounce-dot"
            style={{ animationDelay: '150ms' }}
          />
          <span
            className="h-2 w-2 rounded-full bg-slate-400 animate-bounce-dot"
            style={{ animationDelay: '300ms' }}
          />
        </div>
        <p className="mt-1.5 text-xs font-medium text-slate-500">{name} is typing...</p>
      </div>
    </div>
  );
}
