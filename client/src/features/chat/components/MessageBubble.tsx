import type { ChatMessage } from '../../../types/chat.types'
import { formatDateTime } from '../../../utils/helpers'

type MessageBubbleProps = {
  message: ChatMessage
  pending?: boolean
  speaking?: boolean
  canSpeak?: boolean
  onSpeak?: () => void
}

export function MessageBubble({
  message,
  pending = false,
  speaking = false,
  canSpeak = false,
  onSpeak,
}: MessageBubbleProps) {
  const mine = message.role === 'USER'
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-5 ${
          mine
            ? 'bg-indigo-600 text-white'
            : 'border border-slate-200 bg-slate-50 text-slate-800'
        } ${pending ? 'opacity-70' : ''}`}
      >
        <p className={`mb-1 text-[10px] font-semibold ${mine ? 'text-indigo-100' : 'text-indigo-600'}`}>
          {mine ? 'You' : 'Intervio'}
        </p>
        <p className="whitespace-pre-wrap wrap-break-word">{message.content}</p>
        <div className={`mt-1.5 flex items-center gap-3 text-[10px] ${mine ? 'text-indigo-100/80' : 'text-slate-400'}`}>
          <span>{pending ? 'Sending…' : formatDateTime(message.createdAt)}</span>
          {!mine && canSpeak && (
            <button onClick={onSpeak} className="font-semibold text-indigo-600 hover:text-indigo-700">
              {speaking ? 'Stop' : 'Read aloud'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
