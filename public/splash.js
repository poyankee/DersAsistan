/*
 * Açılış ekranı: son seçilen temanın göğü, manzarası ve kendine özgü hareketiyle çizilir.
 * Uygulama (React) yüklenmeden önce çalışır; tema bilgisini uygulamanın kaydettiği
 * "da-splash" tercihinden okur. Bir hata olursa sade açılış kalır.
 */
;(function () {
  var root = document.getElementById('splash')
  if (!root) return
  try {
    var p = { scene: 'gunbatimi', h: 25, dark: false }
    try {
      var saved = JSON.parse(localStorage.getItem('da-splash') || 'null')
      if (saved) for (var k in saved) p[k] = saved[k]
    } catch {}
    if (p.dark === 'auto') p.dark = !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches)
    var scene = p.scene || 'gunbatimi'
    var night = scene === 'gece' || p.dark
    // Sade tema: manzara yok; düz zemin ve logo (index.html'deki hâli)
    if (scene === 'sade') {
      root.className = 'sp-sade'
      root.style.background = night ? '#000000' : '#f5f5f7'
      root.style.color = night ? '#f5f5f7' : '#1d1d1f'
      root.innerHTML = '<div class="sp-center"><img class="sp-logo" src="icon.svg" alt=""><h1>Ders Asistanı</h1><p>Öğretmen ajandası</p></div>'
      return
    }

    // Temaların gündüz renkleri: gök (üst, alt), güneş, uzak/orta/yakın dağ, ağaçlar, yazı
    var DAY = {
      gunbatimi: { sky: ['#efae7b', '#fbe5cf'], sun: '#fff3dc', glow: '#ffcf96', m3: '#e9c19c', m2: '#c9946c', m1: '#a8734f', tree: '#553b29', tree2: '#86604a', text: '#3b2417' },
      sonbahar: { sky: ['#f2a25e', '#fde3c2'], sun: '#ffeccc', glow: '#ffbd70', m3: '#ecc293', m2: '#d6975d', m1: '#b5703c', tree: '#5c4728', tree2: '#8d6a3d', text: '#3c2210', leaf: ['#e3762b', '#c9541c', '#f0a23e'] },
      orman: { sky: ['#c9dcc0', '#f0f4e8'], sun: '#fffbe8', glow: '#eef0c6', m3: '#bfd1b4', m2: '#8fab83', m1: '#67875e', tree: '#2c4631', tree2: '#527050', text: '#1d3122', lake: '#bcd5d3' },
      kis: { sky: ['#b3cee8', '#eef4fa'], sun: '#ffffff', glow: '#e3eefb', m3: '#c6d5e6', m2: '#93abc5', m1: '#e9eff6', tree: '#31504b', tree2: '#6b8b86', text: '#1b2b3b', snow: '#ffffff' },
      cayir: { sky: ['#c6e2a8', '#f4f8e6'], sun: '#fff8d8', glow: '#f7efb8', m3: '#cbdcae', m2: '#a6c283', m1: '#84a65c', tree: '#557638', tree2: '#7c9a58', text: '#22341a', trunk: '#6b4e32' },
      lavanta: { sky: ['#a283c4', '#f0dcea'], sun: '#fff2f8', glow: '#f3d2e8', m3: '#c3abd6', m2: '#9a81b5', m1: '#7a64a0', tree: '#423558', tree2: '#695987', text: '#2a1f3e', flower: '#b48ad9' },
    }
    // Gece: Gece teması lacivert; koyu modda diğer temalar kendi tonlarının gecesi
    function hsl(h, s, l) { return 'hsl(' + h + ' ' + s + '% ' + l + '%)' }
    var c
    if (scene === 'gece' || !DAY[scene]) {
      c = night || !DAY[scene]
        ? { sky: ['#0e1330', '#2f3766'], sun: '#f6eed2', glow: '#f6eed2', m3: '#363e68', m2: '#272d53', m1: '#1a1f3c', tree: '#0c1024', tree2: '#1f2546', text: '#f2f0ff' }
        : DAY.gunbatimi
    } else if (night) {
      var h = p.h || 25
      c = { sky: [hsl(h, 30, 8), hsl(h, 24, 19)], sun: '#f4ead0', glow: '#f4ead0', m3: hsl(h, 16, 24), m2: hsl(h, 15, 17), m1: hsl(h, 14, 12), tree: hsl(h, 18, 7), tree2: hsl(h, 14, 14), text: '#f5efe9', snow: '#cfd8ea', lake: hsl(h, 18, 26), leaf: ['#9a5a3a', '#7c4730', '#a8703f'], flower: '#7d63a0', trunk: hsl(h, 18, 8) }
    } else c = DAY[scene]
    var extra = scene === 'gece' ? 'stars' : scene === 'sonbahar' ? 'leaves' : scene === 'kis' ? 'snow' : scene === 'orman' ? 'lake' : scene === 'cayir' ? 'meadow' : scene === 'lavanta' ? 'lavender' : 'birds'

    // Çam ağaçları (uygulamadaki manzarayla aynı biçim)
    function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 } }
    function pine(x, base, h) {
      var tiers = [[0.62, 0.15], [0.34, 0.21], [0.1, 0.27]], top = base - h, d = 'M' + x + ' ' + top, prev = top, i
      for (i = 0; i < 3; i++) {
        var ty = base - h * tiers[i][0]
        if (i > 0) d += 'L' + (x + tiers[i][1] * h * 0.45) + ' ' + prev
        d += 'L' + (x + tiers[i][1] * h) + ' ' + ty
        prev = ty
      }
      var t = Math.max(2, h * 0.035)
      d += 'L' + (x + t) + ' ' + prev + 'L' + (x + t) + ' ' + base + 'L' + (x - t) + ' ' + base + 'L' + (x - t) + ' ' + prev
      for (i = 2; i >= 0; i--) {
        var y2 = base - h * tiers[i][0]
        d += 'L' + (x - tiers[i][1] * h) + ' ' + y2
        if (i > 0) d += 'L' + (x - tiers[i - 1][1] * h * 0.45) + ' ' + y2
      }
      return d + 'Z'
    }
    function forest(seed, groups) {
      var r = rng(seed), d = ''
      groups.forEach(function (g) {
        for (var i = 0; i < g[2]; i++) d += pine(g[0] + ((g[1] - g[0]) * (i + r() * 0.8)) / g[2], g[5] + r() * 10, g[3] + r() * (g[4] - g[3]))
      })
      return d
    }

    var W = 1200, H = 900, Y = 500 // manzara alt 400 birimde
    var svg = '<svg class="sp-scene" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">'
    svg += '<defs><linearGradient id="spsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c.sky[0] + '"/><stop offset="1" stop-color="' + c.sky[1] + '"/></linearGradient>'
    svg += '<radialGradient id="spglow"><stop offset="0" stop-color="' + c.glow + '" stop-opacity=".75"/><stop offset="1" stop-color="' + c.glow + '" stop-opacity="0"/></radialGradient>'
    svg += '<linearGradient id="spmist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="spmoon"><circle cx="0" cy="0" r="34" fill="#fff"/><circle cx="15" cy="-10" r="30" fill="#000"/></mask></defs>'
    svg += '<rect width="' + W + '" height="' + H + '" fill="url(#spsky)"/>'

    var stars = night || extra === 'stars' || extra === 'lavender'
    if (stars) {
      var sr = rng(5)
      svg += '<g class="sp-stars">'
      for (var i = 0; i < 46; i++) svg += '<circle class="tw" style="animation-delay:' + (sr() * 3).toFixed(2) + 's" cx="' + Math.round(sr() * W) + '" cy="' + Math.round(sr() * 420) + '" r="' + (sr() < 0.25 ? 2.4 : 1.4) + '" fill="#fff" opacity="' + (night ? 0.85 : 0.35) + '"/>'
      svg += '</g>'
      if (night) svg += '<path class="shoot" d="M820 90 l-120 60" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity="0"/>'
    }
    // Güneş ya da ay: alçaktan yükselir
    if (night) svg += '<g class="sp-sun" transform="translate(760 200)"><circle r="90" fill="url(#spglow)" opacity=".55"/><rect x="-40" y="-40" width="80" height="80" mask="url(#spmoon)" fill="' + c.sun + '"/></g>'
    else svg += '<g class="sp-sun" transform="translate(760 270)"><circle r="150" fill="url(#spglow)" class="pulse"/><circle r="56" fill="' + c.sun + '"/></g>'
    if (!night) svg += '<g class="sp-clouds" fill="#fff" opacity=".45"><ellipse cx="260" cy="190" rx="90" ry="16"/><ellipse cx="320" cy="178" rx="56" ry="20"/><ellipse cx="640" cy="130" rx="74" ry="13"/><ellipse cx="1040" cy="150" rx="60" ry="12"/></g>'
    if (extra === 'birds' && !night) svg += '<g class="sp-birds" stroke="' + c.tree + '" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"><path d="M420 240q10-9 20 0q10-9 20 0"/><path d="M470 210q8-7 16 0q8-7 16 0"/><path d="M380 268q7-6 14 0q7-6 14 0"/></g>'

    svg += '<g transform="translate(0 ' + Y + ')">'
    svg += '<path d="M0 250L120 205L210 232L330 168L450 228L560 192L700 118L820 204L930 172L1050 218L1200 184V400H0Z" fill="' + c.m3 + '"/>'
    svg += '<path d="M0 292L150 238L262 276L392 212L520 282L640 248L762 170L884 262L1002 228L1122 272L1200 250V400H0Z" fill="' + c.m2 + '"/>'
    svg += '<path d="M762 170L884 262L842 400L780 400Z M392 212L520 282L470 400L420 400Z M700 118L820 204L760 260Z" fill="#000" opacity=".07"/>'
    if (extra === 'snow') svg += '<path d="M700 118L724 138L712 134L700 146L690 134L676 140Z M762 170L784 186L772 184L762 194L752 184L740 188Z M330 168L350 184L338 182L330 192L320 182L310 186Z" fill="' + (c.snow || '#fff') + '"/>'
    if (extra === 'lake') svg += '<rect class="sp-mist" x="-200" y="215" width="1600" height="100" fill="url(#spmist)" opacity="' + (night ? .35 : 1) + '"/>'
    if (extra !== 'meadow') svg += '<path d="' + forest(7, [[0, 300, 9, 40, 70, 318], [880, 1200, 10, 40, 72, 314], [420, 760, 6, 26, 40, 330]]) + '" fill="' + c.tree2 + '"/>'
    svg += '<path d="' + (extra === 'meadow' ? 'M0 330C260 300 520 340 760 320S1060 300 1200 312V400H0Z' : 'M0 334C180 306 330 322 520 338S880 304 1200 322V400H0Z') + '" fill="' + c.m1 + '"/>'
    if (extra === 'lake') svg += '<path d="M330 352C520 338 720 338 900 352L900 366C720 356 520 356 330 368Z" fill="' + (c.lake || '#bcd5d3') + '" opacity=".9"/><path class="sp-shimmer" d="M420 357H520M600 352H720M760 360H840" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>'
    if (extra === 'lavender') {
      var lr = rng(9)
      svg += '<g fill="' + (c.flower || '#b48ad9') + '" opacity=".85">'
      for (var row = 0; row < 4; row++) for (var j = 0; j < 34; j++) svg += '<ellipse cx="' + (j * 36 + row * 14 + lr() * 8) + '" cy="' + (350 + row * 13) + '" rx="3" ry="6"/>'
      svg += '</g>'
    }
    if (extra === 'meadow') {
      svg += '<path d="' + forest(13, [[-10, 220, 5, 70, 125, 400], [520, 700, 3, 30, 46, 392]]) + '" fill="' + c.tree + '"/>'
      svg += '<rect x="1006" y="282" width="14" height="70" rx="4" fill="' + (c.trunk || '#6b4e32') + '"/><g class="sp-sway" fill="' + c.tree + '"><circle cx="1013" cy="262" r="46"/><circle cx="970" cy="280" r="32"/><circle cx="1058" cy="280" r="34"/><circle cx="1010" cy="226" r="32"/></g>'
      var fr = rng(3)
      svg += '<g>'
      for (var f = 0; f < 40; f++) svg += '<circle cx="' + Math.round(fr() * 1200) + '" cy="' + Math.round(345 + fr() * 50) + '" r="2.6" fill="' + ['#fff4c2', '#ffd1dc', '#ffffff'][f % 3] + '" opacity=".9"/>'
      svg += '</g>'
    } else svg += '<path d="' + forest(11, [[-10, 250, 7, 70, 130, 400], [940, 1210, 8, 70, 135, 400], [470, 720, 4, 34, 52, 392]]) + '" fill="' + c.tree + '"/>'
    svg += '</g>'

    // Hareket: yapraklar, kar
    if (extra === 'leaves') {
      var fl = rng(21)
      for (var l = 0; l < 14; l++) svg += '<ellipse class="fall" style="animation-delay:' + (fl() * 6).toFixed(2) + 's;animation-duration:' + (6 + fl() * 4).toFixed(1) + 's" cx="' + Math.round(fl() * W) + '" cy="-20" rx="11" ry="5.5" fill="' + (c.leaf || DAY.sonbahar.leaf)[l % 3] + '"/>'
    }
    if (extra === 'snow') {
      var sn = rng(31)
      for (var s2 = 0; s2 < 70; s2++) svg += '<circle class="flake" style="animation-delay:' + (sn() * 8).toFixed(2) + 's;animation-duration:' + (7 + sn() * 6).toFixed(1) + 's" cx="' + Math.round(sn() * W) + '" cy="-10" r="' + (1.5 + sn() * 2.5).toFixed(1) + '" fill="#fff" opacity=".9"/>'
    }
    svg += '</svg>'

    var logo = '<svg class="sp-logo" viewBox="0 0 108 108" aria-hidden="true"><defs><linearGradient id="splg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C98B55"/><stop offset="1" stop-color="#7E5236"/></linearGradient></defs><rect width="108" height="108" rx="26" fill="url(#splg)"/><circle cx="80" cy="26" r="8" fill="#FFD9A0" opacity=".9"/><path d="M22 44c10-6 22-6 32 1v38c-10-6-22-6-32-1z" fill="#FFF8EF"/><path d="M86 44c-10-6-22-6-32 1v38c10-6 22-6 32-1z" fill="#FFFFFF"/><path d="M28 53c7-3 14-3 20 0M28 61c7-3 14-3 20 0M28 69c7-3 14-3 20 0" stroke="#E2C9B0" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M62 52l5.5 5.5L78 47" stroke="#B5703E" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M60 66c6-3 12-3 18 0M60 74c6-3 12-3 18 0" stroke="#E2C9B0" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>'
    var light = !night
    root.className = night ? 'sp-night' : 'sp-day'
    root.style.background = c.sky[1]
    root.style.color = c.text
    root.innerHTML = svg + '<div class="sp-center">' + logo + '<h1>Ders Asistanı</h1><p>Öğretmen ajandası</p><div class="sp-bar" style="background:' + (light ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.18)') + '"><i style="background:' + c.text + '"></i></div></div>'
  } catch {
    // sade açılış kalır
  }
})()
