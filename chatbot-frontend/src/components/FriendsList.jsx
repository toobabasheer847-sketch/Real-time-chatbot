import { useQuery } from '@tanstack/react-query';
import { Loader2, MessageCircle } from 'lucide-react';

import { fetchFriends } from '../api/friends';
import { displayName } from '../utils/avatarUrl';
import UserAvatar from './UserAvatar';

export default function FriendsList({
  selectedPeerId,
  onSelectUser,
  unreadCounts = {},
}) {
  const { data: friends = [], isLoading } = useQuery({
    queryKey: ['friends'],
    queryFn: fetchFriends,
    refetchInterval: 60_000,
  });

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        Active Chats
      </h3>

      <div className="max-h-52 space-y-1.5 overflow-y-auto">
        {isLoading && (
          <div className="flex justify-center py-4 text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        )}

        {!isLoading && friends.length === 0 && (
          <p className="py-3 text-center text-xs text-slate-400">
            Your active chats will appear here after you connect with someone.
          </p>
        )}

        {friends.map((friend) => {
          const isSelected = Number(selectedPeerId) === Number(friend.id);
          const unread = unreadCounts[friend.id] ?? 0;

          return (
            <button
              key={friend.id}
              type="button"
              onClick={() => onSelectUser(friend)}
              className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition ${
                isSelected
                  ? 'border-indigo-200 bg-indigo-50'
                  : 'border-slate-100 bg-white hover:border-indigo-100 hover:bg-slate-50'
              }`}
            >
              <UserAvatar user={friend} size="sm" showOnline />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800">
                  {displayName(friend)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {friend.isOnline ? 'Online' : 'Offline'}
                </p>
              </div>
              {unread > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
              <MessageCircle
                className={`h-4 w-4 shrink-0 ${isSelected ? 'text-indigo-600' : 'text-slate-300'}`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
