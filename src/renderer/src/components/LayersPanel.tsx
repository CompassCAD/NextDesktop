import { useEffect, useState } from 'react'
import { defaultLayerId, isWritableLayer, type DrawingLayers } from '../engine/DrawingLayers'
import type { GraphicsRenderer } from '../engine/Engine'
import type en from '../locales/en.json'
import { getLocaleKey } from '../locales/Locale'
import styles from '../style/layers.module.css'

const t = (key: keyof typeof en.editor.inspector.layers): string => getLocaleKey(`editor.inspector.layers.${key}`)

export default function LayersPanel({ renderer, layers, selection }: {
  renderer: GraphicsRenderer
  layers: DrawingLayers
  selection: number[]
}): React.JSX.Element {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ id?: string; name: string } | null>(null)
  const [invalidName, setInvalidName] = useState(false)
  const logic = renderer.logicDisplay!
  const selected = layers.items.find(layer => layer.id === selectedId) ?? logic.getLayer(layers.activeId)!
  const active = logic.getLayer(layers.activeId)!
  const editable = renderer.canManageDrawingLayers
  const componentLayers = new Set(selection.map(index => logic.components[index]?.layerId ?? defaultLayerId))
  const layerOfSelection = componentLayers.size === 1 ? [...componentLayers][0] : ''
  const sharedLayer = layerOfSelection && logic.getLayer(layerOfSelection)
  const hasMembers = logic.components.some(component => component.layerId === selected.id)
  const canRemove = selected.id !== defaultLayerId && !selected.locked && (!hasMembers || isWritableLayer(logic.getLayer()!))

  useEffect(() => {
    const reset = (): void => {
      setSelectedId(null)
      setEditing(null)
      setInvalidName(false)
    }
    window.addEventListener('drawing-replaced', reset)
    return () => window.removeEventListener('drawing-replaced', reset)
  }, [])

  const beginEditing = (edit: { id?: string; name: string }): void => {
    setEditing(edit)
    setInvalidName(false)
  }

  return <div className={styles.panel}>
    <div className={styles.toolbar}>
      <button type="button" disabled={!editable} onClick={() => beginEditing({ name: '' })}>{t('add')}</button>
      <button type="button" disabled={!editable || selected.id === defaultLayerId}
        onClick={() => beginEditing({ id: selected.id, name: selected.name })}>{t('rename')}</button>
      <button type="button" disabled={!editable || !canRemove}
        title={t(hasMembers ? 'removeWithObjects' : 'remove')}
        onClick={() => renderer.removeDrawingLayer(selected.id)}>{t('remove')}</button>
    </div>

    {editing && <form className={styles.nameForm} onSubmit={event => {
      event.preventDefault()
      const ok = editing.id
        ? renderer.updateDrawingLayer(editing.id, { name: editing.name })
        : renderer.addDrawingLayer(editing.name)
      if (ok) {
        setSelectedId(editing.id ?? null)
        setEditing(null)
      } else setInvalidName(true)
    }}>
      <label>
        {t('name')}
        <input autoFocus type="text" value={editing.name} aria-invalid={invalidName}
          onChange={event => {
            setEditing({ ...editing, name: event.target.value })
            setInvalidName(false)
          }} />
      </label>
      {invalidName && <span role="alert">{t('invalidName')}</span>}
      <div className={styles.toolbar}>
        <button type="submit" disabled={!editable}>{getLocaleKey('common.ok')}</button>
        <button type="button" onClick={() => setEditing(null)}>{getLocaleKey('common.cancel')}</button>
      </div>
    </form>}

    <table className={styles.layers}>
      <thead><tr>
        <th scope="col">{t('name')}</th>
        <th scope="col">{t('active')}</th>
        <th scope="col">{t('visible')}</th>
        <th scope="col">{t('locked')}</th>
      </tr></thead>
      <tbody>{layers.items.map(layer => <tr key={layer.id} className={selected.id === layer.id ? styles.selected : ''}>
        <th scope="row">
          <button type="button" title={layer.name} aria-pressed={selected.id === layer.id}
            onClick={() => setSelectedId(layer.id)}>{layer.name}</button>
        </th>
        <td><input type="radio" name="active-drawing-layer" disabled={!editable || !isWritableLayer(layer)}
          checked={active.id === layer.id && isWritableLayer(layer)}
          aria-label={t('activateLayer').replace('{layer}', () => layer.name)}
          onChange={() => renderer.setActiveDrawingLayer(layer.id)} /></td>
        <td><input type="checkbox" checked={layer.visible} disabled={!editable}
          aria-label={t('showLayer').replace('{layer}', () => layer.name)}
          onChange={event => renderer.updateDrawingLayer(layer.id, { visible: event.target.checked })} /></td>
        <td><input type="checkbox" checked={layer.locked} disabled={!editable}
          aria-label={t('lockLayer').replace('{layer}', () => layer.name)}
          onChange={event => renderer.updateDrawingLayer(layer.id, { locked: event.target.checked })} /></td>
      </tr>)}</tbody>
    </table>

    {!isWritableLayer(active) && <p role="status">{t('noActiveLayer')}</p>}
    {selection.length > 0 && <label className={styles.assignment}>
      {t('assignSelection')}
      <select disabled={!editable} value={layerOfSelection}
        onChange={event => renderer.moveSelectionToDrawingLayer(event.target.value)}>
        {!sharedLayer && <option value="" disabled>{t('mixedLayers')}</option>}
        {layers.items.map(layer => <option key={layer.id} value={layer.id} disabled={!isWritableLayer(layer)}>
          {layer.name}
        </option>)}
      </select>
    </label>}
  </div>
}
