import { ShieldCheck } from 'lucide-react'
import { ConnectForm } from './SyncPanel'

/** Web / iPhone: hesapla giriş yapılmadan uygulama açılmaz (kişiye özel) */
export default function AccountGate() {
  return (
    <main className="account-gate">
      <div className="gate-card">
        <img src="./icon.svg" alt="" width={64} height={64} />
        <h1>Ders Asistanı</h1>
        <p className="muted"><ShieldCheck size={15} /> Kişiye özel uygulama. Devam etmek için hesabınızla giriş yapın.</p>
        <ConnectForm onDone={() => location.reload()} />
      </div>
    </main>
  )
}
