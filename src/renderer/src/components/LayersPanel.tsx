import { useEffect, useRef, useState } from 'react'
import { defaultLayerId, isWritableLayer, type DrawingLayer, type DrawingLayers } from '../engine/DrawingLayers'
import type { GraphicsRenderer } from '../engine/Engine'
import type en from '../locales/en.json'
import { getLocaleKey } from '../locales/Locale'
import DragIcon from '../assets/icons/draggablehandle.svg'
import TrashIcon from '../assets/icons/trash.svg'
import SelectionLayerPicker from './SelectionLayerPicker'
import inspector from '../style/index.module.css'
import styles from '../style/layers.module.css'

const t = (key: keyof typeof en.editor.inspector.layers): string => getLocaleKey(`editor.inspector.layers.${key}`)
type DropSide = 'before' | 'after'

function VisibilityIcon({ visible }: { visible: boolean }): React.JSX.Element {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {visible ? <>
      <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </> : <path d="M3 3l18 18M10.5 6.1c.5-.1 1-.1 1.5-.1 6.4 0 10 6 10 6a17 17 0 0 1-3 3.3M6.1 7.9A17 17 0 0 0 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.9-.8" />}
  </svg>
}

function LockIcon({ locked }: { locked: boolean }): React.JSX.Element {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="10" width="14" height="10" rx="2" />
    <path d={locked ? 'M8 10V7a4 4 0 0 1 8 0v3' : 'M8 10V7a4 4 0 0 1 7.5-2'} />
    <path d="M12 14v2" />
  </svg>
}

export default function LayersPanel({ renderer, layers, selection }: {
  renderer: GraphicsRenderer
  layers: DrawingLayers
  selection: number[]
}): React.JSX.Element {
  const [editing, setEditing] = useState<{ id: string; name: string; invalid?: boolean } | null>(null)
  const [drop, setDrop] = useState<{ id: string; side: DropSide } | null>(null)
  const dragging = useRef<{ id: string; items: DrawingLayer[] } | null>(null)
  const restoreFocus = useRef<string | null>(null)
  const logic = renderer.logicDisplay!
  const editable = renderer.canManageDrawingLayers
  const active = logic.getLayer(layers.activeId)!
  const baseWritable = isWritableLayer(logic.getLayer()!)
  const occupiedLayers = new Set(baseWritable ? [] : logic.components.map(component => component.layerId))
  const displayOrder = [...layers.items].reverse()

  const clearDrag = (): void => {
    dragging.current = null
    setDrop(null)
  }

  useEffect(() => {
    const reset = (): void => {
      setEditing(null)
      restoreFocus.current = null
      clearDrag()
    }
    window.addEventListener('drawing-replaced', reset)
    return () => window.removeEventListener('drawing-replaced', reset)
  }, [])

  const addLayer = (): void => {
    const name = t('newLayer')
    const usedNames = new Set(layers.items.map(layer => layer.name.toUpperCase()))
    let number = 1
    while (usedNames.has(`${name} ${number}`.toUpperCase())) number++
    renderer.addDrawingLayer(`${name} ${number}`)
  }

  const startRename = (layer: DrawingLayer): void => {
    if (editable && layer.id !== defaultLayerId) setEditing({ id: layer.id, name: layer.name })
  }

  const finishRename = (keyboard: boolean, cancel = false): void => {
    if (!editing) return
    if (!cancel && !renderer.updateDrawingLayer(editing.id, { name: editing.name }) && keyboard) {
      setEditing({ ...editing, invalid: true })
      return
    }
    if (keyboard) restoreFocus.current = editing.id
    setEditing(null)
  }

  const dropSide = (event: React.DragEvent, id: string): DropSide | null => {
    const drag = dragging.current
    if (!editable || !drag || drag.id === id || drag.items !== logic.layers?.items) return null
    const bounds = event.currentTarget.getBoundingClientRect()
    return event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after'
  }

  return <div className={`${inspector['hierarchy-column']} ${styles.panel}`}>
    <button type="button" className={`${inspector['componentlist-selector']} ${styles.add}`}
      disabled={!editable} onClick={addLayer}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
      {t('add')}
    </button>

    <div className={`${inspector['hierarchy-componentlist']} ${styles.list}`} role="group"
      aria-label={getLocaleKey('editor.inspector.menu.layers')}>
      {displayOrder.map((layer, index) => {
        const activeRow = active.id === layer.id && isWritableLayer(layer)
        const renameable = editable && layer.id !== defaultLayerId
        const renaming = editing?.id === layer.id
        const canDrag = editable && !editing && displayOrder.length > 1
        const boundary = layers.items.length - 1 - index
        const reorder = (side: DropSide, id: string): void => {
          // The top of the list corresponds to the front of the drawing.
          renderer.reorderDrawingLayer(id, boundary + Number(side === 'before'))
        }
        const startDrag = (event: React.DragEvent): void => {
          if (!canDrag) { event.preventDefault(); return }
          dragging.current = { id: layer.id, items: layers.items }
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('application/x-compasscad-drawing-layer', layer.id)
          const row = event.currentTarget.closest<HTMLElement>('[data-drawing-layer]')
          if (row) event.dataTransfer.setDragImage(row, row.clientWidth / 2, row.clientHeight / 2)
        }
        const canRemove = editable && layer.id !== defaultLayerId && !layer.locked && !occupiedLayers.has(layer.id)
        const visibleLabel = t('showLayer').replace('{layer}', () => layer.name)
        const lockedLabel = t('lockLayer').replace('{layer}', () => layer.name)
        const removeLabel = t('removeNamedLayer').replace('{layer}', () => layer.name)
        return <div key={layer.id} data-drawing-layer={layer.id}
          className={`${inspector['hierarchy-group-header']} ${styles.row} ${activeRow ? inspector['hierarchy-group-selected'] : ''}`}
          data-layer-drop={drop?.id === layer.id ? drop.side : undefined}
          onDragOver={event => {
            const side = dropSide(event, layer.id)
            if (!side) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setDrop(previous => previous?.id === layer.id && previous.side === side ? previous : { id: layer.id, side })
          }}
          onDragLeave={event => {
            if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
            setDrop(previous => previous?.id === layer.id ? null : previous)
          }}
          onDrop={event => {
            const side = dropSide(event, layer.id)
            if (side && dragging.current) {
              event.preventDefault()
              reorder(side, dragging.current.id)
            }
            clearDrag()
          }}
          onDragEnd={clearDrag}>
          <span className={styles.grip} draggable={canDrag} onDragStart={startDrag} aria-hidden="true"
            title={canDrag ? t('reorderHint') : undefined}>
            <img src={DragIcon} alt="" draggable={false} />
          </span>
          {renaming ? <input autoFocus className={`${inspector['hierarchy-group-name']} ${styles.input}`}
            aria-label={t('name')} aria-invalid={editing.invalid} value={editing.name}
            title={editing.invalid ? t('invalidName') : undefined}
            onFocus={event => event.currentTarget.select()}
            onChange={event => setEditing({ id: layer.id, name: event.target.value })}
            onBlur={() => finishRename(false)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                finishRename(true, event.key === 'Escape')
              }
            }} /> : <button type="button"
              ref={node => {
                if (node && restoreFocus.current === layer.id) {
                  restoreFocus.current = null
                  node.focus()
                }
              }}
              className={`${inspector['componentlist-selector']} ${styles.name}`}
              aria-pressed={activeRow}
              aria-keyshortcuts={[renameable ? 'F2' : '', canDrag ? 'Shift+ArrowUp Shift+ArrowDown' : ''].filter(Boolean).join(' ') || undefined}
              title={renameable ? t('renameHint').replace('{layer}', () => layer.name) : layer.name}
              draggable={canDrag} onDragStart={startDrag}
              onClick={() => renderer.setActiveDrawingLayer(layer.id)}
              onDoubleClick={() => startRename(layer)}
              onKeyDown={event => {
                if (event.key === 'F2' && renameable) {
                  event.preventDefault()
                  event.stopPropagation()
                  startRename(layer)
                } else if (event.shiftKey && canDrag && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
                  event.preventDefault()
                  event.stopPropagation()
                  renderer.reorderDrawingLayer(layer.id, boundary + (event.key === 'ArrowUp' ? 2 : -1))
                }
              }}>
              <span>{layer.name}</span>
            </button>}
          <button type="button" className={`${inspector['hierarchy-group-toggle']} ${styles.iconButton}`}
            title={visibleLabel} aria-label={visibleLabel} aria-pressed={layer.visible} disabled={!editable}
            onClick={() => renderer.updateDrawingLayer(layer.id, { visible: !layer.visible })}>
            <VisibilityIcon visible={layer.visible} />
          </button>
          <button type="button" className={`${inspector['hierarchy-group-toggle']} ${styles.iconButton}`}
            title={lockedLabel} aria-label={lockedLabel} aria-pressed={layer.locked} disabled={!editable}
            onClick={() => renderer.updateDrawingLayer(layer.id, { locked: !layer.locked })}>
            <LockIcon locked={layer.locked} />
          </button>
          <button type="button" className={`${inspector['hierarchy-group-toggle']} ${styles.iconButton}`}
            title={canRemove ? t('removeWithObjects') : removeLabel} aria-label={removeLabel} disabled={!canRemove}
            onClick={() => renderer.removeDrawingLayer(layer.id)}>
            <img src={TrashIcon} alt="" draggable={false} />
          </button>
        </div>
      })}
    </div>
    {editing?.invalid && <p role="alert">{t('invalidName')}</p>}
    {!isWritableLayer(active) && <p role="status">{t('noActiveLayer')}</p>}
  </div>
}
