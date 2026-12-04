import { useState, type ReactNode } from 'react'
import type { Vector2 } from '@renderer/engine/Engine'
import styles from '../style/index.module.css'

export default function Tooltip({
  children,
  content,
  placement = 'cursor'
}: {
  children: ReactNode
  content?: string
  placement?: 'cursor' | 'above'
}): React.ReactElement {
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState<Vector2>({ x: 0, y: 0 })

  return <span className={styles['tooltip-anchor']}
    onMouseEnter={() => setVisible(true)}
    onMouseLeave={() => setVisible(false)}
    onMouseMove={event => setPosition({
      x: event.clientX + (placement === 'cursor' ? 15 : 0),
      y: event.clientY + (placement === 'cursor' ? 15 : -40)
    })}>
    {children}
    {visible && content && <span role="tooltip" className={styles['toolbar-tooltip']}
      style={{ left: position.x, top: position.y }}>
      {content}
    </span>}
  </span>
}
