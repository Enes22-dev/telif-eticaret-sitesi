"use server";

// ============================================================
//  HESABIM OZET SORGULARI
//
//  Genel bakis sayfasi hem siparis hem favori verisi
//  istiyor; bunlar iki ayri dosyada tanimli. Buradan
//  yeniden ihrac ederek tek yerden okuyoruz.
//
//  Yeni sorgu YAZILMIYOR — mevcut olanlar zaten oturum
//  kontrolunu ve IDOR korumasini iceriyor.
// ============================================================

export { listMyOrders } from "./siparislerim/actions";
export { listMyFavorites } from "./actions";