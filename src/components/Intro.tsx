import { useState } from 'react'
import { CalendarDays, Cloud, Upload, UserPlus } from 'lucide-react'
import type { SceneId } from '../lib/scenes'
import { SCENES } from '../lib/scenes'
import { setData, useData } from '../lib/store'
import Landscape from './Landscape'

/**
 * İlk açılış: kısa kurulum. Adınız ve tema tek ekranda; isterseniz kurum programını yükleyerek
 * ya da ilk öğrencinizi ekleyerek başlarsınız. "Başlayalım" her an kurulumu bitirir.
 */
export default function Intro({ onDone, onImport, onStudent, onLogin }: { onDone: () => void; onImport?: () => void; onStudent?: () => void; onLogin?: () => void }) {
  const data = useData()
  const [name, setName] = useState(data.settings.userName ?? '')
  const scene = (data.settings.scene && data.settings.scene !== 'klasik' && data.settings.scene !== 'otomatik' ? data.settings.scene : 'gunbatimi') as SceneId
  const finish = (then?: () => void) => {
    setData((d) => ({ ...d, settings: { ...d.settings, userName: name.trim() || d.settings.userName, introSeen: true } }))
    onDone()
    then?.()
  }
  return (
    <div className="intro">
      <div className="intro-card">
        <h1>Hoş geldiniz 👋</h1>
        <p className="muted" style={{ margin: 0 }}>Ders Asistanı kurum derslerinizi, özel derslerinizi ve ders defterinizi tek yerde toplar. Birkaç saniyede hazırlayalım.</p>

        <label className="field">
          <span>Adınız <small className="muted">(ana sayfadaki selamlama)</small></span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="ör. Ayşe" />
        </label>

        <div className="field">
          <span>Tema</span>
          <div className="intro-scenes">
            {SCENES.map((s) => (
              <button
                key={s.id}
                data-scene={s.id}
                className={'scene-card' + (scene === s.id ? ' sel' : '')}
                onClick={() => setData((d) => ({ ...d, settings: { ...d.settings, scene: s.id } }))}
                aria-pressed={scene === s.id}
              >
                <div className="scene-thumb"><Landscape scene={s} variant="full" /></div>
                <span>{s.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Nasıl başlamak istersiniz?</span>
          <div className="intro-start">
            {onLogin && <button className="choice" onClick={() => finish(onLogin)}><Cloud size={20} /><b>Hesabımla giriş yap</b><small>Başka cihazda kullanıyorsanız verileriniz gelsin</small></button>}
            {onImport && <button className="choice" onClick={() => finish(onImport)}><Upload size={20} /><b>Kurum ders programını yükle</b><small>Excel dosyasından tüm haftalık program</small></button>}
            {onStudent && <button className="choice" onClick={() => finish(onStudent)}><UserPlus size={20} /><b>İlk öğrencimi ekle</b><small>Özel ders öğrencisi ve ücreti</small></button>}
            <button className="choice" onClick={() => finish()}><CalendarDays size={20} /><b>Boş takvimle başla</b><small>Her şeyi sonra ekleyebilirsiniz</small></button>
          </div>
        </div>

        <button className="btn primary" onClick={() => finish()}>Başlayalım</button>
      </div>
    </div>
  )
}
