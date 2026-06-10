import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Loader2, X } from 'lucide-react';

import { fetchPendingRequests, respondToChatRequest } from '../api/chatRequests';

export default function PendingInvites({ onSelectUser }) {
  const queryClient = useQueryClient();

  const { data: pending = [], isLoading } = useQuery({
    queryKey: ['pendingRequests'],
    queryFn: fetchPendingRequests,
    refetchInterval: 30_000,
  });

  const respondMutation = useMutation({
    mutationFn: ({ requestId, status }) => respondToChatRequest(requestId, status),
    onSuccess: (updated, { status }) => {
      queryClient.invalidateQueries({ queryKey: ['pendingRequests'] });
      queryClient.invalidateQueries({ queryKey: ['connectionStatus'] });
      queryClient.invalidateQueries({ queryKey: ['friends'] });

      if (status === 'accepted') {
        onSelectUser?.({
          id: updated.senderId,
          username: updated.senderUsername,
        });
      }
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Pending Invites
        </h3>
        {pending.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
            <Bell className="h-3 w-3" />
            {pending.length}
          </span>
        )}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-4 text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      )}

      {!isLoading && pending.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 py-4 text-center text-xs text-slate-400">
          No pending invitations
        </p>
      )}

      <div className="max-h-44 space-y-2 overflow-y-auto">
        {pending.map((request) => (
          <div
            key={request.id}
            className="rounded-lg border border-slate-100 bg-white p-3"
          >
            <p className="text-sm font-medium text-slate-800">
              {request.senderUsername || `User #${request.senderId}`}
            </p>
            <p className="mb-2 text-[11px] text-slate-400">
              Wants to connect with you
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={respondMutation.isPending}
                onClick={() =>
                  respondMutation.mutate({
                    requestId: request.id,
                    status: 'accepted',
                  })
                }
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-60"
              >
                <Check className="h-3 w-3" />
                Accept
              </button>
              <button
                type="button"
                disabled={respondMutation.isPending}
                onClick={() =>
                  respondMutation.mutate({
                    requestId: request.id,
                    status: 'rejected',
                  })
                }
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60"
              >
                <X className="h-3 w-3" />
                Decline
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
