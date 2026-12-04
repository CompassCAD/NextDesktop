export interface DrawingLayer {
  id: string
  name: string
  visible: boolean
  locked: boolean
}

export interface DrawingLayers {
  items: DrawingLayer[]
  activeId: string
}

export const defaultLayerId = '0'

export function defaultDrawingLayers(): DrawingLayers {
  return {
    items: [{ id: defaultLayerId, name: '0', visible: true, locked: false }],
    activeId: defaultLayerId
  }
}

export function isWritableLayer(layer: DrawingLayer): boolean {
  return layer.visible && !layer.locked
}

export function pickActiveLayer(items: DrawingLayer[], preferred: string): string {
  if (items.some(layer => layer.id === preferred && isWritableLayer(layer))) return preferred
  return items.find(isWritableLayer)?.id ?? defaultLayerId
}

export function hasLayerChanges(layers: DrawingLayers | null | undefined): boolean {
  return !!layers && (layers.items.length > 1 || !isWritableLayer(layers.items[0]))
}

export function isAvailableLayerName(items: DrawingLayer[], name: string, id?: string): boolean {
  const key = name.trim().toUpperCase()
  return !!key && !items.some(layer => layer.id !== id && layer.name.toUpperCase() === key)
}

export function validateDrawingLayers(value: unknown): DrawingLayers {
  const layers = value as Partial<DrawingLayers> | null
  if (!layers || !Array.isArray(layers.items)) throw new Error('Invalid drawing layers')
  const ids = new Set<string>()
  const names = new Set<string>()
  for (const layer of layers.items) {
    if (
      !layer || typeof layer.id !== 'string' || !layer.id || ids.has(layer.id) ||
      typeof layer.name !== 'string' || !layer.name || layer.name !== layer.name.trim() ||
      names.has(layer.name.toUpperCase()) || (layer.id === defaultLayerId && layer.name !== defaultLayerId) ||
      typeof layer.visible !== 'boolean' || typeof layer.locked !== 'boolean'
    ) throw new Error('Invalid drawing layer')
    ids.add(layer.id)
    names.add(layer.name.toUpperCase())
  }
  if (!ids.has(defaultLayerId) || typeof layers.activeId !== 'string' || !ids.has(layers.activeId))
    throw new Error('Invalid active drawing layer')
  return { items: layers.items, activeId: pickActiveLayer(layers.items, layers.activeId) }
}
