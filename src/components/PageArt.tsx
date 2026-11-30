import Landscape from './Landscape'
import { useScene } from '../lib/useScene'

/** Sayfa başlığının sağındaki manzara */
export default function PageArt() {
  const scene = useScene()
  if (!scene) return null
  return <div className="page-art" aria-hidden><Landscape scene={scene} variant="hero" /></div>
}
