import { lazy, Suspense, useState } from 'react'
import PageArt from './PageArt'
import { ArrowDownLeft, ArrowUpRight, BarChart3, HandCoins } from 'lucide-react'
import BillsPanel from './BillsPanel'
import { Receivables } from './SummaryPage'

const SummaryPage = lazy(() => import('./SummaryPage'))

export type PayTab = 'gider' | 'gelir' | 'alacak' | 'rapor'

/** Para: Giderler (Ödemelerim) · Gelirler · Alacaklar (öğrenci tahsilatları) · Rapor (gelir–gider, maliyet) */
export default function PaymentsPage({ initial, openStudent }: { initial?: PayTab; openStudent: (id: string) => void }) {
  const [tab, setTab] = useState<PayTab>(initial ?? 'gider')
  const T: [PayTab, string, typeof ArrowUpRight][] = [['gider', 'Giderler', ArrowUpRight], ['gelir', 'Gelirler', ArrowDownLeft], ['alacak', 'Alacaklar', HandCoins], ['rapor', 'Rapor', BarChart3]]
  return (
    <div className="page">
      <div className="page-head art-head"><PageArt /><h2>Para</h2></div>
      <div className="seg tabs-seg scroll-seg">
        {T.map(([k, l, I]) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}><I size={15} /> {l}</button>)}
      </div>
      {tab === 'gider' && <BillsPanel key="gider" kind="gider" />}
      {tab === 'gelir' && <BillsPanel key="gelir" kind="gelir" />}
      {tab === 'alacak' && <Receivables openStudent={openStudent} />}
      {tab === 'rapor' && <Suspense fallback={<div className="page-loading" aria-busy="true" />}><SummaryPage mode="para" /></Suspense>}
    </div>
  )
}
