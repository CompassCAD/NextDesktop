import { defaultLayerId, isWritableLayer, type DrawingLayers } from '../engine/DrawingLayers'
import type { GraphicsRenderer } from '../engine/Engine'
import { getLocaleKey } from '../locales/Locale'
import inspector from '../style/inspectorProperties.module.css'
import styles from '../style/layers.module.css'

export default function SelectionLayerPicker({
  renderer,
  layers,
  selection,
  compact = false
}: {
  renderer: GraphicsRenderer
  layers: DrawingLayers
  selection: number[]
  compact?: boolean
}): React.JSX.Element | null {
  const logic = renderer.logicDisplay
  if (!logic || !selection.length) return null

  const selectedLayers = new Set(
    selection.map((index) => logic.components[index]?.layerId ?? defaultLayerId)
  )
  const currentLayer = selectedLayers.size === 1 ? [...selectedLayers][0] : ''

  return (
    <label className={compact ? inspector.layer : styles.assignment}>
      <span className={compact ? inspector.label : undefined}>
        {getLocaleKey(
          compact ? 'editor.inspector.layers.layer' : 'editor.inspector.layers.assignSelection'
        )}
      </span>
      <select
        className={compact ? inspector.control : styles.layerSelect}
        disabled={!renderer.canManageDrawingLayers}
        value={currentLayer}
        onChange={(event) => renderer.moveSelectionToDrawingLayer(event.target.value)}
      >
        {!currentLayer && (
          <option value="" disabled>
            {getLocaleKey('editor.inspector.layers.mixedLayers')}
          </option>
        )}
        {[...layers.items].reverse().map((layer) => (
          <option key={layer.id} value={layer.id} disabled={!isWritableLayer(layer)}>
            {layer.name}
          </option>
        ))}
      </select>
    </label>
  )
}
