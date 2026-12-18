import { labelName, type Entity, type LabelScore } from './api'
import { Face, OrgIcon, PersonIcon, PlaceIcon, TagIcon } from './icons'

const MOODS = ['positive', 'neutral', 'negative'] as const

function percent(value: number) {
  return `${Math.round(value * 100)}%`
}

// полоска из трёх цветов и смайлики с процентами
export function SentimentView({ scores, showBar = true }: { scores: LabelScore[]; showBar?: boolean }) {
  const byMood = MOODS.map((mood) => ({
    mood,
    score: scores.find((s) => s.label.toLowerCase() === mood)?.score ?? 0,
  }))
  const total = byMood.reduce((sum, item) => sum + item.score, 0)
  if (total === 0) return <EmotionView scores={scores} type="sentiment" /> // метки не узнали, показываем списком

  return (
    <div className="sentiment">
      {showBar && (
        <div className="sentiment-bar">
          {byMood
            .filter((item) => item.score > 0)
            .map((item) => (
              <div key={item.mood} className={item.mood} style={{ flexGrow: item.score / total }} />
            ))}
        </div>
      )}
      <div className="sentiment-faces">
        {byMood.map((item) => (
          <span key={item.mood}>
            <Face mood={item.mood} />
            {percent(item.score / total)}
          </span>
        ))}
      </div>
    </div>
  )
}

export function EmotionView({ scores, type = 'emotion' }: { scores: LabelScore[]; type?: string }) {
  return (
    <div className="score-list">
      {scores.slice(0, 6).map((s) => (
        <div className="score" key={s.label}>
          <div className="score-top">
            <span>{labelName(s.label, type)}</span>
            <span>{percent(s.score)}</span>
          </div>
          <div className="score-track">
            <div style={{ width: percent(s.score) }} />
          </div>
        </div>
      ))}
    </div>
  )
}

const ENTITY_ORDER = ['ORG', 'LOC', 'PER', 'MISC']
const ENTITY_ICONS: Record<string, React.ReactNode> = {
  ORG: <OrgIcon size={16} />,
  LOC: <PlaceIcon size={16} />,
  PER: <PersonIcon size={16} />,
  MISC: <TagIcon size={16} />,
}

// сущности одного вида в одну плашку через запятую
export function EntityView({ entities }: { entities: Pick<Entity, 'entity' | 'word'>[] }) {
  if (entities.length === 0) return <p className="empty">Имена и названия не найдены</p>

  const groups = new Map<string, string[]>()
  for (const e of entities) {
    const words = groups.get(e.entity) ?? []
    if (!words.includes(e.word)) words.push(e.word)
    groups.set(e.entity, words)
  }
  const kinds = [...groups.keys()].sort((a, b) => ENTITY_ORDER.indexOf(a) - ENTITY_ORDER.indexOf(b))

  return (
    <div className="chips">
      {kinds.map((kind) => (
        <span className="chip" key={kind}>
          {ENTITY_ICONS[kind] ?? ENTITY_ICONS.MISC}
          {groups.get(kind)!.join(', ')}
        </span>
      ))}
    </div>
  )
}

interface BodyProps {
  type: string
  scores?: LabelScore[]
  entities?: Pick<Entity, 'entity' | 'word'>[]
  compact?: boolean // пример на карточке, там у тональности нет полоски
}

export function TypeBody({ type, scores, entities, compact }: BodyProps) {
  if (type === 'ner') return <EntityView entities={entities ?? []} />
  if (type === 'sentiment') return <SentimentView scores={scores ?? []} showBar={!compact} />
  return <EmotionView scores={scores ?? []} />
}
