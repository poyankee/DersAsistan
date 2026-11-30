# Sonra yapılacaklar

Zamanı gelince ele alınacak maddeler (genel inceleme, Kasım 2026).

## Veri şeması temizliği (madde 24)
- Kaldırılan özelliklerin alanlarını veriden silmek ve şema sürümünü artırmak:
  - `settings.kurumHourlyRate` (puantaj kaldırıldı)
  - `Bill.source = 'kurum'` (puantaj karşılaştırması kalmadı)
  - `settings.accent` (manzaralı temalara geçildi; klasik tema kaldırıldı)
  - eski `kurumPayments` / `fixedIncome` geçiş kodu (şema 5→6)
- Geçiş (migration) yazılıp eski yedeklerin hâlâ açılabildiği test edilmeli.

## Uzaktan hata raporu (madde 25)
- İsteğe bağlı, kişisel veri içermeyen hata gönderimi (şu an hatalar yalnızca cihazda,
  Ayarlar → Yardım → Hata kaydı).
- Sunucu kurulduğunda eşitleme sunucusuna küçük bir uç nokta olarak eklenebilir.

## Bilinçli olarak yapılmayanlar
- Manzaraların hafif sürümü (madde 22): gerek görülmedi.
