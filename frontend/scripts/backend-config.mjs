// записывает путь к python из .venv, чтобы exe мог запустить бэкенд
import fs from 'fs'
import path from 'path'

const root = path.resolve(import.meta.dirname, '..', '..')
const venv = path.join(root, '.venv')
const python = process.platform === 'win32' ? path.join(venv, 'Scripts', 'python.exe') : path.join(venv, 'bin', 'python')

if (!fs.existsSync(python)) {
  console.warn(`Не найден ${python}. Создайте .venv в корне проекта и поставьте зависимости, иначе exe не запустит бэкенд.`)
}

fs.mkdirSync(path.join(import.meta.dirname, '..', 'dist-electron'), { recursive: true })
fs.writeFileSync(path.join(import.meta.dirname, '..', 'dist-electron', 'backend.json'), JSON.stringify({ python }, null, 2))
console.log(`backend.json: ${python}`)
