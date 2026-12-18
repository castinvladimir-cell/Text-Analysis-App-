import { ENTITY_NAMES, TYPE_TITLES, labelName, type FileResponse, type TextResponse } from './api'

function entityName(entity: string) {
  return ENTITY_NAMES[entity] ?? entity
}

function quote(value: string) {
  return `"${value.replace(/"/g, '""')}"`
}

function saveCsv(lines: string[], name: string) {
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }) // bom, иначе excel ломает кириллицу
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

// по строке на каждый текст файла, в колонках главная метка или сущности
export function downloadFileResult(data: FileResponse) {
  const types = data.summary.map((s) => s.type)
  const lines = [['Текст', ...types.map((t) => TYPE_TITLES[t] ?? t)].join(',')]
  for (const row of data.rows) {
    const cells = [quote(row.text)]
    for (const type of types) {
      const r = row.results.find((x) => x.type === type)
      if (r?.entities) cells.push(quote(r.entities.map((e) => `${e.word} (${entityName(e.entity)})`).join('; ')))
      else cells.push(r?.scores?.[0] ? labelName(r.scores[0].label, type) : '')
    }
    lines.push(cells.join(','))
  }
  saveCsv(lines, data.file_name.replace(/\.[^.]+$/, '') + '_result.csv')
}

export function downloadTextResult(data: TextResponse) {
  const lines = ['Тип анализа,Метка,Значение']
  for (const r of data.results) {
    const title = TYPE_TITLES[r.type] ?? r.type
    for (const s of r.scores ?? []) lines.push(`${title},${labelName(s.label, r.type)},${Math.round(s.score * 100)}%`)
    for (const e of r.entities ?? []) lines.push(`${title},${entityName(e.entity)},${quote(e.word)}`)
  }
  saveCsv(lines, 'text_result.csv')
}
