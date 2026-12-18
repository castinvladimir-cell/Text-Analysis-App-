import { ENTITY_NAMES, TYPE_TITLES, labelName, type FileResponse, type TypeSummary } from './api'

const SENTIMENT_COLORS: Record<string, string> = {
  positive: 'var(--accent2)',
  neutral: 'var(--accent4)',
  negative: 'var(--accent3)',
}
const PALETTE = ['var(--accent1)', 'var(--accent2)', 'var(--accent3)', 'var(--accent4)', 'var(--base)', 'var(--soft-tint)', 'var(--muted)']

function colorFor(type: string, label: string, index: number) {
  if (type === 'sentiment') return SENTIMENT_COLORS[label.toLowerCase()] ?? PALETTE[index % PALETTE.length]
  return PALETTE[index % PALETTE.length]
}

// круговая диаграмма через conic-gradient, без библиотек
function Donut({ parts }: { parts: { label: string; share: number; color: string }[] }) {
  const stops = parts.map((p, i) => {
    const start = parts.slice(0, i).reduce((sum, x) => sum + x.share, 0) * 100
    return `${p.color} ${start}% ${start + p.share * 100}%`
  })
  return <div className="donut" style={{ background: `conic-gradient(${stops.join(', ')})` }} />
}

function LabelChart({ summary, data }: { summary: TypeSummary; data: FileResponse }) {
  const labels = summary.labels ?? []
  const colors = new Map(labels.map((l, i) => [l.label, colorFor(summary.type, l.label, i)]))
  const parts = labels.map((l) => ({ label: l.label, share: l.share, color: colors.get(l.label)! }))

  return (
    <article className="chart">
      <h3>{TYPE_TITLES[summary.type]}</h3>
      <div className="result-model">Главная метка каждого текста, всего текстов {data.texts_count}</div>
      <div className="chart-row">
        <Donut parts={parts} />
        <ul className="legend">
          {labels.map((l) => (
            <li key={l.label}>
              <span className="legend-dot" style={{ background: colors.get(l.label) }} />
              {labelName(l.label, summary.type)}
              <span className="legend-value">
                {l.count} ({Math.round(l.share * 100)}%)
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="chart-subtitle">По текстам, в порядке файла</div>
      <div className="strip">
        {data.rows.map((row) => {
          const top = row.results.find((r) => r.type === summary.type)?.scores?.[0]?.label ?? ''
          return (
            <span
              key={row.index}
              style={{ background: colors.get(top) ?? 'var(--border)' }}
              title={`${row.index}. ${labelName(top, summary.type)}: ${row.text}`}
            />
          )
        })}
      </div>
    </article>
  )
}

function EntityChart({ summary, data }: { summary: TypeSummary; data: FileResponse }) {
  const byType = new Map<string, number>()
  for (const row of data.rows) {
    for (const e of row.results.find((r) => r.type === 'ner')?.entities ?? []) {
      byType.set(e.entity, (byType.get(e.entity) ?? 0) + 1)
    }
  }
  const types = [...byType.entries()].sort((a, b) => b[1] - a[1])
  const top = summary.top_entities ?? []
  const maxType = Math.max(1, ...types.map(([, n]) => n))
  const maxTop = Math.max(1, ...top.map((t) => t.count))

  return (
    <article className="chart">
      <h3>{TYPE_TITLES.ner}</h3>
      {types.length === 0 && <p className="empty">Имена и названия не найдены</p>}
      {types.length > 0 && (
        <>
          <div className="chart-subtitle">Сколько найдено по видам</div>
          {types.map(([entity, n], i) => (
            <div className="hbar" key={entity}>
              <span className="hbar-label">{ENTITY_NAMES[entity] ?? entity}</span>
              <div className="hbar-track">
                <div style={{ width: `${(n / maxType) * 100}%`, background: PALETTE[i % PALETTE.length] }} />
              </div>
              <span className="hbar-value">{n}</span>
            </div>
          ))}
          <div className="chart-subtitle">Чаще всего упоминаются</div>
          {top.map((t) => (
            <div className="hbar" key={`${t.word}|${t.entity}`}>
              <span className="hbar-label" title={t.word}>
                {t.word}
              </span>
              <div className="hbar-track">
                <div style={{ width: `${(t.count / maxTop) * 100}%` }} />
              </div>
              <span className="hbar-value">{t.count}</span>
            </div>
          ))}
        </>
      )}
    </article>
  )
}

export function Charts({ data }: { data: FileResponse }) {
  return (
    <div className="charts">
      {data.summary.map((s) =>
        s.type === 'ner' ? <EntityChart key={s.type} summary={s} data={data} /> : <LabelChart key={s.type} summary={s} data={data} />,
      )}
    </div>
  )
}
