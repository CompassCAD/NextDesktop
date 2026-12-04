import { useEffect, useRef, useState } from 'react'
import { defaultLayerId, isWritableLayer, type DrawingLayer, type DrawingLayers } from '../engine/DrawingLayers'
import type { GraphicsRenderer } from '../engine/Engine'
import type en from '../locales/en.json'
import { getLocaleKey } from '../locales/Locale'
import DragIcon from '../assets/icons/draggablehandle.svg'
import TrashIcon from '../assets/icons/trash.svg'
import SelectionLayerPicker from './SelectionLayerPicker'
import Tooltip from './Tooltip'
import inspector from '../style/index.module.css'
import styles from '../style/layers.module.css'

import ShowIcon from '../assets/icons/show.svg'
import HideIcon from '../assets/icons/hide.svg'

import LockedIcon from '../assets/icons/lock.svg'
import UnlockedIcon from '../assets/icons/unlock.svg'

const t = (key: keyof typeof en.editor.inspector.layers): string => getLocaleKey(`editor.inspector.layers.${key}`)
type DropSide = 'before' | 'after'

function VisibilityIcon({ visible }: { visible: boolean }): React.JSX.Element {
  return (
    <>
      {visible ? <img src={ShowIcon} /> : <img src={HideIcon} />}
    </>
  )
}

function LockIcon({ locked }: { locked: boolean }): React.JSX.Element {
  return (
    <>
      {locked ? <img src={LockedIcon} /> : <img src={UnlockedIcon} />}
    </>
  )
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
          <Tooltip content={canDrag ? t('reorderHint') : undefined} placement="above">
          <span className={styles.grip} draggable={canDrag} onDragStart={startDrag} aria-hidden="true">
            <img src={DragIcon} alt="" draggable={false} />
          </span></Tooltip>
          {renaming ? <Tooltip content={editing.invalid ? t('invalidName') : undefined}><input autoFocus className={`${inspector['hierarchy-group-name']} ${styles.input}`}
            aria-label={t('name')} aria-invalid={editing.invalid} value={editing.name}
            onFocus={event => event.currentTarget.select()}
            onChange={event => setEditing({ id: layer.id, name: event.target.value })}
            onBlur={() => finishRename(false)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                finishRename(true, event.key === 'Escape')
              }
            }} /></Tooltip> : <Tooltip content={renameable ? t('renameHint').replace('{layer}', () => layer.name) : layer.name} placement="above"><button type="button"
              ref={node => {
                if (node && restoreFocus.current === layer.id) {
                  restoreFocus.current = null
                  node.focus()
                }
              }}
              className={`${inspector['componentlist-selector']} ${styles.name}`}
              aria-pressed={activeRow}
              aria-keyshortcuts={[renameable ? 'F2' : '', canDrag ? 'Shift+ArrowUp Shift+ArrowDown' : ''].filter(Boolean).join(' ') || undefined}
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
            </button></Tooltip>}
          <Tooltip content={visibleLabel}><button type="button" className={`${inspector['hierarchy-group-toggle']} ${styles.iconButton}`}
            aria-label={visibleLabel} aria-pressed={layer.visible} disabled={!editable}
            onClick={() => renderer.updateDrawingLayer(layer.id, { visible: !layer.visible })}>
            <VisibilityIcon visible={layer.visible} />
          </button></Tooltip>
          <Tooltip content={lockedLabel}><button type="button" className={`${inspector['hierarchy-group-toggle']} ${styles.iconButton}`}
            aria-label={lockedLabel} aria-pressed={layer.locked} disabled={!editable}
            onClick={() => renderer.updateDrawingLayer(layer.id, { locked: !layer.locked })}>
            <LockIcon locked={layer.locked} />
          </button></Tooltip>
          <Tooltip content={canRemove ? t('removeWithObjects') : removeLabel}><button type="button" className={`${inspector['hierarchy-group-toggle']} ${styles.iconButton}`}
            aria-label={removeLabel} disabled={!canRemove}
            onClick={() => renderer.removeDrawingLayer(layer.id)}>
            <img src={TrashIcon} alt="" draggable={false} />
          </button></Tooltip>
        </div>
      })}
    </div>
    {editing?.invalid && <p role="alert">{t('invalidName')}</p>}
    {!isWritableLayer(active) && <p role="status">{t('noActiveLayer')}</p>}
  </div>
}
