import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../hooks/useAuth';
import type { MatchUser } from '../components/MatchRow';

interface Message {
  id: number;
  sender_id: number;
  text: string;
  created_at: string;
}

interface MessagesResponse {
  messages: Message[];
}

interface SendResponse {
  message: Message;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function ChatScreen() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user: currentUser } = useAuth();

  const matchId = parseInt(id || '0', 10);

  const [otherUser, setOtherUser] = useState<MatchUser | undefined>(
    () => (location.state as { otherUser?: MatchUser } | null)?.otherUser
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastMessageIdRef = useRef(0);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Keep lastMessageIdRef synced with messages
  useEffect(() => {
    if (messages.length > 0) {
      lastMessageIdRef.current = messages[messages.length - 1].id;
    }
  }, [messages]);

  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({
      behavior: smooth ? 'smooth' : 'auto',
    });
  }, []);

  // Fetch messages from the API
  const fetchMessages = useCallback(async () => {
    const data = await api.get<MessagesResponse>(
      `/api/messages/${matchId}`
    );
    return data.messages;
  }, [matchId]);

  // Fetch other user info if not passed via navigation state
  useEffect(() => {
    if (otherUser) return;
    api
      .get<{ matches: Array<{ id: number; user: MatchUser }> }>('/api/matches')
      .then((data) => {
        const match = data.matches.find((m) => m.id === matchId);
        if (match) setOtherUser(match.user);
      })
      .catch(() => {
        // Silently fail — header will just show "Chat"
      });
  }, [matchId, otherUser]);

  // Initial message load
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const msgs = await fetchMessages();
        if (!cancelled) {
          setMessages(msgs);
          lastMessageIdRef.current =
            msgs.length > 0 ? msgs[msgs.length - 1].id : 0;
        }
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error ? err.message : 'Failed to load messages';
          setError(msg);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [fetchMessages]);

  // Scroll to bottom after initial load
  useEffect(() => {
    if (!isLoading && messages.length > 0) {
      // Use 'auto' (instant) for initial load, 'smooth' for subsequent
      scrollToBottom(false);
    }
  }, [isLoading, messages.length, scrollToBottom]);

  // Poll for new messages every 5 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const allMessages = await fetchMessages();
        const newMsgs = allMessages.filter(
          (m) => m.id > lastMessageIdRef.current
        );
        if (newMsgs.length > 0) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const trulyNew = newMsgs.filter((m) => !existingIds.has(m.id));
            if (trulyNew.length === 0) return prev;
            return [...prev, ...trulyNew];
          });
        }
      } catch {
        // Silently ignore poll errors
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchMessages]);

  // Send a message
  const handleSend = async () => {
    const text = newMessage.trim();
    if (!text || isSending || !currentUser) return;

    setIsSending(true);

    // Optimistic UI
    const tempId = -Date.now();
    const optimistic: Message = {
      id: tempId,
      sender_id: currentUser.id,
      text,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic]);
    setNewMessage('');

    try {
      const data = await api.post<SendResponse>(`/api/messages/${matchId}`, {
        text,
      });
      // Replace optimistic with confirmed message
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? data.message : m))
      );
    } catch (err) {
      // Remove optimistic message on failure
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setNewMessage(text); // Restore text so user can retry
      alert(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Scroll to bottom when messages change (new ones arriving)
  const prevMessageCount = useRef(0);
  useEffect(() => {
    if (messages.length > prevMessageCount.current) {
      scrollToBottom();
    }
    prevMessageCount.current = messages.length;
  }, [messages, scrollToBottom]);

  // --- Error state (including 403) ---
  if (error) {
    const is403 =
      error.includes('403') ||
      error.toLowerCase().includes('not authorized');
    return (
      <div className="flex min-h-screen flex-col">
        <div className="flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3">
          <button
            onClick={() => navigate('/matches')}
            className="font-medium text-orange-600"
          >
            ← Back
          </button>
        </div>
        <div className="flex flex-1 items-center justify-center px-4">
          <div className="text-center">
            <div className="text-5xl">{is403 ? '🔒' : '😕'}</div>
            <p className="mt-3 text-sm text-gray-600">{error}</p>
            <button
              onClick={() => navigate('/matches')}
              className="mt-4 rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white shadow"
            >
              Back to Matches
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Loading state ---
  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col">
        <div className="flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3">
          <button
            onClick={() => navigate('/matches')}
            className="font-medium text-orange-600"
          >
            ← Back
          </button>
          <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
        </div>
        <div className="flex flex-1 items-center justify-center">
          <p className="animate-pulse text-gray-400">Loading messages...</p>
        </div>
      </div>
    );
  }

  // Header content
  const headerPhoto =
    otherUser && otherUser.photos.length > 0 ? otherUser.photos[0] : null;
  const headerInitials = otherUser ? getInitials(otherUser.name) : '';

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3">
        <button
          onClick={() => navigate('/matches')}
          className="flex-shrink-0 font-medium text-orange-600"
        >
          ← Back
        </button>
        {headerPhoto ? (
          <img
            src={headerPhoto}
            alt={otherUser?.name}
            className="h-8 w-8 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-red-500">
            <span className="text-xs font-bold text-white">
              {headerInitials}
            </span>
          </div>
        )}
        <span className="truncate font-semibold text-gray-900">
          {otherUser?.name || 'Chat'}
        </span>
      </div>

      {/* Messages */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto px-4 py-3"
      >
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <div className="text-5xl">👋</div>
              <p className="mt-3 text-gray-500">
                No messages yet — say hello!
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2 pb-2">
            {messages.map((msg) => {
              const isMine = currentUser
                ? msg.sender_id === currentUser.id
                : false;
              return (
                <div
                  key={msg.id}
                  className={`flex ${
                    isMine ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                      isMine
                        ? 'rounded-br-md bg-gradient-to-r from-orange-500 to-amber-500 text-white'
                        : 'rounded-bl-md bg-white text-gray-800 shadow-sm'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">
                      {msg.text}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Message input */}
      <div className="sticky bottom-0 border-t border-gray-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-sm focus:border-orange-400 focus:outline-none focus:ring-1 focus:ring-orange-400"
            maxLength={1000}
            disabled={isSending}
          />
          <button
            onClick={handleSend}
            disabled={!newMessage.trim() || isSending}
            className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-white transition-opacity disabled:opacity-50"
            aria-label="Send message"
          >
            <span className="text-lg">📨</span>
          </button>
        </div>
      </div>
    </div>
  );
}
