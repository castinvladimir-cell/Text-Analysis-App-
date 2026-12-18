import type { JobStatus } from './api'

export function symbols(n: number) {
  const last = n % 10
  const lastTwo = n % 100
  if (last === 1 && lastTwo !== 11) return `${n} символ`
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${n} символа`
  return `${n} символов`
}

export function percentDone(job: JobStatus) {
  return job.total ? Math.floor((job.done / job.total) * 100) : 0
}

export function isSupportedFile(file: File) {
  return /\.(docx|txt|csv|xlsx)$/i.test(file.name)
}
