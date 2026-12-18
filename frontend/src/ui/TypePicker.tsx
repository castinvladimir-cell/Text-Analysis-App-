import { useState } from 'react'
import type { AnalysisType } from './api'
import { ChevronIcon, SparkIcon, TextIcon } from './icons'
import { TypeBody } from './ResultParts'

interface Props {
  types: AnalysisType[]
  selected: string[]
  onToggle: (id: string) => void
}

export function TypePicker({ types, selected, onToggle }: Props) {
  const [expanded, setExpanded] = useState<string[]>([])

  function toggleExpanded(id: string) {
    setExpanded((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
  }

  return (
    <div className="type-grid">
      {types.map((type) => {
        const isSelected = selected.includes(type.id)
        const isExpanded = expanded.includes(type.id)
        return (
          <article key={type.id} className={`type-card${isSelected ? ' selected' : ''}${isExpanded ? ' expanded' : ''}`} onClick={() => onToggle(type.id)}>
            <span className="type-check" aria-hidden="true" />
            <img className="type-image" src={type.image.replace(/^\//, '')} alt="" />
            <h3>{type.title}</h3>
            <p className="type-description">{type.description}</p>
            <button
              className="type-more"
              onClick={(e) => {
                e.stopPropagation() // чтобы не переключался выбор карточки
                toggleExpanded(type.id)
              }}
            >
              {isExpanded ? 'Свернуть' : 'Подробнее'}
              <ChevronIcon up={isExpanded} />
            </button>

            {isExpanded && (
              <div className="type-example">
                <h4>Пример анализа</h4>
                <div className="example-box">
                  <div className="example-label">
                    <TextIcon size={14} /> Исходный текст
                  </div>
                  <p>{type.example_text}</p>
                </div>
                <div className="example-box example-result">
                  <div className="example-label">
                    <SparkIcon size={14} /> {type.example_result_label}
                  </div>
                  <TypeBody type={type.id} scores={type.example_scores} entities={type.example_entities} compact />
                </div>
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
