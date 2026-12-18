// иконки из макета, нарисованы вручную, чтобы не тянуть библиотеку

type Props = { size?: number }

function Svg({ size = 20, children }: Props & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      {children}
    </svg>
  )
}

export function SparkIcon(props: Props) {
  return (
    <Svg {...props}>
      <path fill="currentColor" d="M10 3.5 11.9 8.6 17 10.5 11.9 12.4 10 17.5 8.1 12.4 3 10.5 8.1 8.6Z" />
      <path fill="currentColor" d="M18 13.5 18.9 15.6 21 16.5 18.9 17.4 18 19.5 17.1 17.4 15 16.5 17.1 15.6Z" />
    </Svg>
  )
}

// кнопка запуска: большая звезда снизу слева и маленькая сверху справа
export function SendIcon(props: Props) {
  return (
    <Svg size={22} {...props}>
      <path fill="currentColor" d="M9.5 6 11.3 11.2 16.5 13 11.3 14.8 9.5 20 7.7 14.8 2.5 13 7.7 11.2Z" />
      <path fill="currentColor" d="M17.5 3 18.4 5.6 21 6.5 18.4 7.4 17.5 10 16.6 7.4 14 6.5 16.6 5.6Z" />
    </Svg>
  )
}

export function Spinner({ paused, ...props }: Props & { paused?: boolean }) {
  return (
    <Svg {...props}>
      <circle className={paused ? 'spinner paused' : 'spinner'} cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="36 60" />
    </Svg>
  )
}

export function DownloadIcon(props: Props) {
  return (
    <Svg {...props}>
      <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14" />
    </Svg>
  )
}

export function TextIcon(props: Props) {
  return (
    <Svg {...props}>
      <path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" d="M5 6V4.5h14V6M12 4.5v15m-3 0h6" />
    </Svg>
  )
}

export function FileIcon(props: Props) {
  return (
    <Svg {...props}>
      <path fill="currentColor" d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 2v5h5l-5-5ZM8 13v2h8v-2H8Zm0 4v2h5v-2H8Z" />
    </Svg>
  )
}

export function UploadIcon(props: Props) {
  return (
    <Svg {...props}>
      <path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M6 2.8h7.5l5.5 5.5V20a1.2 1.2 0 0 1-1.2 1.2H6A1.2 1.2 0 0 1 4.8 20V4A1.2 1.2 0 0 1 6 2.8Z" />
      <path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" d="M12 17.5v-6m-2.5 2.5L12 11.5l2.5 2.5" />
    </Svg>
  )
}

export function InfoIcon(props: Props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" d="M12 11v6M12 7.5v.1" />
    </Svg>
  )
}

export function ChevronIcon({ up, size = 14 }: Props & { up?: boolean }) {
  return (
    <svg viewBox="0 0 12 12" width={size} height={size} aria-hidden="true" style={{ transform: up ? 'rotate(180deg)' : undefined }}>
      <path fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" d="M2.5 4.5 6 8l3.5-3.5" />
    </svg>
  )
}

export function PersonIcon(props: Props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8" r="4" fill="currentColor" />
      <path fill="currentColor" d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5Z" />
    </Svg>
  )
}

export function PlaceIcon(props: Props) {
  return (
    <Svg {...props}>
      <path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
    </Svg>
  )
}

export function OrgIcon(props: Props) {
  return (
    <Svg {...props}>
      <path fill="currentColor" d="M12 2 2.5 7v2h19V7ZM4.5 10.5h3v7h-3Zm6 0h3v7h-3Zm6 0h3v7h-3ZM2.5 19h19v2.5h-19Z" />
    </Svg>
  )
}

export function TagIcon(props: Props) {
  return (
    <Svg {...props}>
      <path fill="currentColor" d="M3 4v7l9.5 9.5 7.5-7.5L10.5 3.5H3.5Zm4 4.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
    </Svg>
  )
}

// смайлик для тональности: улыбка, ровный рот или грусть
export function Face({ mood, size = 18 }: Props & { mood: 'positive' | 'neutral' | 'negative' }) {
  const mouth = {
    positive: 'M8.5 13.5q3.5 3 7 0',
    neutral: 'M8.5 14.5h7',
    negative: 'M8.5 15.5q3.5-3 7 0',
  }[mood]
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`face ${mood}`}>
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <circle cx="9" cy="10" r="1.2" fill="rgba(0,0,0,.55)" />
      <circle cx="15" cy="10" r="1.2" fill="rgba(0,0,0,.55)" />
      <path d={mouth} fill="none" stroke="rgba(0,0,0,.55)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
