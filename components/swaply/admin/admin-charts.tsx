'use client'

import { useId, useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'

export type ChartSeries = {
  key: string
  label: string
  color: string
  values: number[]
}

export function DeltaBadge({ value, invert = false }: { value: number | null; invert?: boolean }) {
  if (value === null) return <span className="adm-delta is-flat">—</span>
  const good = invert ? value < 0 : value > 0
  const cls = value === 0 ? 'is-flat' : good ? 'is-up' : 'is-down'
  const Icon = value === 0 ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={`adm-delta ${cls}`} title="Oldingi davrga nisbatan">
      <Icon size={12} />
      {Math.abs(value)}%
    </span>
  )
}

/** Ko'p seriyali chiziqli grafik (SVG), hover bilan qiymatlarni ko'rsatadi. */
export function LineChart({
  labels,
  series,
  height = 220,
  formatValue = (v: number) => v.toLocaleString('ru-RU'),
}: {
  labels: string[]
  series: ChartSeries[]
  height?: number
  formatValue?: (v: number) => string
}) {
  const gradId = useId().replace(/:/g, '')
  const [hover, setHover] = useState<number | null>(null)
  const width = 640
  const padX = 36
  const padTop = 14
  const padBottom = 26
  const innerW = width - padX - 10
  const innerH = height - padTop - padBottom
  const n = labels.length

  const maxVal = useMemo(() => {
    const m = Math.max(1, ...series.flatMap((s) => s.values))
    const pow = Math.pow(10, Math.floor(Math.log10(m)))
    return Math.ceil(m / pow) * pow
  }, [series])

  const x = (i: number) => padX + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW)
  const y = (v: number) => padTop + innerH - (v / maxVal) * innerH

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t))
  const labelEvery = Math.max(1, Math.ceil(n / 8))

  return (
    <div className="adm-chart" onMouseLeave={() => setHover(null)}>
      <svg
        aria-label="Grafik"
        className="adm-chart-svg"
        preserveAspectRatio="none"
        role="img"
        viewBox={`0 0 ${width} ${height}`}
      >
        <defs>
          {series.map((s) => (
            <linearGradient id={`${gradId}-${s.key}`} key={s.key} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line className="adm-chart-grid" x1={padX} x2={width - 10} y1={y(t)} y2={y(t)} />
            <text className="adm-chart-axis" textAnchor="end" x={padX - 6} y={y(t) + 3}>
              {t >= 10000 ? `${Math.round(t / 1000)}k` : t}
            </text>
          </g>
        ))}
        {labels.map((l, i) =>
          (n - 1 - i) % labelEvery === 0 ? (
            <text className="adm-chart-axis" key={l + i} textAnchor="middle" x={x(i)} y={height - 8}>
              {l}
            </text>
          ) : null
        )}
        {series.map((s, si) => {
          const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')
          return (
            <g key={s.key}>
              {si === 0 && n > 1 && (
                <polygon
                  fill={`url(#${gradId}-${s.key})`}
                  points={`${x(0)},${y(0)} ${pts} ${x(n - 1)},${y(0)}`}
                />
              )}
              <polyline
                fill="none"
                points={pts}
                stroke={s.color}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.2}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )
        })}
        {hover !== null && (
          <line className="adm-chart-cursor" x1={x(hover)} x2={x(hover)} y1={padTop} y2={padTop + innerH} />
        )}
        {hover !== null &&
          series.map((s) => (
            <circle cx={x(hover)} cy={y(s.values[hover] || 0)} fill={s.color} key={s.key} r={4} stroke="#162C1F" strokeWidth={2} />
          ))}
        {labels.map((l, i) => (
          <rect
            fill="transparent"
            height={innerH + padTop}
            key={`hit-${l}-${i}`}
            onMouseEnter={() => setHover(i)}
            width={Math.max(4, innerW / Math.max(1, n - 1))}
            x={x(i) - innerW / Math.max(1, n - 1) / 2}
            y={0}
          />
        ))}
      </svg>
      {hover !== null && (
        <div
          className="adm-chart-tooltip"
          style={{ left: `${(x(hover) / width) * 100}%`, transform: hover > n / 2 ? 'translateX(-105%)' : 'translateX(5%)' }}
        >
          <strong>{labels[hover]}</strong>
          {series.map((s) => (
            <span key={s.key}>
              <i style={{ background: s.color }} />
              {s.label}: <b>{formatValue(s.values[hover] || 0)}</b>
            </span>
          ))}
        </div>
      )}
      <div className="adm-chart-legend">
        {series.map((s) => (
          <span key={s.key}>
            <i style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Ustunli grafik — kunlik daromad kabi bitta seriya uchun. */
export function BarChart({
  labels,
  values,
  color = '#8B5CF6',
  height = 200,
  formatValue = (v: number) => v.toLocaleString('ru-RU'),
}: {
  labels: string[]
  values: number[]
  color?: string
  height?: number
  formatValue?: (v: number) => string
}) {
  const max = Math.max(1, ...values)
  const labelEvery = Math.max(1, Math.ceil(labels.length / 8))
  return (
    <div className="adm-bars" style={{ height }}>
      {values.map((v, i) => (
        <div className="adm-bar-col" key={labels[i] + i} title={`${labels[i]}: ${formatValue(v)}`}>
          <div className="adm-bar-track">
            <div
              className="adm-bar-fill"
              style={{ height: `${v > 0 ? Math.max(4, (v / max) * 100) : 0}%`, background: color }}
            />
          </div>
          <span className="adm-bar-label">{(labels.length - 1 - i) % labelEvery === 0 ? labels[i] : ''}</span>
        </div>
      ))}
    </div>
  )
}

/** Gorizontal ro'yxat-diagramma (kategoriya, shahar va h.k.). */
export function BarList({
  items,
  formatValue = (v: number) => v.toLocaleString('ru-RU'),
  emptyText = 'Ma’lumot yo‘q',
  color,
}: {
  items: Array<{ label: string; value: number }>
  formatValue?: (v: number) => string
  emptyText?: string
  color?: string
}) {
  if (items.length === 0) return <p className="adm-empty">{emptyText}</p>
  const max = Math.max(1, ...items.map((i) => i.value))
  const total = items.reduce((a, b) => a + b.value, 0) || 1
  return (
    <ul className="adm-barlist">
      {items.map((it) => (
        <li key={it.label}>
          <div className="adm-barlist-bar" style={{ width: `${(it.value / max) * 100}%`, ...(color ? { background: color } : {}) }} />
          <span className="adm-barlist-label">{it.label}</span>
          <span className="adm-barlist-value tabular-nums">
            {formatValue(it.value)} <small>{Math.round((it.value / total) * 100)}%</small>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Konversiya voronkasi. */
export function Funnel({ steps }: { steps: Array<{ label: string; value: number }> }) {
  const first = steps[0]?.value || 1
  return (
    <ol className="adm-funnel">
      {steps.map((s, i) => {
        const pct = Math.round((s.value / first) * 100)
        const prev = i > 0 ? steps[i - 1].value : null
        const rawStep = prev ? Math.round((s.value / prev) * 100) : null
        const stepPct = rawStep !== null && rawStep <= 100 ? rawStep : null
        return (
          <li key={s.label}>
            <div className="adm-funnel-head">
              <span>{s.label}</span>
              <strong className="tabular-nums">{s.value.toLocaleString('ru-RU')}</strong>
            </div>
            <div className="adm-funnel-track">
              <div className="adm-funnel-fill" style={{ width: `${Math.max(2, pct)}%` }} />
            </div>
            <small className="adm-funnel-meta">
              {pct}% umumiydan{stepPct !== null ? ` · ${stepPct}% oldingi bosqichdan` : ''}
            </small>
          </li>
        )
      })}
    </ol>
  )
}

/** Mini chiziqli grafik (KPI kartalari uchun). */
export function Sparkline({ values, color = '#8B5CF6' }: { values: number[]; color?: string }) {
  if (values.length < 2) return null
  const max = Math.max(1, ...values)
  const w = 100
  const h = 28
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - (v / max) * (h - 2) - 1}`).join(' ')
  return (
    <svg aria-hidden="true" className="adm-spark" preserveAspectRatio="none" viewBox={`0 0 ${w} ${h}`}>
      <polyline fill="none" points={pts} stroke={color} strokeWidth={1.8} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
