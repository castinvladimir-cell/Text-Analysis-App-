// собирает python для установщика: копия установленного python + пакеты из .venv проекта
import fs from 'fs'
import path from 'path'

const root = path.resolve(import.meta.dirname, '..', '..')
const venv = process.env.TA_VENV ?? path.join(root, '.venv')
const out = path.join(import.meta.dirname, '..', 'build', 'python')

if (process.platform !== 'win32' && !process.env.TA_VENV) {
  console.log('prepare-python: только для сборки под Windows, пропускаю')
  process.exit(0)
}

const cfgPath = path.join(venv, 'pyvenv.cfg')
if (!fs.existsSync(cfgPath)) {
  console.error(`Нет ${cfgPath}. Создайте .venv в корне проекта и поставьте зависимости.`)
  process.exit(1)
}
const home = fs.readFileSync(cfgPath, 'utf-8').match(/^home\s*=\s*(.+)$/m)?.[1].trim() // папка установленного python
if (!home || !fs.existsSync(path.join(home, 'python.exe'))) {
  console.error(`Не найден python.exe в ${home}`)
  process.exit(1)
}

const SKIP_BASE = ['Doc', 'Scripts', 'include', 'libs', 'Tools', path.join('Lib', 'site-packages'), path.join('Lib', 'test')]
const skip = (from, list) => (src) => !list.some((s) => src === path.join(from, s))

console.log(`python: ${home}`)
console.log(`пакеты: ${venv}`)
fs.rmSync(out, { recursive: true, force: true })
fs.cpSync(home, out, { recursive: true, filter: skip(home, SKIP_BASE) })
fs.cpSync(path.join(venv, 'Lib', 'site-packages'), path.join(out, 'Lib', 'site-packages'), { recursive: true })

// torch нужен Visual C++ runtime, кладём dll рядом с python.exe, чтобы не ставить его отдельно
const system32 = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')
for (const dll of ['msvcp140.dll', 'msvcp140_1.dll', 'msvcp140_2.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'concrt140.dll', 'vcomp140.dll']) {
  const src = path.join(system32, dll)
  if (fs.existsSync(src) && !fs.existsSync(path.join(out, dll))) fs.copyFileSync(src, path.join(out, dll))
}

console.log(`готово: ${out}`)
