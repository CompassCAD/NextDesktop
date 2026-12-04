import { useId } from 'react'
import UploadImageIcon from '../assets/icons/upimg.svg'
import CloseIcon from '../assets/icons/close.svg'
import inspectorStyles from '../style/inspectorProperties.module.css'
import styles from '../style/index.module.css'
import { getDialogPath } from '@renderer/utils/FileImporter'
import { getLocaleKey } from '@renderer/locales/Locale'

interface ImagePickerProps {
  value: string
  disabled?: boolean
  onChange: (value: string) => void
}

export default function ImagePicker({
  value,
  disabled,
  onChange
}: ImagePickerProps): React.ReactElement {
  const pickerId = useId()
  const heading = getLocaleKey('editor.inspector.imagepicker.heading')

  const openImagePicker = async (): Promise<void> => {
    const file = await window.api.showOpenFileDialog({
      title: heading,
      filters: [
        {
          name: getLocaleKey('editor.sysdialogs.images'),
          extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp']
        }
      ]
    })
    const filePath = getDialogPath(file)
    if (!filePath) return

    const ext = filePath.split('.').pop()?.toLowerCase() || 'png'
    const mimeType = ext === 'jpg' ? 'jpeg' : ext
    const fileContent = window.api.readFile(filePath, 'base64')
    onChange(`data:image/${mimeType};base64,${fileContent}`)
  }

  return (
    <div className={inspectorStyles.field}>
      <span className={inspectorStyles.label}>
        {getLocaleKey('editor.inspector.picture.source')}
      </span>
      <div className={styles['image-picker-container']}>
        <div className={styles['image-picker-thumbnail']}>
          {value && <img src={value} alt={getLocaleKey('editor.inspector.imagepicker.selected')} />}
        </div>
        <button
          type="button"
          className={styles['image-picker-button']}
          aria-haspopup="dialog"
          aria-label={heading}
          popoverTarget={pickerId}
          disabled={disabled}
        >
          <img src={UploadImageIcon} alt="" width={24} height={24} />
        </button>
      </div>
      <div
        id={pickerId}
        popover="auto"
        role="dialog"
        aria-label={heading}
        className={styles['image-picker-popup']}
      >
        <div className={styles['image-picker-popup-header']}>
          <h3>{heading}</h3>
          <button
            type="button"
            aria-label={getLocaleKey('common.close')}
            popoverTarget={pickerId}
            popoverTargetAction="hide"
          >
            <img src={CloseIcon} alt="" width={16} height={16} />
          </button>
        </div>
        <button
          type="button"
          className={styles['image-picker-popup-image']}
          aria-label={getLocaleKey('editor.inspector.imagepicker.uploadFromFile')}
          onClick={openImagePicker}
        >
          {value && <img src={value} alt="" />}
          <span>{getLocaleKey('editor.inspector.imagepicker.uploadFromFile')}</span>
        </button>
        <label className={styles['image-picker-url']}>
          {getLocaleKey('editor.inspector.imagepicker.useURL')}
          <input
            type="text"
            placeholder={getLocaleKey('editor.inspector.imagepicker.url')}
            value={value}
            onChange={(event) => onChange(event.currentTarget.value)}
          />
        </label>
      </div>
    </div>
  )
}
