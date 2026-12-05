import { useCallback, useEffect, useRef, useState } from 'react'

type CamState = 'starting' | 'on' | 'off' | 'denied' | 'unsupported' | 'unavailable' | 'error'

type Props = {
  status: 'speaking' | 'listening' | 'idle'
  autoStart?: boolean
}

const MESSAGES: Record<Exclude<CamState, 'on'>, string> = {
  starting: 'Starting camera…',
  off: 'Camera preview (optional)',
  denied: 'Camera access blocked. Allow permission to preview.',
  unsupported: 'Camera preview unavailable in this browser.',
  unavailable: 'No camera found on this device.',
  error: 'Camera is currently unavailable.',
}

const cameraSupported = () =>
  typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'

/** Self-view only. Nothing from the camera is recorded or uploaded. */
export function CameraPanel({ status, autoStart = true }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const attemptRef = useRef(0)
  const [state, setState] = useState<CamState>(() =>
    cameraSupported() ? (autoStart ? 'starting' : 'off') : 'unsupported',
  )

  const stop = useCallback(() => {
    attemptRef.current += 1
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  const start = useCallback(async () => {
    if (!cameraSupported()) return
    const attempt = ++attemptRef.current
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      if (attempt !== attemptRef.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
      setState('on')
    } catch (e) {
      if (attempt !== attemptRef.current) return
      if (e instanceof DOMException && e.name === 'NotAllowedError') setState('denied')
      else if (e instanceof DOMException && e.name === 'NotFoundError') setState('unavailable')
      else setState('error')
    }
  }, [])

  useEffect(() => {
    const t = autoStart ? setTimeout(() => void start(), 0) : null
    return () => {
      if (t !== null) clearTimeout(t)
      stop()
    }
  }, [autoStart, start, stop])

  function toggle() {
    if (state === 'on') {
      stop()
      setState('off')
    } else {
      setState('starting')
      void start()
    }
  }

  const statusLabel = status === 'speaking' ? 'Speaking' : status === 'listening' ? 'Listening' : 'Ready'

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-900 shadow-sm">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        aria-label="Your camera preview"
        className={`absolute inset-0 size-full -scale-x-100 object-cover ${state === 'on' ? '' : 'hidden'}`}
      />

      {state !== 'on' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-6 text-center">
          <p className="max-w-xs text-xs font-medium text-slate-300">{MESSAGES[state]}</p>
          {state !== 'starting' && state !== 'unsupported' && (
            <button
              type="button"
              onClick={() => {
                setState('starting')
                void start()
              }}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700"
            >
              Turn on camera
            </button>
          )}
        </div>
      )}

      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-slate-950/75 py-1 pl-1.5 pr-3 text-[11px] font-medium text-slate-200 backdrop-blur-xs">
        <span
          className={`size-2 rounded-full ${
            status === 'speaking'
              ? 'animate-pulse bg-indigo-400'
              : status === 'listening'
                ? 'animate-pulse bg-emerald-400'
                : 'bg-slate-400'
          }`}
        />
        Intervio · {statusLabel}
      </div>

      {state === 'on' && (
        <button
          type="button"
          onClick={toggle}
          className="absolute bottom-3 right-3 rounded-full bg-slate-950/75 px-3 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-xs transition hover:bg-slate-800"
        >
          Turn off
        </button>
      )}
    </div>
  )
}
