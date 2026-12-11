'use client'

import { useEffect, useState } from 'react'
import {
  Activity,
  BarChart3,
  Coins,
  CreditCard,
  Download,
  Filter,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  Trophy,
  TrendingUp,
  Users,
} from 'lucide-react'
import { BarChart, BarList, DeltaBadge, Funnel, LineChart, Sparkline } from './admin-charts'
import {
  PROVIDER_LABELS,
  SWAP_STATUS_LABELS,
  adminGet,
  downloadCsv,
  formatCompact,
  formatUzs,
  pctChange,
} from './admin-utils'

type Analytics = {
  rangeDays: number
  series: Array<{
    date: string
    users: number
    offers: number
    swaps: number
    completedSwaps: number
    revenueUzs: number
    reports: number
    messages: number
    logins: number
  }>
  totals: {
    users: number
    offers: number
    swaps: number
    completedSwaps: number
    revenueUzs: number
    reports: number
    messages: number
  }
  previous: { users: number; offers: number; swaps: number; revenueUzs: number }
  active: { dau: number; wau: number; mau: number; tracked: number }
  funnel: Array<{ label: string; value: number }>
  breakdowns: Record<
    'categories' | 'locations' | 'authProviders' | 'swapStatus' | 'reportReasons' | 'swapFormats',
    Array<{ label: string; value: number }>
  >
  finance: {
    totalRevenueUzs: number
    paidTransactions: number
    avgCheckUzs: number
    payingUsers: number
    arpuUzs: number
    coinsInCirculation: number
    byProvider: Array<{ label: string; value: number }>
    byPack: Array<{ label: string; value: number }>
    promoUsage: Array<{ label: string; value: number; max: number; active: boolean }>
  }
  topTeachers: Array<{ id: number; name: string; username: string; offers: number; completed: number }>
}

const RANGES = [7, 30, 90] as const
const FORMAT_LABELS: Record<string, string> = { online: 'Onlayn', offline: 'Oflayn', hybrid: 'Gibrid' }

export function AnalyticsTab({ onOpenUser }: { onOpenUser: (userId: number) => void }) {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30)
  const [data, setData] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [cumulative, setCumulative] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    adminGet<{ analytics: Analytics }>({ view: 'analytics', days })
      .then((res) => alive && setData(res.analytics))
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [days, reloadKey])

  if (!data) {
    return (
      <div className="admin-loading-box surface-card">
        {error ? <span>{error}</span> : <Loader2 className="spin-icon" size={24} />}
      </div>
    )
  }

  const labels = data.series.map((d) => d.date.slice(5).split('-').reverse().join('.'))
  const col = (k: keyof Analytics['series'][number]) => data.series.map((d) => Number(d[k]) || 0)
  const growth = (k: keyof Analytics['series'][number]) => {
    const values = col(k)
    if (!cumulative) return values
    let acc = 0
    return values.map((v) => (acc += v))
  }

  const kpis = [
    {
      label: 'Yangi a’zolar',
      value: data.totals.users.toLocaleString('ru-RU'),
      delta: pctChange(data.totals.users, data.previous.users),
      spark: col('users'),
      icon: Users,
      color: '#A78BFA',
    },
    {
      label: 'Yangi takliflar',
      value: data.totals.offers.toLocaleString('ru-RU'),
      delta: pctChange(data.totals.offers, data.previous.offers),
      spark: col('offers'),
      icon: Layers,
      color: '#34D399',
    },
    {
      label: 'Almashuv so‘rovlari',
      value: data.totals.swaps.toLocaleString('ru-RU'),
      delta: pctChange(data.totals.swaps, data.previous.swaps),
      spark: col('swaps'),
      icon: Activity,
      color: '#FBBF24',
    },
    {
      label: 'Daromad',
      value: formatCompact(data.totals.revenueUzs) + ' so‘m',
      delta: pctChange(data.totals.revenueUzs, data.previous.revenueUzs),
      spark: col('revenueUzs'),
      icon: CreditCard,
      color: '#F472B6',
    },
  ]

  function exportSeries() {
    if (!data) return
    downloadCsv(
      `swaply-analitika-${data.rangeDays}k`,
      ['Sana', 'Yangi a’zolar', 'Takliflar', 'Almashuvlar', 'Yakunlangan', 'Daromad (UZS)', 'Shikoyatlar', 'Xabarlar', 'Kirishlar'],
      data.series.map((d) => [d.date, d.users, d.offers, d.swaps, d.completedSwaps, d.revenueUzs, d.reports, d.messages, d.logins])
    )
  }

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="adm-segmented" role="tablist">
          {RANGES.map((r) => (
            <button
              aria-selected={days === r}
              className={days === r ? 'active' : ''}
              key={r}
              onClick={() => setDays(r)}
              role="tab"
              type="button"
            >
              {r} kun
            </button>
          ))}
        </div>
        <div className="adm-toolbar-right">
          {loading && <Loader2 className="spin-icon" size={15} />}
          <button className="admin-action-pill" onClick={() => setReloadKey((k) => k + 1)} type="button">
            <RefreshCw size={14} /> <span>Yangilash</span>
          </button>
          <button className="admin-action-pill" onClick={exportSeries} type="button">
            <Download size={14} /> <span>CSV</span>
          </button>
        </div>
      </div>

      <div className="adm-kpi-row">
        {kpis.map((k) => {
          const Icon = k.icon
          return (
            <div className="adm-kpi surface-card" key={k.label}>
              <div className="adm-kpi-top">
                <span className="adm-kpi-icon" style={{ color: k.color }}>
                  <Icon size={15} />
                </span>
                <span>{k.label}</span>
                <DeltaBadge value={k.delta} />
              </div>
              <strong className="adm-kpi-value tabular-nums">{k.value}</strong>
              <Sparkline color={k.color} values={k.spark} />
              <small className="adm-kpi-foot">oxirgi {data.rangeDays} kun · oldingi davrga nisbatan</small>
            </div>
          )
        })}
      </div>

      <div className="adm-grid-2-1">
        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <TrendingUp size={16} /> O‘sish dinamikasi
            </h3>
            <div className="adm-segmented is-small">
              <button className={cumulative ? 'active' : ''} onClick={() => setCumulative(true)} type="button">
                Jamlanma
              </button>
              <button className={!cumulative ? 'active' : ''} onClick={() => setCumulative(false)} type="button">
                Kunlik
              </button>
            </div>
          </div>
          <LineChart
            labels={labels}
            series={[
              { key: 'users', label: 'A’zolar', color: '#A78BFA', values: growth('users') },
              { key: 'offers', label: 'Takliflar', color: '#34D399', values: growth('offers') },
              { key: 'swaps', label: 'Almashuvlar', color: '#FBBF24', values: growth('swaps') },
              { key: 'completedSwaps', label: 'Yakunlangan', color: '#60A5FA', values: growth('completedSwaps') },
            ]}
          />
        </section>

        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <Users size={16} /> Faol foydalanuvchilar
            </h3>
          </div>
          <div className="adm-active-grid">
            <div>
              <span>DAU</span>
              <strong className="tabular-nums">{data.active.dau}</strong>
              <small>24 soatda</small>
            </div>
            <div>
              <span>WAU</span>
              <strong className="tabular-nums">{data.active.wau}</strong>
              <small>7 kunda</small>
            </div>
            <div>
              <span>MAU</span>
              <strong className="tabular-nums">{data.active.mau}</strong>
              <small>30 kunda</small>
            </div>
            <div>
              <span>Stickiness</span>
              <strong className="tabular-nums">
                {data.active.mau ? Math.round((data.active.dau / data.active.mau) * 100) : 0}%
              </strong>
              <small>DAU / MAU</small>
            </div>
          </div>
          <p className="adm-hint">
            Faollik oxirgi kirish vaqti bo‘yicha hisoblanadi ({data.active.tracked} ta a’zoda qayd etilgan). Kirish
            vaqti endi har safar tizimga kirganda yoziladi.
          </p>
          <h4 className="adm-subhead">Kirish usullari</h4>
          <BarList
            items={data.breakdowns.authProviders.map((p) => ({ ...p, label: PROVIDER_LABELS[p.label] || p.label }))}
          />
        </section>
      </div>

      <div className="adm-grid-2">
        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <Filter size={16} /> Konversiya voronkasi
            </h3>
          </div>
          <Funnel steps={data.funnel} />
        </section>

        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <CreditCard size={16} /> Kunlik daromad
            </h3>
            <span className="adm-muted tabular-nums">{formatUzs(data.totals.revenueUzs)}</span>
          </div>
          <BarChart formatValue={formatUzs} labels={labels} values={col('revenueUzs')} color="#F472B6" />
          <div className="adm-mini-stats">
            <div>
              <span>O‘rtacha chek</span>
              <strong>{formatUzs(data.finance.avgCheckUzs)}</strong>
            </div>
            <div>
              <span>To‘lovchi a’zolar</span>
              <strong>{data.finance.payingUsers}</strong>
            </div>
            <div>
              <span>ARPU</span>
              <strong>{formatUzs(data.finance.arpuUzs)}</strong>
            </div>
            <div>
              <span>Aylanmadagi tanga</span>
              <strong>
                <Coins size={12} /> {data.finance.coinsInCirculation}
              </strong>
            </div>
          </div>
        </section>
      </div>

      <div className="adm-grid-3">
        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <CreditCard size={16} /> To‘lov tizimlari
            </h3>
          </div>
          <BarList
            color="rgb(244 114 182 / 28%)"
            formatValue={formatUzs}
            items={data.finance.byProvider.map((p) => ({ ...p, label: PROVIDER_LABELS[p.label] || p.label }))}
          />
          <h4 className="adm-subhead">Paketlar bo‘yicha</h4>
          <BarList color="rgb(244 114 182 / 28%)" formatValue={formatUzs} items={data.finance.byPack} />
        </section>

        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <Layers size={16} /> Yo‘nalishlar
            </h3>
          </div>
          <BarList items={data.breakdowns.categories} />
          <h4 className="adm-subhead">
            <MapPin size={13} /> Shaharlar
          </h4>
          <BarList color="rgb(52 211 153 / 22%)" items={data.breakdowns.locations} />
        </section>

        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <BarChart3 size={16} /> Almashuv holatlari
            </h3>
          </div>
          <BarList
            color="rgb(251 191 36 / 22%)"
            items={data.breakdowns.swapStatus.map((s) => ({ ...s, label: SWAP_STATUS_LABELS[s.label] || s.label }))}
          />
          <h4 className="adm-subhead">Format</h4>
          <BarList
            color="rgb(251 191 36 / 22%)"
            items={data.breakdowns.swapFormats.map((s) => ({ ...s, label: FORMAT_LABELS[s.label] || s.label }))}
          />
        </section>
      </div>

      <div className="adm-grid-2">
        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <Trophy size={16} /> Eng faol a’zolar
            </h3>
          </div>
          {data.topTeachers.length === 0 ? (
            <p className="adm-empty">Hali faollik yo‘q</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>A’zo</th>
                    <th>Takliflar</th>
                    <th>Yakunlangan almashuv</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topTeachers.map((t, i) => (
                    <tr className="adm-clickable-row" key={t.id} onClick={() => onOpenUser(t.id)}>
                      <td className="tabular-nums">{i + 1}</td>
                      <td>
                        <strong>{t.name}</strong> <span className="adm-muted">@{t.username}</span>
                      </td>
                      <td className="tabular-nums">{t.offers}</td>
                      <td className="tabular-nums">{t.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <Coins size={16} /> Promo-kodlar samaradorligi
            </h3>
          </div>
          {data.finance.promoUsage.length === 0 ? (
            <p className="adm-empty">Promo-kodlar yo‘q</p>
          ) : (
            <ul className="adm-promo-list">
              {data.finance.promoUsage.map((p) => (
                <li key={p.label}>
                  <div>
                    <code>{p.label}</code>
                    {!p.active && <span className="adm-tag">o‘chiq</span>}
                  </div>
                  <div className="adm-funnel-track">
                    <div className="adm-funnel-fill" style={{ width: `${Math.min(100, (p.value / Math.max(1, p.max)) * 100)}%` }} />
                  </div>
                  <span className="tabular-nums">
                    {p.value} / {p.max}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <h4 className="adm-subhead">Shikoyat sabablari</h4>
          <BarList color="rgb(248 113 113 / 22%)" items={data.breakdowns.reportReasons} emptyText="Shikoyatlar yo‘q" />
        </section>
      </div>
    </div>
  )
}
