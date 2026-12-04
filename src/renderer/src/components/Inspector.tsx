/* eslint-disable @typescript-eslint/no-explicit-any */
import styles from '../style/index.module.css'
import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { useRenderer } from './RendererContextProvider'
import CollapseToRight from '../assets/icons/collapse-right.svg'
import NoHierarchyIcon from '../assets/icons/no-hierarchy.svg'

import PointSymbol from '../assets/icons/point.svg'
import LineSymbol from '../assets/icons/line.svg'
import CircleSymbol from '../assets/icons/circle.svg'
import ArcSymbol from '../assets/icons/arc.svg'
import RectSymbol from '../assets/icons/rectangle.svg'
import PicSymbol from '../assets/icons/image.svg'
import PolySymbol from '../assets/icons/polygon.svg'
import BoundboxSymbol from '../assets/icons/boundbox.svg'
import LabelSymbol from '../assets/icons/text.svg'
import RulerSymbol from '../assets/icons/measure.svg'

import PropertiesIcon from '../assets/icons/properties.svg'
import HierarchyIcon from '../assets/icons/hierarchy.svg'
import PluginsIcon from '../assets/icons/plugin.svg'
import LayersIcon from '../assets/icons/uplayer.svg'
import PluginsPanel from '../plugins/PluginsPanel'
import SearchIcon from '../assets/icons/search.svg'
import DropDownIcon from '../assets/icons/dropdown.svg'
import { Circle, Component, Line, Point, Polygon, componentTypes } from '../engine/Component'
import { getLocaleKey } from '../locales/Locale'
import Types from '@renderer/engine/Types'
import { Vector2 } from '@renderer/engine/Engine'
import InspectorProperties from './InspectorProperties'
import HierarchyContextMenu from './HierarchyContextMenu'
import LayersPanel from './LayersPanel'
import { selectHierarchyIndexes } from '../engine/Selection'

enum InspectorState {
  Properties,
  Hierarchy,
  Layers,
  Plugins
}

export default function Inspector(): React.ReactElement {
  const componentImages: string[] = [
    '',
    PointSymbol,
    LineSymbol,
    CircleSymbol,
    RectSymbol,
    ArcSymbol,
    RulerSymbol,
    LabelSymbol,
    PicSymbol,
    PicSymbol,
    PolySymbol,
    BoundboxSymbol
  ]

  const { renderer } = useRenderer()
  const [inspectorTab, setInspectorState] = useState<InspectorState>(InspectorState.Properties)
  const layers = renderer?.logicDisplay?.layers
  const inspectorState = !layers && inspectorTab === InspectorState.Layers ? InspectorState.Properties : inspectorTab
  const [component, setComponent] = useState<Component | null>(null)
  const [isHidden, setIsHidden] = useState<boolean>(false)
  const [hierarchySearch, setHierarchySearch] = useState<string>('')
  const [componentArray, setComponentArray] = useState<Component[]>([])

  const [selection, setSelection] = useState<number[]>([])
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())
  const [renamingGroup, setRenamingGroup] = useState<string | null>(null)
  const [groupNameDraft, setGroupNameDraft] = useState('')
  const cancelRename = useRef(false)
  const selectionAnchor = useRef<{ key: string; component?: Component } | null>(null)
  const [hierarchyMenu, setHierarchyMenu] = useState<{ x: number; y: number; groupId?: string } | null>(null)
  const layerDrag = useRef<{ components: Component[]; indexes: number[]; parentGroup?: string } | null>(null)
  const [layerDrop, setLayerDrop] = useState<{ index: number; side: 'before' | 'after' } | null>(null)
  const hierarchyRows = useMemo(() => {
    const rows: { groupId?: string; name?: string; members: { comp: Component; originalIndex: number }[] }[] = []
    const groups = new Map<string, (typeof rows)[number]>()
    // The hierarchy shows components in reverse paint order.
    const indexes = componentArray.map((_, index) => index).reverse()
    const logic = renderer?.logicDisplay
    if (logic && (layers?.items.length ?? 0) > 1) {
      indexes.sort((a, b) => logic.getLayerPaintIndex(componentArray[b].layerId) -
        logic.getLayerPaintIndex(componentArray[a].layerId))
    }
    for (const originalIndex of indexes) {
      const comp = componentArray[originalIndex]
      const member = { comp, originalIndex }
      if (!comp.groupId) rows.push({ members: [member] })
      else {
        let row = groups.get(comp.groupId)
        if (!row) {
          row = { groupId: comp.groupId, members: [] }
          groups.set(comp.groupId, row)
          rows.push(row)
        }
        row.members.push(member)
      }
    }
    const usedNames = new Set(rows.map(row => row.members[0].comp.groupName).filter(Boolean))
    let number = 1
    for (const row of rows) {
      if (!row.groupId) continue
      row.name = row.members[0].comp.groupName
      if (!row.name) {
        while (usedNames.has(getLocaleKey('editor.inspector.general.group') + ' ' + number)) number++
        row.name = getLocaleKey('editor.inspector.general.group') + ' ' + number++
        usedNames.add(row.name)
      }
    }
    return rows
  }, [componentArray, layers, renderer])
  const query = hierarchySearch.toLowerCase()
  const hierarchy = hierarchyRows.filter(row => row.members.some(({ comp }) => comp.name.toLowerCase().includes(query)) ||
    (row.groupId && (row.name ?? '').toLowerCase().includes(query)))
  const selectedGroupId = componentArray[selection[0]]?.groupId
  const selectedGroup = selectedGroupId && selection.every(index => componentArray[index]?.groupId === selectedGroupId)
    ? hierarchyRows.find(row => row.groupId === selectedGroupId)
    : undefined
  const visibleRows = hierarchy.flatMap(row => {
    const children = row.members.map(item => ({ key: 'component:' + item.originalIndex, indexes: [item.originalIndex] }))
    return row.groupId ? [{ key: 'group:' + row.groupId, indexes: row.members.map(item => item.originalIndex) },
      ...(hierarchySearch || !collapsedGroups.has(row.groupId) ? children : [])] : children
  })
  const clearLayerDrag = (): void => {
    layerDrag.current = null
    setLayerDrop(null)
  }
  const layerDragProps = (indexes: number[], parentGroup?: string): React.ButtonHTMLAttributes<HTMLButtonElement> &
    { 'data-layer-drop'?: 'before' | 'after' } => {
    const index = indexes[0]
    const canDrag = !!renderer && !renderer.readonly && !renderer.isEditing && !renamingGroup &&
      (!layers || indexes.every(i => renderer.logicDisplay?.canSelect(componentArray[i])))
    const getDropSide = (event: React.DragEvent<HTMLButtonElement>): 'before' | 'after' | null => {
      const drag = layerDrag.current
      if (!canDrag || !drag || drag.components !== renderer.logicDisplay?.components ||
        drag.parentGroup !== parentGroup || indexes.some(i => drag.indexes.includes(i))) return null
      if (layers && [...drag.indexes, ...indexes].some(i => componentArray[i].layerId !== componentArray[index].layerId)) return null
      const bounds = event.currentTarget.getBoundingClientRect()
      return event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after'
    }
    return {
      draggable: canDrag,
      'data-layer-drop': layerDrop?.index === index && layerDrag.current?.parentGroup === parentGroup
        ? layerDrop?.side : undefined,
      onDragStart: event => {
        const components = renderer?.logicDisplay?.components
        if (!canDrag || !components) {
          event.preventDefault()
          return
        }
        layerDrag.current = { components, indexes, parentGroup }
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('application/x-compasscad-layer', String(index))
      },
      onDragOver: event => {
        const side = getDropSide(event)
        if (!side) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setLayerDrop(previous => previous?.index === index && previous.side === side ? previous : { index, side })
      },
      onDragLeave: event => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
        setLayerDrop(previous => previous?.index === index ? null : previous)
      },
      onDrop: event => {
        const side = getDropSide(event)
        const drag = layerDrag.current
        if (side && drag) {
          event.preventDefault()
          // Visual order is the reverse of paint order. Group rows span their member indexes.
          const boundary = side === 'before' ? index + 1 : indexes[indexes.length - 1]
          renderer?.reorderLayers(boundary, drag.indexes)
        }
        clearLayerDrag()
      },
      onDragEnd: clearLayerDrag
    }
  }
  const selectHierarchyRow = (key: string, event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }): void => {
    if (!renderer) return
    const row = visibleRows.find(row => row.key === key)
    if (!row || (layers && !row.indexes.some(i => renderer.logicDisplay?.canSelect(componentArray[i])))) return
    const getRowComponent = (row: (typeof visibleRows)[number]): Component | undefined =>
      row.key.startsWith('component:') ? componentArray[row.indexes[0]] : undefined
    const anchor = selectionAnchor.current
    const anchorRow = anchor?.component
      ? visibleRows.find(row => getRowComponent(row) === anchor.component)
      : visibleRows.find(row => row.key === anchor?.key)
    const next = selectHierarchyIndexes(visibleRows, key, anchorRow?.key ?? null,
      renderer.getSelection(), event.shiftKey, event.ctrlKey || event.metaKey)
    if (!event.shiftKey || !anchorRow) selectionAnchor.current = { key, component: getRowComponent(row) }
    renderer.setMode(Types.NavigationTypes.Select)
    renderer.setSelection(next, false)
  }
  const openHierarchyMenu = (event: React.MouseEvent, key?: string, groupId?: string): void => {
    event.preventDefault()
    event.stopPropagation()
    const row = visibleRows.find(item => item.key === key)
    if (row && !row.indexes.every(i => renderer?.getSelection().includes(i))) {
      selectHierarchyRow(row.key, { shiftKey: false, ctrlKey: false, metaKey: false })
    }
    setHierarchyMenu({ x: event.clientX, y: event.clientY, groupId })
  }
  const startGroupRename = (id: string): void => {
    if (renderer?.readonly) return
    const row = hierarchy.find(item => item.groupId === id)
    if (!row || row.members.some(({ comp }) => !renderer?.logicDisplay?.canEditLayer(comp))) return
    cancelRename.current = false
    setGroupNameDraft(row.name ?? '')
    setRenamingGroup(id)
  }

  // Helper to sync selection and force React to see a new reference
  const syncSelectedComponent = useCallback(() => {
    if (!renderer) return
    setSelection(renderer.getSelection())
    if (renderer.selectedComponent !== null && renderer.logicDisplay) {
      const selected = renderer.logicDisplay.components[renderer.selectedComponent]
      if (selected) {
        // Create a shallow copy while preserving prototype/class instance methods
        const cloned = Object.assign(Object.create(Object.getPrototypeOf(selected)), selected)
        setComponent(cloned)
        return
      }
    }
    setComponent(null)
  }, [renderer])

  useEffect(() => {
    if (!renderer) return

    const handleComponentUpdate = (): void => {
      syncSelectedComponent()
    }

    const handleArrayUpdate = (): void => {
      setComponentArray([...(renderer.logicDisplay?.components ?? [])])
      syncSelectedComponent()
    }

    renderer.onComponentChangeCallback = handleComponentUpdate
    renderer.onComponentArrayChanged = handleArrayUpdate

    // Initial state sync
    handleArrayUpdate()

    return () => {
      renderer.onComponentChangeCallback = undefined as any
      renderer.onComponentArrayChanged = undefined as any
    }
  }, [renderer, syncSelectedComponent])

  const selectedSource =
    renderer && renderer.selectedComponent !== null
      ? renderer.logicDisplay?.components[renderer.selectedComponent]
      : undefined

  const handleComponentChange = (key: string, value: string | boolean | number): void => {
    if (!renderer || renderer.readonly || !renderer.logicDisplay || renderer.selectedComponent === null) return

    const activeComp = renderer.logicDisplay.components[renderer.selectedComponent]
    if (
      !activeComp ||
      activeComp !== selectedSource ||
      !renderer.logicDisplay.canEditLayer(activeComp) ||
      Reflect.get(activeComp, key) === value
    ) return

    Object.assign(activeComp, { [key]: value })
    renderer.markDirty('instantaneous component change')
    renderer.saveState()
    syncSelectedComponent()
    setComponentArray([...renderer.logicDisplay.components])
  }

  const animateToComponentOrigin = (index: number): void => {
    if (!renderer || !renderer.logicDisplay?.canSelect(renderer.logicDisplay.components[index])) return
    setInspectorState(InspectorState.Hierarchy)
    const comp: Component = renderer.logicDisplay?.components[index] as Component
    const dest: Vector2 = { x: 0, y: 0 }
    switch (comp.type) {
      case componentTypes.point:
      case componentTypes.picture:
      case componentTypes.label:
      case componentTypes.shape:
        {
          const temporaryPointInVector = comp as Point
          dest.x = temporaryPointInVector.x
          dest.y = temporaryPointInVector.y
        }
        break
      case componentTypes.line:
      case componentTypes.rectangle:
      case componentTypes.measure:
        {
          const temporaryLineInVector = comp as Line
          dest.x = (temporaryLineInVector.x1 + temporaryLineInVector.x2) / 2
          dest.y = (temporaryLineInVector.y1 + temporaryLineInVector.y2) / 2
        }
        break
      case componentTypes.circle:
      case componentTypes.arc:
        {
          const temporaryCircleInVector = comp as Circle
          dest.x = temporaryCircleInVector.x1
          dest.y = temporaryCircleInVector.y1
        }
        break
      case componentTypes.polygon:
        {
          const temporaryPolygonInVector = comp as Polygon
          dest.x = temporaryPolygonInVector.vectors[0].x
          dest.y = temporaryPolygonInVector.vectors[0].y
        }
        break
      default:
        break
    }
    const initialCamPos: Vector2 = {
      x: renderer.camX,
      y: renderer.camY
    }
    let startTime = 0
    const duration = 500

    const animate = (time: number): void => {
      if (!startTime) startTime = time
      const elapsedDelta: number = time - startTime
      const progress = 1 - Math.pow(1 - Math.min(elapsedDelta / duration, 1), 3)
      const initialZoom = renderer.targetZoom
      renderer.camX = initialCamPos.x + (dest.x - initialCamPos.x) * progress
      renderer.camY = initialCamPos.y + (dest.y - initialCamPos.y) * progress
      renderer.targetZoom = initialZoom + (1 - initialZoom) * progress
      renderer.markDirty('animateToComponentOrigin')
      if (progress < 1) {
        requestAnimationFrame(animate)
      }
    }
    requestAnimationFrame(animate)
  }

  return (
    <div className={`${styles['inspector-right']} ${isHidden ? styles['hidden'] : ''}`}>
      <div className={styles['inspector-header']}>
        {isHidden && (
          <button onClick={() => setIsHidden(false)}>
            <img src={CollapseToRight} width={20} style={{ transform: 'rotate(180deg)' }} />
          </button>
        )}
        <h2>{getLocaleKey('editor.inspector.header')}</h2>
        {!isHidden && (
          <button onClick={() => setIsHidden(true)}>
            <img src={CollapseToRight} width={20} />
          </button>
        )}
      </div>

      <div className={styles['inspector-content']}>
        {inspectorState === InspectorState.Properties && (
          <InspectorProperties
            key={selection.length > 1 ? selection.join(',') : renderer?.selectedComponent ?? 'empty'}
            component={component}
            icon={component ? componentImages[component.type] : undefined}
            renderer={renderer}
            selection={selection}
            groupName={selectedGroup?.name}
            onChange={handleComponentChange}
          />
        )}

        {inspectorState === InspectorState.Hierarchy && (
          <div className={styles['hierarchy-column']} onContextMenu={event => openHierarchyMenu(event)}>
            <div className={styles['searchfield-flexbox']}>
              <img src={SearchIcon} width={24} />
              <input
                type="text"
                defaultValue={hierarchySearch}
                className={styles['hierarchy-textinput']}
                onChange={(e) => setHierarchySearch(e.target.value)}
                placeholder={getLocaleKey('editor.inspector.properties.searchInHierarchy')}
              />
            </div>
            {hierarchy.length > 0 ? (
              <div className={styles['hierarchy-componentlist']}>
                {hierarchy.map(row => {
                  const members = row.members.map(item => (
                    <button type="button" key={item.originalIndex}
                      {...layerDragProps([item.originalIndex], row.groupId)}
                      className={[styles['componentlist-selector'], selection.includes(item.originalIndex) ? styles['componentlist-selector-selected'] : ''].join(' ')}
                      aria-pressed={selection.includes(item.originalIndex)}
                      aria-disabled={!!layers && !renderer?.logicDisplay?.canSelect(item.comp)}
                      onClick={event => selectHierarchyRow('component:' + item.originalIndex, event)}
                      onContextMenu={event => openHierarchyMenu(event, 'component:' + item.originalIndex)}
                      onDoubleClick={() => animateToComponentOrigin(item.originalIndex)}>
                      <img src={componentImages[item.comp.type]} alt="" draggable={false} /> {item.comp.name}
                    </button>
                  ))
                  if (!row.groupId) return members[0]
                  const id = row.groupId
                  const expanded = !!hierarchySearch || !collapsedGroups.has(id)
                  const selectable = row.members.filter(item => renderer?.logicDisplay?.canSelect(item.comp))
                  const selected = selectable.length > 0 && selectable.every(item => selection.includes(item.originalIndex))
                  const groupName = row.name
                  const startRename = (): void => startGroupRename(id)
                  return <div key={id} className={styles['hierarchy-group']}>
                    <div className={[styles['hierarchy-group-header'], selected ? styles['hierarchy-group-selected'] : ''].join(' ')}>
                      {renamingGroup === id ? <input
                        className={styles['hierarchy-group-name']}
                        aria-label={getLocaleKey('editor.inspector.general.groupName')}
                        autoFocus value={groupNameDraft}
                        onFocus={event => event.target.select()}
                        onChange={event => setGroupNameDraft(event.target.value)}
                        onBlur={() => {
                          if (!cancelRename.current) renderer?.renameGroup(id, groupNameDraft)
                          setRenamingGroup(null)
                        }}
                        onKeyDown={event => {
                          event.stopPropagation()
                          if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() }
                          if (event.key === 'Escape') {
                            event.preventDefault()
                            cancelRename.current = true
                            event.currentTarget.blur()
                          }
                        }} /> : <button type="button" aria-pressed={selected}
                        {...layerDragProps(row.members.map(item => item.originalIndex))}
                        title={getLocaleKey('editor.inspector.general.renameGroup')}
                        onDoubleClick={startRename}
                        onKeyDown={event => {
                          if (event.key === 'F2') { event.preventDefault(); event.stopPropagation(); startRename() }
                        }}
                        className={styles['componentlist-selector']}
                        onClick={event => selectHierarchyRow('group:' + id, event)}
                        onContextMenu={event => openHierarchyMenu(event, 'group:' + id, id)}>
                        <img src={HierarchyIcon} alt="" draggable={false} />
                        {groupName}
                      </button>}
                      <button type="button" aria-expanded={expanded}
                        className={styles['hierarchy-group-toggle']}
                        aria-label={getLocaleKey('editor.inspector.general.toggleGroup')}
                        onClick={() => setCollapsedGroups(previous => {
                          const next = new Set(previous)
                          if (next.has(id)) next.delete(id)
                          else next.add(id)
                          return next
                        })}>
                        <img src={DropDownIcon} alt="" style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }} />
                      </button>
                    </div>
                    {expanded && <div className={styles['hierarchy-group-children']}>{members}</div>}
                  </div>
                })}
              </div>
            ) : (
              <div className={styles['properties-nothing']}>
                <img src={NoHierarchyIcon} width={56} alt={getLocaleKey('editor.inspector.general.unselected')} />
                <p>{getLocaleKey('editor.inspector.properties.nothingOnHierarchy')}</p>
              </div>
            )}
          </div>
        )}

        {hierarchyMenu && inspectorState === InspectorState.Hierarchy && renderer && <HierarchyContextMenu
          position={hierarchyMenu} renderer={renderer} onClose={() => setHierarchyMenu(null)}
          onRename={hierarchyMenu.groupId ? () => startGroupRename(hierarchyMenu.groupId!) : undefined} />}
        {inspectorState === InspectorState.Layers && renderer && layers && (
          <LayersPanel renderer={renderer} layers={layers} selection={selection} />
        )}
        {inspectorState === InspectorState.Plugins && <PluginsPanel />}
      </div>

      <div className={`${styles['inspector-bottom']} ${layers ? styles['inspector-bottom-with-layers'] : ''}`}>
        <button
          title={getLocaleKey('editor.inspector.menu.properties')}
          aria-label={getLocaleKey('editor.inspector.menu.properties')}
          className={inspectorState === InspectorState.Properties ? styles['active'] : ''}
          onClick={() => setInspectorState(InspectorState.Properties)}
        >
          <img width={18} src={PropertiesIcon} alt="" />
          <span>{getLocaleKey('editor.inspector.menu.properties')}</span>
        </button>
        <button
          title={getLocaleKey('editor.inspector.menu.hierarchy')}
          aria-label={getLocaleKey('editor.inspector.menu.hierarchy')}
          className={inspectorState === InspectorState.Hierarchy ? styles['active'] : ''}
          onClick={() => setInspectorState(InspectorState.Hierarchy)}
        >
          <img width={18} src={HierarchyIcon} alt="" />
          <span>{getLocaleKey('editor.inspector.menu.hierarchy')}</span>
        </button>
        {layers && <button
          title={getLocaleKey('editor.inspector.menu.layers')}
          aria-label={getLocaleKey('editor.inspector.menu.layers')}
          className={inspectorState === InspectorState.Layers ? styles.active : ''}
          onClick={() => setInspectorState(InspectorState.Layers)}
        >
          <img width={18} src={LayersIcon} alt="" />
          <span>{getLocaleKey('editor.inspector.menu.layers')}</span>
        </button>}
        <button
          title={getLocaleKey('editor.inspector.menu.plugins')}
          aria-label={getLocaleKey('editor.inspector.menu.plugins')}
          className={inspectorState === InspectorState.Plugins ? styles['active'] : ''}
          onClick={() => setInspectorState(InspectorState.Plugins)}
        >
          <img width={18} src={PluginsIcon} alt="" />
          <span>{getLocaleKey('editor.inspector.menu.plugins')}</span>
        </button>
      </div>
    </div>
  )
}
