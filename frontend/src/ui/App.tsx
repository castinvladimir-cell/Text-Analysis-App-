import { useEffect, useRef, useState } from 'react'
import { API, apiError, type AnalysisType, type FileResponse, type TextResponse } from './api'
import { TextResults, FileResults } from './Results'

// форматы, которые принимает бэкенд
const SUPPORTED_FILE = /\.(docx|txt|csv|xlsx)$/i
const LONG_TEXT = 10000 // после этого советуем загрузить файлом

type Mode = 'text' | 'file'
type Language = 'ru' | 'en'
type Result = { kind: 'text'; data: TextResponse } | { kind: 'file'; data: FileResponse }

interface Analysis {
  id: number
  title: string
  time: string
  types: string[]
  language: Language
  mode: Mode
  text: string
  file: File | null
  result: Result
}

function App() {
  const [types, setTypes] = useState<AnalysisType[]>([])
  const [backendDown, setBackendDown] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [expandedTypes, setExpandedTypes] = useState<string[]>([])
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])
  const [language, setLanguage] = useState<Language>('ru')
  const [mode, setMode] = useState<Mode>('text')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [history, setHistory] = useState<Analysis[]>([])
  const [currentId, setCurrentId] = useState<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const fileFailed = file !== null && !SUPPORTED_FILE.test(file.name)
  const canRun = !running && types.length > 0 && (mode === 'text' || (file !== null && !fileFailed))

  // бэкенд стартует не сразу, ждём пока ответит
  useEffect(() => {
    let stopped = false
    let attempts = 0
    async function load() {
      while (!stopped) {
        try {
          const response = await fetch(`${API}/analysis-types`)
          if (response.ok) {
            const body = await response.json()
            if (!stopped) {
              setTypes(body.items)
              setBackendDown(false)
            }
            return
          }
        } catch {
          // ещё не поднялся
        }
        attempts += 1
        if (attempts > 90 && !stopped) setBackendDown(true)
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }
    load()
    return () => {
      stopped = true
    }
  }, [])

  function toggleType(id: string) {
    setSelectedTypes((current) => (current.includes(id) ? current.filter((t) => t !== id) : [...current, id]))
    if (errorMessage) setErrorMessage('')
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0]
    e.target.value = ''
    if (!chosen) return
    setFile(chosen)
    setResult(null)
    setErrorMessage('')
  }

  async function handleRun() {
    if (mode === 'text' && text.trim() === '') {
      setErrorMessage('Введите текст для анализа')
      return
    }
    if (selectedTypes.length === 0) {
      setErrorMessage('Выберите тип анализа')
      return
    }
    setErrorMessage('')
    setRunning(true)

    const orderedTypes = types.map((t) => t.id).filter((id) => selectedTypes.includes(id))
    let next: Result
    try {
      if (mode === 'text') {
        const response = await fetch(`${API}/analyze/text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, language, types: orderedTypes }),
        })
        if (!response.ok) throw new Error(await apiError(response))
        next = { kind: 'text', data: await response.json() }
      } else {
        const form = new FormData()
        form.append('file', file!)
        form.append('language', language)
        form.append('types', orderedTypes.join(','))
        const response = await fetch(`${API}/analyze/file?output=json`, { method: 'POST', body: form })
        if (!response.ok) throw new Error(await apiError(response))
        next = { kind: 'file', data: await response.json() }
      }
    } catch (e) {
      const message = e instanceof TypeError ? 'Модуль анализа не отвечает' : (e as Error).message
      setErrorMessage(message)
      setRunning(false)
      return
    }

    setRunning(false)
    setResult(next)

    const id = currentId ?? Date.now()
    const entry: Analysis = {
      id,
      title: mode === 'text' ? text.trim().slice(0, 40) : (file?.name ?? ''),
      time: new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }),
      types: orderedTypes,
      language,
      mode,
      text,
      file,
      result: next,
    }
    setHistory((items) =>
      currentId === null ? [entry, ...items] : items.map((item) => (item.id === id ? entry : item)),
    )
    setCurrentId(id)
  }

  function handleNewAnalysis() {
    setErrorMessage('')
    setCurrentId(null)
    setSelectedTypes([])
    setExpandedTypes([])
    setLanguage('ru')
    setMode('text')
    setText('')
    setFile(null)
    setResult(null)
  }

  function handleOpenAnalysis(item: Analysis) {
    setErrorMessage('')
    setCurrentId(item.id)
    setSelectedTypes(item.types)
    setLanguage(item.language)
    setMode(item.mode)
    setText(item.text)
    setFile(item.file)
    setResult(item.result)
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">Я&amp;AI</div>

        <button className="new-analysis" onClick={handleNewAnalysis}>
          <span>+</span> Новый анализ
        </button>

        {history.length > 0 && <div className="history-title">История</div>}
        {history.map((item) => (
          <button
            key={item.id}
            className={`history-item${item.id === currentId ? ' active' : ''}`}
            onClick={() => handleOpenAnalysis(item)}
          >
            <span className="history-name">{item.title}</span>
            <span className="history-time">{item.time}</span>
          </button>
        ))}
      </aside>

      <main className="content">
        <section className="model-picker">
          <h2>Выберите тип анализа</h2>

          {types.length === 0 && (
            <div className={backendDown ? 'status-text error-text' : 'status-text'}>
              {backendDown
                ? 'Модуль анализа долго не запускается. Приложение продолжает ждать, подробности в backend.log'
                : 'Запускаем модуль анализа на этом компьютере…'}
            </div>
          )}

          <div className="model-grid">
            {types.map((type) => {
              const isSelected = selectedTypes.includes(type.id)
              const isExpanded = expandedTypes.includes(type.id)
              return (
                <article
                  key={type.id}
                  className={`model-card${isSelected ? ' selected' : ''}`}
                  onClick={() => toggleType(type.id)}
                >
                  <div className="model-card-top">
                    <span className="model-check" aria-hidden="true" />
                  </div>
                  <img className="model-image" src={type.image.replace(/^\//, '')} alt={type.title} />
                  <h3 className="model-title">{type.title}</h3>
                  <p className="model-description">{type.description}</p>
                  <button
                    className="model-toggle"
                    onClick={(e) => {
                      e.stopPropagation()
                      setExpandedTypes(isExpanded ? expandedTypes.filter((id) => id !== type.id) : [...expandedTypes, type.id])
                    }}
                  >
                    {isExpanded ? 'Свернуть' : 'Подробнее'}
                    <svg
                      className="toggle-arrow"
                      viewBox="0 0 12 12"
                      width="12"
                      height="12"
                      aria-hidden="true"
                      style={{ transform: isExpanded ? 'rotate(180deg)' : 'none' }}
                    >
                      <path
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.5 4.5 6 8l3.5-3.5"
                      />
                    </svg>
                  </button>
                  {isExpanded && (
                    <div className="model-example">
                      <h4 className="example-title">Пример анализа</h4>
                      <div className="example-block">
                        <div className="example-label">
                          <span className="label-icon">Т</span>
                          Исходный текст
                        </div>
                        <div className="example-text">{type.example_text}</div>
                      </div>
                      <div className="example-block">
                        <div className="example-label">
                          <span className="label-icon">✦</span>
                          {type.example_result_label}
                        </div>
                        <div className="example-result">{type.example_result}</div>
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </section>

        {result && (
          <>
            <h2>Результат анализа</h2>
            {result.kind === 'text' ? <TextResults data={result.data} /> : <FileResults data={result.data} />}
          </>
        )}

        <section className="composer">
          <div className="composer-top">
            <div className="composer-controls">
              <div className="mode-switch">
                <button className={mode === 'text' ? 'active' : ''} onClick={() => setMode('text')}>
                  Текст
                </button>
                <button className={mode === 'file' ? 'active' : ''} onClick={() => setMode('file')}>
                  Файл
                </button>
              </div>

              <div className="mode-switch" aria-label="Язык текста">
                <button className={language === 'ru' ? 'active' : ''} onClick={() => setLanguage('ru')}>
                  Русский
                </button>
                <button className={language === 'en' ? 'active' : ''} onClick={() => setLanguage('en')}>
                  English
                </button>
              </div>
            </div>

            <button className="send" aria-label="Запустить анализ" disabled={!canRun} onClick={handleRun}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="currentColor" d="M3 11.5 21 3l-8.5 18-2.2-7.3L3 11.5Z" />
              </svg>
            </button>
          </div>

          <input ref={fileInput} type="file" accept=".csv,.xlsx,.txt,.docx" hidden onChange={handleFileChange} />

          {mode === 'text' && (
            <>
              <textarea
                rows={2}
                value={text}
                onChange={(e) => {
                  setText(e.target.value)
                  if (errorMessage) setErrorMessage('')
                }}
                placeholder="Введите текст"
                disabled={file !== null || running}
              />
              {text.length > LONG_TEXT && (
                <div className="limit-text">Текст длинный, его удобнее загрузить файлом</div>
              )}
            </>
          )}

          {mode === 'file' && !file && (
            <button className="choose-file" onClick={() => fileInput.current?.click()} disabled={text.trim() !== ''}>
              <FileIcon />
              Выберите файл (csv, xlsx, txt, docx)
            </button>
          )}

          {mode === 'file' && file && (
            <div className="file-row">
              <FileIcon />
              <div className="file-info">
                <div className="file-top">
                  <span className="file-name">{file.name}</span>
                </div>
                {!fileFailed && <div className="file-status success">Загружено</div>}
                {fileFailed && (
                  <div className="file-status error">
                    Ошибка загрузки, формат не поддерживается{' '}
                    <button onClick={() => fileInput.current?.click()}>Выбрать другой</button>
                  </div>
                )}
              </div>
              <button
                className="icon-button"
                aria-label="Убрать файл"
                disabled={running}
                onClick={() => {
                  setFile(null)
                  setResult(null)
                }}
              >
                ✕
              </button>
            </div>
          )}

          {running && <div className="status-text">Идёт анализ… При первом запуске модель скачивается из интернета, это может занять несколько минут.</div>}
          {errorMessage && <div className="error-text">{errorMessage}</div>}
        </section>
      </main>
    </div>
  )
}

function FileIcon() {
  return (
    <svg className="file-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        fill="currentColor"
        d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 2v5h5l-5-5ZM8 13v2h8v-2H8Zm0 4v2h8v-2H8Z"
      />
    </svg>
  )
}

export default App
