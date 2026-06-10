import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Search, UserPlus } from 'lucide-react';

import { fetchConnectionStatus, sendChatRequest } from '../api/chatRequests';
import { searchUsers } from '../api/users';
import { displayName } from '../utils/avatarUrl';
import UserAvatar from './UserAvatar';

function ConnectionButton({
  status,
  isLoading,
  isSending,
  onSend,
  onSelectUser,
  user,
}) {
  if (isLoading) {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-500">
        <Loader2 className="h-3 w-3 animate-spin" />
        Checking...
      </span>
    );
  }

  if (status === 'accepted') {
    return (
      <button
        type="button"
        onClick={() => onSelectUser(user)}
        className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
      >
        Chat
      </button>
    );
  }

  if (status === 'pending') {
    return (
      <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
        Pending...
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onSend}
      disabled={isSending}
      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
    >
      <UserPlus className="h-3 w-3" />
      Send Request
    </button>
  );
}

function SearchResultRow({ user, onSelectUser }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['connectionStatus', user.id],
    queryFn: () => fetchConnectionStatus(user.id),
    enabled: Boolean(user.id),
  });

  const sendMutation = useMutation({
    mutationFn: () => sendChatRequest(user.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connectionStatus', user.id] });
      queryClient.invalidateQueries({ queryKey: ['pendingRequests'] });
    },
  });

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-white px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <UserAvatar user={user} size="sm" showOnline />
        <div className="min-w-0 text-left">
          <p className="truncate text-sm font-medium text-slate-800">
            {displayName(user)}
          </p>
          <p className="text-[11px] text-slate-400">
            {user.isOnline ? 'Online' : 'Offline'}
          </p>
        </div>
      </div>
      <ConnectionButton
        status={data?.status}
        isLoading={isLoading}
        isSending={sendMutation.isPending}
        user={user}
        onSelectUser={onSelectUser}
        onSend={() => sendMutation.mutate()}
      />
    </div>
  );
}

export default function ConnectSidebar({ onSelectUser }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['userSearch', debouncedQuery],
    queryFn: () => searchUsers(debouncedQuery),
    enabled: debouncedQuery.length >= 1,
  });

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Search & Connect
        </h3>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      <div className="max-h-44 space-y-2 overflow-y-auto">
        {isFetching && (
          <div className="flex items-center justify-center py-4 text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        )}

        {!isFetching && debouncedQuery && results.length === 0 && (
          <p className="py-3 text-center text-xs leading-relaxed text-slate-400">
            No users found. They must sign up first, then you can send a request.
          </p>
        )}

        {results.map((user) => (
          <SearchResultRow
            key={user.id}
            user={user}
            onSelectUser={onSelectUser}
          />
        ))}
      </div>
    </div>
  );
}
