import { formatMessageTime, getMessageCreatedAt } from '../utils/formatMessageTime';
import UserAvatar from './UserAvatar';

function MessageTimestamp({ message }) {
  const label = formatMessageTime(getMessageCreatedAt(message));
  if (!label) return null;

  return <span className="text-[11px] text-slate-400">{label}</span>;
}

export default function MessageBubble({ message, myId, myUser, peerUser }) {
  const isOwn = Number(message.senderId) === Number(myId);
  const avatarUser = isOwn ? myUser : peerUser;

  return (
    <div className={`w-full flex mb-4 animate-fade-in-up ${isOwn ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex items-end gap-3 ${isOwn ? 'flex-row-reverse' : ''}`}>
        <UserAvatar user={avatarUser} size="sm" />
        <div className={`flex flex-col gap-1 ${isOwn ? 'items-end' : 'items-start'}`}>
          <div
            className={
              isOwn
                ? 'min-w-[120px] max-w-[70%] px-4 py-2.5 rounded-2xl shadow-sm break-words whitespace-pre-wrap block text-left rounded-br-md bg-linear-to-br from-blue-600 to-indigo-600 text-white'
                : 'min-w-[120px] max-w-[70%] px-4 py-2.5 rounded-2xl shadow-sm break-words whitespace-pre-wrap block text-left rounded-bl-md border border-slate-200/80 bg-slate-50 text-slate-800'
            }
          >
            <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">
              {message.content}
            </p>
          </div>
          <MessageTimestamp message={message} />
        </div>
      </div>
    </div>
  );
}
