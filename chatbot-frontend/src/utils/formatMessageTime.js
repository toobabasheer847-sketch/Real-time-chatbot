/**
 * Format a message timestamp for display in the browser's local timezone.
 */
export function formatMessageTime(dateInput) {
  if (!dateInput) return '';
  try {
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

/** Resolve createdAt from API/socket payloads (camelCase or snake_case). */
export function getMessageCreatedAt(message) {
  return message?.createdAt ?? message?.created_at ?? null;
}

function messageTimeValue(message) {
  const raw = getMessageCreatedAt(message);
  if (!raw) return 0;
  const time = new Date(raw).getTime();
  return Number.isNaN(time) ? 0 : time;
}

/** Sort messages chronologically for the chat thread. */
export function sortMessagesByTime(messages) {
  return [...messages].sort(
    (a, b) => messageTimeValue(a) - messageTimeValue(b),
  );
}
