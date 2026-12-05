// ============================================================
//  ULKELER VE TELEFON KODLARI
//
//  Iki yerde kullanilir:
//    - Telefon alanindaki ulke kodu secici (phone-field.tsx).
//      Turkiye disi numara "+<kod><numara>" (E.164) olarak
//      gonderilir; Turkiye cep numarasi eskisi gibi 5XXXXXXXXX
//      saklanir (bkz. core validation/auth.ts -> phoneSchema).
//    - Adres formundaki ulke secimi — yurt disi teslimat acik.
//      Adres.country / Order.shipCountry ISO 3166-1 alpha-2.
//
//  Turkiye listenin basinda yer alir cunku varsayilan secim odur.
// ============================================================

export type CountryDialCode = {
  iso2: string;
  name: string;
  dial: string;
  flag: string;
};

function flagFromIso2(iso2: string): string {
  const codePoints = iso2
    .toUpperCase()
    .split("")
    .map((c) => 127397 + c.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

const RAW: Array<[string, string, string]> = [
  ["TR", "Türkiye", "90"],
  ["DE", "Almanya", "49"],
  ["NL", "Hollanda", "31"],
  ["FR", "Fransa", "33"],
  ["GB", "Birleşik Krallık", "44"],
  ["US", "Amerika Birleşik Devletleri", "1"],
  ["BE", "Belçika", "32"],
  ["AT", "Avusturya", "43"],
  ["CH", "İsviçre", "41"],
  ["SE", "İsveç", "46"],
  ["DK", "Danimarka", "45"],
  ["NO", "Norveç", "47"],
  ["FI", "Finlandiya", "358"],
  ["IT", "İtalya", "39"],
  ["ES", "İspanya", "34"],
  ["PT", "Portekiz", "351"],
  ["IE", "İrlanda", "353"],
  ["PL", "Polonya", "48"],
  ["CZ", "Çekya", "420"],
  ["SK", "Slovakya", "421"],
  ["HU", "Macaristan", "36"],
  ["RO", "Romanya", "40"],
  ["BG", "Bulgaristan", "359"],
  ["GR", "Yunanistan", "30"],
  ["CY", "Kıbrıs", "357"],
  ["AL", "Arnavutluk", "355"],
  ["MK", "Kuzey Makedonya", "389"],
  ["RS", "Sırbistan", "381"],
  ["ME", "Karadağ", "382"],
  ["BA", "Bosna Hersek", "387"],
  ["HR", "Hırvatistan", "385"],
  ["SI", "Slovenya", "386"],
  ["XK", "Kosova", "383"],
  ["UA", "Ukrayna", "380"],
  ["MD", "Moldova", "373"],
  ["BY", "Belarus", "375"],
  ["RU", "Rusya", "7"],
  ["LT", "Litvanya", "370"],
  ["LV", "Letonya", "371"],
  ["EE", "Estonya", "372"],
  ["IS", "İzlanda", "354"],
  ["LU", "Lüksemburg", "352"],
  ["MT", "Malta", "356"],
  ["AD", "Andorra", "376"],
  ["MC", "Monako", "377"],
  ["LI", "Lihtenştayn", "423"],
  ["SM", "San Marino", "378"],
  ["VA", "Vatikan", "379"],
  ["AZ", "Azerbaycan", "994"],
  ["GE", "Gürcistan", "995"],
  ["AM", "Ermenistan", "374"],
  ["KZ", "Kazakistan", "7"],
  ["UZ", "Özbekistan", "998"],
  ["TM", "Türkmenistan", "993"],
  ["TJ", "Tacikistan", "992"],
  ["KG", "Kırgızistan", "996"],
  ["AF", "Afganistan", "93"],
  ["PK", "Pakistan", "92"],
  ["IN", "Hindistan", "91"],
  ["BD", "Bangladeş", "880"],
  ["LK", "Sri Lanka", "94"],
  ["NP", "Nepal", "977"],
  ["BT", "Butan", "975"],
  ["MM", "Myanmar", "95"],
  ["TH", "Tayland", "66"],
  ["VN", "Vietnam", "84"],
  ["LA", "Laos", "856"],
  ["KH", "Kamboçya", "855"],
  ["MY", "Malezya", "60"],
  ["SG", "Singapur", "65"],
  ["ID", "Endonezya", "62"],
  ["PH", "Filipinler", "63"],
  ["BN", "Brunei", "673"],
  ["TL", "Doğu Timor", "670"],
  ["CN", "Çin", "86"],
  ["HK", "Hong Kong", "852"],
  ["MO", "Makao", "853"],
  ["TW", "Tayvan", "886"],
  ["JP", "Japonya", "81"],
  ["KR", "Güney Kore", "82"],
  ["KP", "Kuzey Kore", "850"],
  ["MN", "Moğolistan", "976"],
  ["IR", "İran", "98"],
  ["IQ", "Irak", "964"],
  ["SY", "Suriye", "963"],
  ["LB", "Lübnan", "961"],
  ["JO", "Ürdün", "962"],
  ["IL", "İsrail", "972"],
  ["PS", "Filistin", "970"],
  ["SA", "Suudi Arabistan", "966"],
  ["YE", "Yemen", "967"],
  ["OM", "Umman", "968"],
  ["AE", "Birleşik Arap Emirlikleri", "971"],
  ["QA", "Katar", "974"],
  ["BH", "Bahreyn", "973"],
  ["KW", "Kuveyt", "965"],
  ["EG", "Mısır", "20"],
  ["LY", "Libya", "218"],
  ["TN", "Tunus", "216"],
  ["DZ", "Cezayir", "213"],
  ["MA", "Fas", "212"],
  ["SD", "Sudan", "249"],
  ["SS", "Güney Sudan", "211"],
  ["ET", "Etiyopya", "251"],
  ["ER", "Eritre", "291"],
  ["DJ", "Cibuti", "253"],
  ["SO", "Somali", "252"],
  ["KE", "Kenya", "254"],
  ["TZ", "Tanzanya", "255"],
  ["UG", "Uganda", "256"],
  ["RW", "Ruanda", "250"],
  ["BI", "Burundi", "257"],
  ["NG", "Nijerya", "234"],
  ["GH", "Gana", "233"],
  ["CI", "Fildişi Sahili", "225"],
  ["SN", "Senegal", "221"],
  ["ML", "Mali", "223"],
  ["NE", "Nijer", "227"],
  ["TD", "Çad", "235"],
  ["CM", "Kamerun", "237"],
  ["CD", "Kongo Demokratik Cumhuriyeti", "243"],
  ["CG", "Kongo Cumhuriyeti", "242"],
  ["GA", "Gabon", "241"],
  ["AO", "Angola", "244"],
  ["ZM", "Zambiya", "260"],
  ["ZW", "Zimbabve", "263"],
  ["MZ", "Mozambik", "258"],
  ["MW", "Malavi", "265"],
  ["NA", "Namibya", "264"],
  ["BW", "Botsvana", "267"],
  ["ZA", "Güney Afrika", "27"],
  ["SZ", "Esvatini", "268"],
  ["LS", "Lesotho", "266"],
  ["MG", "Madagaskar", "261"],
  ["MU", "Mauritius", "230"],
  ["SC", "Seyşeller", "248"],
  ["CV", "Cabo Verde", "238"],
  ["GM", "Gambiya", "220"],
  ["GN", "Gine", "224"],
  ["SL", "Sierra Leone", "232"],
  ["LR", "Liberya", "231"],
  ["TG", "Togo", "228"],
  ["BJ", "Benin", "229"],
  ["BF", "Burkina Faso", "226"],
  ["MR", "Moritanya", "222"],
  ["CA", "Kanada", "1"],
  ["MX", "Meksika", "52"],
  ["BR", "Brezilya", "55"],
  ["AR", "Arjantin", "54"],
  ["CL", "Şili", "56"],
  ["CO", "Kolombiya", "57"],
  ["PE", "Peru", "51"],
  ["VE", "Venezuela", "58"],
  ["EC", "Ekvador", "593"],
  ["BO", "Bolivya", "591"],
  ["PY", "Paraguay", "595"],
  ["UY", "Uruguay", "598"],
  ["GY", "Guyana", "592"],
  ["SR", "Surinam", "597"],
  ["PA", "Panama", "507"],
  ["CR", "Kosta Rika", "506"],
  ["NI", "Nikaragua", "505"],
  ["HN", "Honduras", "504"],
  ["SV", "El Salvador", "503"],
  ["GT", "Guatemala", "502"],
  ["BZ", "Belize", "501"],
  ["CU", "Küba", "53"],
  ["JM", "Jamaika", "1876"],
  ["HT", "Haiti", "509"],
  ["DO", "Dominik Cumhuriyeti", "1809"],
  ["TT", "Trinidad ve Tobago", "1868"],
  ["BS", "Bahamalar", "1242"],
  ["BB", "Barbados", "1246"],
  ["AU", "Avustralya", "61"],
  ["NZ", "Yeni Zelanda", "64"],
  ["FJ", "Fiji", "679"],
  ["PG", "Papua Yeni Gine", "675"],
];

export const COUNTRY_CODES: CountryDialCode[] = RAW.map(
  ([iso2, name, dial]) => ({
    iso2,
    name,
    dial,
    flag: flagFromIso2(iso2),
  }),
);

export const DEFAULT_COUNTRY_ISO2 = "TR";

const ISO2_SET = new Set(COUNTRY_CODES.map((c) => c.iso2));

export function isSupportedCountry(iso2: string): boolean {
  return ISO2_SET.has(iso2);
}

/**
 * Ulke adi, verilen dilde (Intl.DisplayNames). Desteklenmezse
 * listedeki Turkce ada duser. SUNUCUDA cagrilmali: istemci ve
 * sunucunun ICU verisi farkli olabilir, hidrasyon uyusmazligi
 * dogmasin.
 */
export function countryName(iso2: string, intlLocale: string): string {
  try {
    const name = new Intl.DisplayNames([intlLocale], { type: "region" }).of(iso2);
    if (name && name !== iso2) return name;
  } catch {
    // eski ortam — asagidaki yedek
  }
  return COUNTRY_CODES.find((c) => c.iso2 === iso2)?.name ?? iso2;
}

export type CountryOption = { iso2: string; name: string; flag: string };

/** Adres formu icin: Turkiye basta, digerleri dile gore alfabetik. */
export function countryOptions(intlLocale: string): CountryOption[] {
  const all = COUNTRY_CODES.map((c) => ({
    iso2: c.iso2,
    name: countryName(c.iso2, intlLocale),
    flag: c.flag,
  }));
  const [first, ...rest] = all;
  rest.sort((x, y) => x.name.localeCompare(y.name, intlLocale));
  return [first!, ...rest];
}

/** Telefon: E.164 bicimindeki numaradan ulke koduna (en uzun esleme). */
export function splitInternationalPhone(
  value: string,
): { iso2: string; national: string } | null {
  if (!value.startsWith("+")) return null;
  const digits = value.slice(1);
  let best: CountryDialCode | null = null;
  for (const c of COUNTRY_CODES) {
    if (digits.startsWith(c.dial) && (!best || c.dial.length > best.dial.length)) {
      best = c;
    }
  }
  return best ? { iso2: best.iso2, national: digits.slice(best.dial.length) } : null;
}
