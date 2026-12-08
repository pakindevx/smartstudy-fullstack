'use client';

import React, { useState, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Sparkles,
  Send,
  Plus,
  Trash2,
  Copy,
  Upload,
  FileText,
  BookOpen,
  HelpCircle,
  Layers,
  Calendar,
  Loader2,
  CheckCircle2,
  RotateCw,
} from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type {
  AiMode,
  AiConversation,
  AiMessage,
  DocumentRecord,
  Flashcard,
} from '@/types/database';
import { useToast } from '@/components/ui/toast';

interface QuizQuestionItem {
  question_type: string;
  question_text: string;
  options?: string[];
  correct_answer: string;
  explanation?: string;
}

const MODES: Array<{ id: AiMode; label: string; icon: React.ElementType; placeholder: string }> = [
  {
    id: 'tutor',
    label: 'AI Tutor',
    icon: BookOpen,
    placeholder: 'Ask any university topic (e.g., Explain Dijkstra shortest path algorithm step-by-step)...',
  },
  {
    id: 'summarizer',
    label: 'Summarizer',
    icon: FileText,
    placeholder: 'Paste lecture notes or select an uploaded document to summarize key concepts...',
  },
  {
    id: 'quiz',
    label: 'Quiz Generator',
    icon: HelpCircle,
    placeholder: 'Enter topic or select document to generate practice quiz questions...',
  },
  {
    id: 'flashcards',
    label: 'Flashcards',
    icon: Layers,
    placeholder: 'Enter topic or lecture content to generate active-recall flashcards...',
  },
  {
    id: 'planner',
    label: 'Study Planner',
    icon: Calendar,
    placeholder: 'Describe your upcoming exams, subjects, and available hours per day...',
  },
  {
    id: 'doc_qa',
    label: 'Document Q&A',
    icon: Upload,
    placeholder: 'Ask a specific question grounded in your uploaded document...',
  },
];

export default function AiAssistantPage() {
  const { toast } = useToast();
  const [mode, setMode] = useState<AiMode>('tutor');
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Interactive Quiz State
  const [quizTitle, setQuizTitle] = useState('');
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionItem[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Interactive Flashcards State
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const [convRes, docRes, fcRes] = await Promise.all([
      supabase
        .from('ai_conversations')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false }),
      supabase
        .from('documents')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('flashcards')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    if (convRes.data) setConversations(convRes.data as AiConversation[]);
    if (docRes.data) setDocuments(docRes.data as DocumentRecord[]);
    if (fcRes.data) setFlashcards(fcRes.data as Flashcard[]);
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const loadConversationMessages = async (convId: string) => {
    setActiveConvId(convId);
    const supabase = createClient();
    const { data } = await supabase
      .from('ai_messages')
      .select('*')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });
    if (data) setMessages(data as AiMessage[]);
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setQuizQuestions([]);
    setQuizSubmitted(false);
  };

  const handleDeleteConv = async (convId: string) => {
    const supabase = createClient();
    await supabase.from('ai_conversations').delete().eq('id', convId);
    if (activeConvId === convId) handleNewChat();
    await loadWorkspace();
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/documents', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      toast({
        title: 'Document indexed for AI',
        description: `${file.name} uploaded and split into searchable chunks.`,
        variant: 'success',
      });
      await loadWorkspace();
      if (data.document?.id) {
        setSelectedDocId(data.document.id);
        setMode('doc_qa');
      }
    } catch (err) {
      toast({
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload file',
        variant: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && !selectedDocId) return;

    const promptText = input.trim() || 'Summarize the uploaded document';
    setInput('');
    setSending(true);

    const optimisticUserMsg: AiMessage = {
      id: `temp-${Date.now()}`,
      conversation_id: activeConvId || 'temp',
      user_id: 'me',
      role: 'user',
      content: promptText,
      metadata: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          prompt: promptText,
          conversationId: activeConvId,
          documentId: selectedDocId || null,
          difficulty,
          questionCount: 5,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI request failed');
      }

      if (data.conversationId) {
        setActiveConvId(data.conversationId);
      }

      // Handle structured JSON modes (Quiz & Flashcards)
      if (mode === 'quiz') {
        try {
          const parsedQuiz = JSON.parse(data.reply);
          setQuizTitle(parsedQuiz.title || 'Practice Quiz');
          setQuizQuestions(parsedQuiz.questions || []);
          setUserAnswers({});
          setQuizSubmitted(false);
        } catch {}
      } else if (mode === 'flashcards') {
        try {
          const parsedFc = JSON.parse(data.reply);
          const cards = parsedFc.cards || [];
          const supabase = createClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user && cards.length > 0) {
            await supabase.from('flashcards').insert(
              cards.map((c: { question: string; answer: string }) => ({
                user_id: user.id,
                deck_title: parsedFc.deck_title || 'AI Study Deck',
                question: c.question,
                answer: c.answer,
                status: 'new',
              }))
            );
            await loadWorkspace();
          }
        } catch {}
      }

      const assistantMsg: AiMessage = {
        id: `ai-${Date.now()}`,
        conversation_id: data.conversationId || 'temp',
        user_id: 'ai',
        role: 'assistant',
        content: data.reply,
        metadata: { mode },
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      await loadWorkspace();
    } catch (err) {
      toast({
        title: 'AI Assistant Notice',
        description: err instanceof Error ? err.message : 'Could not complete request',
        variant: 'error',
      });
    } finally {
      setSending(false);
    }
  };

  const updateFlashcardStatus = async (card: Flashcard, status: 'known' | 'need_review') => {
    const supabase = createClient();
    await supabase.from('flashcards').update({ status }).eq('id', card.id);
    setFlashcards((prev) => prev.map((c) => (c.id === card.id ? { ...c, status } : c)));
    setFlipped(false);
    setCardIndex((prev) => (prev + 1) % flashcards.length);
  };

  const activeModeConfig = MODES.find((m) => m.id === mode) || MODES[0];
  const quizScore = quizQuestions.reduce(
    (acc, q, idx) => (userAnswers[idx] === q.correct_answer ? acc + 1 : acc),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-[#6366F1]" />
            AI Study Assistant
          </h1>
          <p className="text-sm text-[#64748B]">
            Tutor, Document Summarizer, Quiz Generator, Flashcards, Study Planner &amp; Cited RAG Q&amp;A
          </p>
        </div>

        <label className="btn-secondary cursor-pointer">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 text-[#6366F1]" />}
          <span>{uploading ? 'Indexing Document...' : 'Upload Study Document'}</span>
          <input
            type="file"
            accept=".pdf,.txt,.md,.csv,.json"
            onChange={handleDocumentUpload}
            className="hidden"
          />
        </label>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                active
                  ? 'bg-[#6366F1] text-white border-[#6366F1] shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B] hover:border-[#6366F1]/40'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Conversation Sidebar */}
        <div className="lg:col-span-3 saas-card p-4 flex flex-col justify-between max-h-[650px]">
          <div>
            <button type="button" onClick={handleNewChat} className="btn-primary w-full text-xs">
              <Plus className="h-4 w-4" />
              New Study Session
            </button>

            <p className="mt-5 mb-2 text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
              History ({conversations.length})
            </p>
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4 text-center">No saved chats yet.</p>
              ) : (
                conversations.map((c) => (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs cursor-pointer ${
                      activeConvId === c.id
                        ? 'bg-[#6366F1]/10 text-[#6366F1] font-semibold'
                        : 'text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadConversationMessages(c.id)}
                      className="truncate flex-1 text-left"
                    >
                      {c.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteConv(c.id)}
                      className="ml-1 text-[#94A3B8] hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] dark:border-slate-800 pt-3 mt-4">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#94A3B8] mb-1.5">
              Active Document Context
            </label>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="input-field text-xs py-2"
            >
              <option value="">None (General AI Knowledge)</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.file_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Main Workspace Area */}
        <div className="lg:col-span-9 space-y-6">
          {/* Interactive Quiz Panel if generated */}
          {mode === 'quiz' && quizQuestions.length > 0 && (
            <div className="saas-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">{quizTitle}</h2>
                {quizSubmitted && (
                  <span className="rounded-xl bg-[#10B981]/10 px-3 py-1 text-xs font-bold text-[#10B981]">
                    Score: {quizScore} / {quizQuestions.length}
                  </span>
                )}
              </div>

              {quizQuestions.map((q, idx) => (
                <div key={idx} className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-4 space-y-2">
                  <p className="text-sm font-semibold">
                    {idx + 1}. {q.question_text}
                  </p>
                  {q.options && (
                    <div className="space-y-1.5 pt-1">
                      {q.options.map((opt) => (
                        <label key={opt} className="flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="radio"
                            name={`q-${idx}`}
                            disabled={quizSubmitted}
                            checked={userAnswers[idx] === opt}
                            onChange={() => setUserAnswers({ ...userAnswers, [idx]: opt })}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {quizSubmitted && (
                    <div className="mt-2 rounded-lg bg-[#F7F8FC] dark:bg-slate-800 p-2.5 text-xs">
                      <p className="font-semibold text-[#10B981]">Correct Answer: {q.correct_answer}</p>
                      {q.explanation && <p className="text-[#64748B] mt-0.5">{q.explanation}</p>}
                    </div>
                  )}
                </div>
              ))}

              {!quizSubmitted && (
                <button
                  type="button"
                  onClick={() => setQuizSubmitted(true)}
                  className="btn-primary"
                >
                  Submit &amp; Grade Quiz
                </button>
              )}
            </div>
          )}

          {/* Interactive Flashcard Reviewer */}
          {mode === 'flashcards' && flashcards.length > 0 && (
            <div className="saas-card p-6 text-center space-y-4">
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span>{flashcards[cardIndex]?.deck_title}</span>
                <span>
                  Card {cardIndex + 1} of {flashcards.length}
                </span>
              </div>

              <div
                onClick={() => setFlipped((f) => !f)}
                className="cursor-pointer rounded-2xl border-2 border-[#6366F1]/25 bg-[#F7F8FC] dark:bg-slate-800 p-8 min-h-[180px] flex flex-col items-center justify-center transition-all hover:border-[#6366F1]"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6366F1] mb-2">
                  {flipped ? 'Answer' : 'Question (Click to flip)'}
                </span>
                <p className="text-base font-semibold text-[#1E293B] dark:text-white max-w-xl">
                  {flipped ? flashcards[cardIndex]?.answer : flashcards[cardIndex]?.question}
                </p>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => updateFlashcardStatus(flashcards[cardIndex], 'need_review')}
                  className="btn-secondary text-xs"
                >
                  <RotateCw className="h-3.5 w-3.5 text-[#F59E0B]" />
                  Need Review
                </button>
                <button
                  type="button"
                  onClick={() => updateFlashcardStatus(flashcards[cardIndex], 'known')}
                  className="btn-primary text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark as Known
                </button>
              </div>
            </div>
          )}

          {/* Chat Thread */}
          <div className="saas-card flex flex-col h-[520px]">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-5 py-3">
              <span className="text-xs font-bold text-[#6366F1] uppercase tracking-wider">
                Mode: {activeModeConfig.label}
              </span>
              {mode === 'quiz' && (
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                  className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs"
                >
                  <option value="easy">Easy Difficulty</option>
                  <option value="medium">Medium Difficulty</option>
                  <option value="hard">Hard Difficulty</option>
                </select>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6366F1]/10 text-[#6366F1]">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <h3 className="mt-3 text-base font-bold">How can I help you study today?</h3>
                  <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
                    Ask a question, paste lecture text to summarize, or select an uploaded document
                    on the left for cited Q&amp;A.
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                        m.role === 'user'
                          ? 'bg-[#6366F1] text-white'
                          : 'bg-[#F7F8FC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-slate-100'
                      }`}
                    >
                      {m.role === 'assistant' ? (
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      )}

                      {m.role === 'assistant' && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(m.content);
                            toast({ title: 'Copied response', variant: 'info' });
                          }}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] text-[#64748B] hover:text-[#6366F1]"
                        >
                          <Copy className="h-3 w-3" />
                          Copy
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-[#6366F1]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>SmartStudy AI is thinking...</span>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSend}
              className="border-t border-[#E2E8F0] dark:border-slate-800 p-3.5 flex items-center gap-2.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={activeModeConfig.placeholder}
                className="input-field flex-1"
              />
              <button type="submit" disabled={sending} className="btn-primary px-5">
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
