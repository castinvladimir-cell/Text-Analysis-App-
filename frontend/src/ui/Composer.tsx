import { useEffect, useRef, useState } from 'react'
import { isSupportedFile } from './format'
import { FileIcon, InfoIcon, SendIcon, UploadIcon } from './icons'

export type Mode = 'text' | 'file'
export type Language = 'ru' | 'multi'

const LONG_TEXT = 10000 // дальше советуем загрузить файлом

// примеры, которые по очереди печатаются в пустом поле
const EXAMPLES = [
  'После перехода на дистанционное обучение мне стало проще совмещать учёбу с работой, но общаться с одногруппниками стало сложнее.',
  'Анна Петрова обрадовалась, когда узнала, что поступила в МГУ.',
  'Столовая в третьем корпусе снова подняла цены, а порции стали меньше.',
  'Мне тревожно перед сессией, но я рад, что скоро каникулы.',
]

function useTypingPlaceholder(active: boolean) {
  const [shown, setShown] = useState('')

  useEffect(() => {
    if (!active) return
    let example = 0
    let length = 0
    let erasing = false
    let timer: number

    function step() {
      const full = EXAMPLES[example]
      let delay = erasing ? 15 : 40
      if (!erasing && length === full.length) {
        erasing = true
        delay = 2000 // даём дочитать
      } else if (erasing && length === 0) {
        erasing = false
        example = (example + 1) % EXAMPLES.length
        delay = 400
      } else {
        length += erasing ? -1 : 1
      }
      setShown(full.slice(0, length))
      timer = window.setTimeout(step, delay)
    }

    timer = window.setTimeout(step, 500)
    return () => window.clearTimeout(timer)
  }, [active])

  return shown
}

interface Props {
  mode: Mode
  language: Language
  text: string
  file: File | null
  canRun: boolean
  busy: boolean
  error: string
  onModeChange: (mode: Mode) => void
  onLanguageChange: (language: Language) => void
  onTextChange: (text: string) => void
  onFileChange: (file: File | null) => void
  onRun: () => void
}

export function Composer(props: Props) {
  const { mode, language, text, file, error } = props
  const fileInput = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const placeholder = useTypingPlaceholder(mode === 'text' && text === '')

  function pickFile() {
    fileInput.current?.click()
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const dropped = e.dataTransfer.files[0]
    if (dropped) props.onFileChange(dropped)
  }

  return (
    <section className="composer">
      <div className="composer-tabs">
        <div className="switch">
          <button className={mode === 'text' ? 'active' : ''} onClick={() => props.onModeChange('text')}>
            Текст
          </button>
          <button className={mode === 'file' ? 'active' : ''} onClick={() => props.onModeChange('file')}>
            Файл
          </button>
        </div>
        <div className="switch" title="Язык текста">
          <button className={language === 'ru' ? 'active' : ''} onClick={() => props.onLanguageChange('ru')}>
            Русский
          </button>
          <button className={language === 'multi' ? 'active' : ''} onClick={() => props.onLanguageChange('multi')}>
            Мультиязычный
          </button>
        </div>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept=".csv,.xlsx,.txt,.docx"
        hidden
        onChange={(e) => {
          const chosen = e.target.files?.[0]
          e.target.value = '' // чтобы тот же файл можно было выбрать ещё раз
          if (chosen) props.onFileChange(chosen)
        }}
      />

      {mode === 'text' && (
        <>
          <textarea
            rows={text.length > 200 ? 5 : 2}
            value={text}
            placeholder={placeholder}
            onChange={(e) => props.onTextChange(e.target.value)}
          />
          {text.length > LONG_TEXT && <div className="hint">Текст длинный, его удобнее загрузить файлом</div>}
        </>
      )}

      {mode === 'file' && !file && (
        <>
          <div
            className={`dropzone${dragOver ? ' over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <UploadIcon size={26} />
            <span>Перетащите файл сюда</span>
            <span className="dropzone-or">или</span>
            <button onClick={pickFile}>Выбрать файл</button>
          </div>
          <div className="hint file-hint">
            <InfoIcon size={15} /> Один файл на анализ. Результат - общий для всего документа.
          </div>
        </>
      )}

      {mode === 'file' && file && (
        <div className="file-row">
          <span className="file-badge">
            <FileIcon size={18} />
          </span>
          <div className="file-info">
            <div className="file-name">{file.name}</div>
            {isSupportedFile(file) && !error ? (
              <div className="file-status ok">Загружено</div>
            ) : (
              <div className="file-status bad">
                Ошибка загрузки{!isSupportedFile(file) && ', формат не поддерживается'}{' '}
                <button onClick={pickFile}>Повторить</button>
              </div>
            )}
          </div>
          <button className="file-remove" aria-label="Убрать файл" onClick={() => props.onFileChange(null)}>
            ✕
          </button>
        </div>
      )}

      {error && <div className="composer-error">{error}</div>}

      <button className="send" aria-label="Запустить анализ" disabled={!props.canRun || props.busy} onClick={props.onRun}>
        <SendIcon />
      </button>
    </section>
  )
}
