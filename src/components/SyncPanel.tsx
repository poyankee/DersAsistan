import { useEffect, useState, useSyncExternalStore } from 'react'
import { Check, Cloud, CloudOff, Copy, KeyRound, Laptop, LockKeyhole, RefreshCw, ShieldCheck, Smartphone, Tablet, UserPlus } from 'lucide-react'
import {
  DEFAULT_SERVER, accountInfo, changePassword, confirmTwoFactor, connect, createAccount, createInvite, disableTwoFactor, disconnect, isRecoveryKey, loadConfig, login,
  normalizeServer, passwordProblem, recoverAccount, removeDevice, renewRecoveryKey, serverHasData, serverStatus, startTwoFactor, SyncError, type AccountInfo, type SyncConfig,
} from '../lib/sync'
import { onSyncStatus, refreshSyncStatus, syncNow, syncStatus } from '../lib/syncManager'
import { emptyData, getData, setData, useData } from '../lib/store'
import Modal from './Modal'
import { openExternal } from '../lib/native'

const GUIDE = 'https://github.com/poyankee/DersAsistan/blob/HEAD/docs/ESITLEME-KURULUM.md'

const ago = (t?: number) => {
  if (!t) return ''
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 60) return 'az önce'
  if (s < 3600) return `${Math.round(s / 60)} dk önce`
  return new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

const guessDevice = () => (Math.min(window.screen.width, window.screen.height) >= 600 ? 'Tablet' : 'Telefon')
const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => undefined)

/** Ayarlar → Hesap: kullanıcı adı + parola ile giriş, uçtan uca şifreli eşitleme */
export default function SyncPanel() {
  const status = useSyncExternalStore(onSyncStatus, syncStatus)
  const [cfg, setCfg] = useState<SyncConfig | null>(null)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    loadConfig().then((c) => {
      setCfg(c)
      setLoaded(true)
    })
  }, [status.kind])
  if (!loaded) return null
  return (
    <section className="panel">
      <h3 className="row-title">{cfg ? <Cloud size={18} /> : <CloudOff size={18} />} Hesap ve eşitleme (telefon ↔ tablet)</h3>
      {cfg ? <Connected cfg={cfg} onOff={() => setCfg(null)} /> : <ConnectForm onDone={setCfg} />}
    </section>
  )
}

/** Kurtarma anahtarını bir kez gösterir; "yazdım" onayı olmadan kapanmaz */
function RecoveryKeyModal({ value, onDone }: { value: string; onDone: () => void }) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  return (
    <Modal title="Kurtarma anahtarınız" onClose={() => saved && onDone()}>
      <p>Parolanızı unutursanız verilerinize <b>yalnızca bu anahtarla</b> yeniden ulaşabilirsiniz. Kağıda yazın ya da güvendiğiniz bir yerde saklayın. Bir daha gösterilmez.</p>
      <div className="recovery-key" aria-label="Kurtarma anahtarı">{value}</div>
      <div className="row wrap" style={{ gap: 8 }}>
        <button className="btn small" onClick={() => { copy(value); setCopied(true) }}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Kopyalandı' : 'Kopyala'}</button>
      </div>
      <p className="muted small">Anahtarı ekran görüntüsü olarak saklamayın; telefon başkasının eline geçerse anahtar da geçer.</p>
      <label className="check-row"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> Anahtarı güvenli bir yere yazdım</label>
      <div className="modal-foot"><button className="btn primary" disabled={!saved} onClick={onDone}>Devam</button></div>
    </Modal>
  )
}

function Connected({ cfg, onOff }: { cfg: SyncConfig; onOff: () => void }) {
  const status = useSyncExternalStore(onSyncStatus, syncStatus)
  const [info, setInfo] = useState<AccountInfo | null>(null)
  const devices = info?.devices
  const [dialog, setDialog] = useState<'' | 'parola' | 'kurtarma' | 'davet' | 'iki-adim'>('')
  const reload = () => accountInfo(cfg).then(setInfo).catch(() => setInfo(null))
  useEffect(() => {
    reload()
  }, [cfg]) // eslint-disable-line react-hooks/exhaustive-deps
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30_000)
    return () => clearInterval(t)
  }, [])
  const text =
    status.kind === 'syncing' ? 'Eşitleniyor…'
    : status.kind === 'error' ? status.message
    : status.kind === 'idle' ? (status.last ? `Eşitlendi · ${ago(status.last)}${status.received ? ` · ${status.received} değişiklik alındı` : ''}` : 'Bağlı')
    : ''
  return (
    <>
      <p className="muted small" style={{ marginTop: 0 }}>
        <b>{cfg.user}</b> hesabıyla <b>{cfg.device}</b> olarak giriş yapıldı. Değişiklikler birkaç saniye içinde öteki cihaza geçer.
      </p>
      <p className="ok small row" style={{ gap: 6, marginTop: 0 }}><ShieldCheck size={15} /> Uçtan uca şifreli: veriler bu cihazda kilitlenir, sunucu içeriği göremez.</p>
      <div className={'sync-status' + (status.kind === 'error' ? ' err' : '')}>
        <RefreshCw size={15} className={status.kind === 'syncing' ? 'spin' : ''} /> {text}
      </div>
      {info && (
        <div className={'twofa-row' + (info.twoFactor ? ' on' : '')}>
          <Smartphone size={16} />
          <span className="grow"><b>İki adımlı doğrulama: {info.twoFactor ? 'Açık' : 'Kapalı'}</b><br /><small className="muted">{info.twoFactor ? 'Yeni bir cihazda giriş için parolanın yanında telefonunuzdaki 6 haneli kod da istenir.' : 'Parolanız bir yerde ele geçse bile hesabınıza girilemesin: girişte telefonunuzdaki 6 haneli kod da sorulur.'}</small></span>
          <button className={'btn small' + (info.twoFactor ? ' ghost' : ' primary')} onClick={() => setDialog('iki-adim')}>{info.twoFactor ? 'Kapat' : 'Aç (önerilir)'}</button>
        </div>
      )}
      <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
        <button className="btn small" disabled={status.kind === 'syncing'} onClick={() => syncNow()}><RefreshCw size={14} /> Şimdi eşitle</button>
        <button className="btn small ghost" onClick={() => setDialog('parola')}><LockKeyhole size={14} /> Parolayı değiştir</button>
        <button className="btn small ghost" onClick={() => setDialog('kurtarma')}><KeyRound size={14} /> Yeni kurtarma anahtarı</button>
        {cfg.admin && <button className="btn small ghost" onClick={() => setDialog('davet')}><UserPlus size={14} /> Davet kodu oluştur</button>}
        <button
          className="btn small ghost"
          onClick={async () => {
            if (!confirm('Bu cihazda hesaptan çıkılsın mı? Bu cihazdaki veriler silinmez; sunucudaki veriler de kalır.')) return
            await disconnect()
            refreshSyncStatus(false)
            onOff()
          }}
        >
          Çıkış yap
        </button>
      </div>
      {status.kind === 'error' && status.auth && <p className="warn-text small">Oturum kapatılmış (parola başka cihazda değiştirilmiş olabilir). Çıkış yapıp yeniden giriş yapın.</p>}
      {devices && devices.length > 0 && (
        <>
          <h4>Bağlı cihazlar</h4>
          <ul className="device-list">
            {devices.map((d, i) => {
              const Icon = /tablet/i.test(d.device) ? Tablet : /bilgisayar|pc|laptop/i.test(d.device) ? Laptop : Smartphone
              return (
                <li key={i}>
                  <Icon size={16} /> <b>{d.device}</b>{d.current && <span className="muted"> (bu cihaz)</span>}
                  <span className="grow" />
                  <small className="muted">son görülme {ago(d.lastSeen * 1000)}</small>
                  {!d.current && (
                    <button
                      className="btn small ghost"
                      onClick={async () => {
                        if (!confirm(`"${d.device}" cihazının oturumu kapatılsın mı? (Kaybolan ya da artık kullanmadığınız cihazlar için.) O cihaz yeniden parolayla giriş yapmadan eşitleyemez.`)) return
                        await removeDevice(cfg, d.id).catch((e) => alert((e as Error).message))
                        reload()
                      }}
                    >
                      Kaldır
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="muted small">Telefonunuz kaybolursa ya da çalınırsa: başka bir cihazdan buradan kaldırın ve parolanızı değiştirin.</p>
        </>
      )}
      {dialog === 'parola' && <PasswordDialog cfg={cfg} onClose={() => { setDialog(''); reload() }} />}
      {dialog === 'kurtarma' && <RenewRecoveryDialog cfg={cfg} onClose={() => setDialog('')} />}
      {dialog === 'davet' && <InviteDialog cfg={cfg} onClose={() => setDialog('')} />}
      {dialog === 'iki-adim' && info && <TwoFactorDialog cfg={cfg} enabled={info.twoFactor} onClose={() => { setDialog(''); reload() }} />}
    </>
  )
}

const isApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent)

/** İki adımlı doğrulamayı aç / kapat */
function TwoFactorDialog({ cfg, enabled, onClose }: { cfg: SyncConfig; enabled: boolean; onClose: () => void }) {
  const [cur, setCur] = useState('')
  const [kod, setKod] = useState('')
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const codeInput = (
    <label className="field"><span>6 haneli doğrulama kodu</span>
      <input value={kod} onChange={(e) => setKod(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="code-input" />
    </label>
  )
  if (done) {
    return (
      <Modal title="İki adımlı doğrulama" onClose={onClose}>
        <p className="ok">{enabled ? 'İki adımlı doğrulama kapatıldı.' : 'İki adımlı doğrulama açıldı. Yeni bir cihazda girişte kod da istenecek.'}</p>
        {!enabled && <p className="muted small">Telefonunuz kaybolursa kurtarma anahtarınızla giriş yapabilirsiniz (doğrulama o zaman kapanır, yeniden açarsınız).</p>}
        <div className="modal-foot"><button className="btn primary" onClick={onClose}>Tamam</button></div>
      </Modal>
    )
  }
  if (enabled) {
    return (
      <Modal title="İki adımlı doğrulamayı kapat" onClose={onClose}>
        <p className="warn-text small">Kapatırsanız hesabınızı yalnızca parola korur.</p>
        <label className="field"><span>Mevcut parola</span><input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></label>
        {codeInput}
        {error && <div className="error small">{error}</div>}
        <div className="modal-foot"><button className="btn danger" disabled={busy || !cur || kod.length !== 6} onClick={() => run(async () => { await disableTwoFactor(cfg, cur, kod); setDone(true) })}>Kapat</button></div>
      </Modal>
    )
  }
  return (
    <Modal title="İki adımlı doğrulamayı aç" onClose={onClose}>
      {!setup ? (
        <>
          <p className="muted small">Girişte parolanın yanında, telefonunuzdaki doğrulama uygulamasının ürettiği ve 30 saniyede bir değişen 6 haneli kod da istenir. {isApple ? 'iPhone\'da ayrı bir uygulama gerekmez: Şifreler uygulaması kodları üretir.' : 'Google Authenticator ya da benzeri bir uygulama kullanabilirsiniz.'}</p>
          <label className="field"><span>Mevcut parola</span><input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></label>
          {error && <div className="error small">{error}</div>}
          <div className="modal-foot"><button className="btn primary" disabled={busy || !cur} onClick={() => run(async () => setSetup(await startTwoFactor(cfg, cur)))}>{busy ? 'Hazırlanıyor…' : 'Devam'}</button></div>
        </>
      ) : (
        <>
          <ol className="steps small">
            <li>
              {isApple ? 'Aşağıdaki düğmeye dokunun; Şifreler uygulaması açılır ve "Ders Asistanı" için doğrulama kodu ekler.' : 'Doğrulama uygulamasında "Kurulum anahtarı gir" deyin ve aşağıdaki anahtarı yazın (ya da düğmeye dokunun).'}
              <div style={{ margin: '8px 0' }}><a className="btn small primary" href={setup.uri}>Doğrulama uygulamasına ekle</a></div>
              <small className="muted">Kurulum anahtarı (elle eklemek için):</small>
              <div className="recovery-key small-key">{setup.secret.match(/.{1,4}/g)!.join(' ')}</div>
              <button className="btn small" onClick={() => copy(setup.secret)}><Copy size={14} /> Kopyala</button>
            </li>
            <li>Uygulamanın gösterdiği 6 haneli kodu girin:</li>
          </ol>
          {codeInput}
          {error && <div className="error small">{error}</div>}
          <div className="modal-foot"><button className="btn primary" disabled={busy || kod.length !== 6} onClick={() => run(async () => { await confirmTwoFactor(cfg, kod); setDone(true) })}>Etkinleştir</button></div>
        </>
      )}
    </Modal>
  )
}

function PasswordDialog({ cfg, onClose }: { cfg: SyncConfig; onClose: () => void }) {
  const [cur, setCur] = useState('')
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<number | null>(null)
  const submit = async () => {
    const prob = passwordProblem(p1, cfg.user)
    if (prob) return setError(prob)
    if (p1 !== p2) return setError('Yeni parolalar aynı değil.')
    setBusy(true)
    setError('')
    try {
      setDone(await changePassword(cfg, cur, p1))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title="Parolayı değiştir" onClose={onClose}>
      {done !== null ? (
        <>
          <p className="ok">Parola değiştirildi.{done > 0 && ` Diğer ${done} cihazın oturumu kapatıldı; onlarda yeni parolayla giriş yapın.`}</p>
          <div className="modal-foot"><button className="btn primary" onClick={onClose}>Tamam</button></div>
        </>
      ) : (
        <>
          <p className="muted small">Verileriniz yeniden şifrelenmez; yalnızca kilidin parolası değişir. Kurtarma anahtarınız geçerli kalır.</p>
          <label className="field"><span>Mevcut parola</span><input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></label>
          <label className="field"><span>Yeni parola</span><input type="password" value={p1} onChange={(e) => setP1(e.target.value)} autoComplete="new-password" /></label>
          <label className="field"><span>Yeni parola (tekrar)</span><input type="password" value={p2} onChange={(e) => setP2(e.target.value)} autoComplete="new-password" /></label>
          {error && <div className="error small">{error}</div>}
          <div className="modal-foot"><button className="btn primary" disabled={busy || !cur || !p1} onClick={submit}>{busy ? 'Değiştiriliyor…' : 'Değiştir'}</button></div>
        </>
      )}
    </Modal>
  )
}

function RenewRecoveryDialog({ cfg, onClose }: { cfg: SyncConfig; onClose: () => void }) {
  const [cur, setCur] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [key, setKey] = useState('')
  if (key) return <RecoveryKeyModal value={key} onDone={onClose} />
  return (
    <Modal title="Yeni kurtarma anahtarı" onClose={onClose}>
      <p className="muted small">Eski anahtarınızı kaybettiyseniz ya da başkası gördüyse yenisini oluşturun. Eski anahtar hemen geçersiz olur.</p>
      <label className="field"><span>Mevcut parola</span><input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></label>
      {error && <div className="error small">{error}</div>}
      <div className="modal-foot">
        <button
          className="btn primary"
          disabled={busy || !cur}
          onClick={async () => {
            setBusy(true)
            setError('')
            try {
              setKey(await renewRecoveryKey(cfg, cur))
            } catch (e) {
              setError((e as Error).message)
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? 'Oluşturuluyor…' : 'Oluştur'}
        </button>
      </div>
    </Modal>
  )
}

function InviteDialog({ cfg, onClose }: { cfg: SyncConfig; onClose: () => void }) {
  const [inv, setInv] = useState<{ code: string; expires: number } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    createInvite(cfg).then(setInv).catch((e) => setError((e as Error).message))
  }, [cfg])
  return (
    <Modal title="Davet kodu" onClose={onClose}>
      {error ? <div className="error small">{error}</div> : !inv ? <p className="muted">Oluşturuluyor…</p> : (
        <>
          <p>Bu sunucuda hesap açmasını istediğiniz kişiye verin. Kod <b>tek kullanımlıktır</b> ve {new Date(inv.expires * 1000).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} tarihine kadar geçerlidir.</p>
          <div className="recovery-key">{inv.code}</div>
          <button className="btn small" onClick={() => copy(inv.code)}><Copy size={14} /> Kopyala</button>
          <p className="muted small">Her hesabın verisi kendi parolasıyla şifrelenir: siz başkasının verisini, başkası sizinkini göremez.</p>
        </>
      )}
      <div className="modal-foot"><button className="btn primary" onClick={onClose}>Tamam</button></div>
    </Modal>
  )
}

type Mode = 'giris' | 'kayit' | 'kurtar'

function ConnectForm({ onDone }: { onDone: (c: SyncConfig) => void }) {
  const data = useData()
  const [mode, setMode] = useState<Mode>('giris')
  const [server, setServer] = useState(DEFAULT_SERVER)
  const [customServer, setCustomServer] = useState(!DEFAULT_SERVER)
  const [user, setUser] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [rk, setRk] = useState('')
  const [device, setDevice] = useState(guessDevice)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [code, setCode] = useState('')
  const [warn, setWarn] = useState('')
  const [choose, setChoose] = useState<SyncConfig | null>(null)
  const [recovery, setRecovery] = useState<{ key: string; cfg: SyncConfig } | null>(null)
  const [needCode, setNeedCode] = useState(false)
  const [kod, setKod] = useState('')

  const localHasData = data.events.length + data.students.length + data.tasks.length > 0

  const finish = async (c: SyncConfig, m: 'push' | 'replace' | 'merge') => {
    await connect(c, m, getData, setData, emptyData)
    setChoose(null)
    refreshSyncStatus(true)
    onDone(c)
  }
  /** Giriş sonrası: sunucuda veri varsa bu cihazdakiyle ne yapılacağını sor */
  const afterLogin = async (c: SyncConfig) => {
    const remote = await serverHasData(c)
    if (!remote) await finish(c, 'push')
    else if (!localHasData) await finish(c, 'replace')
    else setChoose(c)
  }

  const submit = async () => {
    setError('')
    setWarn('')
    const u = user.trim()
    const dev = device.trim() || 'Cihaz'
    if (!server.trim()) return setError('Sunucu adresini girin.')
    if (mode !== 'giris') {
      const prob = passwordProblem(password, u)
      if (prob) return setError(prob)
      if (password !== password2) return setError('Parolalar aynı değil.')
    }
    if (mode === 'kayit' && code.replace(/[\s-]/g, '').length < 10) return setError('Davet ya da kurulum kodunu girin.')
    if (mode === 'kurtar' && !isRecoveryKey(rk)) return setError('Kurtarma anahtarı 24 karakterdir (ör. ABCD-EFGH-…).')
    setBusy(mode === 'kayit' ? 'Hesap oluşturuluyor…' : mode === 'kurtar' ? 'Parola yenileniyor…' : 'Giriş yapılıyor…')
    try {
      const info = await serverStatus(normalizeServer(server))
      if (info.https === false && !/^https?:\/\/(localhost|127\.|10\.|192\.168\.)/.test(normalizeServer(server))) setWarn('Sunucu şifresiz (HTTP) bağlantı bildiriyor. Hosting panelinden SSL\'i açın.')
      if (info.guncel === false) setWarn('Sunucudaki PHP sürümü eski. Hosting panelinden PHP 8.3 ya da daha yenisini seçin.')
      if (mode === 'kayit') {
        const r = await createAccount(server, u, password, dev, code)
        setRecovery({ key: r.recoveryKey, cfg: r.cfg })
      } else if (mode === 'kurtar') {
        await afterLogin(await recoverAccount(server, u, rk, password, dev))
      } else {
        await afterLogin(await login(server, u, password, dev, needCode ? kod : undefined))
      }
    } catch (e) {
      if (e instanceof SyncError && e.needsCode && mode === 'giris') {
        // Parola doğru; hesapta iki adımlı doğrulama açık
        if (needCode) setError((e as Error).message)
        setNeedCode(true)
        setKod('')
        return
      }
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const label = mode === 'kayit' ? 'Hesap oluştur' : mode === 'kurtar' ? 'Yeni parolayı kaydet ve giriş yap' : 'Giriş yap'
  return (
    <>
      <p className="muted small" style={{ marginTop: 0 }}>
        Hesabınızla giriş yapınca telefon ve tablet aynı verileri kullanır. Veriler bu cihazda parolanızla şifrelenir; sunucu ve hosting firması içeriği göremez.
      </p>
      <div className="seg small" role="tablist">
        <button role="tab" className={mode === 'giris' ? 'active' : ''} onClick={() => { setMode('giris'); setError('') }}>Giriş yap</button>
        <button role="tab" className={mode === 'kayit' ? 'active' : ''} onClick={() => { setMode('kayit'); setError('') }}>Hesap oluştur</button>
      </div>
      {customServer && (
        <label className="field"><span>Sunucu adresi</span>
          <input value={server} onChange={(e) => setServer(e.target.value)} placeholder="ör. api.alanadiniz.com" inputMode="url" autoCapitalize="none" autoCorrect="off" />
          <small className="muted"><button className="link-btn" onClick={() => openExternal(GUIDE)}>Sunucu kurulum kılavuzu</button></small>
        </label>
      )}
      <div className="row wrap">
        <label className="field grow"><span>Kullanıcı adı</span><input value={user} onChange={(e) => setUser(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="username" /></label>
        <label className="field grow"><span>Bu cihazın adı</span><input value={device} onChange={(e) => setDevice(e.target.value)} placeholder="Telefon / Tablet" /></label>
      </div>
      {mode === 'kurtar' && (
        <label className="field"><span>Kurtarma anahtarı</span>
          <input value={rk} onChange={(e) => setRk(e.target.value.toUpperCase())} placeholder="ABCD-EFGH-JKLM-NPQR-STUV-WXYZ" autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
        </label>
      )}
      <label className="field"><span>{mode === 'kurtar' ? 'Yeni parola' : 'Parola'}</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'giris' ? 'current-password' : 'new-password'} onKeyDown={(e) => e.key === 'Enter' && mode === 'giris' && submit()} /></label>
      {mode === 'giris' && needCode && (
        <label className="field"><span>Doğrulama kodu</span>
          <input value={kod} onChange={(e) => setKod(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="code-input" autoFocus onKeyDown={(e) => e.key === 'Enter' && kod.length === 6 && submit()} />
          <small className="muted">Telefonunuzdaki doğrulama uygulamasında (iPhone'da Şifreler) "Ders Asistanı" için gösterilen 6 haneli kod. Telefonu kaybettiyseniz "Parolamı unuttum"dan kurtarma anahtarıyla girin.</small>
        </label>
      )}
      {mode !== 'giris' && <label className="field"><span>{mode === 'kurtar' ? 'Yeni parola (tekrar)' : 'Parola (tekrar)'}</span><input type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} autoComplete="new-password" /></label>}
      {mode === 'kayit' && (
        <>
          <label className="field">
            <span>Davet / kurulum kodu</span>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ör. K7M2-QX9T-PA4H" autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
            <small className="muted">Sunucudaki ilk hesap için: hosting panelinde veri klasöründeki KURULUM-KODU.txt. Sonraki hesaplar için sunucu sahibinin verdiği davet kodu.</small>
          </label>
          <p className="muted small">En az 10 karakter. En güvenlisi birkaç kelimelik bir cümle (ör. "mavi kalem 3 sabah çay"). Hesap açılınca size bir <b>kurtarma anahtarı</b> verilir.</p>
        </>
      )}
      <button className="btn primary" disabled={!!busy || !user.trim() || !password || (mode === 'giris' && needCode && kod.length !== 6)} onClick={submit}>{label}</button>
      {mode === 'giris' && <button className="link-btn small" style={{ marginLeft: 12 }} onClick={() => { setMode('kurtar'); setError('') }}>Parolamı unuttum</button>}
      {mode === 'kurtar' && <button className="link-btn small" style={{ marginLeft: 12 }} onClick={() => setMode('giris')}>Girişe dön</button>}
      {!customServer && <p className="muted small"><button className="link-btn" onClick={() => { setCustomServer(true); setServer('') }}>Başka bir sunucu kullan</button></p>}
      {busy && <p className="muted small">{busy}</p>}
      {warn && <p className="warn-text small">{warn}</p>}
      {error && <div className="error small">{error}</div>}

      {recovery && <RecoveryKeyModal value={recovery.key} onDone={() => { const c = recovery.cfg; setRecovery(null); finish(c, 'push') }} />}

      {choose && (
        <Modal title="Sunucuda veri var" onClose={() => setChoose(null)}>
          <p>Hem sunucuda hem bu cihazda veri var. Ne yapılsın?</p>
          <div className="choice-list">
            <button className="choice" onClick={() => finish(choose, 'replace')}>
              <b>Sunucudakini kullan (önerilen)</b>
              <small>Bu cihazdaki veriler sunucudakilerle değiştirilir. Bu cihazın eski verisi ayrıca saklanır.</small>
            </button>
            <button className="choice" onClick={() => finish(choose, 'merge')}>
              <b>Birleştir</b>
              <small>İki taraftaki kayıtlar birleştirilir. İki cihaza ayrı ayrı aynı program yüklendiyse dersler iki kez görünebilir.</small>
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
