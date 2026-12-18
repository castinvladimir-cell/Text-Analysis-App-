export const API = 'http://127.0.0.1:8000/api/v1'

export interface AnalysisType {
  id: string
  title: string
  description: string
  image: string
  example_text: string
  example_result_label: string
  example_result: string
  example_scores?: LabelScore[]
  example_entities?: Entity[]
}

export interface LabelScore {
  label: string
  score: number
}

export interface Entity {
  entity: string
  word: string
  start: number
  end: number
  score: number
}

export interface TypeResult {
  type: string
  model: string
  scores?: LabelScore[]
  entities?: Entity[]
}

export interface TextResponse {
  language: string
  text_length: number
  chunks: number
  results: TypeResult[]
}

export interface TypeSummary {
  type: string
  model: string
  labels?: { label: string; share: number; count: number }[]
  top_entities?: { word: string; entity: string; count: number }[]
}

export interface FileResponse {
  file_name: string
  language: string
  texts_count: number
  total_length: number
  extracted_text: string
  summary: TypeSummary[]
  rows: { index: number; text: string; results: TypeResult[] }[]
}

export interface JobStatus {
  id: string
  file_name: string
  status: 'running' | 'paused' | 'done' | 'error' | 'cancelled'
  done: number
  total: number
  eta_seconds?: number
  error?: string
  result?: FileResponse
}

// detail у FastAPI бывает строкой или списком
export async function apiError(response: Response): Promise<string> {
  try {
    const body = await response.json()
    if (typeof body.detail === 'string') return body.detail
    if (Array.isArray(body.detail)) return body.detail.map((d: { msg: string }) => d.msg).join('; ')
  } catch {
    // не json
  }
  return `Ошибка сервера (${response.status})`
}

export const TYPE_TITLES: Record<string, string> = {
  sentiment: 'Тональность',
  ner: 'Имена и названия',
  emotion: 'Эмоции',
}

export const LABEL_NAMES: Record<string, string> = {
  positive: 'Положительная',
  neutral: 'Нейтральная',
  negative: 'Отрицательная',
  joy: 'Радость',
  sadness: 'Грусть',
  surprise: 'Удивление',
  fear: 'Страх',
  anger: 'Злость',
  disgust: 'Отвращение',
  no_emotion: 'Без эмоций',
}

// у разных моделей метки пишутся по-разному, Positive и positive
export function labelName(label: string, type: string) {
  const key = label.toLowerCase()
  if (type === 'emotion' && key === 'neutral') return 'Нейтрально'
  return LABEL_NAMES[key] ?? label
}

export const ENTITY_NAMES: Record<string, string> = {
  PER: 'Человек',
  LOC: 'Место',
  ORG: 'Организация',
  MISC: 'Другое',
}

// один анализ в истории слева
export interface Analysis {
  id: number
  title: string
  time: string
  mode: 'text' | 'file'
  types: string[]
  text: string
  fileName: string
  status: 'running' | 'done' | 'error' | 'cancelled'
  job?: JobStatus
  textResult?: TextResponse
  fileResult?: FileResponse
  error?: string
}
