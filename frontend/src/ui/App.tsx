import { useEffect, useRef, useState } from 'react'
import { API, apiError, type Analysis, type AnalysisType, type JobStatus } from './api'
import { Composer, type Language, type Mode } from './Composer'
import { isSupportedFile, percentDone } from './format'
import { ResultView } from './ResultView'
import { TypePicker } from './TypePicker'

const POLL_MS = 700

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function App() {
  const [types, setTypes] = useState<AnalysisType[]>([])
  const [backendSlow, setBackendSlow] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [mode, setMode] = useState<Mode>('text')
  const [language, setLanguage] = useState<Language>('ru')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const [history, setHistory] = useState<Analysis[]>([])
  const [openedId, setOpenedId] = useState<number | null>(null) // null значит экран выбора
  const nextId = useRef(1)

  const opened = history.find((item) => item.id === openedId)
  const running = history.filter((item) => item.status === 'running')
  const finished = history.filter((item) => item.status !== 'running')
  const canRun = types.length > 0 && (mode === 'text' || (file !== null && isSupportedFile(file)))

  // модуль анализа стартует не сразу, ждём пока ответит
  useEffect(() => {
    let stopped = false
    async function load() {
      for (let attempt = 1; !stopped; attempt++) {
        try {
          const response = await fetch(`${API}/analysis-types`)
          if (response.ok) {
            const body = await response.json()
            if (!stopped) setTypes(body.items)
            return
          }
        } catch {
          // ещё не поднялся
        }
        if (attempt > 90 && !stopped) setBackendSlow(true)
        await sleep(1000)
      }
    }
    load()
    return () => {
      stopped = true
    }
  }, [])

  function update(id: number, changes: Partial<Analysis>) {
    setHistory((items) => items.map((item) => (item.id === id ? { ...item, ...changes } : item)))
  }

  function toggleType(id: string) {
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
    setError('')
  }

  async function handleRun() {
    if (mode === 'text' && text.trim() === '') return setError('Введите текст для анализа')
    if (selected.length === 0) return setError('Выберите тип анализа')
    setError('')

    const orderedTypes = types.map((t) => t.id).filter((id) => selected.includes(id))
    const item: Analysis = {
      id: nextId.current++,
      title: mode === 'text' ? text.trim().slice(0, 40) : file!.name,
      time: new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }),
      mode,
      types: orderedTypes,
      text,
      fileName: file?.name ?? '',
      status: 'running',
    }

    if (mode === 'text') {
      setHistory((items) => [item, ...items])
      setOpenedId(item.id)
      analyzeText(item, language)
      return
    }

    // файл сначала отправляем, ошибки формата показываем прямо под ним
    setStarting(true)
    try {
      const form = new FormData()
      form.append('file', file!)
      form.append('language', language)
      form.append('types', orderedTypes.join(','))
      const response = await fetch(`${API}/jobs`, { method: 'POST', body: form })
      if (!response.ok) throw new Error(await apiError(response))
      const job: JobStatus = await response.json()
      setHistory((items) => [{ ...item, job }, ...items])
      setOpenedId(item.id)
      watchJob(item.id, job)
    } catch (e) {
      setError(e instanceof TypeError ? 'Модуль анализа не отвечает' : (e as Error).message)
    } finally {
      setStarting(false)
    }
  }

  async function analyzeText(item: Analysis, lang: Language) {
    try {
      const response = await fetch(`${API}/analyze/text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: item.text, language: lang, types: item.types }),
      })
      if (!response.ok) throw new Error(await apiError(response))
      update(item.id, { status: 'done', textResult: await response.json() })
    } catch (e) {
      const message = e instanceof TypeError ? 'Модуль анализа не отвечает' : (e as Error).message
      update(item.id, { status: 'error', error: message })
    }
  }

  // файл обрабатывается в фоне, спрашиваем, как дела, пока не закончит
  async function watchJob(id: number, job: JobStatus) {
    try {
      while (job.status === 'running' || job.status === 'paused') {
        await sleep(POLL_MS)
        const response = await fetch(`${API}/jobs/${job.id}`)
        if (!response.ok) throw new Error(await apiError(response))
        job = await response.json()
        update(id, { job })
      }
      if (job.status === 'done') update(id, { status: 'done', fileResult: job.result })
      else if (job.status === 'cancelled') update(id, { status: 'cancelled' })
      else update(id, { status: 'error', error: job.error ?? 'Ошибка при обработке файла' })
    } catch (e) {
      const message = e instanceof TypeError ? 'Модуль анализа не отвечает' : (e as Error).message
      update(id, { status: 'error', error: message })
    }
  }

  async function jobAction(item: Analysis, action: 'pause' | 'resume' | 'cancel') {
    if (!item.job) return
    try {
      const response = await fetch(`${API}/jobs/${item.job.id}/${action}`, { method: 'POST' })
      if (response.ok) update(item.id, { job: await response.json() })
    } catch {
      // обновится при следующем опросе
    }
  }

  function handleNewAnalysis() {
    setOpenedId(null)
    setSelected([])
    setMode('text')
    setText('')
    setFile(null)
    setError('')
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">Я&amp;AI</div>
        <button className="new-analysis" onClick={handleNewAnalysis}>
          <span>+</span> Новый анализ
        </button>

        {running.length > 0 && <div className="history-title">В процессе</div>}
        {running.map((item) => (
          <HistoryItem key={item.id} item={item} active={item.id === openedId} onOpen={() => setOpenedId(item.id)} />
        ))}

        {finished.length > 0 && <div className="history-title">Сегодня</div>}
        {finished.map((item) => (
          <HistoryItem key={item.id} item={item} active={item.id === openedId} onOpen={() => setOpenedId(item.id)} />
        ))}
      </aside>

      <main className={opened ? 'content' : 'content with-composer'}>
        {opened ? (
          <div className="content-scroll">
            <h2>Результат анализа</h2>
            <ResultView key={opened.id} item={opened} onJobAction={(action) => jobAction(opened, action)} />
          </div>
        ) : (
          <>
            <div className="content-scroll">
              <h2>Выберите тип(ы) анализа</h2>
              {types.length === 0 && (
                <p className={backendSlow ? 'notice bad' : 'notice'}>
                  {backendSlow
                    ? 'Модуль анализа долго не запускается. Приложение продолжает ждать, подробности в backend.log'
                    : 'Запускаем модуль анализа на этом компьютере…'}
                </p>
              )}
              <TypePicker types={types} selected={selected} onToggle={toggleType} />
            </div>
            <Composer
              mode={mode}
              language={language}
              text={text}
              file={file}
              canRun={canRun}
              busy={starting}
              error={error}
              onModeChange={setMode}
              onLanguageChange={setLanguage}
              onTextChange={(value) => {
                setText(value)
                setError('')
              }}
              onFileChange={(value) => {
                setFile(value)
                setError('')
              }}
              onRun={handleRun}
            />
          </>
        )}
      </main>
    </div>
  )
}

function HistoryItem({ item, active, onOpen }: { item: Analysis; active: boolean; onOpen: () => void }) {
  let note = item.time
  if (item.status === 'running' && item.job) note = `${percentDone(item.job)}%`
  return (
    <button className={`history-item${active ? ' active' : ''}`} onClick={onOpen}>
      <span className="history-name">{item.title}</span>
      <span className="history-note">{note}</span>
    </button>
  )
}

export default App
