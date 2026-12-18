import { useState } from 'react'
import { TYPE_TITLES, type Analysis, type JobStatus } from './api'
import { Charts } from './Charts'
import { downloadFileResult, downloadTextResult } from './download'
import { DownloadIcon, FileIcon, Spinner, TextIcon } from './icons'
import { percentDone, symbols } from './format'
import { TypeBody } from './ResultParts'

function timeLeft(job: JobStatus) {
  if (job.status === 'paused') return 'На паузе'
  if (job.eta_seconds === undefined) return 'Считаем оставшееся время…'
  if (job.eta_seconds < 60) return 'Осталось меньше минуты'
  return `Осталось примерно ${Math.ceil(job.eta_seconds / 60)} мин`
}

interface Props {
  item: Analysis
  onJobAction: (action: 'pause' | 'resume' | 'cancel') => void
}

export function ResultView({ item, onJobAction }: Props) {
  const [tab, setTab] = useState<'summary' | 'charts'>('summary')
  const text = item.textResult
  const file = item.fileResult
  const job = item.job
  const running = item.status === 'running'

  const length = text?.text_length ?? file?.total_length ?? (item.mode === 'text' ? item.text.length : null)

  function download() {
    if (text) downloadTextResult(text)
    if (file) downloadFileResult(file)
  }

  // результат по типу: у текста сам ответ, у файла общий итог
  function bodyFor(type: string) {
    const fromText = text?.results.find((r) => r.type === type)
    if (fromText) return { model: fromText.model, scores: fromText.scores, entities: fromText.entities }
    const fromFile = file?.summary.find((s) => s.type === type)
    if (fromFile) {
      return {
        model: fromFile.model,
        scores: fromFile.labels?.map((l) => ({ label: l.label, score: l.share })),
        entities: fromFile.top_entities,
      }
    }
    return null
  }

  return (
    <section className="result">
      <header className="result-head">
        <span className="result-icon">{item.mode === 'text' ? <TextIcon /> : <FileIcon />}</span>
        <div className="result-info">
          <div>{length !== null ? `Длина текста ${symbols(length)}` : fileStatus(item)}</div>
          {item.mode === 'file' && (
            <div className="result-sub">
              {item.fileName}
              {file && `, текстов в файле ${file.texts_count}`}
            </div>
          )}
          {text && text.chunks > 1 && <div className="result-sub">Текст длинный, он разбит на блоки ({text.chunks})</div>}
        </div>
        {running && (
          <span className="result-action" aria-label="Идёт анализ">
            <Spinner paused={job?.status === 'paused'} />
          </span>
        )}
        {item.status === 'done' && (
          <button className="result-action" onClick={download} aria-label="Скачать результат">
            <DownloadIcon />
          </button>
        )}
      </header>

      {item.status === 'error' && <div className="result-error">{item.error}</div>}

      {job && running && (
        <div className="job">
          <div className="progress">
            <div style={{ width: `${percentDone(job)}%` }} />
          </div>
          <div className="job-line">
            <span>
              {percentDone(job)}%, обработано {job.done} из {job.total}. {timeLeft(job)}
            </span>
            <span className="job-buttons">
              {job.status === 'running' && <button onClick={() => onJobAction('pause')}>Пауза</button>}
              {job.status === 'paused' && <button onClick={() => onJobAction('resume')}>Продолжить</button>}
              <button onClick={() => onJobAction('cancel')}>Отменить</button>
            </span>
          </div>
        </div>
      )}

      {file && (
        <div className="switch result-tabs">
          <button className={tab === 'summary' ? 'active' : ''} onClick={() => setTab('summary')}>
            Итог
          </button>
          <button className={tab === 'charts' ? 'active' : ''} onClick={() => setTab('charts')}>
            Графики
          </button>
        </div>
      )}

      {file && tab === 'charts' ? (
        <Charts data={file} />
      ) : (
        <div className="result-grid">
          <div className="result-cards">
            {item.types.map((type) => {
              const body = bodyFor(type)
              return (
                <article className="result-card" key={type}>
                  <h3>{TYPE_TITLES[type] ?? type}</h3>
                  {body ? (
                    <>
                      <div className="result-model">Модель ИИ: {body.model}</div>
                      <TypeBody type={type} scores={body.scores} entities={body.entities} />
                    </>
                  ) : (
                    <div className="result-model">{statusText(item)}</div>
                  )}
                </article>
              )
            })}
          </div>

          <article className="result-text">
            <h3>{item.mode === 'text' ? 'Введённый текст' : 'Текст из файла'}</h3>
            <p>{item.mode === 'text' ? item.text : (file?.extracted_text ?? statusText(item))}</p>
          </article>
        </div>
      )}
    </section>
  )
}

// у файла длина известна только после обработки
function fileStatus(item: Analysis) {
  if (item.status === 'cancelled') return 'Обработка отменена'
  if (item.status === 'error') return 'Файл не обработан'
  return 'Файл обрабатывается'
}

function statusText(item: Analysis) {
  if (item.status === 'error') return 'Не удалось получить результат'
  if (item.status === 'cancelled') return 'Обработка отменена'
  return 'Обрабатывается…'
}
