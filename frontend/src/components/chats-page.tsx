import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Circle,
  Copy,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Send,
  UserRound,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sidebar } from "@/components/home-dashboard";
import type { ChatConnection, ChatConversation, ChatMessage, ChatTone } from "@/data/chats-data";
import {
  connectionQueryKeys,
  getAcceptedConnections,
  type ConnectionDto,
} from "@/lib/connection-api";
import { useAuth } from "@/lib/auth-context";
import {
  chatQueryKeys,
  getConversations,
  getMessages,
  markConversationRead,
  openConversation,
  pinConversation,
  sendChatMessage,
  type ConversationDto,
  type MessagePageDto,
} from "@/lib/chat-api";

const avatarTones = {
  cyan: "border-cyan/45 bg-cyan/15 text-cyan",
  violet: "border-violet/50 bg-violet/15 text-[#c7baff]",
  magenta: "border-magenta/45 bg-magenta/15 text-magenta",
  amber: "border-[#f6ca74]/45 bg-[#f6ca74]/10 text-[#f6ca74]",
} as const;

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function toneFor(id: number): ChatTone {
  const tones: ChatTone[] = ["cyan", "violet", "magenta", "amber"];
  return tones[Math.abs(id) % tones.length] ?? "cyan";
}

function formatTime(value: string | null) {
  return value
    ? new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : "";
}

function formatDate(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
}

function recent(value: string | null) {
  if (!value) return false;
  return Date.now() - new Date(value).getTime() < 7 * 24 * 60 * 60 * 1000;
}

function toConversation(dto: ConversationDto): ChatConversation {
  const peer = dto.otherParticipant;
  return {
    id: dto.conversationId,
    peerId: peer.userId,
    name: peer.fullName,
    userId: peer.userCode,
    initials: initials(peer.fullName),
    tone: toneFor(peer.userId),
    profileImageUrl: peer.profileImageUrl,
    pinned: dto.isPinned,
    unread: dto.unreadCount,
    lastMessagePreview: dto.lastMessagePreview,
    lastMessageAt: dto.lastMessageAt ?? dto.updatedAt,
    messages: [],
  };
}

function toChatConnection(dto: ConnectionDto, currentUserId: number): ChatConnection {
  const peer = dto.sender.userId === currentUserId ? dto.receiver : dto.sender;
  return {
    userId: peer.userId,
    userCode: peer.userCode,
    fullName: peer.fullName,
    profileImageUrl: peer.profileImageUrl,
  };
}

function toChatMessage(dto: MessagePageDto["content"][number]): ChatMessage {
  return {
    id: dto.messageId,
    senderId: dto.sender.userId,
    senderName: dto.sender.fullName,
    text: dto.messageText,
    sentAt: dto.sentAt,
    deleted: dto.isDeleted,
  };
}

function Avatar({
  initials: label,
  tone,
  imageUrl,
  size = "md",
}: {
  initials: string;
  tone: ChatTone;
  imageUrl?: string | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = { sm: "h-9 w-9 text-[10px]", md: "h-11 w-11 text-xs", lg: "h-14 w-14 text-sm" };
  return (
    <span
      className={`relative grid ${sizes[size]} shrink-0 place-items-center overflow-hidden rounded-full border font-display font-semibold ${avatarTones[tone]}`}
    >
      {label}
      {imageUrl ? (
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : null}
    </span>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-border/80 bg-popover shadow-2xl shadow-black/40">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border/70 bg-popover/95 px-5 py-4 backdrop-blur">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </Button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function ConversationItem({
  conversation,
  selected,
  onClick,
  onPin,
}: {
  conversation: ChatConversation;
  selected: boolean;
  onClick: () => void;
  onPin: () => void;
}) {
  return (
    <div
      className={`group relative flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${selected ? "border-cyan/35 bg-cyan/10" : "border-transparent hover:border-border/70 hover:bg-surface/70"}`}
    >
      <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={onClick}>
        <Avatar
          initials={conversation.initials}
          tone={conversation.tone}
          imageUrl={conversation.profileImageUrl}
          size="sm"
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <strong className="truncate text-xs text-foreground">{conversation.name}</strong>
            <span className="shrink-0 text-[10px] text-muted-foreground">
              {formatTime(conversation.lastMessageAt)}
            </span>
          </span>
          <span className="mt-1 block truncate text-[10px] text-muted-foreground">
            {conversation.lastMessagePreview ?? "No messages yet"}
          </span>
          <span className="mt-1 block text-[9px] font-semibold tracking-wide text-muted-foreground/70">
            {conversation.userId}
          </span>
        </span>
      </button>
      <div className="absolute bottom-2 right-2 flex items-center gap-1">
        {conversation.unread > 0 ? (
          <span className="grid h-4 min-w-4 place-items-center rounded-full bg-cyan px-1 text-[9px] font-bold text-background">
            {conversation.unread}
          </span>
        ) : null}
        <button
          className={`rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-cyan group-hover:opacity-100 ${conversation.pinned ? "!opacity-100 text-cyan" : ""}`}
          onClick={(event) => {
            event.stopPropagation();
            onPin();
          }}
          aria-label={conversation.pinned ? "Unpin conversation" : "Pin conversation"}
        >
          <Pin size={12} className={conversation.pinned ? "fill-current" : ""} />
        </button>
      </div>
    </div>
  );
}

function NewChatModal({
  connections,
  conversations,
  loading,
  error,
  onClose,
  onSelect,
}: {
  connections: ChatConnection[];
  conversations: ChatConversation[];
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onSelect: (connection: ChatConnection) => void;
}) {
  const [query, setQuery] = useState("");
  const available = connections.filter((connection) =>
    `${connection.fullName} ${connection.userCode}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <Modal title="Start a new conversation" onClose={onClose}>
      <p className="text-xs leading-5 text-muted-foreground">
        Only accepted connections can message each other on SkillVia.
      </p>
      <div className="relative mt-4">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          size={15}
        />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search students or User ID"
          className="h-10 w-full rounded-lg border border-border bg-background/50 pl-9 pr-3 text-xs outline-none focus:border-cyan/50"
        />
      </div>
      <div className="mt-4 grid gap-2">
        {loading ? (
          <p className="p-4 text-center text-xs text-muted-foreground">
            Loading accepted connections…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="p-4 text-center text-xs text-destructive">
            {error}
          </p>
        ) : null}
        {!loading &&
          !error &&
          available.map((connection) => {
            const existing = conversations.find(
              (conversation) => conversation.peerId === connection.userId,
            );
            return (
              <button
                key={connection.userId}
                onClick={() => onSelect(connection)}
                className="flex items-center gap-3 rounded-xl border border-transparent p-3 text-left hover:border-cyan/25 hover:bg-cyan/8"
              >
                <Avatar
                  initials={initials(connection.fullName)}
                  tone={toneFor(connection.userId)}
                  imageUrl={connection.profileImageUrl}
                  size="sm"
                />
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs">{connection.fullName}</strong>
                  <span className="text-[10px] text-muted-foreground">
                    {connection.userCode} · {existing ? "Open conversation" : "Start conversation"}
                  </span>
                </span>
                <ChevronDown className="-rotate-90 text-muted-foreground" size={15} />
              </button>
            );
          })}
        {!loading && !error && available.length === 0 ? (
          <p className="p-4 text-center text-xs text-muted-foreground">
            {connections.length
              ? "No accepted connections match your search."
              : "You have no accepted connections yet."}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function MessageBubble({
  message,
  sent,
  onCopy,
}: {
  message: ChatMessage;
  sent: boolean;
  onCopy: () => void;
}) {
  return (
    <div className={`group flex ${sent ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[84%] flex-col ${sent ? "items-end" : "items-start"}`}>
        <span className="mb-1 px-1 text-[9px] text-muted-foreground">{message.senderName}</span>
        <div
          className={`rounded-2xl px-4 py-2.5 text-xs leading-5 ${sent ? "rounded-br-md bg-cyan text-background" : "rounded-bl-md border border-border/70 bg-surface/80 text-foreground"}`}
        >
          {message.text}
        </div>
        <div
          className={`mt-1 flex items-center gap-2 text-[9px] text-muted-foreground ${sent ? "flex-row-reverse" : ""}`}
        >
          <span>{formatTime(message.sentAt)}</span>
          <button
            onClick={onCopy}
            className="opacity-0 transition-opacity hover:text-cyan group-hover:opacity-100"
            aria-label="Copy message"
          >
            <Copy size={11} />
          </button>
        </div>
      </div>
    </div>
  );
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function ChatsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [participantOpen, setParticipantOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [mobileChat, setMobileChat] = useState(false);
  const messagesViewport = useRef<HTMLDivElement>(null);
  const shouldStickToBottom = useRef(true);
  const previousScroll = useRef<{ height: number; top: number } | null>(null);

  const conversationsQuery = useQuery({
    queryKey: chatQueryKeys.conversations,
    queryFn: ({ signal }) => getConversations(signal),
    refetchInterval: 7000,
    refetchIntervalInBackground: false,
  });
  const conversations = useMemo(
    () => (conversationsQuery.data ?? []).map(toConversation),
    [conversationsQuery.data],
  );
  const selected = conversations.find((conversation) => conversation.id === selectedId) ?? null;

  useEffect(() => {
    if (selectedId === null && conversations.length) setSelectedId(conversations[0]?.id ?? null);
    if (
      selectedId !== null &&
      conversationsQuery.data &&
      !conversations.some((conversation) => conversation.id === selectedId)
    ) {
      setSelectedId(null);
      setMobileChat(false);
    }
  }, [conversations, conversationsQuery.data, selectedId]);

  const messagesQuery = useInfiniteQuery({
    queryKey: chatQueryKeys.messages(selectedId),
    enabled: selectedId !== null,
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam, signal }): Promise<MessagePageDto> => {
      if (selectedId === null) throw new Error("Choose a conversation first.");
      if (pageParam !== null) return getMessages(selectedId, pageParam, signal);
      const firstPage = await getMessages(selectedId, 0, signal);
      if (firstPage.totalPages <= 1) return firstPage;
      return getMessages(selectedId, firstPage.totalPages - 1, signal);
    },
    getNextPageParam: (lastPage) => (lastPage.page > 0 ? lastPage.page - 1 : undefined),
    refetchInterval: 7000,
    refetchIntervalInBackground: false,
  });

  const messageList = useMemo(() => {
    const byId = new Map<number, ChatMessage>();
    for (const page of [...(messagesQuery.data?.pages ?? [])].reverse()) {
      for (const item of page.content) byId.set(item.messageId, toChatMessage(item));
    }
    return [...byId.values()].sort((a, b) => a.sentAt.localeCompare(b.sentAt) || a.id - b.id);
  }, [messagesQuery.data]);

  const readMutation = useMutation({
    mutationFn: markConversationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chatQueryKeys.conversations }),
  });
  const selectedConversationId = selected?.id;
  const selectedUnreadCount = selected?.unread ?? 0;
  const markRead = readMutation.mutate;
  useEffect(() => {
    if (selectedConversationId !== undefined && selectedUnreadCount > 0) {
      markRead(selectedConversationId);
    }
  }, [selectedConversationId, selectedUnreadCount, markRead]);

  const pinMutation = useMutation({
    mutationFn: ({ id, pinned }: { id: number; pinned: boolean }) => pinConversation(id, pinned),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: chatQueryKeys.conversations });
    },
  });
  const sendMutation = useMutation({
    mutationFn: ({ id, text }: { id: number; text: string }) => sendChatMessage(id, text),
    onSuccess: async (_message, variables) => {
      setDraft("");
      shouldStickToBottom.current = true;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: chatQueryKeys.conversations }),
        queryClient.invalidateQueries({ queryKey: chatQueryKeys.messages(variables.id) }),
        queryClient.invalidateQueries({ queryKey: chatQueryKeys.activity }),
      ]);
    },
  });
  const startMutation = useMutation({
    mutationFn: openConversation,
    onSuccess: async (conversation) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: chatQueryKeys.conversations }),
        queryClient.invalidateQueries({ queryKey: connectionQueryKeys.accepted }),
      ]);
      setSelectedId(conversation.conversationId);
      setMobileChat(true);
      setNewChatOpen(false);
    },
  });
  const acceptedQuery = useQuery({
    queryKey: connectionQueryKeys.accepted,
    queryFn: ({ signal }) => getAcceptedConnections(signal),
    enabled: newChatOpen,
    staleTime: 30_000,
  });
  const acceptedConnections = (acceptedQuery.data ?? [])
    .filter((connection) => connection.status === "ACCEPTED")
    .map((connection) => toChatConnection(connection, user?.userId ?? -1));

  const filtered = useMemo(
    () =>
      conversations.filter((conversation) => {
        const matchesSearch =
          `${conversation.name} ${conversation.userId} ${conversation.lastMessagePreview ?? ""}`
            .toLowerCase()
            .includes(search.toLowerCase());
        const matchesFilter =
          filter === "All" ||
          (filter === "Unread" && conversation.unread > 0) ||
          (filter === "Pinned" && conversation.pinned) ||
          (filter === "Recent" && recent(conversation.lastMessageAt));
        return matchesSearch && matchesFilter;
      }),
    [conversations, filter, search],
  );

  const chooseConversation = (id: number) => {
    setSelectedId(id);
    setMobileChat(true);
    setMessageSearch("");
    shouldStickToBottom.current = true;
  };

  const sendMessage = (event?: FormEvent) => {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || !selected || sendMutation.isPending) return;
    sendMutation.mutate({ id: selected.id, text });
  };

  useLayoutEffect(() => {
    const viewport = messagesViewport.current;
    if (!viewport) return;
    if (previousScroll.current) {
      const old = previousScroll.current;
      viewport.scrollTop = old.top + viewport.scrollHeight - old.height;
      previousScroll.current = null;
    } else if (shouldStickToBottom.current) {
      viewport.scrollTop = viewport.scrollHeight;
    }
  }, [messageList.length, selectedId]);

  const visibleMessages = messageList.filter((message) =>
    message.text.toLowerCase().includes(messageSearch.toLowerCase()),
  );
  const messagesError = messagesQuery.isError ? errorText(messagesQuery.error) : null;
  const startError = startMutation.isError
    ? errorText(startMutation.error)
    : acceptedQuery.isError
      ? errorText(acceptedQuery.error)
      : null;

  const copyMessage = async (text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setNotice("Message copied");
    } catch {
      setNotice("Could not copy this message.");
    }
  };

  return (
    <div className="dashboard-page min-h-screen bg-background text-foreground">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} activeLabel="Chats" />
      <main className="min-h-screen lg:pl-[268px]">
        <div className="mx-auto max-w-[1640px] px-4 py-5 sm:px-6 lg:px-10 lg:py-7">
          <header className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="mt-1 lg:hidden"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation"
              >
                <Menu size={19} />
              </Button>
              <div>
                <span className="eyebrow">
                  <span /> Workspace
                </span>
                <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Chats
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Connect, communicate and learn together.
                </p>
              </div>
            </div>
            <Button onClick={() => setNewChatOpen(true)} className="mt-1">
              <Plus size={16} /> <span className="hidden sm:inline">New chat</span>
            </Button>
          </header>

          <section className="mt-8 grid min-h-[calc(100vh-190px)] overflow-hidden rounded-2xl border border-border/70 bg-surface/35 shadow-xl shadow-black/10 lg:grid-cols-[310px_minmax(0,1fr)]">
            <aside
              className={`${mobileChat ? "hidden lg:flex" : "flex"} min-h-[620px] flex-col border-b border-border/70 lg:border-b-0 lg:border-r`}
            >
              <div className="border-b border-border/70 p-4">
                <div className="relative">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    size={15}
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search conversations"
                    className="h-10 w-full rounded-lg border border-border bg-background/45 pl-9 pr-3 text-xs outline-none focus:border-cyan/50"
                  />
                </div>
                <div className="mt-4 flex gap-1 overflow-x-auto">
                  {["All", "Unread", "Recent", "Pinned"].map((item) => (
                    <button
                      key={item}
                      onClick={() => setFilter(item)}
                      className={`rounded-full px-3 py-1.5 text-[10px] font-bold transition-colors ${filter === item ? "bg-cyan text-background" : "bg-background/40 text-muted-foreground hover:text-foreground"}`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1 space-y-1 overflow-y-auto p-2">
                {conversationsQuery.isLoading ? (
                  <p className="p-6 text-center text-xs text-muted-foreground">
                    Loading conversations…
                  </p>
                ) : null}
                {conversationsQuery.isError ? (
                  <p role="alert" className="p-6 text-center text-xs text-destructive">
                    {errorText(conversationsQuery.error)}
                  </p>
                ) : null}
                {!conversationsQuery.isLoading && !conversationsQuery.isError && filtered.length
                  ? filtered.map((conversation) => (
                      <ConversationItem
                        key={conversation.id}
                        conversation={conversation}
                        selected={selectedId === conversation.id}
                        onClick={() => chooseConversation(conversation.id)}
                        onPin={() =>
                          pinMutation.mutate({ id: conversation.id, pinned: !conversation.pinned })
                        }
                      />
                    ))
                  : null}
                {!conversationsQuery.isLoading &&
                !conversationsQuery.isError &&
                filtered.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground">
                    {conversations.length
                      ? "No conversations match your search."
                      : "No conversations yet. Start one with an accepted connection."}
                  </div>
                ) : null}
                {pinMutation.isError ? (
                  <p role="alert" className="p-3 text-center text-[10px] text-destructive">
                    {errorText(pinMutation.error)}
                  </p>
                ) : null}
                {readMutation.isError ? (
                  <p role="alert" className="p-3 text-center text-[10px] text-destructive">
                    Messages could not be marked as read: {errorText(readMutation.error)}
                  </p>
                ) : null}
              </div>
              <div className="border-t border-border/70 p-4 text-[10px] text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Circle size={9} className="fill-cyan text-cyan" /> Conversations are limited to
                  accepted connections.
                </div>
              </div>
            </aside>

            <section className={`${mobileChat ? "flex" : "hidden lg:flex"} min-w-0 flex-col`}>
              {selected ? (
                <>
                  <header className="flex items-center gap-3 border-b border-border/70 px-4 py-3 sm:px-6">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="lg:hidden"
                      onClick={() => setMobileChat(false)}
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft size={18} />
                    </Button>
                    <Avatar
                      initials={selected.initials}
                      tone={selected.tone}
                      imageUrl={selected.profileImageUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-display text-sm font-semibold">
                        {selected.name}
                      </h2>
                      <p className="text-[10px] text-muted-foreground">{selected.userId}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setParticipantOpen(true)}
                      aria-label="View participant"
                    >
                      <UserRound size={17} />
                    </Button>
                    <div className="relative group">
                      <Button variant="ghost" size="icon" aria-label="More options">
                        <MoreHorizontal size={18} />
                      </Button>
                      <div className="pointer-events-none absolute right-0 top-10 z-20 w-44 rounded-lg border border-border bg-popover p-1 opacity-0 shadow-xl transition-opacity group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
                        <button
                          onClick={() =>
                            pinMutation.mutate({ id: selected.id, pinned: !selected.pinned })
                          }
                          className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs text-muted-foreground hover:bg-cyan/10 hover:text-cyan"
                        >
                          <Pin size={14} /> {selected.pinned ? "Unpin" : "Pin"} conversation
                        </button>
                      </div>
                    </div>
                  </header>
                  <div className="border-b border-border/70 px-4 py-2 sm:px-6">
                    <div className="relative max-w-xs">
                      <Search
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                        size={13}
                      />
                      <input
                        value={messageSearch}
                        onChange={(event) => setMessageSearch(event.target.value)}
                        placeholder="Search loaded messages"
                        className="h-8 w-full rounded-md border border-border bg-background/35 pl-8 pr-3 text-[10px] outline-none focus:border-cyan/50"
                      />
                    </div>
                  </div>
                  <div
                    ref={messagesViewport}
                    onScroll={(event) => {
                      const element = event.currentTarget;
                      shouldStickToBottom.current =
                        element.scrollHeight - element.scrollTop - element.clientHeight < 120;
                    }}
                    className="flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-8"
                  >
                    {messagesQuery.hasNextPage ? (
                      <div className="text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={messagesQuery.isFetchingNextPage}
                          onClick={() => {
                            const viewport = messagesViewport.current;
                            if (viewport)
                              previousScroll.current = {
                                height: viewport.scrollHeight,
                                top: viewport.scrollTop,
                              };
                            void messagesQuery.fetchNextPage();
                          }}
                        >
                          {messagesQuery.isFetchingNextPage
                            ? "Loading older messages…"
                            : "Load older messages"}
                        </Button>
                      </div>
                    ) : null}
                    {messagesQuery.isLoading ? (
                      <p className="py-10 text-center text-xs text-muted-foreground">
                        Loading messages…
                      </p>
                    ) : null}
                    {messagesError ? (
                      <div
                        role="alert"
                        className="grid min-h-40 place-items-center text-center text-xs text-destructive"
                      >
                        <div>
                          <p>{messagesError}</p>
                          <Button
                            variant="ghost"
                            className="mt-2"
                            onClick={() => void messagesQuery.refetch()}
                          >
                            Try again
                          </Button>
                        </div>
                      </div>
                    ) : null}
                    {!messagesQuery.isLoading && !messagesError && visibleMessages.length
                      ? visibleMessages.map((message, index) => (
                          <div key={message.id}>
                            {index === 0 ||
                            formatDate(visibleMessages[index - 1]!.sentAt) !==
                              formatDate(message.sentAt) ? (
                              <div className="my-2 flex items-center gap-3">
                                <span className="h-px flex-1 bg-border/70" />
                                <span className="text-[9px] font-bold uppercase tracking-[.16em] text-muted-foreground">
                                  {formatDate(message.sentAt)}
                                </span>
                                <span className="h-px flex-1 bg-border/70" />
                              </div>
                            ) : null}
                            <MessageBubble
                              message={message}
                              sent={message.senderId === user?.userId}
                              onCopy={() => void copyMessage(message.text)}
                            />
                          </div>
                        ))
                      : null}
                    {!messagesQuery.isLoading && !messagesError && visibleMessages.length === 0 ? (
                      <div className="grid h-full place-items-center text-center text-xs text-muted-foreground">
                        <div>
                          <MessageCircle className="mx-auto mb-3 text-cyan/70" size={28} />
                          <p>
                            {messageSearch
                              ? "No messages found in the loaded history."
                              : "No messages yet. Start the conversation."}
                          </p>
                        </div>
                      </div>
                    ) : null}
                    {messagesQuery.isFetchNextPageError ? (
                      <p role="alert" className="text-center text-xs text-destructive">
                        {errorText(messagesQuery.error)}
                      </p>
                    ) : null}
                  </div>
                  <form onSubmit={sendMessage} className="border-t border-border/70 p-4 sm:p-5">
                    <div className="flex items-center gap-2 rounded-xl border border-border bg-background/40 p-2 focus-within:border-cyan/45">
                      <input
                        maxLength={5000}
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" && !event.shiftKey) {
                            event.preventDefault();
                            sendMessage();
                          }
                        }}
                        placeholder="Type a message..."
                        className="min-w-0 flex-1 bg-transparent px-2 text-xs outline-none placeholder:text-muted-foreground/70"
                      />
                      <Button
                        type="submit"
                        size="icon"
                        disabled={!draft.trim() || sendMutation.isPending}
                        aria-label="Send message"
                      >
                        {sendMutation.isPending ? (
                          <span className="text-[10px]">…</span>
                        ) : (
                          <Send size={16} />
                        )}
                      </Button>
                    </div>
                    {sendMutation.isError ? (
                      <p role="alert" className="mt-2 text-xs text-destructive">
                        {errorText(sendMutation.error)}
                      </p>
                    ) : null}
                  </form>
                </>
              ) : (
                <div className="grid flex-1 place-items-center p-8 text-center">
                  <div>
                    <MessageCircle className="mx-auto mb-4 text-cyan/70" size={38} />
                    <h2 className="font-display text-lg font-semibold">Choose a conversation</h2>
                    <p className="mt-2 max-w-xs text-xs leading-5 text-muted-foreground">
                      Select an accepted connection to start learning together.
                    </p>
                    <Button className="mt-5" onClick={() => setNewChatOpen(true)}>
                      <Plus size={15} /> New chat
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </section>
        </div>
      </main>
      {newChatOpen ? (
        <NewChatModal
          connections={acceptedConnections}
          conversations={conversations}
          loading={acceptedQuery.isLoading || startMutation.isPending}
          error={startError}
          onClose={() => setNewChatOpen(false)}
          onSelect={(connection) => startMutation.mutate(connection.userId)}
        />
      ) : null}
      {participantOpen && selected ? (
        <Modal title="Conversation participant" onClose={() => setParticipantOpen(false)}>
          <div className="flex items-center gap-4">
            <Avatar
              initials={selected.initials}
              tone={selected.tone}
              imageUrl={selected.profileImageUrl}
              size="lg"
            />
            <div>
              <h3 className="font-display text-lg font-semibold">{selected.name}</h3>
              <p className="text-xs text-cyan">{selected.userId}</p>
            </div>
          </div>
          <p className="mt-5 text-xs text-muted-foreground">
            This is the participant information available in chat.
          </p>
        </Modal>
      ) : null}
      {notice ? (
        <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-lg border border-cyan/30 bg-popover px-4 py-3 text-xs text-foreground shadow-xl">
          <Check size={15} className="text-cyan" /> {notice}
          <button
            onClick={() => setNotice("")}
            className="ml-2 text-muted-foreground hover:text-foreground"
          >
            <X size={13} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
