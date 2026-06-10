import { Bot, User } from 'lucide-react';

import { displayName, resolveAvatarUrl } from '../utils/avatarUrl';

export default function UserAvatar({
  user,
  size = 'md',
  showOnline = false,
  className = '',
}) {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-12 w-12',
  };

  const src = resolveAvatarUrl(user?.profilePic);
  const isBot = user?.isBot || user?.email === 'ai@talkflow.local';
  const online = showOnline && user?.isOnline;

  return (
    <div className={`relative shrink-0 ${className}`}>
      <div
        className={`flex items-center justify-center overflow-hidden rounded-xl bg-linear-to-br from-slate-600 to-slate-700 shadow-md ${sizes[size] ?? sizes.md} ${isBot ? 'from-violet-600 to-indigo-600' : ''}`}
        title={displayName(user)}
      >
        {src ? (
          <img
            src={src}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : isBot ? (
          <Bot className="h-1/2 w-1/2 text-white" />
        ) : (
          <User className="h-1/2 w-1/2 text-white" strokeWidth={2} />
        )}
      </div>
      {showOnline && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
            online ? 'bg-emerald-500' : 'bg-slate-300'
          }`}
        />
      )}
    </div>
  );
}
