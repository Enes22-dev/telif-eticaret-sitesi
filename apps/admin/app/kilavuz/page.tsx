import type { Metadata } from "next";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";

// ============================================================
//  KULLANIM KILAVUZU
//
//  Enes talebi: panelin nasil kullanildigini ve gorsellerin
//  hangi olculerde hazirlanmasi gerektigini anlatan, SADECE
//  YAZI bir sayfa. Form/aksiyon YOK — bilgilendirme amacli.
//
//  Gorsel olculeri TELIF_ETICARET-GORSEL-OLCULERI.txt dosyasindan
//  alinmistir (repo kokunde, Enes'in kendi notu).
// ============================================================

export const metadata: Metadata = { title: "Kullanım kılavuzu" };

export default async function KilavuzPage() {
  await guardAdminPage();

  return (
    <AdminShell>
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <div>
          <h1 className="text-lg" style={{ color: "var(--color-text)" }}>
            Kullanım kılavuzu
          </h1>
          <p className="hint">
            Panelin bölümleri ve görsel yüklerken dikkat edilecekler.
          </p>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Panel bölümleri</h2>
          </div>
          <div className="panel-body" style={{ lineHeight: 1.7 }}>
            <p>
              <strong>Ürünler:</strong> Sattığınız ürünler burada eklenir,
              düzenlenir. Her ürün bir kategoriye ve isteğe bağlı bir
              markaya bağlıdır.
            </p>
            <p>
              <strong>Kategoriler:</strong> Ürünleri gruplama şeklinizdir
              (ör. Nargile, Lüle). Her kategori bir sayfaya ((Telif)-ETicaret-Sitesi, demo-sade…)
              bağlı olmalıdır; bağlı değilse sitede görünmez.
            </p>
            <p>
              <strong>Medya:</strong> Ürün, kategori, marka ve sayfa
              görselleri buraya yüklenir. Buradan kopyaladığınız adresi
              ilgili formdaki görsel alanına yapıştırırsınız.
            </p>
            <p>
              <strong>Markalar:</strong> Ürünün hangi marka altında
              satıldığını belirtir ((Telif)-ETicaret-Sitesi, demo-sade, demo-klasik, demo-modern gibi).
              Kategoriden farklıdır — kategori ürünün NE olduğunu, marka
              KİM tarafından üretildiğini söyler.
            </p>
            <p>
              <strong>Sayfalarımız:</strong> Ana sayfadaki kartları (her
              marka/koleksiyon sayfasını) açıp kapatmaya ve düzenlemeye
              yarar. Kapalı kart ana sayfada &quot;Yakında&quot; görünür.
            </p>
            <p>
              <strong>Arka Plan / Tanıtım Penceresi:</strong> Sitenin genel
              görselini ve açılışta çıkan kampanya penceresini yönetir.
            </p>
            <p>
              <strong>Kuponlar:</strong> İndirim kodları burada oluşturulur.
            </p>
            <p>
              <strong>Kullanıcılar:</strong> Müşteri ve yönetici hesapları
              buradan görülür; hesap askıya alınabilir, kilidi açılabilir.
              Rol atama (yönetici yapma) yalnızca süper adminlere açıktır
              ve şifre ile tekrar doğrulama ister.
            </p>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Görsel ölçüleri</h2>
          </div>
          <div className="panel-body" style={{ lineHeight: 1.7 }}>
            <p>
              <strong>Ana sayfa background:</strong> 2560×1440 px (16:9).
              Ana ürün/logo ortada kalsın; mobilde kenarlar kırpılsa bile
              sorun olmaz.
            </p>
            <p>
              <strong>Ana sayfa koleksiyon kartları:</strong> 1440×1200 px
              (6:5). Ürünü üst-orta bölgeye koyun; kart başlığı altta
              olduğu için alt tarafa önemli detay koymayın.
            </p>
            <p>
              <strong>Koleksiyon hero / slider:</strong> 2560×1440 px
              (16:9). Metin solda göründüğü için ürünü sağ-orta bölgeye,
              kenardan uzak konumlandırın.
            </p>
            <p>
              <strong>Ürün ana görseli ve galeri:</strong> Her biri
              1600×1600 px kare. Ürün ortada, kenarlardan %10 boşlukta
              olsun; galeri fotoğraflarında aynı arka plan/renk dilini
              koruyun.
            </p>
            <p>
              <strong>Kategori görselleri:</strong> 1200×1200 px kare. Ana
              obje tam ortada olsun.
            </p>
            <p>
              <strong>Atölye seçim kartı görselleri:</strong> 1024×1024 px
              kare, saydam PNG veya WebP. Sadece parça görünsün, arka plan
              kullanmayın.
            </p>
            <p>
              <strong>Atölye şema katmanları:</strong> Tam olarak
              1024×1536 px, saydam PNG/WebP. Tüm katmanlar aynı hizada
              hazırlanmalı, JPG kullanılmamalıdır.
            </p>
            <p>
              <strong>Atölye arka planı, sepet/ödeme ve giriş/kayıt
              arka planları:</strong> 2560×1440 px (16:9). Sade bir
              görsel tercih edin ki önemli içerik mobilde de korunsun.
            </p>
            <p>
              <strong>Popup / kampanya görseli:</strong> 1600×1200 px
              (4:3). Ana konu ortada olsun.
            </p>
            <p>
              <strong>Marka logosu:</strong> 800×800 px kare, saydam
              PNG/WebP. Logo ortada, etrafında boşluk bırakın.
            </p>
            <p>
              <strong>Dosya formatı ve boyutu:</strong> Fotoğraf için WebP
              veya JPG, saydam görseller için PNG/WebP kullanın. Medya
              kütüphanesine yüklenecek kaynak dosya 2 MB&apos;den küçük
              olmalıdır.
            </p>
            <p>
              <strong>Genel kural:</strong> Görsele fiyat, indirim, ürün
              adı veya kampanya yazısı koymayın — bu bilgiler siteden
              eklenir. Tüm ürünlerde aynı ışık ve arka planı kullanmak
              daha profesyonel görünür.
            </p>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
