# (Telif)-ETicaret-Sitesi

Bir mağazanın vitrinini, sipariş sürecini ve yönetim panelini birlikte geliştirdim. Müşteri koleksiyonları ve ürün varyantlarını incelerken yönetim ekibi de katalog, stok, sipariş ve vitrin içeriklerini aynı veri modeli üzerinden yönetebiliyor.

Bu depo, geliştirmesini tamamladığım projenin portföy sürümüdür. Özgün marka adı, ürün görselleri ve logolar yerine kurgusal koleksiyonlar ve bu sürüm için hazırlanan çizimler kullanıyorum. Ana sayfaya geniş ve mobil ekranlar için ayrı vitrin banner’ları ekledim.

## Mağaza

- Koleksiyonlara göre katalog, ürün detayları, seçenekler ve stok gösterimi
- Sepet, adres seçimi, kargo hesaplama ve sipariş akışı
- Müşteri hesabı, e-posta doğrulama, sipariş geçmişi ve favoriler
- Türkçe, İngilizce, Rusça ve Arapça sayfalar. Arapça arayüz sağdan sola yerleşimi destekler.

Vitrinin ilk alanı doğrudan demo görselleriyle açılıyor. Koleksiyon kartları, arka plan ve tanıtım penceresi içerikleri ise panelden yönetilebiliyor.

## Yönetim paneli

Panelde ürün ve varyantları tek tek düzenlemek veya CSV ile toplu aktarmak mümkün. Kategori ve markalar, koleksiyon slaytları, kuponlar, kargo ücretleri, siparişler ve medya kütüphanesi ayrı ekranlardan yönetiliyor. Kullanıcı, güvenlik ve işlem kaydı ekranları da yönetim uygulamasında yer alıyor.

Müşteri vitrini ve panel iki ayrı Next.js uygulaması. Ortak katalog kuralları, doğrulama, e-posta ve depolama bileşenleri paylaşılan paketlerde kalıyor. Böylece örneğin katalog verisindeki bir değişiklik hem mağazanın hem de yönetim ekranlarının kullandığı veri modeli üzerinden ilerliyor.

## Proje yapısı

| Dizin | İçerik |
| --- | --- |
| `apps/web` | Müşteri vitrini, sepet, ödeme ve hesap ekranları |
| `apps/admin` | Katalog, vitrin, sipariş ve sistem yönetimi |
| `packages/core` | İş kuralları, doğrulama, e-posta ve depolama |
| `packages/db` | Prisma istemcisi, PostgreSQL şeması ve migration dosyaları |

Monorepo npm workspaces ve Turborepo ile yönetiliyor. Ödeme için iyzico, depolama için yerel disk veya Supabase, e-posta için SMTP yapılandırması bulunuyor.

## Yerel kurulum

Kök dizindeki `.env.example` dosyasını `.env` olarak kopyala. `DATABASE_URL` uygulamanın, `DIRECT_URL` Prisma migration’larının bağlantısıdır. Yerel geliştirmede ikisini aynı PostgreSQL veritabanına yönlendirebilirsin. Oturum ve şifreleme anahtarlarıyla birlikte `NEXT_PUBLIC_APP_URL` ve `NEXT_PUBLIC_ADMIN_URL` değerlerini yerel adreslere göre ayarla.

```bash
npm ci
npm run db:generate
npm run db:deploy
npm run seed:admin
npm run dev
```

Vitrin varsayılan olarak `http://localhost:3000`, yönetim paneli `http://localhost:3001` üzerinden çalışır. Yalnız bir uygulamayı başlatmak için `npm run dev:web` veya `npm run dev:admin` kullanılabilir. Yeni veritabanında ürün ve koleksiyonları panelden oluşturabilirsin. Örnek CSV şablonu [panelin public dizininde](apps/admin/public/ornek-urunler.csv) bulunuyor.

Ödeme entegrasyonunu denemek için kendi iyzico test ortamını yapılandır. SMTP, harici depolama ve bot doğrulama servisleri için ilgili değişkenler [ortam dosyası örneğinde](.env.example) listeleniyor.

## Doğrulama

```bash
npx next typegen apps/web
npx next typegen apps/admin
npx tsc --noEmit -p apps/web/tsconfig.json
npx tsc --noEmit -p apps/admin/tsconfig.json
```

Yayımlanan kopyada mağaza ve panel TypeScript kontrolleri tamamlandı. Gerçek ödeme, e-posta teslimatı ve dış depolama akışları bu kopyada test edilmedi.

## Lisans

Copyright © 2026 Enes22-dev. Projenin kaynak kodu ve belgeleri [MIT Lisansı](LICENSE) kapsamında yayımlanır. Üçüncü taraf bağımlılıkların kendi lisansları geçerlidir.
