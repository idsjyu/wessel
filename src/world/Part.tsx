import { Outlines } from '@react-three/drei'
import type { ThreeElements } from '@react-three/fiber'
import type { ReactNode } from 'react'
import type * as THREE from 'three'
import { INK, ink } from './materials'

type MeshProps = Omit<ThreeElements['mesh'], 'material'>

/** A crayon-shaded mesh with an ink outline. */
export function Part({ color = '#ffffff', outline = true, thick = 0.018, mat, children, ...rest }: MeshProps & {
  color?: string; outline?: boolean; thick?: number; mat?: THREE.Material; children: ReactNode
}) {
  return (
    <mesh castShadow receiveShadow material={mat ?? ink(color)} {...rest}>
      {children}
      {outline && <Outlines thickness={thick} color={INK} />}
    </mesh>
  )
}

/** Box shortcut: size + centre position. */
export function Box({ s, p, c, r, outline, thick }: { s: [number, number, number]; p: [number, number, number]; c: string; r?: [number, number, number]; outline?: boolean; thick?: number }) {
  return <Part color={c} position={p} rotation={r} outline={outline} thick={thick}><boxGeometry args={s} /></Part>
}

export function Cyl({ rt, rb, h, p, c, seg = 16, r, outline }: { rt: number; rb: number; h: number; p: [number, number, number]; c: string; seg?: number; r?: [number, number, number]; outline?: boolean }) {
  return <Part color={c} position={p} rotation={r} outline={outline}><cylinderGeometry args={[rt, rb, h, seg]} /></Part>
}
