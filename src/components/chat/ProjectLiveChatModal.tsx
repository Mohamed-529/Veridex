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
import { getInitials } from '../../utils/developerProfiles.ts';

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
  const [isDraggingOver, setIsDraggingOver] = useState(false);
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
    partyMeta?.clientName || (currentUser.role === 'CLIENT' ? currentUser.name : 'Client');
  const developerName =
    partyMeta?.developerName ||
    (currentUser.role === 'DEVELOPER' ? currentUser.name : 'Assigned Developer');

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    setChatError(null);
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setChatError('Please drop or select image files (.png, .jpg, .jpeg, .webp, .gif).');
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

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFilesSelected(e.dataTransfer.files);
    }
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
      setChatError('Please write a message or drop a screenshot/image before sending.');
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
      `Shared ${attachments.length} screenshot${attachments.length > 1 ? 's' : ''} for review.`;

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
      setEmailSentToast(
        `📧 ${recipientName} is currently offline (message unseen) — New message email alert sent to ${recipientEmail}!`
      );
      // Fire optional backend email notification webhook if running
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

  const allSharedImages = messages.flatMap((m) =>
    m.imageAttachments.map((img) => ({
      ...img,
      senderName: m.senderName,
      createdAt: m.createdAt,
    }))
  );

  const unseenForCurrentUser = messages.filter((m) =>
    currentUser.role === 'CLIENT'
      ? m.senderRole !== 'CLIENT' && !m.seenByClient
      : m.senderRole !== 'DEVELOPER' && !m.seenByDeveloper
  );

  return (
    <>
      {/* FLOATING CORNER LIVE CHAT BUTTON (Compact 44x44px circular icon on mobile <1024px so it never overlaps form controls; expands on lg: desktop) */}
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open Full-Page Live Project Chat"
        style={{
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), 0 8px 24px rgba(0,0,0,0.16)',
        }}
        className="fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom))] lg:bottom-6 right-3 sm:right-6 z-40 w-11 h-11 lg:w-auto lg:h-auto lg:px-4 lg:py-3 rounded-full lg:rounded-[12px] bg-[#0f0f10] hover:bg-[#19191b] text-[#ededed] border border-white/12 flex items-center justify-center lg:justify-start gap-2.5 transition-colors cursor-pointer"
      >
        <span className="relative flex items-center justify-center">
          <svg className="w-5 h-5 lg:w-4 lg:h-4 text-[#ededed] lg:text-[#a1a1a6] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
          </svg>
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4cc38a] ring-2 ring-[#0f0f10] lg:static lg:ring-0 lg:ml-1" />
        </span>
        <div className="hidden lg:block text-left leading-tight min-w-0">
          <div className="text-xs font-medium tracking-tight truncate">Live project chat</div>
          <div className="text-[11px] font-mono text-[#a1a1a6] truncate max-w-[160px]">
            {unseenForCurrentUser.length > 0
              ? `${unseenForCurrentUser.length} unseen · Email sent`
              : activeContract.title}
          </div>
        </div>
        {messages.length > 0 && (
          <span
            className={`hidden lg:inline-flex px-2 py-0.5 rounded-[6px] text-xs font-mono font-medium shrink-0 ${
              unseenForCurrentUser.length > 0
                ? 'bg-amber-400 text-[#171717]'
                : 'bg-[#232325] text-[#ededed] border border-white/[0.08]'
            }`}
          >
            {messages.length}
          </span>
        )}
      </button>

      {/* FULL-PAGE / LARGE SPLIT-SCREEN PROJECT CHAT OVERLAY */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn">
          <div className="bg-white w-full max-w-6xl h-[90dvh] sm:h-[92vh] max-h-[90dvh] sm:max-h-[92vh] rounded-t-2xl sm:rounded-2xl pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-0 border border-[#171717]/12 shadow-[0_8px_24px_rgba(0,0,0,0.12)] overflow-hidden flex flex-col lg:flex-row">
            {/* LEFT PANEL: Contract Context, Participants & Shared Screenshot Drop Gallery */}
            <aside className="w-full lg:w-80 bg-[#0f0f10] text-[#ededed] p-3.5 sm:p-5 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/[0.08] shrink-0 max-h-[28dvh] lg:max-h-none overflow-y-auto touch-scroll">
              <div className="space-y-4 sm:space-y-5">
                <div aria-hidden="true" className="w-10 h-1 rounded-full bg-slate-300/60 mx-auto mb-2 sm:hidden" />
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[6px] bg-[#19191b] border border-white/[0.08] text-[#4cc38a] text-xs font-mono font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                    <span>Real-time sync active</span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="lg:hidden px-3 py-1 rounded-[8px] bg-[#232325] text-xs font-medium text-[#ededed] cursor-pointer"
                  >
                    ✕ Close
                  </button>
                </div>

                <div>
                  <div className="text-xs font-mono text-[#85858b]">
                    Active contract workspace
                  </div>
                  <h2 className="text-base font-medium text-[#ededed] mt-1 leading-snug">
                    {activeContract.title}
                  </h2>
                  <p className="text-xs text-[#a1a1a6] mt-1 line-clamp-2">
                    {activeContract.description}
                  </p>
                </div>

                {/* Participants */}
                <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                  <div className="text-xs font-mono text-[#85858b]">
                    Contract channel members
                  </div>
                  <div className="p-2.5 rounded-[10px] bg-[#19191b] border border-white/[0.08] flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#16a34a] text-white text-xs font-medium flex items-center justify-center shrink-0">
                      {getInitials(clientName)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#ededed] truncate">{clientName}</div>
                      <div className="text-[11px] font-mono text-[#a1a1a6]">Client · Fiduciary</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-[10px] bg-[#19191b] border border-white/[0.08] flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#232325] border border-white/10 text-[#ededed] text-xs font-medium flex items-center justify-center shrink-0">
                      {getInitials(developerName)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#ededed] truncate">{developerName}</div>
                      <div className="text-[11px] font-mono text-[#a1a1a6]">Developer · Engineer</div>
                    </div>
                  </div>
                </div>

                {/* Shared Screenshots & Visual Proof Gallery */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                    <span>Shared Screenshots</span>
                    <span>{allSharedImages.length}</span>
                  </div>
                  {allSharedImages.length === 0 ? (
                    <div className="p-3 rounded-xl bg-white/5 border border-dashed border-white/15 text-[11px] text-zinc-400 text-center">
                      Drag &amp; drop UI screenshots or bug images into the chat composer to share visual feedback.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                      {allSharedImages.map((img) => (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => setPreviewLightboxUrl(img.dataUrl)}
                          className="group relative rounded-xl overflow-hidden border border-white/15 aspect-video bg-black/40 cursor-pointer"
                          title={`Click to enlarge (${img.name})`}
                        >
                          <img
                            src={img.dataUrl}
                            alt={img.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="hidden lg:block pt-4 border-t border-white/10 text-[11px] text-zinc-400">
                Tip: Drag &amp; drop any screenshot or press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">Ctrl+V</kbd> to paste an image directly into the composer.
              </div>
            </aside>

            {/* RIGHT PANEL: Full-Screen Message Stream & Drag-and-Drop Image Composer */}
            <div className="flex-1 flex flex-col bg-[#f6f5f0] min-w-0 min-h-0">
              {/* Top Chat Header */}
              <div className="px-3.5 sm:px-6 py-3 sm:py-4 bg-white border-b border-[#0b1f17]/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 shrink-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-extrabold text-[#0b1f17]">
                      Project Discussion &amp; Revision Stream
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#e9efe6] text-[#2f7a50]">
                      {currentUser.role === 'CLIENT'
                        ? `Chatting with ${developerName}`
                        : `Chatting with ${clientName}`}
                    </span>
                  </div>
                  <p className="text-xs text-[#59636e] hidden sm:block">
                    Discuss scope changes, share bug screenshots, or post revision notes in real time.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="hidden lg:inline-flex px-4 py-2 rounded-full bg-[#0b1f17] hover:bg-[#1a382c] text-white text-xs font-bold transition cursor-pointer shrink-0"
                >
                  ✕ Close Chat
                </button>
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3 py-12">
                    <div className="w-14 h-14 rounded-2xl bg-[#e9efe6] text-[#0b1f17] text-2xl flex items-center justify-center shadow-xs">
                      💬
                    </div>
                    <h4 className="text-base font-bold text-[#0b1f17]">
                      Start the Live Project Conversation
                    </h4>
                    <p className="text-xs text-[#59636e] leading-relaxed">
                      Send requirements clarifications, request code revisions, or drag and drop screenshots below. Both Client and Developer see messages and images immediately.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === currentUser.id || msg.senderRole === currentUser.role;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1 px-1 max-w-full">
                          <span className="text-[11px] font-bold text-[#0b1f17]">
                            {msg.senderName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold ${
                              msg.senderRole === 'CLIENT'
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-blue-100 text-blue-900'
                            }`}
                          >
                            {msg.senderRole}
                          </span>
                          {msg.isRevisionRequest && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300">
                              🔧 REVISION REQUEST
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-[#6b7f75]">
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {(() => {
                            const isSeenByOther =
                              msg.senderRole === 'CLIENT'
                                ? Boolean(msg.seenByDeveloper)
                                : Boolean(msg.seenByClient);
                            return isSeenByOther ? (
                              <span className="text-[10px] font-mono font-bold text-[#059669]">
                                ✓✓ Seen
                              </span>
                            ) : msg.emailAlertSentTo ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-mono font-semibold break-all">
                                📧 Unseen · Email sent to {msg.emailAlertSentTo}
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono text-[#6b7f75]">
                                ✓ Sent
                              </span>
                            );
                          })()}
                        </div>

                        <div
                          className={`max-w-[92%] sm:max-w-2xl rounded-2xl p-3 sm:p-4 space-y-3 shadow-xs border break-words ${
                            msg.isRevisionRequest
                              ? 'bg-[#fffbeb] border-amber-300 text-[#0b1f17]'
                              : isMine
                              ? 'bg-[#0b1f17] text-white border-[#0b1f17]'
                              : 'bg-white text-[#0b1f17] border-[#0b1f17]/10'
                          }`}
                        >
                          <p className="text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed">
                            {msg.text}
                          </p>

                          {msg.imageAttachments.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                              {msg.imageAttachments.map((att) => (
                                <div
                                  key={att.id}
                                  onClick={() => setPreviewLightboxUrl(att.dataUrl)}
                                  className="rounded-xl overflow-hidden border border-white/20 bg-black/10 cursor-pointer group"
                                >
                                  <img
                                    src={att.dataUrl}
                                    alt={att.name}
                                    className="w-full max-h-56 object-cover group-hover:opacity-95 transition"
                                  />
                                  <div className="px-2.5 py-1 text-[10px] font-mono truncate opacity-80">
                                    📷 {att.name} (Click to zoom)
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomAnchorRef} />
              </div>

              {/* Bottom Large Composer + Drag & Drop Screenshot Dropzone */}
              <form
                onSubmit={handleSendMessage}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={handleDrop}
                className={`p-4 sm:p-5 bg-white border-t transition-colors shrink-0 space-y-3 ${
                  isDraggingOver
                    ? 'border-2 border-dashed border-[#059669] bg-emerald-50/60'
                    : 'border-[#0b1f17]/10'
                }`}
              >
                {chatError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                    ⚠️ {chatError}
                  </div>
                )}

                {emailSentToast && (
                  <div className="p-3 rounded-xl bg-[#edf6f0] border border-[#2f7a50] text-[#116329] text-xs font-bold flex items-center justify-between gap-2">
                    <span>{emailSentToast}</span>
                    <button
                      type="button"
                      onClick={() => setEmailSentToast(null)}
                      className="text-xs font-bold underline cursor-pointer shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {/* Pending Image Previews */}
                {attachments.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2.5 pb-1">
                    {attachments.map((att) => (
                      <div
                        key={att.id}
                        className="relative group w-24 h-16 rounded-xl overflow-hidden border border-[#0b1f17]/15 bg-[#f6f5f0]"
                      >
                        <img
                          src={att.dataUrl}
                          alt={att.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((x) => x.id !== att.id))
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
                          title="Remove image"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
                  <div className="lg:col-span-8">
                    <textarea
                      rows={2}
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      onPaste={handlePaste}
                      placeholder={
                        currentUser.role === 'CLIENT'
                          ? `Write feedback, revision instructions, or questions for ${developerName}...`
                          : `Send delivery updates, clarify requirements, or share UI screenshots with ${clientName}...`
                      }
                      className="w-full h-full min-h-[68px] sm:min-h-[84px] px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl bg-[#f6f5f0] border border-[#0b1f17]/15 text-xs sm:text-sm text-[#0b1f17] focus:outline-none focus:border-[#059669] resize-none"
                    />
                  </div>

                  {/* Interactive Image Dropzone Box */}
                  <div className="lg:col-span-4 flex flex-col justify-between gap-2">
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
                      className="flex-1 px-3 py-2 rounded-xl sm:rounded-2xl border-2 border-dashed border-[#2f7a50]/40 hover:border-[#059669] bg-[#f6f5f0] hover:bg-[#edf6f0] text-[#0b1f17] text-xs font-semibold transition flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <span>📷 Upload Screenshot</span>
                      <span className="text-[10px] font-mono text-[#6b7f75] hidden sm:inline">
                        PNG, JPG, WEBP or Ctrl+V Paste
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#3d5248] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isRevisionRequest}
                          onChange={(e) => setIsRevisionRequest(e.target.checked)}
                          className="rounded border-gray-300 text-[#059669] focus:ring-[#059669]"
                        />
                        <span>🔧 Flag as Revision</span>
                      </label>

                      <button
                        type="submit"
                        className="w-full sm:w-auto px-5 py-2.5 min-h-[42px] rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold shadow-sm transition cursor-pointer shrink-0"
                      >
                        Send Message &rarr;
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>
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
            alt="Full screen attachment"
            className="max-w-full max-h-[90vh] rounded-2xl shadow-2xl border border-white/20"
          />
        </div>
      )}
    </>
  );
}
