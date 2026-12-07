import type { RefObject } from 'react'

/** Stable target for all 3D DOM labels; prevents Html from rebuilding roots when Canvas events reconnect. */
export const HTML_PORTAL: RefObject<HTMLElement> = {
  current: typeof document === 'undefined' ? (undefined as never) : document.body,
}
