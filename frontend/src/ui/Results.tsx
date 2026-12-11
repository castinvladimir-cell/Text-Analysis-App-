import { ENTITY_NAMES, LABEL_NAMES, TYPE_TITLES, type Entity, type FileResponse, type TextResponse, type TypeResult } from './api'

function symbols(n: number) {
  const last = n % 10
  const lastTwo = n % 100
  if (last === 1 && lastTwo !== 11) return `${n} символ`
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${n} символа`
  return `${n} символов`
}

function percent(value: number) {
  return `${Math.round(value * 100)}%`
}

function Bar({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="bar">
      <div className="bar-top">
        <span>{label}</span>
        <span>{note ?? percent(value)}</span>
      </div>
      <div className="bar-track">
        <div style={{ width: percent(value) }} />
      </div>
    </div>
  )
}

function groupEntities(entities: Entity[]) {
  const counts = new Map<string, { word: string; entity: string; count: number }>()
  for (const e of entities) {
    const key = `${e.word}|${e.entity}`
    const found = counts.get(key)
    if (found) found.count += 1
    else counts.set(key, { word: e.word, entity: e.entity, count: 1 })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)
}

function EntityList({ items }: { items: { word: string; entity: string; count: number }[] }) {
  if (items.length === 0) return <p className="result-empty">Имена и названия не найдены</p>
  return (
    <ul className="entity-list">
      {items.map((item) => (
        <li key={`${item.word}|${item.entity}`}>
          <span className="entity-word">{item.word}</span>
          <span className="entity-type">{ENTITY_NAMES[item.entity] ?? item.entity}</span>
          {item.count > 1 && <span className="entity-count">×{item.count}</span>}
        </li>
      ))}
    </ul>
  )
}

function ResultCard({ result }: { result: TypeResult }) {
  return (
    <article>
      <h3>{TYPE_TITLES[result.type] ?? result.type}</h3>
      <div className="result-model">Модель {result.model}</div>
      {result.scores?.map((s) => <Bar key={s.label} label={LABEL_NAMES[s.label] ?? s.label} value={s.score} />)}
      {result.entities && <EntityList items={groupEntities(result.entities)} />}
    </article>
  )
}

export function TextResults({ data }: { data: TextResponse }) {
  return (
    <section className="results">
      <div className="results-source">
        Длина текста {symbols(data.text_length)}
        {data.chunks > 1 && `. Текст длинный, для анализа он разбит на блоки (${data.chunks})`}
      </div>
      <div className="results-grid">
        {data.results.map((r) => (
          <ResultCard key={r.type} result={r} />
        ))}
      </div>
    </section>
  )
}

// csv собираем из ответа, чтобы не гонять модели второй раз
function downloadCsv(data: FileResponse) {
  const types = data.summary.map((s) => s.type)
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
  const lines = [['text', ...types].join(',')]
  for (const row of data.rows) {
    const cells = [escape(row.text)]
    for (const type of types) {
      const r = row.results.find((x) => x.type === type)
      if (!r) cells.push('')
      else if (r.entities) cells.push(escape(r.entities.map((e) => `${e.word} (${e.entity})`).join('; ')))
      else cells.push(r.scores?.[0]?.label ?? '')
    }
    lines.push(cells.join(','))
  }
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = data.file_name.replace(/\.[^.]+$/, '') + '_result.csv'
  link.click()
  URL.revokeObjectURL(link.href)
}

export function FileResults({ data }: { data: FileResponse }) {
  return (
    <section className="results">
      <div className="results-source">
        <div>
          <div className="results-file">{data.file_name}</div>
          Текстов в файле {data.texts_count}, всего {symbols(data.total_length)}
        </div>
        <button className="download" onClick={() => downloadCsv(data)}>
          Скачать таблицу CSV
        </button>
      </div>
      <div className="results-grid file">
        <div className="results-cards">
          {data.summary.map((s) => (
            <article key={s.type}>
              <h3>{TYPE_TITLES[s.type] ?? s.type}</h3>
              <div className="result-model">Модель {s.model}</div>
              {s.labels?.map((l) => (
                <Bar
                  key={l.label}
                  label={LABEL_NAMES[l.label] ?? l.label}
                  value={l.share}
                  note={`${l.count} из ${data.texts_count}`}
                />
              ))}
              {s.top_entities && <EntityList items={s.top_entities} />}
            </article>
          ))}
        </div>
        <article className="file-text">
          <h3>Текст из файла</h3>
          <pre>{data.extracted_text}</pre>
        </article>
      </div>
    </section>
  )
}
