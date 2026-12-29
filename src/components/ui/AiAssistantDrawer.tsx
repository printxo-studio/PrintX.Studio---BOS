'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  X,
  Send,
  KeyRound,
  CheckCircle2,
  Unlink,
  Maximize2,
  Minimize2,
  Plus,
  Copy,
  Check,
  ShieldAlert,
  ArrowRight,
  AlertCircle,
  Loader2,
  BarChart3,
  Receipt,
  Package,
  Wrench,
  ListTodo,
  BellOff,
  HelpCircle,
  Printer,
  Bot,
  ChevronRight,
  Ban,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Square,
} from 'lucide-react';
import GlideSelect from '@/components/ui/GlideSelect';
import { emitDataUpdated } from '@/lib/live';

export interface AiActionProposal {
  id: string;
  type: string;
  title: string;
  summary: string;
  risk: 'low' | 'medium' | 'high';
  href: string;
  fields: Array<{ label: string; value: string }>;
  payload: Record<string, any>;
}

interface ActionExecutionState {
  status: 'idle' | 'applying' | 'applied' | 'cancelled' | 'error';
  message?: string;
  href?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  engine?: string;
  model?: string;
  actions?: AiActionProposal[];
  actionStates?: Record<string, ActionExecutionState>;
}

interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const STORAGE_KEY = 'layers3d_ai_chat_v1';
const EXPANDED_KEY = 'layers3d_ai_expanded';
const VOICE_REPLY_KEY = 'layers3d_ai_voice_reply';

function stripMarkdownForSpeech(md: string): string {
  return md
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`{1,3}[^`]*`{1,3}/g, (m) => m.replace(/`/g, ''))
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\|[\s:|-]+\|$/gm, '')
    .replace(/\|/g, ', ')
    .replace(/\*\*|\*|__/g, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const ASK_SUGGESTIONS = [
  {
    icon: BarChart3,
    label: 'Studio summary',
    prompt: 'Give me a studio summary',
  },
  {
    icon: Receipt,
    label: 'Unpaid invoices & profit',
    prompt: 'Show unpaid invoices and profit margin',
  },
  {
    icon: Package,
    label: 'Low filament & stock',
    prompt: 'Check low filament spools and inventory stock',
  },
  {
    icon: HelpCircle,
    label: 'Google login setup',
    prompt: 'How do I set up Google login?',
  },
];

const CHANGE_SUGGESTIONS = [
  {
    icon: ListTodo,
    label: 'Create calibration task',
    prompt: 'Add a high priority task to calibrate X1C tomorrow',
  },
  {
    icon: Wrench,
    label: 'Log filament expense',
    prompt: 'Add expense 1200 for PLA spool',
  },
  {
    icon: Printer,
    label: 'Check printer fleet',
    prompt: 'Show my printers and active jobs',
  },
  {
    icon: BellOff,
    label: 'Mark all alerts read',
    prompt: 'Mark all alerts read',
  },
];

function createMsgId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatTimeShort(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function engineBadgeText(engine?: string, model?: string) {
  if (engine === 'openai-linked') return `OpenAI · ${model || 'gpt-4o-mini'}`;
  if (engine === 'gemini-free') return 'Gemini Flash';
  return 'Studio Live AI';
}

/* =========================================================================
   Lightweight, XSS-safe Markdown Renderer (pure React JSX)
   Supports headings, tables, ordered/unordered lists, bold, italic,
   inline code, and internal/external links.
   ========================================================================= */
function renderInline(text: string, onNavigate?: () => void): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Order: inline code, bold+italic, bold, italic, markdown link
  const tokenRegex =
    /(`[^`]+`|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={k++} className="lai-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('***') && token.endsWith('***')) {
      nodes.push(
        <strong key={k++}>
          <em>{token.slice(3, -3)}</em>
        </strong>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={k++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={k++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, rawHref] = linkMatch;
        if (rawHref.startsWith('/')) {
          nodes.push(
            <Link
              key={k++}
              href={rawHref}
              onClick={onNavigate}
              className="lai-link"
            >
              {label}
            </Link>
          );
        } else if (rawHref.startsWith('https://') || rawHref.startsWith('http://')) {
          nodes.push(
            <a
              key={k++}
              href={rawHref}
              target="_blank"
              rel="noopener noreferrer"
              className="lai-link"
            >
              {label}
            </a>
          );
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function isTableRow(line: string) {
  const t = line.trim();
  return t.startsWith('|') && t.endsWith('|') && t.length > 2;
}

function isTableSeparator(line: string) {
  return /^\|[\s:|-]+\|$/.test(line.trim());
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

function MarkdownBlock({
  content,
  onNavigate,
}: {
  content: string;
  onNavigate?: () => void;
}) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      elements.push(
        <div
          key={key++}
          className={level === 1 ? 'lai-h1' : level === 2 ? 'lai-h2' : 'lai-h3'}
        >
          {renderInline(text, onNavigate)}
        </div>
      );
      i++;
      continue;
    }

    // Markdown Table
    if (
      isTableRow(trimmed) &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      elements.push(
        <div key={key++} className="lai-table-wrap">
          <table className="lai-table">
            <thead>
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx}>{renderInline(h, onNavigate)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, rIdx) => (
                <tr key={rIdx}>
                  {r.map((cell, cIdx) => (
                    <td key={cIdx}>{renderInline(cell, onNavigate)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Unordered List
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={key++} className="lai-ul">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, onNavigate)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered List
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={key++} className="lai-ol">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, onNavigate)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph (group consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !isTableRow(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    elements.push(
      <p key={key++} className="lai-p">
        {paraLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl, onNavigate)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="lai-md">{elements}</div>;
}

/* =========================================================================
   Main Interactive Chat Workspace Drawer
   ========================================================================= */
export function AiAssistantDrawer({ isOpen, onClose }: AiAssistantDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Voice conversation state (Web Speech API STT + SpeechSynthesis TTS)
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // OpenAI config state (reuses /api/ai/config)
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [aiConfig, setAiConfig] = useState<{
    linked: boolean;
    enabled: boolean;
    source: string;
    maskedKey: string | null;
    model: string;
    geminiConfigured: boolean;
  }>({
    linked: false,
    enabled: false,
    source: 'none',
    maskedKey: null,
    model: 'gpt-4o-mini',
    geminiConfigured: false,
  });
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [selectedModel, setSelectedModel] = useState('gpt-4o-mini');
  const [savingKey, setSavingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const interimRef = useRef('');
  const voiceHandledRef = useRef(false);
  const sendMessageRef = useRef<(textToSend?: string, fromVoice?: boolean) => Promise<void>>();

  // Hydrate saved chat history & preferences
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setMessages(parsed);
      }
      if (localStorage.getItem(EXPANDED_KEY) === 'true') {
        setIsExpanded(true);
      }
      const savedVoice = localStorage.getItem(VOICE_REPLY_KEY);
      if (savedVoice === 'false') {
        setVoiceReplyEnabled(false);
      }
    } catch {}
    setHydrated(true);
  }, []);

  // Persist chat history (strip in-flight 'applying' states on write)
  useEffect(() => {
    if (!hydrated) return;
    try {
      const sanitized = messages.slice(-60).map((m) => ({
        ...m,
        actionStates: m.actionStates
          ? Object.fromEntries(
              Object.entries(m.actionStates).map(([aid, st]) => [
                aid,
                st.status === 'applying' ? { status: 'idle' } : st,
              ])
            )
          : undefined,
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {}
  }, [messages, hydrated]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {}
    setIsListening(false);
  }, []);

  const loadAiConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/config', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setAiConfig({
        linked: Boolean(data.linked),
        enabled: Boolean(data.enabled),
        source: data.source || 'none',
        maskedKey: data.maskedKey || null,
        model: data.model || 'gpt-4o-mini',
        geminiConfigured: Boolean(data.geminiConfigured),
      });
      setSelectedModel(data.model || 'gpt-4o-mini');
    } catch {}
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadAiConfig();
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 80);
    } else {
      stopListening();
      stopSpeaking();
    }
  }, [isOpen, loadAiConfig, stopListening, stopSpeaking]);

  // Cleanup voice recognition & speech on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {}
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Escape key closes drawer
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Scroll to bottom when messages or thinking state change
  useEffect(() => {
    if (!isOpen) return;
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending, isOpen]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [input]);

  const toggleExpanded = () => {
    setIsExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(EXPANDED_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const handleNewChat = () => {
    setMessages([]);
    setInput('');
    setSending(false);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    textareaRef.current?.focus();
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {}
  };

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKey(true);
    setKeyStatus(null);
    try {
      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
          model: selectedModel,
          enabled: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setKeyStatus({ ok: false, text: data.error || 'Could not save OpenAI key.' });
      } else {
        setAiConfig((prev) => ({
          ...prev,
          linked: Boolean(data.linked),
          enabled: Boolean(data.enabled),
          maskedKey: data.maskedKey || null,
          model: data.model || selectedModel,
        }));
        setApiKeyInput('');
        setKeyStatus({ ok: true, text: 'OpenAI connected. Future messages will use it automatically.' });
        setTimeout(() => setShowKeyPanel(false), 900);
      }
    } catch (err: any) {
      setKeyStatus({ ok: false, text: err?.message || 'Network error.' });
    } finally {
      setSavingKey(false);
    }
  };

  const handleUnlinkKey = async () => {
    setSavingKey(true);
    setKeyStatus(null);
    try {
      const res = await fetch('/api/ai/config', { method: 'DELETE' });
      if (res.ok) {
        setAiConfig((prev) => ({
          ...prev,
          linked: false,
          enabled: false,
          maskedKey: null,
          source: 'none',
        }));
        setKeyStatus({ ok: true, text: 'Disconnected. Using built-in Studio Live AI.' });
      } else {
        const data = await res.json().catch(() => ({}));
        setKeyStatus({ ok: false, text: data.error || 'Failed to disconnect key.' });
      }
    } catch {
      setKeyStatus({ ok: false, text: 'Network error while disconnecting.' });
    } finally {
      setSavingKey(false);
    }
  };

  const speakMessage = useCallback(
    (msgId: string, rawText: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      if (speakingMsgId === msgId) {
        stopSpeaking();
        return;
      }
      const clean = stripMarkdownForSpeech(rawText);
      if (!clean) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.startsWith('en-IN')) ||
        voices.find((v) => v.lang.startsWith('en-US')) ||
        voices.find((v) => v.lang.startsWith('en'));
      if (preferred) utterance.voice = preferred;
      utterance.rate = 1.02;
      utterance.pitch = 1.0;
      utterance.onend = () => setSpeakingMsgId((curr) => (curr === msgId ? null : curr));
      utterance.onerror = () => setSpeakingMsgId((curr) => (curr === msgId ? null : curr));
      setSpeakingMsgId(msgId);
      window.speechSynthesis.speak(utterance);
    },
    [speakingMsgId, stopSpeaking]
  );

  const toggleVoiceReply = () => {
    setVoiceReplyEnabled((prev) => {
      const next = !prev;
      if (!next) stopSpeaking();
      try {
        localStorage.setItem(VOICE_REPLY_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const sendMessage = async (textToSend?: string, fromVoice = false) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;

    setVoiceError(null);
    const userMsg: ChatMessage = {
      id: createMsgId(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          messages: nextMessages.slice(-16).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        const errContent = `**Unable to respond:** ${data.error || `Request failed (HTTP ${res.status}).`}`;
        const errId = createMsgId();
        setMessages((prev) => [
          ...prev,
          {
            id: errId,
            role: 'assistant',
            content: errContent,
            timestamp: new Date().toISOString(),
            engine: 'bos-engine',
          },
        ]);
        if (fromVoice && voiceReplyEnabled) {
          speakMessage(errId, errContent);
        }
      } else {
        const actions: AiActionProposal[] = Array.isArray(data.actions) ? data.actions : [];
        const initialStates: Record<string, ActionExecutionState> = {};
        actions.forEach((a) => {
          initialStates[a.id] = { status: 'idle' };
        });
        const replyText = data.reply || 'Done.';
        const replyId = createMsgId();
        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: 'assistant',
            content: replyText,
            timestamp: data.timestamp || new Date().toISOString(),
            engine: data.engine,
            model: data.model,
            actions,
            actionStates: initialStates,
          },
        ]);
        if (fromVoice && voiceReplyEnabled) {
          speakMessage(replyId, replyText);
        }
      }
    } catch (err: any) {
      const netContent = `**Connection error:** ${err?.message || 'Could not reach LAYERS AI right now.'}`;
      setMessages((prev) => [
        ...prev,
        {
          id: createMsgId(),
          role: 'assistant',
          content: netContent,
          timestamp: new Date().toISOString(),
          engine: 'bos-engine',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  sendMessageRef.current = sendMessage;

  const cancelListening = () => {
    voiceHandledRef.current = true;
    interimRef.current = '';
    setInterimTranscript('');
    try {
      recognitionRef.current?.abort();
    } catch {}
    setIsListening(false);
  };

  const toggleListening = () => {
    if (sending) return;
    setVoiceError(null);

    if (isListening) {
      // Stop and send whatever was captured so far
      const captured = interimRef.current.trim();
      if (captured && !voiceHandledRef.current) {
        voiceHandledRef.current = true;
        interimRef.current = '';
        setInterimTranscript('');
        stopListening();
        void sendMessageRef.current?.(captured, true);
      } else {
        stopListening();
      }
      return;
    }

    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRec) {
      setVoiceError('Voice input is not supported in this browser. Please use Chrome, Edge, or Safari.');
      return;
    }

    stopSpeaking();
    interimRef.current = '';
    voiceHandledRef.current = false;
    setInterimTranscript('');

    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = navigator.language || 'en-IN';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let finalText = '';
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            finalText += text;
          } else {
            interimText += text;
          }
        }
        const combined = (finalText || interimText).trim();
        interimRef.current = combined;
        setInterimTranscript(combined);

        if (finalText.trim() && !voiceHandledRef.current) {
          voiceHandledRef.current = true;
          const spoken = finalText.trim();
          interimRef.current = '';
          setInterimTranscript('');
          try {
            recognition.stop();
          } catch {}
          setIsListening(false);
          void sendMessageRef.current?.(spoken, true);
        }
      };

      recognition.onerror = (event: any) => {
        const code = event?.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setVoiceError('Microphone access was blocked. Allow microphone permission in your browser settings.');
        } else if (code === 'no-speech') {
          setVoiceError('No speech heard — tap the mic and speak clearly.');
        } else if (code !== 'aborted') {
          setVoiceError(`Voice error: ${code || 'Could not capture audio.'}`);
        }
        setIsListening(false);
        setInterimTranscript('');
        interimRef.current = '';
      };

      recognition.onend = () => {
        setIsListening(false);
        const leftover = interimRef.current.trim();
        if (leftover && !voiceHandledRef.current) {
          voiceHandledRef.current = true;
          interimRef.current = '';
          setInterimTranscript('');
          void sendMessageRef.current?.(leftover, true);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      setVoiceError(err?.message || 'Unable to start microphone.');
      setIsListening(false);
    }
  };

  const handleActionConfirm = async (msgId: string, action: AiActionProposal) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actionStates: {
                ...(m.actionStates || {}),
                [action.id]: { status: 'applying' },
              },
            }
          : m
      )
    );

    try {
      const res = await fetch('/api/ai/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ type: action.type, payload: action.payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  actionStates: {
                    ...(m.actionStates || {}),
                    [action.id]: {
                      status: 'error',
                      message: data.error || `Failed (HTTP ${res.status}).`,
                    },
                  },
                }
              : m
          )
        );
        return;
      }

      // Broadcast live refresh across all KPI cards, lists, and notifications
      emitDataUpdated(data.scope || 'all');

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actionStates: {
                  ...(m.actionStates || {}),
                  [action.id]: {
                    status: 'applied',
                    message: data.message || 'Change applied successfully.',
                    href: data.href || action.href,
                  },
                },
              }
            : m
        )
      );
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actionStates: {
                  ...(m.actionStates || {}),
                  [action.id]: {
                    status: 'error',
                    message: err?.message || 'Network error executing action.',
                  },
                },
              }
            : m
        )
      );
    }
  };

  const handleActionCancel = (msgId: string, actionId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actionStates: {
                ...(m.actionStates || {}),
                [actionId]: { status: 'cancelled' },
              },
            }
          : m
      )
    );
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  if (!isOpen) return null;

  const activeEngineLabel =
    aiConfig.linked && aiConfig.enabled
      ? `OpenAI · ${aiConfig.model}`
      : aiConfig.geminiConfigured
      ? 'Gemini Flash'
      : 'Studio Live AI';

  return (
    <>
      <style>{`
        .lai-overlay {
          position: fixed;
          inset: 0;
          z-index: 1100;
          display: flex;
          justify-content: flex-end;
          align-items: center;
          padding: 16px;
          background: rgba(10, 10, 14, 0.48);
          backdrop-filter: blur(6px);
          animation: laiFadeIn 160ms ease-out;
        }
        .lai-panel {
          width: min(500px, calc(100vw - 32px));
          height: calc(100dvh - 32px);
          max-height: calc(100dvh - 32px);
          background: var(--bg-card);
          border: 1px solid var(--border-default);
          border-radius: var(--radius-lg, 24px);
          box-shadow: var(--shadow-float);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          animation: laiPanelIn 200ms cubic-bezier(0.22, 1, 0.36, 1);
          transition: width 220ms cubic-bezier(0.22, 1, 0.36, 1), height 220ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 220ms ease;
        }
        .lai-panel.expanded {
          width: min(1140px, calc(100vw - 32px));
          height: calc(100dvh - 32px);
          margin: 0 auto;
          border: 1px solid var(--border-default);
          border-radius: var(--radius-lg, 24px);
        }
        .lai-header {
          padding: 13px 18px;
          border-bottom: 1px solid var(--border-subtle);
          background: var(--bg-surface);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-shrink: 0;
        }
        .lai-header-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          width: 100%;
          margin: 0 auto;
        }
        .lai-panel.expanded .lai-header-inner {
          max-width: 1100px;
        }
        .lai-brand {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .lai-avatar-lg {
          width: 34px;
          height: 34px;
          border-radius: 11px;
          background: linear-gradient(135deg, var(--accent-red), var(--accent-red-hover));
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 4px 12px var(--accent-red-glow);
        }
        .lai-engine-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 11px;
          font-weight: 600;
          color: var(--text-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .lai-live-dot {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: var(--status-success);
          box-shadow: 0 0 0 3px var(--status-success-bg);
          flex-shrink: 0;
        }
        .lai-header-actions {
          display: flex;
          align-items: center;
          gap: 4px;
          flex-shrink: 0;
        }
        .lai-icon-btn {
          width: 32px;
          height: 32px;
          border-radius: 9px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--text-secondary);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
        }
        .lai-icon-btn:hover {
          background: var(--bg-surface-hover);
          color: var(--text-primary);
        }
        .lai-icon-btn.active {
          background: var(--accent-red-subtle);
          color: var(--accent-red);
          border-color: var(--accent-red-border);
        }
        .lai-key-panel {
          border-bottom: 1px solid var(--border-subtle);
          background: var(--bg-surface-elevated);
          padding: 12px 16px;
          flex-shrink: 0;
        }
        .lai-key-panel-inner {
          max-width: 820px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .lai-scroll {
          flex: 1;
          overflow-y: auto;
          padding: 20px 16px 12px;
          display: flex;
          flex-direction: column;
          background: var(--bg-hero);
        }
        .lai-column {
          width: 100%;
          max-width: 820px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 18px;
          flex: 1;
        }
        /* Welcome State */
        .lai-welcome {
          margin: auto 0;
          padding: 12px 0 20px;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 18px;
        }
        .lai-welcome-orb {
          width: 54px;
          height: 54px;
          border-radius: 18px;
          background: linear-gradient(145deg, var(--accent-red), var(--accent-red-hover));
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 12px 28px var(--accent-red-glow);
        }
        .lai-welcome-title {
          font-size: 20px;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: var(--text-primary);
          margin: 0;
        }
        .lai-welcome-sub {
          font-size: 13px;
          line-height: 1.5;
          color: var(--text-secondary);
          max-width: 440px;
          margin: -8px 0 0;
        }
        .lai-starter-sections {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 14px;
          text-align: left;
          margin-top: 4px;
        }
        .lai-starter-heading {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--text-muted);
          margin: 0 0 8px 2px;
        }
        .lai-starter-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .lai-starter-card {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 11px 12px;
          border-radius: 13px;
          border: 1px solid var(--border-subtle);
          background: var(--bg-surface);
          color: var(--text-primary);
          font-size: 12.5px;
          font-weight: 600;
          text-align: left;
          cursor: pointer;
          box-shadow: var(--shadow-sm);
          transition: transform 140ms ease, border-color 140ms ease, background 140ms ease;
        }
        .lai-starter-card:hover {
          border-color: var(--accent-red-border);
          background: var(--bg-surface-elevated);
          transform: translateY(-1px);
        }
        .lai-starter-icon {
          width: 28px;
          height: 28px;
          border-radius: 9px;
          background: var(--accent-red-subtle);
          color: var(--accent-red);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .lai-starter-icon.alt {
          background: var(--status-info-bg);
          color: var(--status-info);
        }
        /* Messages */
        .lai-msg-user-row {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
        }
        .lai-msg-user-bubble {
          max-width: min(82%, 560px);
          padding: 10px 15px;
          border-radius: 18px 18px 5px 18px;
          background: var(--pill-active-bg);
          color: var(--pill-active-text);
          font-size: 13.5px;
          line-height: 1.5;
          white-space: pre-wrap;
          word-break: break-word;
          box-shadow: var(--shadow-sm);
        }
        .lai-msg-ai-row {
          display: flex;
          align-items: flex-start;
          gap: 10px;
        }
        .lai-ai-dot-avatar {
          width: 28px;
          height: 28px;
          border-radius: 9px;
          background: var(--accent-red-subtle);
          color: var(--accent-red);
          border: 1px solid var(--accent-red-border);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          margin-top: 2px;
        }
        .lai-msg-ai-body {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .lai-msg-ai-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-subtle);
          border-radius: 6px 16px 16px 16px;
          padding: 12px 15px;
          box-shadow: var(--shadow-sm);
          color: var(--text-primary);
          font-size: 13.5px;
          line-height: 1.58;
          overflow-wrap: break-word;
        }
        .lai-msg-meta {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 10.5px;
          color: var(--text-tertiary);
          padding: 0 2px;
        }
        .lai-copy-btn {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          border: none;
          background: transparent;
          color: var(--text-tertiary);
          font-size: 10.5px;
          cursor: pointer;
          padding: 2px 5px;
          border-radius: 6px;
        }
        .lai-copy-btn:hover {
          background: var(--bg-surface-hover);
          color: var(--text-primary);
        }
        /* Markdown */
        .lai-md {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .lai-h1, .lai-h2, .lai-h3 {
          font-weight: 800;
          color: var(--text-primary);
          line-height: 1.3;
          margin-top: 2px;
        }
        .lai-h1 { font-size: 15.5px; }
        .lai-h2 { font-size: 14.5px; }
        .lai-h3 { font-size: 13.5px; }
        .lai-p {
          margin: 0;
          color: var(--text-primary);
        }
        .lai-ul, .lai-ol {
          margin: 0;
          padding-left: 18px;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .lai-code {
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          padding: 1px 5px;
          border-radius: 5px;
          background: var(--bg-subtle);
          color: var(--accent-red);
        }
        .lai-link {
          color: var(--accent-red);
          font-weight: 600;
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .lai-table-wrap {
          width: 100%;
          overflow-x: auto;
          border-radius: 10px;
          border: 1px solid var(--border-subtle);
          margin: 2px 0;
        }
        .lai-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12.5px;
        }
        .lai-table th {
          text-align: left;
          font-weight: 700;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: var(--text-muted);
          background: var(--bg-surface-elevated);
          padding: 7px 10px;
          border-bottom: 1px solid var(--border-subtle);
          white-space: nowrap;
        }
        .lai-table td {
          padding: 7px 10px;
          border-bottom: 1px solid var(--border-subtle);
          color: var(--text-primary);
        }
        .lai-table tr:last-child td {
          border-bottom: none;
        }
        /* Action Confirmation Cards */
        .lai-action-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-default);
          border-radius: 14px;
          padding: 13px 14px;
          box-shadow: var(--shadow-sm);
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .lai-action-card.risk-low {
          border-left: 3px solid var(--status-info);
        }
        .lai-action-card.risk-medium {
          border-left: 3px solid var(--status-warning);
        }
        .lai-action-card.risk-high {
          border-left: 3px solid var(--status-danger);
          background: var(--bg-surface);
        }
        .lai-action-fields {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
          gap: 8px;
          padding: 9px 10px;
          border-radius: 10px;
          background: var(--bg-surface-elevated);
          border: 1px solid var(--border-subtle);
        }
        .lai-action-field-label {
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-tertiary);
          margin-bottom: 2px;
        }
        .lai-action-field-value {
          font-size: 12.5px;
          font-weight: 600;
          color: var(--text-primary);
          word-break: break-word;
        }
        .lai-action-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }
        .lai-high-warn {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 11.5px;
          font-weight: 600;
          color: var(--status-danger);
          background: var(--status-danger-bg);
          border: 1px solid var(--status-danger-border);
          border-radius: 9px;
          padding: 7px 10px;
        }
        /* Thinking Dots */
        .lai-thinking {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 2px;
        }
        .lai-thinking span {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          background: var(--accent-red);
          opacity: 0.4;
          animation: laiPulse 1.2s infinite ease-in-out;
        }
        .lai-thinking span:nth-child(2) { animation-delay: 0.16s; }
        .lai-thinking span:nth-child(3) { animation-delay: 0.32s; }
        /* Composer */
        .lai-composer-wrap {
          padding: 10px 16px max(12px, env(safe-area-inset-bottom));
          background: var(--bg-surface);
          border-top: 1px solid var(--border-subtle);
          flex-shrink: 0;
        }
        .lai-composer-inner {
          max-width: 820px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .lai-composer-box {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          padding: 7px 7px 7px 14px;
          border-radius: 18px;
          background: var(--bg-surface-elevated);
          border: 1px solid var(--border-default);
          transition: border-color 140ms ease, box-shadow 140ms ease;
        }
        .lai-composer-box:focus-within {
          border-color: var(--accent-red-border);
          box-shadow: 0 0 0 3px var(--accent-red-subtle);
        }
        .lai-textarea {
          flex: 1;
          border: none;
          outline: none;
          resize: none;
          background: transparent;
          color: var(--text-primary);
          font-family: inherit;
          font-size: 13.5px;
          line-height: 1.45;
          padding: 6px 0;
          max-height: 132px;
        }
        .lai-textarea::placeholder {
          color: var(--text-tertiary);
        }
        .lai-mic-btn {
          width: 36px;
          height: 36px;
          border-radius: 12px;
          border: 1px solid var(--border-default);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
          background: var(--bg-card);
          color: var(--text-secondary);
          transition: transform 120ms ease, background 140ms ease, color 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
        }
        .lai-mic-btn:hover:not(:disabled) {
          border-color: var(--accent-red-border);
          color: var(--accent-red);
          background: var(--accent-red-subtle);
        }
        .lai-mic-btn.listening {
          background: var(--accent-red);
          color: #fff;
          border-color: var(--accent-red);
          box-shadow: 0 0 0 4px var(--accent-red-glow);
          animation: laiMicPulse 1.4s infinite ease-in-out;
        }
        .lai-mic-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .lai-voice-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 8px 12px;
          border-radius: 13px;
          background: var(--accent-red-subtle);
          border: 1px solid var(--accent-red-border);
          color: var(--text-primary);
          font-size: 12px;
        }
        .lai-voice-banner.error {
          background: var(--status-danger-bg);
          border-color: var(--status-danger-border);
          color: var(--status-danger);
        }
        .lai-voice-wave {
          display: inline-flex;
          align-items: center;
          gap: 2.5px;
          height: 14px;
          flex-shrink: 0;
        }
        .lai-voice-wave span {
          width: 3px;
          border-radius: 999px;
          background: var(--accent-red);
          animation: laiWave 0.9s infinite ease-in-out;
        }
        .lai-voice-wave span:nth-child(1) { height: 6px; animation-delay: 0s; }
        .lai-voice-wave span:nth-child(2) { height: 12px; animation-delay: 0.15s; }
        .lai-voice-wave span:nth-child(3) { height: 8px; animation-delay: 0.3s; }
        .lai-voice-wave span:nth-child(4) { height: 13px; animation-delay: 0.45s; }
        .lai-send-btn {
          width: 36px;
          height: 36px;
          border-radius: 12px;
          border: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: transform 120ms ease, opacity 140ms ease, background 140ms ease;
          background: var(--accent-red);
          color: #fff;
        }
        .lai-send-btn:hover:not(:disabled) {
          background: var(--accent-red-hover);
          transform: translateY(-1px);
        }
        .lai-send-btn:disabled {
          background: var(--bg-subtle);
          color: var(--text-tertiary);
          cursor: not-allowed;
        }
        .lai-footnote {
          text-align: center;
          font-size: 10.5px;
          color: var(--text-tertiary);
        }
        .lai-expand-hide {
          display: inline-flex;
        }
        @keyframes laiFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes laiPanelIn {
          from { opacity: 0; transform: translateY(10px) scale(0.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes laiPulse {
          0%, 80%, 100% { opacity: 0.25; transform: scale(0.85); }
          40% { opacity: 1; transform: scale(1.1); }
        }
        @keyframes laiMicPulse {
          0%, 100% { box-shadow: 0 0 0 3px var(--accent-red-glow); }
          50% { box-shadow: 0 0 0 7px var(--accent-red-subtle); }
        }
        @keyframes laiWave {
          0%, 100% { transform: scaleY(0.5); opacity: 0.7; }
          50% { transform: scaleY(1.15); opacity: 1; }
        }
        @media (max-width: 600px) {
          .lai-overlay {
            padding: 10px;
          }
          .lai-panel,
          .lai-panel.expanded {
            width: 100%;
            height: calc(100dvh - 20px);
            max-height: calc(100dvh - 20px);
            border-radius: 20px;
          }
          .lai-expand-hide {
            display: none !important;
          }
          .lai-starter-grid {
            grid-template-columns: 1fr;
          }
          .lai-msg-user-bubble {
            max-width: 88%;
          }
          .lai-key-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>

      <div className="lai-overlay" onClick={onClose}>
        <div
          className={`lai-panel ${isExpanded ? 'expanded' : ''}`}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label="LAYERS AI Interactive Chat"
        >
          {/* Header */}
          <header className="lai-header">
            <div className="lai-header-inner">
              <div className="lai-brand">
                <div className="lai-avatar-lg">
                  <Sparkles size={17} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 14.5,
                      fontWeight: 800,
                      letterSpacing: '-0.015em',
                      color: 'var(--text-primary)',
                      lineHeight: 1.2,
                    }}
                  >
                    LAYERS AI
                  </div>
                  <div className="lai-engine-pill">
                    <span className="lai-live-dot" />
                    <span>{activeEngineLabel}</span>
                  </div>
                </div>
              </div>

              <div className="lai-header-actions">
                <button
                  type="button"
                  onClick={toggleVoiceReply}
                  className={`lai-icon-btn ${voiceReplyEnabled ? 'active' : ''}`}
                  title={voiceReplyEnabled ? 'Voice replies ON (AI speaks back to voice prompts)' : 'Voice replies muted'}
                  aria-label={voiceReplyEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                >
                  {voiceReplyEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowKeyPanel((prev) => !prev);
                    setKeyStatus(null);
                  }}
                  className={`lai-icon-btn ${showKeyPanel || aiConfig.linked ? 'active' : ''}`}
                  title={aiConfig.linked ? `OpenAI Linked (${aiConfig.maskedKey})` : 'Connect OpenAI API Key'}
                  aria-label="AI Provider Settings"
                >
                  <KeyRound size={16} />
                </button>
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="lai-icon-btn"
                  title="New chat"
                  aria-label="Start new chat"
                >
                  <Plus size={18} />
                </button>
                <button
                  type="button"
                  onClick={toggleExpanded}
                  className="lai-icon-btn lai-expand-hide"
                  title={isExpanded ? 'Compact drawer' : 'Expand full chat'}
                  aria-label={isExpanded ? 'Exit full view' : 'Expand full view'}
                >
                  {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="lai-icon-btn"
                  title="Close (Esc)"
                  aria-label="Close AI Chat"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          </header>

          {/* Collapsible OpenAI Key Panel */}
          {showKeyPanel && (
            <form className="lai-key-panel" onSubmit={handleSaveKey}>
              <div className="lai-key-panel-inner">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                    Connect OpenAI for free-form AI reasoning (optional)
                  </div>
                  {aiConfig.linked && (
                    <span className="badge badge-success" style={{ fontSize: 10 }}>
                      <CheckCircle2 size={10} /> {aiConfig.maskedKey}
                    </span>
                  )}
                </div>

                <div
                  className="lai-key-grid"
                  style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 8 }}
                >
                  <input
                    type="password"
                    className="form-control"
                    placeholder={aiConfig.linked ? 'Replace sk-... key (optional)' : 'Paste OpenAI key (sk-...)'}
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    required={!aiConfig.linked}
                    style={{ height: 35, fontSize: 12, fontFamily: 'monospace' }}
                  />
                  <GlideSelect
                    size="sm"
                    fullWidth
                    value={selectedModel}
                    onChange={(val) => setSelectedModel(val)}
                    options={[
                      { value: 'gpt-4o-mini', label: 'gpt-4o-mini', tag: 'Fast' },
                      { value: 'gpt-4.1-mini', label: 'gpt-4.1-mini', tag: 'Smart' },
                      { value: 'gpt-4o', label: 'gpt-4o', tag: 'Pro' },
                    ]}
                    ariaLabel="OpenAI Model"
                  />
                </div>

                {keyStatus && (
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: keyStatus.ok ? 'var(--status-success)' : 'var(--status-danger)',
                    }}
                  >
                    {keyStatus.text}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Works without a key via built-in Studio Live AI.
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {aiConfig.linked && aiConfig.source === 'account' && (
                      <button
                        type="button"
                        disabled={savingKey}
                        onClick={handleUnlinkKey}
                        className="btn btn-danger btn-sm"
                        style={{ fontSize: 11.5, padding: '5px 10px' }}
                      >
                        <Unlink size={12} /> Disconnect
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={savingKey}
                      className="btn btn-primary btn-sm"
                      style={{ fontSize: 11.5, padding: '5px 12px' }}
                    >
                      {savingKey ? 'Saving...' : aiConfig.linked ? 'Update' : 'Connect'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Chat Thread */}
          <div className="lai-scroll">
            <div className="lai-column">
              {messages.length === 0 ? (
                <div className="lai-welcome">
                  <div className="lai-welcome-orb">
                    <Bot size={26} />
                  </div>
                  <h2 className="lai-welcome-title">How can I help run the studio?</h2>
                  <p className="lai-welcome-sub">
                    Ask anything about live orders, printers, filament, finances, or QC — or tell me to make changes. Every update asks for your confirmation first.
                  </p>

                  <div className="lai-starter-sections">
                    <div>
                      <div className="lai-starter-heading">Ask Live BOS Data</div>
                      <div className="lai-starter-grid">
                        {ASK_SUGGESTIONS.map((s) => {
                          const Icon = s.icon;
                          return (
                            <button
                              key={s.label}
                              type="button"
                              className="lai-starter-card"
                              onClick={() => void sendMessage(s.prompt)}
                            >
                              <span className="lai-starter-icon">
                                <Icon size={14} />
                              </span>
                              <span style={{ flex: 1, minWidth: 0 }}>{s.label}</span>
                              <ChevronRight size={13} color="var(--text-tertiary)" />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="lai-starter-heading">Take Action with Confirmation</div>
                      <div className="lai-starter-grid">
                        {CHANGE_SUGGESTIONS.map((s) => {
                          const Icon = s.icon;
                          return (
                            <button
                              key={s.label}
                              type="button"
                              className="lai-starter-card"
                              onClick={() => void sendMessage(s.prompt)}
                            >
                              <span className="lai-starter-icon alt">
                                <Icon size={14} />
                              </span>
                              <span style={{ flex: 1, minWidth: 0 }}>{s.label}</span>
                              <ChevronRight size={13} color="var(--text-tertiary)" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="lai-msg-user-row">
                        <div className="lai-msg-user-bubble">{msg.content}</div>
                        <div className="lai-msg-meta">{formatTimeShort(msg.timestamp)}</div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="lai-msg-ai-row">
                      <div className="lai-ai-dot-avatar">
                        <Sparkles size={14} />
                      </div>
                      <div className="lai-msg-ai-body">
                        <div className="lai-msg-ai-card">
                          <MarkdownBlock content={msg.content} onNavigate={onClose} />
                        </div>

                        {/* Proposed Action Confirmation Cards */}
                        {msg.actions && msg.actions.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {msg.actions.map((action) => {
                              const state = msg.actionStates?.[action.id] || { status: 'idle' };
                              const isHigh = action.risk === 'high';
                              const isMed = action.risk === 'medium';

                              return (
                                <div
                                  key={action.id}
                                  className={`lai-action-card risk-${action.risk}`}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                                    <div style={{ minWidth: 0 }}>
                                      <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                                        {action.title}
                                      </div>
                                      {action.summary && (
                                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                                          {action.summary}
                                        </div>
                                      )}
                                    </div>
                                    <span
                                      className={`badge ${
                                        isHigh
                                          ? 'badge-danger'
                                          : isMed
                                          ? 'badge-warning'
                                          : 'badge-info'
                                      }`}
                                      style={{ fontSize: 9.5, flexShrink: 0 }}
                                    >
                                      {action.risk.toUpperCase()} RISK
                                    </span>
                                  </div>

                                  {action.fields && action.fields.length > 0 && (
                                    <div className="lai-action-fields">
                                      {action.fields.map((f, fIdx) => (
                                        <div key={fIdx}>
                                          <div className="lai-action-field-label">{f.label}</div>
                                          <div className="lai-action-field-value">{f.value}</div>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {isHigh && state.status === 'idle' && (
                                    <div className="lai-high-warn">
                                      <ShieldAlert size={14} style={{ flexShrink: 0 }} />
                                      <span>This change is destructive and cannot be undone automatically.</span>
                                    </div>
                                  )}

                                  {state.status === 'error' && (
                                    <div className="lai-high-warn">
                                      <AlertCircle size={14} style={{ flexShrink: 0 }} />
                                      <span>{state.message}</span>
                                    </div>
                                  )}

                                  {state.status === 'applied' ? (
                                    <div
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 8,
                                        flexWrap: 'wrap',
                                        padding: '8px 11px',
                                        borderRadius: 10,
                                        background: 'var(--status-success-bg)',
                                        border: '1px solid var(--status-success-border)',
                                        color: 'var(--status-success)',
                                        fontSize: 12,
                                        fontWeight: 700,
                                      }}
                                    >
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                        <CheckCircle2 size={14} /> {state.message || 'Applied'}
                                      </span>
                                      <Link
                                        href={state.href || action.href || '/'}
                                        onClick={onClose}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: 4,
                                          color: 'var(--status-success)',
                                          textDecoration: 'none',
                                          whiteSpace: 'nowrap',
                                        }}
                                      >
                                        Open <ArrowRight size={12} />
                                      </Link>
                                    </div>
                                  ) : state.status === 'cancelled' ? (
                                    <div
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 5,
                                        fontSize: 11.5,
                                        fontWeight: 600,
                                        color: 'var(--text-tertiary)',
                                      }}
                                    >
                                      <Ban size={12} /> Action cancelled
                                    </div>
                                  ) : (
                                    <div className="lai-action-footer">
                                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                        <button
                                          type="button"
                                          disabled={state.status === 'applying'}
                                          onClick={() => void handleActionConfirm(msg.id, action)}
                                          className={`btn btn-sm ${isHigh ? 'btn-danger' : 'btn-primary'}`}
                                          style={{ fontSize: 12, padding: '6px 13px' }}
                                        >
                                          {state.status === 'applying' ? (
                                            <>
                                              <Loader2 size={13} className="animate-spin" /> Applying...
                                            </>
                                          ) : (
                                            <>
                                              <Check size={13} /> Confirm &amp; Apply
                                            </>
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={state.status === 'applying'}
                                          onClick={() => handleActionCancel(msg.id, action.id)}
                                          className="btn btn-ghost btn-sm"
                                          style={{ fontSize: 12, padding: '6px 10px' }}
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                      {action.href && (
                                        <Link
                                          href={action.href}
                                          onClick={onClose}
                                          style={{
                                            fontSize: 11.5,
                                            fontWeight: 600,
                                            color: 'var(--text-muted)',
                                            textDecoration: 'none',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 3,
                                          }}
                                        >
                                          View section <ArrowRight size={11} />
                                        </Link>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="lai-msg-meta">
                          <span>{engineBadgeText(msg.engine, msg.model)}</span>
                          <span>&bull;</span>
                          <span>{formatTimeShort(msg.timestamp)}</span>
                          <button
                            type="button"
                            className="lai-copy-btn"
                            onClick={() => speakMessage(msg.id, msg.content)}
                            title={speakingMsgId === msg.id ? 'Stop speaking' : 'Listen to response'}
                          >
                            {speakingMsgId === msg.id ? (
                              <>
                                <Square size={10} /> Stop
                              </>
                            ) : (
                              <>
                                <Volume2 size={11} /> Speak
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className="lai-copy-btn"
                            onClick={() => void handleCopy(msg.id, msg.content)}
                            title="Copy response"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check size={11} /> Copied
                              </>
                            ) : (
                              <>
                                <Copy size={11} /> Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Thinking indicator */}
              {sending && (
                <div className="lai-msg-ai-row">
                  <div className="lai-ai-dot-avatar">
                    <Sparkles size={14} />
                  </div>
                  <div className="lai-msg-ai-card" style={{ padding: '10px 14px' }}>
                    <div className="lai-thinking" aria-label="Thinking">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
              )}

              <div ref={threadEndRef} />
            </div>
          </div>

          {/* Composer */}
          <div className="lai-composer-wrap">
            <div className="lai-composer-inner">
              {isListening && (
                <div className="lai-voice-banner" role="status" aria-live="polite">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
                    <span className="lai-voice-wave" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                      <span />
                    </span>
                    <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {interimTranscript ? `"${interimTranscript}"` : 'Listening... speak your command or question'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={toggleListening}
                      className="btn btn-primary btn-sm"
                      style={{ fontSize: 11, padding: '4px 10px', minHeight: 28 }}
                    >
                      Send
                    </button>
                    <button
                      type="button"
                      onClick={cancelListening}
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: 11, padding: '4px 8px', minHeight: 28 }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {!isListening && speakingMsgId && (
                <div className="lai-voice-banner">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="lai-voice-wave" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                      <span />
                    </span>
                    <span style={{ fontWeight: 600 }}>LAYERS AI is speaking...</span>
                  </div>
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: 11, padding: '4px 10px', minHeight: 28 }}
                  >
                    <Square size={10} /> Stop
                  </button>
                </div>
              )}

              {voiceError && (
                <div className="lai-voice-banner error">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <MicOff size={13} /> {voiceError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setVoiceError(null)}
                    style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 2 }}
                    aria-label="Dismiss voice notice"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

              <div className="lai-composer-box">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  className="lai-textarea"
                  placeholder={isListening ? 'Listening via microphone...' : 'Ask, speak, or request a change... (e.g. Add expense 950)'}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  disabled={sending}
                />
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={sending}
                  className={`lai-mic-btn ${isListening ? 'listening' : ''}`}
                  title={isListening ? 'Stop listening & send' : 'Speak with LAYERS AI'}
                  aria-label={isListening ? 'Stop voice input' : 'Speak with LAYERS AI'}
                >
                  {isListening ? <Square size={14} /> : <Mic size={16} />}
                </button>
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={sending || !input.trim()}
                  className="lai-send-btn"
                  aria-label="Send message"
                >
                  {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                </button>
              </div>
              <div className="lai-footnote">
                Connected live to BOS data &bull; Tap mic to speak &bull; Changes require confirmation
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default AiAssistantDrawer;
