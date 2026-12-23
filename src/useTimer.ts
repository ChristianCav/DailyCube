import { useEffect, useRef, useState, type PointerEvent } from 'react'

type Phase = 'idle' | 'holding' | 'ready' | 'running'
type Input = number | 'space'
const holdMs = 300

export function useTimer(enabled: boolean, onStop: (ms: number) => void) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [elapsed, setElapsed] = useState(0)
  const owner = useRef<Input | null>(null)
  const pressed = useRef(0)
  const start = useRef<number | null>(null)
  const timeout = useRef<number>(undefined)

  function cancelHold() {
    window.clearTimeout(timeout.current)
    owner.current = null
    if (start.current === null) setPhase('idle')
  }

  function down(input: Input) {
    if (!enabled || owner.current !== null) return
    const now = performance.now()
    if (start.current !== null) {
      const time = Math.floor(now - start.current)
      start.current = null
      setPhase('idle')
      onStop(time)
      return
    }
    owner.current = input
    pressed.current = now
    setPhase('holding')
    timeout.current = window.setTimeout(() => setPhase('ready'), holdMs)
  }

  function up(input: Input) {
    if (owner.current !== input) return
    const now = performance.now()
    cancelHold()
    if (!enabled || now - pressed.current < holdMs) return
    start.current = now
    setElapsed(0)
    setPhase('running')
  }

  useEffect(() => {
    if (phase !== 'running') return
    let frame: number
    function tick() {
      if (start.current === null) return
      setElapsed(Math.floor(performance.now() - start.current))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase])

  useEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLSelectElement) return
      if (event.code !== 'Space' || !enabled || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible') &&
          !event.target.classList.contains('timer') && start.current === null) return
      event.preventDefault()
      if (!event.repeat) down('space')
    }
    function keyUp(event: KeyboardEvent) {
      if (event.code === 'Space') up('space')
    }
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', cancelHold)
    return () => {
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', cancelHold)
    }
  })

  return {
    phase, elapsed,
    controls: {
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (!event.isPrimary || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        down(event.pointerId)
      },
      onPointerUp: (event: PointerEvent) => up(event.pointerId),
      onLostPointerCapture(event: PointerEvent) {
        if (owner.current === event.pointerId) cancelHold()
      },
    },
  }
}
