import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'

/** React state mirrored from a per-frame predicate; re-renders only when the value flips. */
export function useLiveFlag(fn: () => boolean): boolean {
  const [v, setV] = useState(fn)
  const last = useRef(v)
  useFrame(() => {
    const n = fn()
    if (n !== last.current) { last.current = n; setV(n) }
  })
  return v
}
