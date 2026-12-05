# Medya sistemi — VDS kurulumu

Panelden yüklenen görseller **ve videolar** (tanıtım penceresi) **sunucu
diskine** yazılır, veritabanına yalnızca adresleri kaydedilir. Bu dosya,
VDS'te bir kereliğine yapılması gerekenleri anlatır.

---

## 1. Klasörleri oluştur

Yüklenen dosyalar **repo dışında** durur. Sebep: sunucuya `git pull` ile
güncelleme çekiliyor; klasör repo içinde olsaydı her deploy'da çakışır,
`git clean` ile silinir ve repo sürekli şişerdi.

```bash
sudo mkdir -p /var/www/telif-eticaret/media      # görseller (public)
sudo mkdir -p /var/telif-eticaret/private        # fatura, KVKK dosyaları (gizli)
```

Uygulamayı çalıştıran kullanıcı bu klasörlere **yazabilmeli**. Uygulama
`www-data` ile çalışıyorsa:

```bash
sudo chown -R www-data:www-data /var/www/telif-eticaret/media /var/telif-eticaret/private
sudo chmod 755 /var/www/telif-eticaret/media
sudo chmod 700 /var/telif-eticaret/private       # gizli klasör dışarıya kapalı
```

> Uygulamayı hangi kullanıcıyla çalıştırdığını bilmiyorsan: `ps aux | grep node`

---

## 2. `.env` değerleri

VDS'teki `.env` dosyasında (repo kökünde) bunlar olmalı:

```ini
STORAGE_DRIVER="local"
STORAGE_PUBLIC_DIR="/var/www/telif-eticaret/media"
STORAGE_PRIVATE_DIR="/var/telif-eticaret/private"
NEXT_PUBLIC_MEDIA_URL="https://telif-eticaret-sitesi.example/media"
ALLOWED_MEDIA_HOSTS=""
```

`ALLOWED_MEDIA_HOSTS` boş kalabilir: `NEXT_PUBLIC_MEDIA_URL` adresinin host'u
(`telif-eticaret-sitesi.example`) otomatik olarak izinli sayılır. Buraya yalnızca **ek** bir
alan adı (örneğin ayrı bir CDN) yazılır.

> `NEXT_PUBLIC_MEDIA_URL` değiştiğinde uygulamayı **yeniden başlatmak**
> gerekir — ortam değişkenleri süreç başlarken okunur.

---

## 3. Nginx (isteğe bağlı ama önerilir)

Görseller ve videolar `apps/web/app/media/[...path]/route.ts` tarafından da
sunulur (video için `Range` / 206 desteğiyle), yani nginx'te hiçbir şey
yapmasan da çalışır. Ancak nginx'in dosyayı doğrudan vermesi belirgin şekilde
daha hızlıdır ve Node sürecini meşgul etmez — özellikle video için önemli.

```nginx
location /media/ {
    alias /var/www/telif-eticaret/media/;

    # Dosya adları rastgele üretilir ve asla yeniden kullanılmaz;
    # aynı adres her zaman aynı içeriği döndürür. Bu yüzden süresiz
    # önbellek güvenli.
    add_header Cache-Control "public, max-age=31536000, immutable";

    # Tarayıcı içerik türünü TAHMİN ETMESİN. Bu başlık olmadan,
    # resim gibi görünüp HTML gibi ayrıştırılabilen bir dosya
    # kendi alan adımız üzerinde script çalıştırabilir.
    add_header X-Content-Type-Options "nosniff";

    # Klasör listelemesi kapalı olmalı.
    autoindex off;

    try_files $uri =404;
}
```

> nginx statik dosyalarda `Range` isteklerini (video sarma) kendiliğinden
> karşılar. `.mp4` / `.webm` MIME türleri de varsayılan `mime.types`
> dosyasında zaten tanımlıdır.

Sonra: `sudo nginx -t && sudo systemctl reload nginx`

---

## 4. Doğrula

```bash
npm run check:storage
```

Gerçek bir dosya yükler, adresin erişilebildiğini kontrol eder ve siler.
Çıktı şöyle olmalı:

```
  Yukleme     : OK
  Public URL  : https://telif-eticaret-sitesi.example/media/medya/....webp
  URL kontrolu: OK  (ürün formunda kabul edilir)
  Erisim      : OK  (HTTP 200)
  Silme       : OK
```

Sık karşılaşılan hatalar:

| Belirti | Sebep |
|---|---|
| `Yukleme klasoru olusturulamadi` | Klasör yok ya da yazma izni yok → adım 1 |
| `Erisim: BASARISIZ (404)` | `NEXT_PUBLIC_MEDIA_URL` yanlış, ya da uygulama yeniden başlatılmadı |
| `URL kontrolu: UYARI` | Adresin host'u izinli listede değil → `ALLOWED_MEDIA_HOSTS` |

E-posta için karşılığı: `npm run check:smtp`

---

## 5. Yedekleme

`/var/www/telif-eticaret/media` **git'te değildir**; deploy'larla gelmez ve
gitmez. Sunucu yeniden kurulursa buradaki görseller kaybolur.

```bash
# Örnek: günlük yedek
tar -czf /yedek/media-$(date +%F).tar.gz -C /var/www/telif-eticaret media
```

Veritabanı yedeğiyle birlikte alınmalı: `Media` tablosundaki kayıtlar bu
klasördeki dosyaları işaret eder, biri diğeri olmadan işe yaramaz.

---

## 6. Yükleme sınırları

| Ayar | Değer | Nerede |
|---|---|---|
| Görsel — maksimum dosya boyutu | 2 MB | `MAX_MEDIA_BYTES` (`packages/core/src/storage/validate.ts`) |
| Görsel — kabul edilen türler | PNG, JPG, GIF, WebP, AVIF | `ALLOWED_IMAGE_TYPES` |
| Görsel — çıktı formatı | WebP (kalite 82) | `medya/actions.ts` |
| Görsel — en uzun kenar | 4000 px | `MAX_DIMENSION` |
| Video — maksimum dosya boyutu | 10 MB | `MAX_VIDEO_BYTES` (`packages/core/src/storage/validate.ts`) |
| Video — kabul edilen türler | MP4, WebM | `ALLOWED_VIDEO_TYPES` |
| Video — işleme | yok (yeniden kodlanmaz, olduğu gibi saklanır) | `validate.ts` VIDEO notu |
| Yükleme tavanı | 10 dakikada 120 | `RULES.mediaUpload` |

Video **yalnızca tanıtım penceresi** (Vitrin → Tanıtım Penceresi) için
kabul edilir. Kısa, sessiz bir kliptir; 10 MB sınırı bilinçli olarak düşük
tutuldu ki ziyaretçi ilk karede beklemesin. Tarayıcı videoyu **parça parça
akıtır** (route'ta 206 `Range` desteği var), indirip beklemez; ayrıca popup
açılırken gecikme süresince arka planda ön-yüklenir. ffmpeg sunucuda kurulu
olmadığından yeniden kodlanmaz; gerçek konteyner türü ilk baytlardan
(magic-byte) doğrulanır.

İlgili ayarlar **kod tarafında zaten yapıldı**, sadece bilgi olsun:

- **Server Action gövde sınırı** — `apps/admin/next.config.ts`,
  `serverActions.bodySizeLimit: "16mb"` (en büyük yükleme görsel dönüştürücü
  15 MB; video 10 MB bunun altında).
- **Medya route Range/MIME** — `apps/web/app/media/[...path]/route.ts`
  `.mp4` / `.webm` beyaz listede, 206 `Range` ve `HEAD` desteği var.
- **CSP `media-src`** — `apps/web/proxy.ts` + `apps/admin/proxy.ts`.

Nginx'in gövde sınırı da en büyük yüklemeyi (görsel dönüştürücü, 15 MB)
karşılamalı; aksi halde istek Node'a hiç ulaşmadan 413 ile döner. Bu,
**yönetim panelini** (`telif-eticaret-sitesi.example` / `:3001` proxy'si) sunan `server`
bloğuna yazılır:

```nginx
client_max_body_size 20m;
```

SVG **kasıtlı olarak kabul edilmiyor**: SVG bir XML belgesidir ve `<script>`
etiketi taşıyabilir; tarayıcıda açıldığında kod çalıştırır — depolanmış XSS
açığı demektir.
