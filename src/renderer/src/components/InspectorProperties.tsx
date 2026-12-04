import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import HierarchyIcon from '../assets/icons/hierarchy.svg'
import NoPropertiesIcon from '../assets/icons/unselected-state.svg'
import { Arc, Component, Label, Line, Picture, Point, Polygon, Shape } from '../engine/Component'
import type { GraphicsRenderer } from '../engine/Engine'
import { getLocaleKey } from '../locales/Locale'
import inspectorStyles from '../style/index.module.css'
import styles from '../style/inspectorProperties.module.css'
import Slider from './CustomSlider'
import ImagePicker from './ImagePicker'
import SelectionLayerPicker from './SelectionLayerPicker'
import Tooltip from './Tooltip'

type PropertyChange = (key: string, value: string | boolean | number) => void

interface NumberFieldProps {
  label: string
  value: number | undefined
  onChange: (value: number) => void
  suffix?: string
  inline?: boolean
  shortLabel?: string
}

function NumberField({
  label,
  value,
  onChange,
  suffix,
  inline,
  shortLabel
}: NumberFieldProps): React.JSX.Element {
  const [draft, setDraft] = useState<{ value: number | undefined; text: string }>()
  const text =
    draft && Object.is(draft.value, value) ? draft.text : Number.isFinite(value) ? value : ''

  return (
    <label className={inline ? styles.inlineControl : styles.field}>
      {!inline && <span className={styles.label}>{label}</span>}
      <span className={styles.numberControl}>
        {inline && (
          <Tooltip content={label}><span className={styles.axis}>
            {shortLabel ?? label}
          </span></Tooltip>
        )}
        <input
          type="number"
          step="any"
          aria-label={shortLabel ? label : undefined}
          value={text}
          onChange={(event) => {
            const { value: rawValue, valueAsNumber } = event.currentTarget
            const valid = Number.isFinite(valueAsNumber)
            setDraft({ value: valid ? valueAsNumber : value, text: rawValue })
            if (valid) onChange(valueAsNumber)
          }}
          onBlur={() => setDraft(undefined)}
        />
        {suffix && (
          <span aria-hidden="true" className={styles.unit}>
            {suffix}
          </span>
        )}
      </span>
    </label>
  )
}

function NumberPair({
  label,
  first,
  second
}: {
  label: string
  first: NumberFieldProps
  second: NumberFieldProps
}): React.JSX.Element {
  return (
    <fieldset className={styles.pair}>
      <legend className={styles.label}>{label}</legend>
      <div className={styles.columns}>
        <NumberField {...first} inline />
        <NumberField {...second} inline />
      </div>
    </fieldset>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }): React.JSX.Element {
  return (
    <section className={styles.section}>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

function Toggle({
  label,
  checked,
  onChange
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}): React.JSX.Element {
  return (
    <label className={styles.toggle}>
      <span className={styles.label}>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    </label>
  )
}

function ColorField({
  label,
  value,
  onChange
}: {
  label: string
  value: string
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <span className={styles.swatchControl}>
        <span className={styles.swatch} style={{ backgroundColor: value }} aria-hidden="true" />
        <span className={styles.colorValue} aria-hidden="true">
          {value}
        </span>
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      </span>
    </label>
  )
}

function ObjectGeometry({
  component,
  onChange
}: {
  component: Component
  onChange: PropertyChange
}): React.JSX.Element {
  const endpoints = component instanceof Line || component instanceof Arc ? component : null
  const point = component instanceof Point || component instanceof Shape ? component : null
  const arc = component instanceof Arc ? component : null
  const x = getLocaleKey('editor.inspector.general.x')
  const y = getLocaleKey('editor.inspector.general.y')

  return (
    <Section title={getLocaleKey('editor.inspector.properties.geometry')}>
      {(endpoints || point) && (
        <NumberPair
          label={getLocaleKey('editor.inspector.general.position')}
          first={{
            label: x,
            value: endpoints?.x1 ?? point?.x,
            onChange: (value) => onChange(endpoints ? 'x1' : 'x', value)
          }}
          second={{
            label: y,
            value: endpoints?.y1 ?? point?.y,
            onChange: (value) => onChange(endpoints ? 'y1' : 'y', value)
          }}
        />
      )}
      {endpoints && (
        <NumberPair
          label={getLocaleKey('editor.inspector.general.size')}
          first={{
            label: getLocaleKey('editor.inspector.general.width'),
            shortLabel: getLocaleKey('editor.inspector.general.widthShort'),
            value: endpoints.x2 - endpoints.x1,
            onChange: (value) => onChange('x2', endpoints.x1 + value)
          }}
          second={{
            label: getLocaleKey('editor.inspector.general.height'),
            shortLabel: getLocaleKey('editor.inspector.general.heightShort'),
            value: endpoints.y2 - endpoints.y1,
            onChange: (value) => onChange('y2', endpoints.y1 + value)
          }}
        />
      )}
      {arc && (
        <NumberPair
          label={getLocaleKey('editor.inspector.general.coverage')}
          first={{ label: x, value: arc.x3, onChange: (value) => onChange('x3', value) }}
          second={{ label: y, value: arc.y3, onChange: (value) => onChange('y3', value) }}
        />
      )}
      <div className={styles.columns}>
        <NumberField
          label={getLocaleKey('editor.inspector.general.radius')}
          value={component.radius}
          onChange={(value) => onChange('radius', value)}
        />
        <NumberField
          label={getLocaleKey('editor.inspector.general.rotation')}
          suffix="°"
          value={component.rotation}
          onChange={(value) => onChange('rotation', value)}
        />
      </div>
    </Section>
  )
}

function ObjectAppearance({
  component,
  disabled,
  onChange
}: {
  component: Component
  disabled: boolean
  onChange: PropertyChange
}): React.JSX.Element {
  const polygon = component instanceof Polygon ? component : null
  const opacityLabel = getLocaleKey('editor.inspector.general.opacity')

  return (
    <Section title={getLocaleKey('editor.inspector.properties.appearance')}>
      <ColorField
        label={getLocaleKey(
          polygon ? 'editor.inspector.polygon.fillColor' : 'editor.inspector.general.color'
        )}
        value={component.color ?? (polygon ? '#ffffff' : '#000000')}
        onChange={(value) => onChange('color', value)}
      />
      {polygon && (
        <>
          <ColorField
            label={getLocaleKey('editor.inspector.polygon.strokeColor')}
            value={polygon.strokeColor ?? '#000000'}
            onChange={(value) => onChange('strokeColor', value)}
          />
          <Toggle
            label={getLocaleKey('editor.inspector.polygon.enableStroke')}
            checked={polygon.enableStroke ?? true}
            onChange={(value) => onChange('enableStroke', value)}
          />
        </>
      )}
      <div className={styles.opacity}>
        <span className={styles.label}>{opacityLabel}</span>
        <Slider
          min={0}
          max={100}
          value={component.opacity ?? 100}
          ariaLabel={opacityLabel}
          disabled={disabled}
          onChange={(value) => onChange('opacity', value)}
        />
      </div>
    </Section>
  )
}

function MultiSelection({
  renderer,
  selection,
  groupName
}: {
  renderer: GraphicsRenderer
  selection: number[]
  groupName?: string
}): React.JSX.Element {
  const layers = renderer.logicDisplay?.layers
  const bounds = renderer.getSelectionBounds()
  const [scaleFactor, setScaleFactor] = useState('1')
  const appliedScale = useRef(1)
  const summary = `${getLocaleKey('editor.inspector.general.selection')} · ${selection.length}`

  return (
    <>
      <div className={styles.object}>
        <span className={styles.icon}>
          <img src={HierarchyIcon} alt="" />
        </span>
        <div className={styles.selectionSummary}>
          <h3>{groupName ?? summary}</h3>
          {groupName && <span className={styles.label}>{summary}</span>}
        </div>
      </div>
      {layers && (
        <SelectionLayerPicker compact renderer={renderer} layers={layers} selection={selection} />
      )}
      <fieldset className={styles.fields} disabled={renderer.readonly}>
        <Section title={getLocaleKey('editor.inspector.properties.geometry')}>
          {bounds && (
            <NumberPair
              label={getLocaleKey('editor.inspector.general.position')}
              first={{
                label: getLocaleKey('editor.inspector.general.x'),
                value: bounds.minX,
                onChange: (value) => renderer.moveSelection(value - bounds.minX, 0)
              }}
              second={{
                label: getLocaleKey('editor.inspector.general.y'),
                value: bounds.minY,
                onChange: (value) => renderer.moveSelection(0, value - bounds.minY)
              }}
            />
          )}
          <label className={styles.field}>
            <span className={styles.label}>{getLocaleKey('editor.inspector.general.scale')}</span>
            <span className={styles.numberControl}>
              <input
                type="number"
                min="0.001"
                step="any"
                value={scaleFactor}
                onChange={(event) => {
                  const { value, valueAsNumber } = event.currentTarget
                  setScaleFactor(value)
                  if (!Number.isFinite(valueAsNumber) || valueAsNumber < 0.001) return
                  // Keep each edit relative to the size at the start of this interaction.
                  renderer.scaleSelection(valueAsNumber / appliedScale.current)
                  appliedScale.current = valueAsNumber
                }}
                onBlur={() => {
                  appliedScale.current = 1
                  setScaleFactor('1')
                }}
              />
              <span className={styles.unit} aria-hidden="true">
                ×
              </span>
            </span>
          </label>
        </Section>
      </fieldset>
    </>
  )
}

export default function InspectorProperties({
  component,
  icon,
  renderer,
  selection,
  groupName,
  onChange
}: {
  component: Component | null
  icon?: string
  renderer: GraphicsRenderer | null
  selection: number[]
  groupName?: string
  onChange: PropertyChange
}): React.JSX.Element {
  if (renderer && selection.length > 1) {
    return (
      <div className={styles.panel}>
        <MultiSelection renderer={renderer} selection={selection} groupName={groupName} />
      </div>
    )
  }

  if (!component) {
    return (
      <div className={inspectorStyles['properties-nothing']}>
        <img
          src={NoPropertiesIcon}
          width={56}
          alt={getLocaleKey('editor.inspector.general.unselected')}
        />
        <p>{getLocaleKey('editor.inspector.properties.nothingOnSelected')}</p>
      </div>
    )
  }

  const logic = renderer?.logicDisplay
  const disabled = renderer?.readonly || !logic?.canEditLayer(component)

  return (
    <div className={styles.panel}>
      <fieldset className={styles.fields} disabled={disabled}>
        <div className={styles.object}>
          {icon && (
            <span className={styles.icon}>
              <img src={icon} alt="" />
            </span>
          )}
          <label className={styles.field}>
            <span className={styles.label}>{getLocaleKey('editor.inspector.general.name')}</span>
            <input
              className={styles.name}
              type="text"
              value={component.name}
              onChange={(event) => onChange('name', event.currentTarget.value)}
            />
          </label>
          <Toggle
            label={getLocaleKey('editor.inspector.general.active')}
            checked={component.active}
            onChange={(value) => onChange('active', value)}
          />
        </div>
      </fieldset>
      {renderer && logic?.layers && (
        <SelectionLayerPicker
          compact
          renderer={renderer}
          layers={logic.layers}
          selection={selection}
        />
      )}
      <fieldset className={styles.fields} disabled={disabled}>
        <ObjectGeometry component={component} onChange={onChange} />
        <ObjectAppearance component={component} disabled={disabled} onChange={onChange} />
        {component instanceof Label && (
          <Section title={getLocaleKey('editor.inspector.text.heading')}>
            <label className={styles.field}>
              <span className={styles.label}>{getLocaleKey('editor.inspector.text.text')}</span>
              <input
                className={styles.control}
                type="text"
                value={component.text ?? ''}
                onChange={(event) => onChange('text', event.currentTarget.value)}
              />
            </label>
            <NumberField
              label={getLocaleKey('editor.inspector.text.fontSize')}
              value={component.fontSize}
              onChange={(value) => onChange('fontSize', value)}
            />
          </Section>
        )}
        {component instanceof Picture && (
          <Section title={getLocaleKey('editor.inspector.picture.heading')}>
            <ImagePicker
              value={component.pictureSource ?? ''}
              disabled={disabled}
              onChange={(value) => onChange('pictureSource', value)}
            />
          </Section>
        )}
        {component instanceof Shape && (
          <Section title={getLocaleKey('editor.inspector.general.shapeGroup')}>
            <dl className={styles.stat}>
              <dt className={styles.label}>{getLocaleKey('editor.inspector.general.children')}</dt>
              <dd>{component.components.length}</dd>
            </dl>
          </Section>
        )}
      </fieldset>
    </div>
  )
}
