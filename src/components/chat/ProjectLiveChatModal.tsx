import React, { useState, useEffect, useRef } from 'react';
import type { Contract, User } from '../../types/domain.ts';
import { apiUrl } from '../../utils/apiClient.ts';
import {
  appendProjectChatMessage,
  getContractPartyNames,
  getProjectChatMessages,
  isChatRecipientOnline,
  lookupRegisteredAccountEmailByNameOrRole,
  markProjectChatMessagesSeen,
  setChatRecipientPresence,
  type ProjectChatMessage,
} from '../../utils/localWorkflowStore.ts';
import {
  DEFAULT_DEVELOPER_AVATARS,
  getInitials,
  getUserProfileById,
} from '../../utils/developerProfiles.ts';

interface ProjectLiveChatModalProps {
  currentUser: User | null;
  activeContract: Contract | null;
  selectedMilestoneId?: string;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRevisionSent?: (revisionNote: string) => void;
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1100;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(reader.result as string);
      img.src = reader.result as string;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

export function ProjectLiveChatModal({
  currentUser,
  activeContract,
  selectedMilestoneId,
  isOpen,
  onOpen,
  onClose,
  onRevisionSent,
}: ProjectLiveChatModalProps) {
  const contractId = activeContract?.id ?? '';
  const partyMeta = contractId ? getContractPartyNames(contractId) : null;
  const isContractAccepted = Boolean(
    partyMeta?.developerAccepted ||
      (activeContract && activeContract.developerId !== 'unassigned_open_bidding')
  );

  const [messages, setMessages] = useState<ProjectChatMessage[]>(() =>
    contractId ? getProjectChatMessages(contractId) : []
  );
  const [draftText, setDraftText] = useState('');
  const [attachments, setAttachments] = useState<
    Array<{ id: string; name: string; dataUrl: string }>
  >([]);
  const [isRevisionRequest, setIsRevisionRequest] = useState(false);
  const [previewLightboxUrl, setPreviewLightboxUrl] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [emailSentToast, setEmailSentToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);

  // Sync messages when contractId changes or real-time BroadcastChannel / storage fires
  useEffect(() => {
    if (!contractId) {
      setMessages([]);
      return;
    }
    if (isOpen && currentUser) {
      setChatRecipientPresence(contractId, currentUser.role, true);
      setMessages(markProjectChatMessagesSeen(contractId, currentUser.role));
    } else {
      if (currentUser) {
        setChatRecipientPresence(contractId, currentUser.role, false);
      }
      setMessages(getProjectChatMessages(contractId));
    }

    const handleStorage = () => {
      if (isOpen && currentUser) {
        setMessages(markProjectChatMessagesSeen(contractId, currentUser.role));
      } else {
        setMessages(getProjectChatMessages(contractId));
      }
    };
    window.addEventListener('storage', handleStorage);

    let bc: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        bc = new BroadcastChannel('veridex_live_chat_v1');
        bc.onmessage = (ev) => {
          if (ev.data?.contractId === contractId) {
            if (isOpen && currentUser) {
              setMessages(markProjectChatMessagesSeen(contractId, currentUser.role));
            } else {
              setMessages(getProjectChatMessages(contractId));
            }
          }
        };
      }
    } catch {
      // Ignore BroadcastChannel unsupported
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (currentUser && contractId) {
        setChatRecipientPresence(contractId, currentUser.role, false);
      }
      if (bc) bc.close();
    };
  }, [contractId, isOpen, currentUser]);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => {
        bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  }, [messages.length, isOpen]);

  if (!currentUser || !activeContract || !isContractAccepted) {
    return null;
  }

  const clientName =
    partyMeta?.clientName || (currentUser.role === 'CLIENT' ? currentUser.name : 'Elena Vance');
  const developerName =
    partyMeta?.developerName ||
    (currentUser.role === 'DEVELOPER' ? currentUser.name : 'Marcus Chen');

  const counterpartyName = currentUser.role === 'CLIENT' ? developerName : clientName;
  const counterpartyRoleLabel = currentUser.role === 'CLIENT' ? 'Developer' : 'Client';
  const counterpartyId =
    currentUser.role === 'CLIENT' ? activeContract.developerId : activeContract.clientId;
  const counterpartyProfile = getUserProfileById(counterpartyId);
  const counterpartyAvatarUrl =
    counterpartyProfile?.avatarUrl || DEFAULT_DEVELOPER_AVATARS[counterpartyId];

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    setChatError(null);
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setChatError('Please select image files (.png, .jpg, .webp).');
      return;
    }
    const processed: Array<{ id: string; name: string; dataUrl: string }> = [];
    for (const file of files.slice(0, 4)) {
      try {
        const dataUrl = await compressImageFileToDataUrl(file);
        processed.push({
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          dataUrl,
        });
      } catch {
        // ignore failed file
      }
    }
    setAttachments((prev) => [...prev, ...processed]);
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imgFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const f = items[i].getAsFile();
        if (f) imgFiles.push(f);
      }
    }
    if (imgFiles.length > 0) {
      await handleFilesSelected(imgFiles);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    setChatError(null);
    setEmailSentToast(null);
    const trimmed = draftText.trim();
    if (!trimmed && attachments.length === 0) {
      return;
    }

    const recipientRole: 'CLIENT' | 'DEVELOPER' =
      currentUser.role === 'CLIENT' ? 'DEVELOPER' : 'CLIENT';
    const recipientName = currentUser.role === 'CLIENT' ? developerName : clientName;
    const recipientOnline = isChatRecipientOnline(activeContract.id, recipientRole);
    const recipientEmail = lookupRegisteredAccountEmailByNameOrRole(
      recipientName,
      recipientRole
    );

    const msgText =
      trimmed ||
      `Shared ${attachments.length} screenshot${attachments.length > 1 ? 's' : ''}`;

    const newMsg: ProjectChatMessage = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      contractId: activeContract.id,
      milestoneId: selectedMilestoneId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      text: msgText,
      imageAttachments: attachments,
      isRevisionRequest,
      seenByClient: currentUser.role === 'CLIENT' ? true : recipientOnline,
      seenByDeveloper: currentUser.role === 'DEVELOPER' ? true : recipientOnline,
      emailAlertSentTo: !recipientOnline ? recipientEmail : undefined,
      createdAt: new Date().toISOString(),
    };

    const next = appendProjectChatMessage(newMsg);
    setMessages(next);

    if (!recipientOnline) {
      setEmailSentToast(`Email alert sent to ${recipientEmail}`);
      fetch(apiUrl('/api/v1/chat/notify-email'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          toEmail: recipientEmail,
          toName: recipientName,
          fromName: currentUser.name,
          contractTitle: activeContract.title,
          message: msgText,
        }),
      }).catch(() => {});
    }

    if (isRevisionRequest && onRevisionSent) {
      onRevisionSent(newMsg.text);
    }
    setDraftText('');
    setAttachments([]);
    setIsRevisionRequest(false);
  };

  const unseenForCurrentUser = messages.filter((m) =>
    currentUser.role === 'CLIENT'
      ? m.senderRole !== 'CLIENT' && !m.seenByClient
      : m.senderRole !== 'DEVELOPER' && !m.seenByDeveloper
  );

  return (
    <>
      {/* COLLAPSED STATE: Compact 48x48px Circular Floating WhatsApp-Style Message Bubble Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          data-testid="live-chat-floating-launcher"
          aria-label="Open Live Project Chat"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 right-4 sm:right-6 z-40 w-12 h-12 rounded-full bg-[#059669] hover:bg-[#047857] text-white shadow-lg flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
        >
          <svg
            className="w-6 h-6 text-white"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M12.012 2c-5.506 0-9.989 4.478-9.99 9.984a9.964 9.964 0 001.333 4.993L2 22l5.233-1.237a9.994 9.994 0 004.779 1.217h.004c5.505 0 9.988-4.478 9.989-9.984 0-2.669-1.037-5.176-2.922-7.062A9.935 9.935 0 0012.012 2z" />
          </svg>
          {unseenForCurrentUser.length > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center ring-2 ring-white">
              {unseenForCurrentUser.length}
            </span>
          )}
        </button>
      )}

      {/* EXPANDED STATE: Modern Veridex Chatbox UI matching reference design */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Project Live Chat"
          className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[400px] sm:h-[580px] z-50 bg-white sm:rounded-3xl flex flex-col overflow-hidden shadow-[0_24px_60px_rgba(15,23,42,0.28)] border border-slate-200/90 animate-fadeIn"
        >
          {/* Top White Header with Avatar, Name + Online Dot, Close X, and Mint Contract Stage Pill */}
          <div className="bg-white px-4 pt-3.5 pb-3 border-b border-slate-200/80 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center overflow-hidden shrink-0 ring-2 ring-slate-100 shadow-xs">
                  {counterpartyAvatarUrl ? (
                    <img
                      src={counterpartyAvatarUrl}
                      alt={counterpartyName}
                      className="w-full h-full object-cover rounded-full"
                    />
                  ) : (
                    getInitials(counterpartyName)
                  )}
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[17px] font-bold text-[#0F172A] tracking-tight truncate">
                    {counterpartyName}
                  </span>
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-[#059669] shrink-0"
                    title={`${counterpartyRoleLabel} • Online`}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close chat"
                className="min-w-[40px] min-h-[40px] rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Mint Green Contract & Stage Pill */}
            <div className="mt-2.5">
              <div className="w-full rounded-lg bg-[#D1FAE5]/75 border border-[#6EE7B7] px-3 py-1.5 text-center">
                <span className="text-xs font-medium text-[#065F46] truncate block">
                  {activeContract.title.replace(/\s+Contract$/i, '')} &bull;{' '}
                  {selectedMilestoneId
                    ? `Stage ${
                        (activeContract.milestones?.findIndex(
                          (m) => m.id === selectedMilestoneId
                        ) ?? 0) + 1
                      }`
                    : 'Stage 1'}
                </span>
              </div>
            </div>
          </div>

          {/* Message Stream with Security & Developer Line-Art Pattern Background */}
          <div
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F4F6F9]"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='120' height='120' viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%23CBD5E1' stroke-width='1.3' stroke-linecap='round' stroke-linejoin='round' opacity='0.55'%3E%3Cpath d='M28 16l14 5v11c0 9-6 16-14 19-8-3-14-10-14-19V21l14-5z'/%3E%3Cpath d='M23 30l3.5 3.5L34 26'/%3E%3Crect x='66' y='16' width='34' height='26' rx='3'/%3E%3Cpath d='M66 23h34M75 31l-4 3 4 3M85 31l4 3-4 3M81 30l-3 8'/%3E%3Crect x='16' y='72' width='26' height='22' rx='3'/%3E%3Cpath d='M21 72v-5a8 8 0 0116 0v5'/%3E%3Ccircle cx='29' cy='82' r='2'/%3E%3Ccircle cx='68' cy='68' r='3'/%3E%3Ccircle cx='68' cy='96' r='3'/%3E%3Ccircle cx='86' cy='82' r='3'/%3E%3Cpath d='M68 71v22M68 76c0 4 6 6 15 6'/%3E%3C/g%3E%3C/svg%3E")`,
              backgroundRepeat: 'repeat',
            }}
          >
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <span className="px-3.5 py-2 rounded-xl bg-white/95 border border-slate-200 text-slate-600 text-xs font-medium shadow-xs">
                  Send a message or screenshot to {counterpartyName}
                </span>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine =
                  msg.senderId === currentUser.id || msg.senderRole === currentUser.role;
                const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const isRead =
                  currentUser.role === 'CLIENT' ? msg.seenByDeveloper : msg.seenByClient;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`min-w-[116px] max-w-[82%] px-4 py-2.5 break-words ${
                        isMine
                          ? 'bg-[#0F172A] text-white rounded-2xl shadow-md'
                          : 'bg-[#EAEEF3] text-[#0F172A] rounded-2xl shadow-xs border border-slate-200/80'
                      }`}
                    >
                      {msg.isRevisionRequest && (
                        <div className="mb-1.5 inline-block px-2 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/30 text-[10px] font-mono font-bold">
                          🔧 Revision Request
                        </div>
                      )}

                      {msg.imageAttachments.length > 0 && (
                        <div className="grid grid-cols-1 gap-1.5 mb-2">
                          {msg.imageAttachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => setPreviewLightboxUrl(att.dataUrl)}
                              className="rounded-xl overflow-hidden border border-white/15 bg-black/10 cursor-pointer"
                            >
                              <img
                                src={att.dataUrl}
                                alt={att.name}
                                className="w-full max-h-48 object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      <p
                        className={`text-[15px] font-medium whitespace-pre-wrap break-words leading-snug ${
                          isMine ? 'text-white' : 'text-[#0F172A]'
                        }`}
                      >
                        {msg.text}
                      </p>

                      <div
                        className={`flex items-center gap-1 mt-1 text-[11px] select-none ${
                          isMine ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        <span>{timeStr}</span>
                        {isMine && <span>✓</span>}
                      </div>
                    </div>

                    {isMine && (
                      <div className="mt-1 mr-1 flex items-center gap-1 text-[11px] text-slate-500 font-medium select-none">
                        <span>✓</span>
                        <span>{isRead ? 'Read' : 'Sent'}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={bottomAnchorRef} />
          </div>

          {/* Pending Attachments Preview Strip */}
          {attachments.length > 0 && (
            <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex items-center gap-2 overflow-x-auto shrink-0">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="relative w-14 h-14 rounded-lg overflow-hidden border border-slate-300 shrink-0"
                >
                  <img src={att.dataUrl} alt={att.name} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((x) => x.id !== att.id))
                    }
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-900/80 text-white text-[9px] flex items-center justify-center cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {emailSentToast && (
            <div className="px-3.5 py-1.5 bg-emerald-50 text-[#065F46] text-[11px] font-medium flex items-center justify-between border-t border-emerald-200 shrink-0">
              <span className="truncate">✓ {emailSentToast}</span>
              <button
                type="button"
                onClick={() => setEmailSentToast(null)}
                className="text-[10px] underline ml-2 cursor-pointer"
              >
                OK
              </button>
            </div>
          )}

          {chatError && (
            <div className="px-3.5 py-1.5 bg-rose-50 text-rose-800 text-[11px] font-medium border-t border-rose-200 shrink-0">
              {chatError}
            </div>
          )}

          {/* Bottom Clean White Input Bar with Paperclip, Rounded Input Box, and Circular Green Send Button */}
          <form
            onSubmit={handleSendMessage}
            className="bg-white px-3.5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200/80 flex items-center gap-2.5 shrink-0"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach screenshot"
              aria-label="Attach image"
              className="w-10 h-10 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                />
              </svg>
            </button>

            <input
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              onPaste={handlePaste}
              placeholder="Type a message..."
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#F3F4F6] border border-slate-300/80 text-base sm:text-sm text-[#0F172A] placeholder:text-slate-500 focus:outline-none focus:bg-white focus:border-[#059669] transition-colors"
            />

            <button
              type="submit"
              aria-label="Send message"
              className="w-11 h-11 rounded-full bg-[#058C65] hover:bg-[#047857] text-white flex items-center justify-center shrink-0 shadow-md cursor-pointer transition-colors"
            >
              <svg
                className="w-5 h-5 translate-x-0.5"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </form>
        </div>
      )}

      {/* FULL-SCREEN IMAGE LIGHTBOX */}
      {previewLightboxUrl && (
        <div
          onClick={() => setPreviewLightboxUrl(null)}
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={previewLightboxUrl}
            alt="Attachment preview"
            className="max-w-full max-h-[90vh] rounded-2xl shadow-2xl border border-white/20"
          />
        </div>
      )}
    </>
  );
}
