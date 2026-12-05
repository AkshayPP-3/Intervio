import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { Button } from '../../components/ui/Button'
import { errorMessage } from '../../services/api'
import type { Chat as ChatType, ChatMessage } from '../../types/chat.types'
import { LANGUAGES, LANGUAGE_LOCALES } from '../../utils/constants'
import { timeAgo } from '../../utils/helpers'
import { useSpeech } from '../interview/hooks/useSpeech'
import { ChatWindow } from './components/ChatWindow'
import { createChat, listChats, sendMessage } from './chat.service'

/** AI Assistant: chat with Intervio about interview preparation. Voice in and out. */
export function Chat() {
  const [chats, setChats] = useState<ChatType[] | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingIds, setPendingIds] = useState<string[]>([])
  const [language, setLanguage] = useState('English')
  const [readAloud, setReadAloud] = useState(false)
  const [speakingText, setSpeakingText] = useState<string | null>(null)

  const appendSpoken = useCallback((chunk: string) => {
    if (chunk) setDraft((d) => (d ? `${d} ${chunk}` : chunk))
  }, [])
  const speech = useSpeech(LANGUAGE_LOCALES[language] ?? 'en-IN', appendSpoken)
  const { speak, stopSpeaking, startListening, stopListening, listening } = speech

  useEffect(() => {
    let cancelled = false
    listChats()
      .then((list) => {
        if (cancelled) return
        setChats(list)
        setActiveId(list[0]?.id ?? null)
      })
      .catch((e) => {
        if (!cancelled) {
          setChats([])
          setError(errorMessage(e, 'Could not load your chats.'))
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const active = useMemo(() => chats?.find((c) => c.id === activeId) ?? null, [chats, activeId])
  const messages = active?.messages ?? []

  const patchChat = useCallback((id: string, fn: (c: ChatType) => ChatType) => {
    setChats((list) => (list ?? []).map((c) => (c.id === id ? fn(c) : c)))
  }, [])

  function speakText(text: string) {
    if (speech.speaking && speakingText === text) {
      stopSpeaking()
      return
    }
    setSpeakingText(text)
    speak(text)
  }

  async function send(text: string) {
    const content = text.trim()
    if (!content || sending) return
    stopListening()
    setSending(true)
    setError(null)
    setDraft('')

    let chatId = activeId
    const tempId = `tmp-${Date.now()}`
    try {
      if (!chatId) {
        const chat = await createChat(content.slice(0, 60))
        chatId = chat.id
        setChats((list) => [chat, ...(list ?? [])])
        setActiveId(chat.id)
      }
      const id = chatId
      const temp: ChatMessage = { id: tempId, chatId: id, role: 'USER', content, createdAt: new Date().toISOString() }
      patchChat(id, (c) => ({ ...c, messages: [...c.messages, temp] }))
      setPendingIds([tempId])

      const { userMessage, assistantMessage } = await sendMessage(id, content)
      patchChat(id, (c) => ({
        ...c,
        updatedAt: assistantMessage.createdAt,
        messages: [...c.messages.filter((m) => m.id !== tempId), userMessage, assistantMessage],
      }))
      if (readAloud) {
        setSpeakingText(assistantMessage.content)
        speak(assistantMessage.content)
      }
    } catch (e) {
      if (chatId) patchChat(chatId, (c) => ({ ...c, messages: c.messages.filter((m) => m.id !== tempId) }))
      setDraft(content)
      setError(errorMessage(e, 'Could not send your message.'))
    } finally {
      setPendingIds([])
      setSending(false)
    }
  }

  function newChat() {
    stopListening()
    stopSpeaking()
    setActiveId(null)
    setError(null)
    setDraft('')
  }

  function preview(c: ChatType) {
    return c.title?.trim() || c.messages[0]?.content.slice(0, 40) || 'New chat'
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-56px)] min-h-[500px] w-full max-w-6xl flex-col px-4 py-6 md:px-6">
      <PageHeader
        title="AI Assistant"
        description="Ask Intervio about resumes, interview questions and preparation."
        actions={
          <>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              Speech
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500"
              >
                {LANGUAGES.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            {speech.ttsSupported && (
              <button
                type="button"
                aria-pressed={readAloud}
                onClick={() => {
                  const next = !readAloud
                  setReadAloud(next)
                  if (!next) stopSpeaking()
                }}
                className={`h-9 rounded-xl border px-3 text-xs font-medium transition ${
                  readAloud
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Auto-read {readAloud ? 'on' : 'off'}
              </button>
            )}
          </>
        }
      />

      <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col rounded-2xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <Button size="sm" onClick={newChat} className="mb-2.5 w-full">
            New chat
          </Button>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            {chats === null && <p className="px-2 text-xs text-slate-400">Loading chats…</p>}
            {chats?.length === 0 && <p className="px-2 text-xs text-slate-400">No chats yet.</p>}
            {chats?.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  stopListening()
                  stopSpeaking()
                  setActiveId(c.id)
                  setError(null)
                }}
                aria-current={c.id === activeId ? 'true' : undefined}
                className={`block w-full rounded-xl px-3 py-2 text-left transition ${
                  c.id === activeId
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="block truncate text-xs font-semibold">{preview(c)}</span>
                <span className="block text-[10px] text-slate-400">{timeAgo(c.updatedAt)}</span>
              </button>
            ))}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <ChatWindow
            messages={messages}
            pendingIds={pendingIds}
            sending={sending}
            loading={chats === null}
            error={error}
            draft={draft}
            onDraftChange={setDraft}
            onSend={(t) => void send(t)}
            sttSupported={speech.sttSupported}
            listening={listening}
            interim={speech.interim}
            onMicToggle={() => (listening ? stopListening() : startListening())}
            ttsSupported={speech.ttsSupported}
            speaking={speech.speaking}
            speakingText={speakingText}
            onSpeak={speakText}
          />
        </section>
      </div>
    </div>
  )
}
