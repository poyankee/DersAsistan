<?php
// Sunucu ayarları. Kullanmak için bu dosyanın bir kopyasını "ayarlar.php" adıyla aynı klasöre kaydedin.
// Bu dosya web'den okunamaz (.htaccess). Parolayı kimseyle paylaşmayın.

// MySQL / MariaDB veritabanı (hosting panelinde "MySQL Veritabanları" bölümünde oluşturulur).
// Tam adlar panelde göründüğü gibi yazılır (çoğu hostingde başında hesap adı olur, ör. "kullanici_ders").
$DB = [
    'host' => 'localhost',
    'name' => 'VERITABANI_ADI',
    'user' => 'KULLANICI_ADI',
    'pass' => 'PAROLA',
    'port' => 3306,
];

// Veri klasörünü (kurulum kodu dosyası, SQLite kullanılıyorsa veritabanı) elle seçmek için (hosting'deki tam yol):
// $DATA_DIR = '/home/kullaniciadi/ders-veri';

// Uygulamanın web sürümünü başka bir adresten kullanırsanız:
// $ALLOWED_ORIGINS[] = 'https://ders.alanadiniz.com';
