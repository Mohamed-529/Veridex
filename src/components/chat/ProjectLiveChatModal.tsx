import React, { useState, useEffect, useRef } from 'react';
import type { Contract, User } from '../../types/domain.ts';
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
      fetch('/api/v1/chat/notify-email', {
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

      {/* EXPANDED STATE: Single-Column WhatsApp-Style Messaging Interface */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Project Live Chat"
          className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[400px] sm:h-[560px] z-50 bg-[#EFEAE2] sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl border border-black/10 animate-fadeIn"
        >
          {/* Top WhatsApp Header Bar */}
          <div className="bg-[#075E54] text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-emerald-700 text-white font-bold text-xs flex items-center justify-center overflow-hidden shrink-0 ring-2 ring-white/20">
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
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  {counterpartyName}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-100 truncate">
                  <span>{counterpartyRoleLabel}</span>
                  <span>&middot;</span>
                  <span className="text-[#4ADE80] font-semibold">● Online</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat"
              className="min-w-[40px] min-h-[40px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm font-bold transition cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>

          {/* Contract Context Pill */}
          <div className="bg-[#E2DDD5] px-3 py-1.5 text-center border-b border-black/5 shrink-0">
            <span className="text-[11px] font-mono text-[#475569] truncate block">
              🔒 {activeContract.title}
            </span>
          </div>

          {/* Message Stream */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <span className="px-3 py-1.5 rounded-xl bg-white/85 text-[#54656F] text-xs shadow-2xs">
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
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[84%] px-3.5 py-2 shadow-2xs break-words ${
                        isMine
                          ? 'bg-[#D9FDD3] text-[#111B21] rounded-2xl rounded-tr-xs'
                          : 'bg-white text-[#111B21] rounded-2xl rounded-tl-xs'
                      }`}
                    >
                      {msg.isRevisionRequest && (
                        <div className="mb-1 inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-mono font-bold">
                          🔧 Revision Request
                        </div>
                      )}

                      {msg.imageAttachments.length > 0 && (
                        <div className="grid grid-cols-1 gap-1.5 mb-1.5">
                          {msg.imageAttachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => setPreviewLightboxUrl(att.dataUrl)}
                              className="rounded-xl overflow-hidden border border-black/10 bg-black/5 cursor-pointer"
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

                      <p className="text-[13px] whitespace-pre-wrap break-words leading-snug">
                        {msg.text}
                      </p>

                      <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-[#667781] select-none">
                        <span>{timeStr}</span>
                        {isMine && (
                          <span className="text-[#53BDEB] font-bold">✓✓</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomAnchorRef} />
          </div>

          {/* Pending Attachments Preview Strip */}
          {attachments.length > 0 && (
            <div className="px-3 py-2 bg-[#F0F2F5] border-t border-black/5 flex items-center gap-2 overflow-x-auto shrink-0">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="relative w-14 h-14 rounded-lg overflow-hidden border border-black/15 shrink-0"
                >
                  <img src={att.dataUrl} alt={att.name} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((x) => x.id !== att.id))
                    }
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white text-[9px] flex items-center justify-center cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {emailSentToast && (
            <div className="px-3 py-1.5 bg-emerald-50 text-[#065F46] text-[11px] font-medium flex items-center justify-between border-t border-emerald-200 shrink-0">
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
            <div className="px-3 py-1.5 bg-rose-50 text-rose-800 text-[11px] font-medium border-t border-rose-200 shrink-0">
              {chatError}
            </div>
          )}

          {/* Bottom WhatsApp Input Bar */}
          <form
            onSubmit={handleSendMessage}
            className="bg-[#F0F2F5] px-2.5 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:pb-2 flex items-center gap-2 shrink-0"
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
              className="w-10 h-10 rounded-full hover:bg-black/5 text-[#54656F] flex items-center justify-center shrink-0 cursor-pointer"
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
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-white text-base sm:text-sm text-[#111B21] placeholder:text-[#667781] focus:outline-none shadow-2xs"
            />

            <button
              type="submit"
              aria-label="Send message"
              className="w-10 h-10 rounded-full bg-[#00A884] hover:bg-[#02906f] text-white flex items-center justify-center shrink-0 shadow-xs cursor-pointer"
            >
              <svg
                className="w-4 h-4 translate-x-0.5"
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
