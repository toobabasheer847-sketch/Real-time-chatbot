import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Lock, LogOut, Send, Settings, UserPlus } from 'lucide-react';

import { fetchConnectionStatus, sendChatRequest } from '../api/chatRequests';
import { fetchFriends } from '../api/friends';
import { fetchChatHistory, sendMessageHttp } from '../api/messages';
import { BRAND_NAME, BRAND_TAGLINE } from '../config';
import { useAuth } from '../context/AuthContext';
import { useWebSocket } from '../hooks/useWebSocket';
import { displayName } from '../utils/avatarUrl';
import { sortMessagesByTime } from '../utils/formatMessageTime';
import ConnectSidebar from './ConnectSidebar';
import FriendsList from './FriendsList';
import InviteParticipant from './InviteParticipant';
import MessageBubble from './MessageBubble';
import PendingInvites from './PendingInvites';
import ProfileSettingsModal from './ProfileSettingsModal';
import TalkFlowLogo from './TalkFlowLogo';
import ToastStack from './ToastStack';
import TypingIndicator from './TypingIndicator';
import UserAvatar from './UserAvatar';

const TOAST_TTL_MS = 5000;
const TYPING_EMIT_MS = 400;
const TYPING_STOP_MS = 2000;

function appendUniqueMessage(prev, message) {
  if (prev.some((m) => m.id === message.id)) return prev;
  return [...prev, message];
}

function nextToastId() {
  return `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function ChatWindow() {
  const { user, token, logout } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef(null);
  const typingStopTimerRef = useRef(null);
  const lastTypingEmitRef = useRef(0);
  const isTypingRef = useRef(false);

  const [selectedPeer, setSelectedPeer] = useState(null);
  const [input, setInput] = useState('');
  const [liveMessages, setLiveMessages] = useState([]);
  const [peerIsTyping, setPeerIsTyping] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [toasts, setToasts] = useState([]);
  const [profileOpen, setProfileOpen] = useState(false);

  const myId = Number(user?.id);
  const canInviteParticipants = user?.role === 'admin';
  const peerId = Number(selectedPeer?.id) || null;
  const peerLabel = displayName(selectedPeer);

  const { data: friends = [] } = useQuery({
    queryKey: ['friends'],
    queryFn: fetchFriends,
    staleTime: 0,
  });

  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: ['friends'] });
    queryClient.invalidateQueries({ queryKey: ['pendingRequests'] });
  }, [queryClient]);

  const onboardingHandledRef = useRef(false);

  const pushToast = useCallback((title, body) => {
    const id = nextToastId();
    setToasts((prev) => [...prev, { id, title, body }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_TTL_MS);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    if (selectedPeer || friends.length === 0) return;

    const fromOnboarding = location.state?.fromOnboarding;
    const inviterId = location.state?.inviterId;

    let peer = null;
    if (fromOnboarding && inviterId) {
      peer = friends.find((f) => Number(f.id) === Number(inviterId));
    }
    if (!peer && fromOnboarding) {
      peer = friends.find((f) => Number(f.id) !== Number(user?.id));
    }
    if (!peer) {
      peer = friends[0];
    }

    if (peer) {
      setSelectedPeer(peer);
      if (fromOnboarding && !onboardingHandledRef.current) {
        onboardingHandledRef.current = true;
        pushToast(
          `You're connected with ${displayName(peer)}`,
          'Your workspace is ready — start chatting.',
        );
      }
    }
  }, [
    friends,
    selectedPeer,
    location.state?.fromOnboarding,
    location.state?.inviterId,
    user?.id,
    pushToast,
  ]);

  const selectPeer = useCallback((peer) => {
    setSelectedPeer(peer);
    setPeerIsTyping(false);
    if (peer?.id) {
      setUnreadCounts((prev) => {
        if (!prev[peer.id]) return prev;
        const next = { ...prev };
        delete next[peer.id];
        return next;
      });
    }
  }, []);

  const { data: connectionData } = useQuery({
    queryKey: ['connectionStatus', peerId],
    queryFn: () => fetchConnectionStatus(peerId),
    enabled: Boolean(peerId),
  });

  const connectionStatus = connectionData?.status ?? null;
  const canChat = connectionStatus === 'accepted';
  const canSendChatRequest =
    Boolean(peerId && peerId !== user?.id) && connectionStatus === 'no_connection';

  const sendRequestMutation = useMutation({
    mutationFn: () => sendChatRequest(peerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connectionStatus', peerId] });
      queryClient.invalidateQueries({ queryKey: ['pendingRequests'] });
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: sendMessageHttp,
  });

  const {
    data: history = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['messages', peerId],
    queryFn: () => fetchChatHistory(myId, peerId),
    staleTime: 30_000,
    enabled: Boolean(peerId && myId),
  });

  useEffect(() => {
    setLiveMessages([]);
    setPeerIsTyping(false);
  }, [peerId]);

  const handleReceiveMessage = useCallback(
    (message) => {
      const fromPeer = Number(message.senderId) === Number(peerId);
      const toMe = Number(message.receiverId) === myId;

      if (fromPeer && toMe) {
        setLiveMessages((prev) => appendUniqueMessage(prev, message));
        queryClient.invalidateQueries({ queryKey: ['messages', peerId] });
      }
    },
    [peerId, myId, queryClient],
  );

  const handleMessageNotification = useCallback(
    (payload) => {
      const message = payload?.message ?? payload;
      const senderId = Number(payload?.senderId ?? message?.senderId);
      if (!senderId || senderId === myId) return;

      const senderName = payload?.senderUsername ?? 'Someone';
      const activeWithSender = Number(peerId) === senderId;

      if (!activeWithSender) {
        setUnreadCounts((prev) => ({
          ...prev,
          [senderId]: (prev[senderId] ?? 0) + 1,
        }));
        pushToast(
          `New message from ${senderName}`,
          message?.content?.slice(0, 120) ?? '',
        );
      }
    },
    [peerId, myId, pushToast],
  );

  const handleMessageSent = useCallback((message) => {
    setLiveMessages((prev) => {
      const withoutTemp = prev.filter(
        (m) =>
          !String(m.id).startsWith('temp-') ||
          m.content !== message.content ||
          Number(m.senderId) !== Number(message.senderId),
      );
      return appendUniqueMessage(withoutTemp, message);
    });
  }, []);

  const handleNewChatRequest = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['pendingRequests'] });
    queryClient.invalidateQueries({ queryKey: ['connectionStatus'] });
  }, [queryClient]);

  const handleChatRequestAccepted = useCallback(
    (request) => {
      queryClient.invalidateQueries({ queryKey: ['connectionStatus'] });
      queryClient.invalidateQueries({ queryKey: ['pendingRequests'] });
      queryClient.invalidateQueries({ queryKey: ['friends'] });

      const otherId =
        Number(request.senderId) === myId
          ? request.receiverId
          : request.senderId;

      if (Number(peerId) === Number(otherId)) {
        queryClient.invalidateQueries({ queryKey: ['connectionStatus', peerId] });
      }
    },
    [queryClient, peerId, myId],
  );

  const handleMessageBlocked = useCallback(() => {
    setLiveMessages((prev) => prev.filter((m) => !String(m.id).startsWith('temp-')));
  }, []);

  const handleTypingState = useCallback(
    (data) => {
      if (Number(data?.senderId) !== Number(peerId)) return;
      setPeerIsTyping(Boolean(data?.isTyping));
    },
    [peerId],
  );

  const handlePresenceUpdate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['friends'] });
    queryClient.invalidateQueries({ queryKey: ['userSearch'] });
  }, [queryClient]);

  const wsHandlers = useMemo(
    () => ({
      receive_message: handleReceiveMessage,
      message_notification: handleMessageNotification,
      message_sent: handleMessageSent,
      new_chat_request: handleNewChatRequest,
      chat_request_accepted: handleChatRequestAccepted,
      message_blocked: handleMessageBlocked,
      typing_state: handleTypingState,
      presence_update: handlePresenceUpdate,
    }),
    [
      handleReceiveMessage,
      handleMessageNotification,
      handleMessageSent,
      handleNewChatRequest,
      handleChatRequestAccepted,
      handleMessageBlocked,
      handleTypingState,
      handlePresenceUpdate,
    ],
  );

  const { isConnected, connectionState, reconnectAttempt, sendEvent } =
    useWebSocket(token, wsHandlers);

  const emitTyping = useCallback(
    (isTyping) => {
      if (!peerId || !canChat) return;
      sendEvent('typing_state', { receiverId: peerId, isTyping });
    },
    [peerId, canChat, sendEvent],
  );

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInput(value);

    if (!peerId || !canChat) return;

    const now = Date.now();
    if (!isTypingRef.current && value.trim()) {
      isTypingRef.current = true;
      emitTyping(true);
      lastTypingEmitRef.current = now;
    } else if (value.trim() && now - lastTypingEmitRef.current > TYPING_EMIT_MS) {
      emitTyping(true);
      lastTypingEmitRef.current = now;
    }

    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        emitTyping(false);
      }
    }, TYPING_STOP_MS);

    if (!value.trim() && isTypingRef.current) {
      isTypingRef.current = false;
      emitTyping(false);
    }
  };

  useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
      if (isTypingRef.current) emitTyping(false);
    };
  }, [peerId, emitTyping]);

  const historyIds = useMemo(() => new Set(history.map((m) => m.id)), [history]);

  const displayMessages = useMemo(() => {
    const sessionOnly = liveMessages.filter((m) => !historyIds.has(m.id));
    return sortMessagesByTime([...history, ...sessionOnly]);
  }, [history, liveMessages, historyIds]);

  useEffect(() => {
    const behavior = displayMessages.length <= 2 ? 'instant' : 'smooth';
    const frameId = requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
    });
    return () => cancelAnimationFrame(frameId);
  }, [displayMessages, peerIsTyping]);

  const handleSend = async (e) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || !peerId || !canChat || !myId) return;

    if (isTypingRef.current) {
      isTypingRef.current = false;
      emitTyping(false);
    }

    const clientTag = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimisticUserMessage = {
      id: clientTag,
      clientTag,
      senderId: myId,
      receiverId: peerId,
      content: trimmed,
      createdAt: new Date().toISOString(),
      pending: !isConnected,
    };

    setInput('');
    setLiveMessages((prev) => [...prev, optimisticUserMessage]);

    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });

    const payload = {
      senderId: String(myId),
      receiverId: String(peerId),
      content: trimmed,
    };
    try {
      const saved = await sendMessageMutation.mutateAsync(payload);
      setLiveMessages((prev) => {
        const withoutTemp = prev.filter((msg) => msg.clientTag !== clientTag);
        return appendUniqueMessage(withoutTemp, saved);
      });
      queryClient.invalidateQueries({ queryKey: ['messages', peerId] });
    } catch (err) {
      setLiveMessages((prev) => prev.filter((msg) => msg.clientTag !== clientTag));
      pushToast(
        'Message not sent',
        err?.response?.data?.error || 'Could not deliver message. Please try again.',
      );
    }
  };

  const canSend =
    canChat && input.trim().length > 0 && Boolean(peerId);

  const isBotTypingLocked = Boolean(selectedPeer?.isBot && peerIsTyping);

  return (
    <div className="flex h-full max-h-full w-full flex-col overflow-hidden bg-linear-to-br from-slate-100 via-indigo-50/30 to-violet-50/40 p-3 sm:p-4">
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <ProfileSettingsModal open={profileOpen} onClose={() => setProfileOpen(false)} />

      <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-indigo-200/40 ring-1 ring-slate-900/5">
        <header className="shrink-0 border-b border-indigo-100/80 bg-linear-to-r from-indigo-600 via-indigo-600 to-violet-600 px-4 py-4 sm:px-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <TalkFlowLogo size="md" />
              <div className="text-left">
                <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                  {BRAND_NAME}
                </h1>
                <p className="text-xs font-medium text-indigo-100/90 sm:text-[13px]">
                  Secure Real-time Messaging
                </p>
                <p className="mt-0.5 hidden text-[11px] text-indigo-200/80 sm:block">
                  {BRAND_TAGLINE}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Profile</span>
              </button>
              <span className="hidden rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white sm:inline">
                {user?.email}
              </span>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          </div>
        </header>

        <div className="shrink-0 space-y-4 border-b border-slate-100 bg-slate-50/60 px-4 py-4 sm:px-5">
          {canInviteParticipants && <InviteParticipant />}
          <FriendsList
            selectedPeerId={peerId}
            onSelectUser={selectPeer}
            unreadCounts={unreadCounts}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <ConnectSidebar onSelectUser={selectPeer} />
            <PendingInvites onSelectUser={selectPeer} />
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-white px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <UserAvatar user={selectedPeer ?? user} size="md" showOnline={Boolean(selectedPeer)} />
            <div className="text-left">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active chat
              </p>
              <h2 className="text-sm font-semibold text-slate-900">{peerLabel}</h2>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    isConnected
                      ? 'bg-emerald-500'
                      : connectionState === 'reconnecting' || connectionState === 'connecting'
                        ? 'bg-amber-500'
                        : 'bg-slate-400'
                  }`}
                />
                {isConnected
                  ? 'Connected'
                  : connectionState === 'reconnecting'
                    ? `Reconnecting (${reconnectAttempt}/10)`
                    : 'Connecting...'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {peerId && connectionStatus && (
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                  connectionStatus === 'accepted'
                    ? 'bg-emerald-50 text-emerald-700'
                    : connectionStatus === 'pending'
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {connectionStatus === 'accepted'
                  ? 'Connected'
                  : connectionStatus === 'pending'
                    ? 'Pending'
                    : 'Not connected'}
              </span>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 scroll-smooth">
          {!peerId && (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <TalkFlowLogo size="xl" animated className="mb-6" />
              <h2 className="text-lg font-semibold text-slate-800">
                Select a friend or search for a user
              </h2>
              <p className="mt-2 max-w-sm text-sm text-slate-500">
                Chat with TalkFlow AI instantly, or connect with others via friend requests.
              </p>
            </div>
          )}

          {peerId && isLoading && (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
              <p className="text-sm">Loading conversation...</p>
            </div>
          )}

          {peerId && isError && (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
              <p className="text-sm font-medium text-red-600">
                Could not load chat history
              </p>
              <p className="text-xs text-slate-500">
                {error?.response?.data?.error ||
                  error?.message ||
                  'Check that the Go backend is running.'}
              </p>
            </div>
          )}

          {peerId && !isLoading && !isError && (
            <div className="flex flex-col gap-4">
              {displayMessages.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-400">
                  No messages yet. Say hello to {peerLabel}!
                </p>
              )}

              {displayMessages.map((message) => (
                <MessageBubble
                  key={message.id ?? `${message.senderId}-${message.createdAt}`}
                  message={message}
                  myId={myId}
                  myUser={user}
                  peerUser={selectedPeer}
                />
              ))}

              {peerIsTyping && <TypingIndicator user={selectedPeer} />}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <footer className="shrink-0 border-t border-slate-100 bg-slate-50/50 p-4 sm:p-5">
          {!peerId ? (
            <p className="text-center text-xs text-slate-500">
              Pick a friend from My Friends or use Search &amp; Connect.
            </p>
          ) : !canChat ? (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200/80 bg-amber-50/80 px-4 py-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100">
                <Lock className="h-4 w-4 text-amber-700" />
              </div>
              <div className="min-w-0 flex-1 text-left">
                <p className="text-sm font-medium text-amber-900">Chat locked</p>
                <p className="mt-1 text-xs leading-relaxed text-amber-800/90">
                  {connectionStatus === 'pending'
                    ? `Waiting for ${peerLabel} to accept your request.`
                    : `Send a connection request to ${peerLabel} before messaging.`}
                </p>
                {canSendChatRequest && (
                  <button
                    type="button"
                    onClick={() => sendRequestMutation.mutate()}
                    disabled={sendRequestMutation.isPending || !isConnected}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {sendRequestMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" />
                    )}
                    Send request to {peerLabel}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSend} className="flex items-end gap-3">
              <input
                type="text"
                value={input}
                onChange={handleInputChange}
                placeholder="Type your message here..."
                disabled={isBotTypingLocked}
                className="w-full flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[15px] text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                autoComplete="off"
              />
              <button
                type="submit"
                disabled={!canSend}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-indigo-500/30 transition hover:from-blue-500 hover:to-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:px-5"
                aria-label="Send message"
              >
                <Send className="h-5 w-5" />
                <span className="hidden pl-2 text-sm font-medium sm:inline">Send</span>
              </button>
            </form>
          )}
          {!isConnected && peerId && (
            <p className="mt-2 text-center text-xs text-amber-600">
              Reconnecting in background. You can continue typing.
            </p>
          )}
        </footer>
      </div>
    </div>
  );
}
