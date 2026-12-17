/* ============================================================
   OKEY ROGUELIKE — Oyun Motoru (UI'dan bağımsız saf mantık)
   Kaynak: OKEY_Roguelike_GDD_v3.docx
   Kapsam: Bölüm 2 (2.7 işlek, 2.9 okey dahil), 3 (3.7 işleme dahil),
           4, 5 (stage yapısı, boss), 6 (normal+boss coin, store,
           6.5b tüketilebilirler, 6.5c özel normal taşlar),
           7 (backup slot + deste jokerleri dahil),
           8–12'den 75 joker, 13 (4 boss tipi)
   Kalanlar için bkz. proje özeti.
   ============================================================ */

const COLORS = ['red', 'blue', 'yellow', 'black'];
const COLOR_TR = { red: 'Kırmızı', blue: 'Mavi', yellow: 'Sarı', black: 'Siyah' };
/* Kombinasyon türlerinin TR adı — motorun ürettiği bildirimlerde kullanılır
   (i18n katmanı bunları EV kalıplarıyla İngilizceye çevirir). */
const TYPE_TR = { per: 'Per', sirali: 'Sıralı', cift: 'Çift' };

/* GDD 4.2 v3 (2026-07-09 sıfırdan denge):
   Tablo artık açık bir formülden türetilir ve tek ödül ekseni budur —
   "çok grup açma" davranışını YALNIZ bu tablo ödüllendirir
   (sabit puan bonusu yok; MULTI_RAW_BONUS kalıcı olarak kaldırıldı).
   Formül: per[n]  = 2.0 × 1.15^(n-1)  (her basamak +%15)
           cift[n] = 2.2 × 1.115^(n-1) (taban önde, büyüme yavaş —
           çift ham puanı küçüktür, 7 Çift ayrıca rekor bonusu taşır)
   1→7 arası toplam büyüme ~2.2x': per 2.0→4.6, çift 2.2→4.2. */
const CARPAN_TABLE = {
  cift: [2.2, 2.5, 2.8, 3.1, 3.4, 3.8, 4.2],
  per:  [2.0, 2.3, 2.7, 3.1, 3.5, 4.0, 4.6],
};

/* Toplam stage sayısı — run bu kadar stage sonunda tamamlanır.
   Geçmiş: 8 → 6 (2026-07-09) → 8 (Playtest 7, Grup I). Kullanıcı gerekçesi:
   oyun özellikle güçlü joker gruplarıyla çok kolay bitiyordu; run
   uzadı ve son stage'ler (6-8) gerçek meydan okuma bandına çekildi. */
const TOTAL_STAGES = 8;

/* ==========================================================================
   MADDE D4 (kullanıcı kararı 2026-09-09) — RUN MODLARI
   Oyunun ikinci bir oynanış uzunluğu var: "Hızlı Run". `ui.js`teki MODES
   kaydı yalnız bir KİLİT defteridir (hangi mod açık); oynanışı belirleyen
   sayılar burada, motorda durur — iki yer birbirine karışmasın.

   ⚠ HIZLI RUN KİLİTLİ DEĞİLDİR (kullanıcı kararı): ilk run'dan itibaren
   seçilebilir. `ui.js` MODES kaydında `requires: null` ile yazılıdır.

   Her alanın gerekçesi:
   · stages 4        — run 24 raund yerine 12 raund.

   ┌── PLAYTEST 26 · MADDE D — DENGE REVİZYONU (kullanıcı kararları 2026-09-09)
   │ ÖLÇÜM (tools/sim_p7.js botu, 120 run/hücre, R1/R2/BOSS geçiş oranı):
   │     temel:  99/95/69 → 100/93/60 → 100/89/36 → 98/83/17
   │     hızlı:  87/33/ 2 →  73/11/ 0 →  52/ 0/ 1 → 11/ 0/ 0
   │ Yani mod "2 raunddan ileri gidilmiyor" durumundaydı.
   │
   │ KÖK NEDEN — hedefler ikiye katlandı ama OYUNCU GÜCÜ AYNI KALDI.
   │ Aynı bot iki modda da aynı puanı üretiyordu (S1 boss medyanı: temel
   │ 479, hızlı 457), çünkü el büyüklüğü, stage başına yükseltme sayısı ve
   │ store temposu birebir aynıydı. Somut hâli: hızlı S1 boss hedefi (800)
   │ ≈ temel S3 boss hedefi (810) — ama oyuncuda S1 gücü vardı (15 taş,
   │ 0 yükseltme). Verilen telafi (2 joker + ×1.5 coin) TUR İÇİ puana
   │ değil run boyu birikime dokunuyordu, run ise zaten yarı uzunlukta.
   │ Ölçüldü: hedef tablosu sabitken el+2 · çarpan+0.5 · joker 3 birlikte
   │ uygulansa bile S1 boss ancak %9-16'ya çıkıyordu.
   │ Bu yüzden düzeltme İKİ TARAFLI: hedef eğimi indi VE güç yükseldi.
   └──────────────────────────────────────────────────────────────────────

   · targets         — ⚠ P50 (2026-09-14): S1 400/590/800, ×1.23/stage, S4
                       1495 sabit — aşağıdaki gerekçe 2026-09-09 sürümüne aittir.
                       S1 340/500/680, sonrası ×1.30/stage (eski: S1
                       400/600/800 ve ×1.5). İki değişiklik de kullanıcı
                       kararı. S1 satırı indi çünkü sabit kaldığında modun
                       EN SERT kapısı ilk stage'in boss'u oluyordu — zorluk
                       eğrisi baştan tepe yapıyordu. Eğim 1.5'ten 1.30'a
                       indi çünkü bileşik büyüme S4'ü (2700) botun tavanının
                       (~1000 medyan) neredeyse üç katına çıkarıyordu.
                       Temel run'ın ilk 4 stage'ine göre boss oranları:
                       ×1.70 · ×1.55 · ×1.42 · ×1.29 — yani her yerde
                       belirgin daha zor, ama fark run ilerledikçe kapanır
                       (oyuncu güç paketiyle hedefi yakalar).
                       "Nefes kuralı" (yeni stage R1 < önceki stage boss'u)
                       her adımda sağlanır: 440<680 · 575<885 · 750<1150.
   · handBonus 2     — P53 sonrası: el 21/23/25/27 yerine 23/25/27/29
                       (MAX_HAND tavanı 35, aynen işler). En doğrudan
                       kaldıraç: hedefin ikiye katlandığı eksen taş
                       sayısıdır — daha çok taş, hem ham puanı hem çarpan
                       basamağını büyütür.
   · startPermMult   — run kalıcı çarpanı 0 yerine +0.5 başlar. Kullanıcının
       0.5             istediği "çarpan tablosuna taban bonusu" budur:
                       tabloya dokunmadan her açılıma sabit bir taban ekler.
   · coinMult 1      — taban + aşım bonusuna uygulanır (stage ölçeği ayrıca
                       işler, joker coinleri hariçtir — tıpkı stageCoinScale
                       gibi). 2026-09-09'da ×1.5'ti (run yarı uzunlukta →
                       toplam kazancı kısmen telafi); P50'de (2026-09-14)
                       kullanıcı kararıyla ×1: ekonomi normal run'la aynı test edilecek.
   · priceMult 1.0   — %10 zam KALDIRILDI (kullanıcı: "şimdilik %10, sonra
                       test üzerinden değiştireceğim" demişti; test geldi).
                       Havuz Legendary/Mythic'e açılınca zam, kullanıcının
                       açık isteğiyle ("oyuncu onları alabilsin, parasızlıktan
                       alamama sorunu olmasın") doğrudan çelişiyordu.
   · curveStretch    — STORE NADİRLİK EĞRİSİ DE STAGE'E GÖRE GERİLİR.
                       RARITY_CURVE 8 stage için yazılmıştır; 4 stage'lik run
                       onu düz okursa yalnız ilk 4 satır kullanılır ve oyuncu
                       Legendary/Mythic'i HİÇ görmez (C1-C4'te legendary payı
                       %1.2-15). Stage, boss eşlemesindeki AYNI kuralla
                       8'lik eğrideki karşılığına taşınır: 4 stage → 2,4,6,8.
                       Böylece kısa run kendi uzunluğuna göre olgunlaşır.
   · openJokers 3    — run başında çark ÜÇ kez döner (eski: 2).
   · openRarity      — %20 Common · %45 Rare · %35 Legendary (eski: düz
                       %33/%33/%33). Kötü açılış ihtimalini düşürür, tavanı
                       çok değiştirmez. Mythic ve Epic (boss ödülü) HARİÇ.
   ========================================================================== */
/* P71 — Kumarhane FİNAL hedefi: uzman botla kalibre edildi (6000 run, KATLA=smart).
   Finale gelenlerin karışık bahisle ≈%50'si, Güvenli ile ≈%32'si geçer; 2320'de
   %93'tü (çok kolaydı). Kullanıcı onayı 2026-10-06; bahis çarpanı bunun üstüne biner.
   RUN_MODES.targets içinde okunduğu için tablodan ÖNCE tanımlı olmak zorunda
   (const TDZ); final boss tanımı BOSSES'in altında. */
const FINAL_TARGET = 5200;   // P71 — bot ölçümüyle kalibre (BET=mix final geçiş ≈%50)
/* kullanıcı 2026-10-29: eş Orion'un açılımı her şeyle (çarpanlar, jokerler) etkileşir ama YARI gücüyle */
let PARTNER_SHARE = +((typeof process !== 'undefined' && process.env && process.env.PARTNER_SHARE) || 0.5);
let PARTNER_MODE = (typeof process !== 'undefined' && process.env && process.env.PARTNER_MODE) || 'full';   // eş Orion puanlama ('belt' = eski kural, ölçüm kolu)
const LADY_REFILL_TO = 21;   // P71 — tur başı çekişte el bu sayıya tamamlanır
const LADY_STAR_MULT = 2;    // P71 — Sahnenin Yıldızı: seçilen jokerin katkısı ×2 (denge kolu)
/* LANETLİ BOYUT — final boss Lanetli Çocuk (rapor §Final boss, Aşama 6). Tek raundluk S7.
   Faz 1 İllüzyon Gözlükleri: tek turlarda taş sayıları tur başında 2 sn görünür, sonra yalnız renk kalır; o tur en çok 2
          geçersiz deneme (sonra o tur açılım yok).
   Faz 2 Dokunaç Kilidi: puan hedefin yarısını geçince elin en yüksek 3 taşı 2 tur ne açılır ne atılır.
   Faz 3 Nihai Feda: hedefi geçen açılımda (bir kez) en yüksek nadirlikteki değnek kırılır (yoksa en değerli joker),
          puan kalır, hedef %20 artar, son turdaysa +1 tur. Hedef botla (COCUK.target). */
const COCUK = { target: (typeof process !== 'undefined' && process.env && +process.env.COCUK_T) || 5600, fogTries: 2, fogShowMs: 2000, lockAt: 0.5, lockTiles: 3, lockTurns: 2, fedaMult: 1.2 };
/* Final jokeri OYUNCAK KUTUSU: atılan taşlar işlek yerine kutuya (en çok 6, dolunca en eskisi düşer); kutuda Per/Sıralı
   oluşunca sonraki açılıma eklenir, katkısı kutu çarpanıyla (×3'ten başlar, her grupta +1, run boyu kartta) büyür.
   Kutu raundlar arası korunur (yeni destedeki aynı yüzler kutuya alınır). Ölçüm (300 run, Kozmik, FORCE_JOKER): raporun ×2'si
   + raundluk kutu = dead kart (2.50, taban 2.98); kutu korununca ×2 3.44, ×3 3.94 (Lady Luck 3.87) — kutuya bilerek atan bot;
   gelişigüzel atan 2.92. */
const OYUNCAK = { cap: 6, multStart: (typeof process !== 'undefined' && process.env && +process.env.TOY_START) || 3, multStep: (typeof process !== 'undefined' && process.env && +process.env.TOY_STEP) || 1 };
const LADY_USES = 6;         // P71 — boss jokerlerinin (2–4) belirgin şekilde üstü
/* P90 — TEMEL RUN FİNALİ · ORION (spec 2026-10-11). Değerler uzman botla
   kalibre edilir (S8'i geçenlerin ≈%50'si finali geçmeli). */
const ORION_FLOOR = 5700;                 // taban hedef (S8 boss 4900'ün üstü · P105: 4200 → 5700, aynı ×1.16 oran)
const ORION_TURN_MULT = [8, 10, 13, 17];   // Orion'un açılım çarpanı, tur tur büyür (P90 ölçüm: final geçiş temiz %63 · kurtarmalı %47 — kullanıcı B'yi seçti)
const ORION_HAND = 21;                    // Orion'un (rakip ya da eş) eli
const ORION_DRAW = { race: 5, partner: 5 };   // tur başı çekiş: finalde de jokerdeki eşte de oyuncu kadar (kullanıcı kararı 2026-10-11; eş 5 → güç ≈ Lady Luck ×2, bilerek seçildi)
const BELT_K = { 1: 1.5, 2: 2, 3: 4 };    // Orion'un Kemeri: ★ · ★★ · ★★★
/* P105 (kullanıcı: "2 raundda ★★ fazla güçlü, oyunu kırıyor") — ★★ 3 raundda, ★★★ ORION'UN ÖMRÜ (6 raund)
   dolunca: yani yalnız Orion'un geldiği ilk raunddan beri hiç değiştirilmeden bağlı kalan joker ustalaşır. */
const BELT_TWO_AT = 3, BELT_FULL_AT = LADY_USES;  // yıldız için kemerde geçen raund (eski 2 / 4)
/* P71 — puanı _calcOpening'deki ÖZEL bloklardan gelen jokerler (effect()
   fonksiyonu olmayanlar). Yıldız adayı = effect() olan + bu liste. */
const STAR_SCORE_KEYS = ['ankaKusu', 'ayna', 'ejderha', 'godzilla', 'katalizor', 'kirby', 'kumarbaz',
  'medusa', 'misunderstood', 'otekiDunya', 'rulet', 'hileliZar', 'terazi', 'terziIgne', 'tradeJokeri', 'truva',
  'ucuncuTeker', 'vampir', 'yankee', 'yasakElma', 'zincir', 'ritim'];
const RUN_MODES = {
  base: {
    key: 'base',
    stages: TOTAL_STAGES,
    targets: null,          // null → STAGE_TARGETS (temel tablo)
    coinMult: 1,
    priceMult: 1,
    handBonus: 0,
    startPermMult: 0,
    curveStretch: false,
    finalBoss: 'orion',     // P90 — 8 stage'in ÜSTÜNE tek raundluk FİNAL (stages 8 kalır: eğri onu okur)
    /* P53 · GRUP D (kullanıcı kararı 2026-09-19) — NORMAL RUN AÇILIŞ JOKERİ
       ALMAZ. P52'de erken oyunu yumuşatmak için 1 Common joker veriliyordu
       (openJokers: 1, openRarity {common:1}); P53'te aynı yumuşatma çok daha
       büyük bir kaldıraçla geliyor: başlangıç eli 15 → 21. Normal run artık
       BOŞ joker slotuyla başlar, ilk jokerini store'dan alır.
       ⚠ Hızlı Run'ın 3 açılış jokeri BİLE İSTEYEREK duruyor (kısa run'ın güç
       paketi); yalnız `base` modu değişti. */
    openJokers: 0,
    openRarity: null,
  },
  hizli: {
    key: 'hizli',
    stages: 4,
    /* P50 (2026-09-14, kullanıcı: "hızlı run 400 ile başlasın, bütün tablo
       orantılı") — zemin R1 400 (S1 şekli 0.50 / 0.735 korunur → boss 800),
       tavan S4 boss 1495 sabit: adım (1495/800)^(1/3) ≈ 1.23 (eski 1.30).
       Nefes: 495<800 · 610<985 · 750<1215. */
    /* P53 · GRUP C (2026-09-19) — YENİDEN KALİBRE EDİLDİ (zorunlu).
       Gruplar A+B `handSizeFor`'u değiştirdi; hızlı run da onu okur
       (handBonus 2 üstüne biner) → eli 17/19/21/21 iken 23/25/27/29 oldu.
       Eski tabloyla ölçüm (100 run, tutumlu): boss %72/75/64/69,
       "1. turda kazanma" %24-65 — mod fiilen oynanmıyordu.
       Yeni boss ekseni: 1080 · 1490 · 1880 · 2230 (adım ×1.38 · 1.26 · 1.19,
       temel run'la aynı "öne yüklü" şekil). Raund oranları artık stage'le
       açılıyor: R1 boss×0.50 → 0.66, R2 boss×0.75 → 0.84.
       ⚠ P50'de kullanıcının sabitlediği S4 boss 1495 tavanı KORUNAMADI: yeni
       elde bot onu %69 geçiyordu. Ölçüm (100 run, tutumlu): boss %50/59/48/39.
       Nefes: 825<1080 · 1140<1490 · 1470<1880. */
    /* P58 · KUMARHANE (2026-10-02) — tablo ×0.80. Raund arası store kalkınca
       oyuncu S1 boss'una store görmeden giriyor (eski modda 2 store vardı):
       eski tabloyla Güvenli oynayan uzman bot S1 boss %43, run bitirme %3
       (eski Hızlı Run %67 / %7). ×0.80 + stage sonu store +2 raf ile
       Güvenli %12 run bitirir. Nefes: 660<865 · 910<1190 · 1175<1505.
       Bahsin kendisi bu tablonun ÜSTÜNE çarpar (×1 / ×1.5 / ×2). */
    targets: [
      /* denetim3 #48 (kullanıcı kararı 2026-10-23, "k6: daha sert") — "ilerledikçe kolaylaşıyor":
         geç oyunda güç hızlı büyüdüğü için S2 sonrası hedefler %8-20 arttı, S1 boss 850 → 800.
         Uzman bot (değnekli, 600 run): S1 boss %50→%60 · S2 %76→%69 · S3 %72→%63 · final %43→%39 ·
         run kazanma %6 aynı. Önceki tablo: S1 850 · S2 750/950/1200 · S3 1100/1200/1500 · S4 1350/1500/1800. */
      [ 450,  650,  800],       // S1   (eski 540 · 810 · 1080 · P105 yuvarlak: 430 · 650 · 865)
      /* denetim (kullanıcı kararı 2026-10-22) — Kozmik'teki R1 kuralı: yeni stage'in R1'i önceki
         stage'in R2'sinden yüksek, boss'undan düşük (eski R1: S2 650 · S3 900 · S4 1200). Bot:
         run kazanma %4.2 → %3.9 (4000 run, gürültü içinde), R1 geçişi S3 %98 → %95. */
      [ 750, 1000, 1300],       // S2   (eski 825 · 1160 · 1490 · P105: 660 · 930 · 1190)
      [1250, 1500, 1700],       // S3   (eski 1140 · 1525 · 1880 · P105: 910 · 1220 · 1505)
      [1650, 1900, 2150],       // S4   (eski 1470 · 1875 · 2230 · P105: 1175 · 1500 · 1785)
      [1200, 1500, FINAL_TARGET],   // S5 FİNAL — yalnız 3. sütun kullanılır (P71)
    ],
    /* P50 — kullanıcı: "coin kazancını arttırmayalım, normal run'daki gibi
       test edeceğim". ×1.5 → ×1. Diğer güç paketi (el +2, +0.5x, 3 açılış
       jokeri, gerilen nadirlik eğrisi) aynen duruyor. */
    /* P61 · DENGE (kullanıcı kararı 2026-10-04: "oyun basit olmasın, imkânsız da
       olmasın"; seçilen paket "P3 + coin ×0.35"). Uzman bot, karışık bahis, run bitirme:
         bugün %10.0 (Güvenli %11.2) · store'a 176 coinle girip 148'ini HARCAYAMIYORDU
         2 açılış jokeri            %6.8   — erken gücü en çok kesen tek ayar
         + açılışta az Legendary    %5.2
         + stage'e göre ödül (P3)   %5.9 (Güvenli %9.0) — gücü ilk stage'den sonraya kaydırır
         + coin ×0.35 (SEÇİLEN)     %6.1 (Güvenli %8.0) — store 76 → 50 coin; harcama kararı geri geldi
         + başlangıç +0.5x (P4)     %3.3 — reddedildi (imkânsıza yakın) */
    coinMult: 0.35,
    priceMult: 1.0,
    handBonus: 2,
    /* P58 · Grup C (kullanıcı kararı 2026-10-02) — mod KUMARHANE RUN oldu
       (anahtar kayıt/kilit uyumu için 'hizli' kaldı). Başlangıç çarpanı
       +0.5x → +1.0x; el +2 ve 3 açılış jokeri aynen. Bkz. BETS. */
    startPermMult: 1.0,
    kumarhane: true,
    stageStore: true,       // store yalnız stage sonunda (raund arası store yok) — Lanetli Boyut da kullanır
    storeBonus: 2,          // P58 — stage sonu store'unda +2 joker rafı (raund arası store yok)
    finalBoss: 'ladyLuck',  // P71 — 4 stage'in ÜSTÜNE eklenen tek raundluk FİNAL (stages 4 kalır: eğri onu okur)
    curveStretch: true,
    openJokers: 2,                                              // P61: 3 → 2
    openRarity: { common: 0.35, rare: 0.50, legendary: 0.15 },  // P61: eskisi %20 / %45 / %35
  },
  /* LANETLİ RUN (yeniden kurgu 2026-12-05/11, docs/LANETLI_RUN_TASARIM.md): 5 stage + FİNAL stage = 6 haritalı stage.
     Her stage haritası: boss'tan önce 3 adım; raund hedefi haritadaki adıma göre (adım 1 = R1, 2 = R1/R2 ortası,
     3 = R2). Final stage'in raundları 6. satırdan, boss'u Lanetli Çocuk. El/nadirlik eğrisi 6 stage'e göre gerilir. */
  lanetli: {
    key: 'lanetli',
    stages: 5,
    curveN: 6,
    targets: [
      [ 300,  500,  750],
      [ 650,  850, 1050],
      [ 900, 1100, 1400],
      [1250, 1600, 1950],
      [1800, 2350, 2850],
      [2600, 3300, COCUK.target],   // S6 FİNAL — raundları 2600 / 3300, boss Lanetli Çocuk
    ],
    coinMult: 1.7,   // denge 2026-12-11: yalnız boss dışı raundlara (stage başına raund ~3 → ~2)
    priceMult: 1,
    handBonus: 0,
    startPermMult: 0,
    curveStretch: true,
    stageStore: false,
    lanetli: true,
    finalBoss: 'lanetliCocuk',
    /* açılış jokeri yok (kullanıcı 2026-12-14: Kumarhane'nin açılış çarkı/jokeri bu moda girmez) */
    openJokers: 0,
  },
};
/* LANETLİ RUN (yeniden kurgu, kullanıcı kararları 2026-12-04/05, denge planı 2026-12-11 — docs/LANETLI_RUN_TASARIM.md).
   Lanet 0-10: hedef ve raund coin'i seviye başına +%10; her raund ceil(lanet/2) Lanet Taşı ilk çekişlere karışır.
   Eşikler: 3 Kuru El (4 taş çekilir) + Kan Pazarı (store +%30) / Kanlı Açılım (her açılım +1.0x) ·
            6 Kısa Gece (3 tur) / Son Nefes (son tur gruplar ×2) ·
            9 Okeysiz + Çürüyen Jokerler (her raund 2 yaşlanır) / Lanetin Efendisi (Lanet Taşı okey gibi). */
const CURSE = { max: 10, targetPer: 0.10, coinPer: 0.10, tileZone: 15, tileIslek: 0.15, tileIslekVal: 10,
  th1: 3, th2: 6, th3: 9, kuruElDraw: 1, kanPazari: 0.30, kanliAcilim: 1.0, kisaGece: 3, sonNefes: 2, curuyenAge: 1,
  eliteMult: 1.3, legBase: 0.20, legPer: 0.05, pinarPrice: 8, pinarMax: 2, buyBase: 10, buyPer: 2 };
/* STAGE HARİTASI (M1): boss'tan önce 3 satır × 3 şerit; her düğümden sonraki satırda 2 düğüme gidilir. */
/* roundScale: boss dışı raund hedefi tablonun ×0.8'i (raund kaybı run'ı bitirir; raund oynamak ölüm riski olarak cezalanmasın) */
const LMAP = { roundScale: 0.8, rows: 3, lanes: 3, w: { raund: 40, elit: 15, olay: 15, store: 15, pinar: 10, sunak: 8 } };
/* ADAK SUNAĞI (e): 3 kart (2 kısa → Rare, 1 kalıcı → Legendary), yalnız biri alınır. */
const ALTAR = { rounds: 2, turCut: 1, handShort: 2, coinPct: 0.3, curseShort: 2, handPerm: 1, slotCut: 1,
  minTurns: 2, minHand: 17, minSlots: 3 };
/* OLAYLAR (d): havuz 4 (kullanıcı 2026-12-16: Unutulmuş Mezar, Kara Ayna, Kan Kuyusu, Lanetli Hediye kalktı), run'da tekrar yok. Mini oyun girişi E = 6 + 2 × stage coin ya da lanet +1.
   Merdiven / Kayıp Okey basamakları E'nin katı (simülasyon: iyi oyunda beklenen değer ≈ E + 6..15). */
const LEVENT = {
  pool: ['merdiven', 'hafiza', 'kayipOkey', 'kanliPazarlik'],
  mini: ['merdiven', 'hafiza', 'kayipOkey'],
  entryBase: 6, entryPer: 2,
  ladder: [2, 3.5, 5, 7, 7, 7],        // basamak coin'i × E; 3. basamak lanet −1, 5. Rare, 6. Legendary seçimi
  merdivenCurse: 2, hafizaMoves: 5, kayipCups: [3, 4, 5, 5, 5, 5],
  pazarlikMult: 3, pazarlikCurse: 2,
};
/* LANETLİ EŞYALAR — yalnız Lanetli Run'da çıkar; elde tutulan her lanetli joker laneti 1 fazla sayar. */
const CURSED2 = { mumFlames: 8, mumMult: 1.5, mumCurse: 2, fosilPer: 1.0, rehinCost: 0.25, rehinMult: 8.0,
  kabusOpen: 2.0, kuklaK: 5, kuklaAge: 0, tefeciMax: 2, tefeciCoin: 3, aynaK: 2, kiyametK: 3, kiyametLock: 2, yirtikCut: 0.25,
  kanEasy: 0.4, kanHard: 0.4, kanLose: 0.5, anomOpen: 2.0 };
/* kullanıcı 2026-12-05 (f/g): Kan Kadehi elindeki Lanet Taşlarını coin'e çevirir, Lanet Kalbi onları okey yapar;
   Mezarcı Lanet Taşı gömer (her raund 1 Lanet Taşı fazla), Fısıltı tutulan Lanet Taşı başına çarpan verir. */
const CURSED = { sungerPer: 0.8, tacPer: 1.0, kadehPer: 6, alevK: 2, kemiklerShift: 2, mezarciPer: 2.0, fisiltiPer: 1.0, mezarciExtra: 1 };
function runModeOf(s) {
  return RUN_MODES[s?.runMode] || RUN_MODES.base;
}

/* ==========================================================================
   P58 · GRUP C — KUMARHANE RUN (kullanıcı kararları 2026-10-02)
   · Her raund (boss dahil) el GÖRÜLMEDEN bahis seçilir (kör bahis).
   · Raund aralarında store YOK: coin kasada birikir; store yalnız STAGE
     SONUNDA (boss sonrası) açılır ve +KUMAR_STORE_BONUS joker rafı taşır.
   · KATLA: hedef bir AÇILIMLA tutunca ve önde tur varken "kasada kal /
     katla" sorulur. Katlarsan hedef ×2; tutarsa bahis ödülü ×2, tutmazsa
     yalnız katlama ödülü yanar — raund yine kazanılmış sayılır.
   · Kaybetmek Game Over (can yok).
   Ödül sayıları bot ölçümüyle seçildi (GDD 22.1b-15).
   ========================================================================== */
const BETS = {
  guvenli: { key: 'guvenli', name: 'Güvenli', targetMult: 1,   coinMult: 1, picks: 0, pick: null,        perm: 0 },
  /* P61 — ödül stage'e göre büyür (permByStage / pickByStage, bkz. betReward) */
  riskli:  { key: 'riskli',  name: 'Riskli',  targetMult: 1.5, coinMult: 2, picks: 1, pick: 'any',       perm: 0.5,
    permByStage: [0.25, 0.5, 0.75, 1.0], pickByStage: ['low', 'any', 'any', 'any'] },
  olumcul: { key: 'olumcul', name: 'Ölümcül', targetMult: 2,   coinMult: 3, picks: 1, pick: 'legendary', perm: 1.0,
    permByStage: [0.5, 1.0, 1.5, 2.0], pickByStage: ['rare', 'legendary', 'legendary', 'legendary'] },
};
/* ÖDÜL KALİBRASYONU (uzman bot, 800 run, KATLA=smart, run bitirme):
     ilk öneri  (Riskli +0x,   Ölümcül +0.5x): Güvenli %13 · Riskli %3  · Ölümcül %4  — risk cezalı
     hafif      (+0.25x / +1.0x)              : %13 · %9  · %10 · karışık %11       — risk nötr
     güçlü      (+0.5x / +1.5x + 2 seçim)     : %13 · %16 · %23                     — "hep Ölümcül" tek doğru
     SEÇİLEN    (+0.5x / +1.0x)               : %12 · %18 · %9  · karışık %11
   Seçilenle Riskli ödüllendirilir; Ölümcül erken oynanırsa çok tehlikelidir
   (S1 R1 %74) ama güçlü kadroyla geç oyunda en yüksek getiriyi verir —
   "ne zaman yükselteyim" kararı açık kalır. */
const BET_KEYS = ['guvenli', 'riskli', 'olumcul'];
/* Katla tutarsa bahis ödülünün katsayısı (coin, kalıcı çarpan, seçim sayısı).
   Nesne içinde: denge araçları bellekte değiştirebilsin. */
const KATLA = { reward: 2 };
const BET_PICK_CHOICES = 3;

/* ==========================================================================
   P61 · KUMARHANE HİSSİ (kullanıcı kararları 2026-10-04)
   · YAN BAHİS: el dağıtıldıktan sonra, ilk hamleden önce 3 teklif; birine
     SIDE_STAKE coin yatırılır. Raund kazanılır VE koşul tutarsa
     stake × (oran + 1) geri ödenir. Oranlar bot ölçümüyle (her koşulun
     kazanılan raundlardaki gerçek sıklığı) hafif oyuncu lehine seçildi.
   · BLACKJACK (2026-10-28, Yüksek mi Alçak mı'nın yerine): kazanılan raundun
     sonunda isteğe bağlı; ortaya YALNIZ o raundun coin kazancı konur (bkz. BJ).
   ========================================================================== */
const SIDE_STAKE = 5;
const SIDE_OFFERS = 3;
/* ORAN KALİBRASYONU (uzman bot, Kumarhane, 400 run · 2063 kazanılan raund):
   koşulun kazanılan raundlardaki sıklığı p → oran ≈ 1.1/p − 1 (tam sayıya),
   yani ortalama elde beklenen getiri hafif artı; eli okuyup doğru teklifi
   seçen oyuncu daha fazla kazanır.
     4'lü Per %20.8 → 4:1 · 5'li Sıralı %10.4 → 9:1 · 5+ grup (bot
     biriktirir: %81 — insan için çok daha zor) → 2:1 · hedef ×1.5 %25.9 → 3:1
     · okeysiz %43.6 → 2:1 · 1. turda bitiş %21.7 → 4:1 · Çift %30.7 → 3:1
   İlk sürümde "3+ grup" (%100) ve "en geç 2. tur" (%57) bedava
   paraydı → eşikler 5+ ve 1. tur oldu. */
const SIDE_BETS = {
  per4:    { key: 'per4',    name: "4'lü Per açarım",                  odds: 4 },
  sirali5: { key: 'sirali5', name: "5'li Sıralı açarım",               odds: 9 },
  combo5:  { key: 'combo5',  name: 'Tek açılımda 5+ grup açarım', odds: 2 },
  big:     { key: 'big',     name: 'Hedefin 1.5 katını yaparım',         odds: 3 },
  noOkey:  { key: 'noOkey',  name: 'Okeyi hiç kullanmadan kazanırım',    odds: 2 },
  fast:    { key: 'fast',    name: 'Raundu 1. turda bitiririm',          odds: 4 },
  cift:    { key: 'cift',    name: 'Çift açarak kazanırım',              odds: 3 },
};
const SIDE_KEYS = Object.keys(SIDE_BETS);
/* BLACKJACK (kullanıcı kararı 2026-10-28 — Yüksek mi Alçak mı'nın yerine): kazanılan raundun sonunda
   isteğe bağlı; bahis = o raundun coin kazancı (coinReport.net). Taş değerleri: 2-10 kendi sayısı,
   11-13 = 10, 1 = 1 ya da 11 (as), okey eli 21'e en çok yaklaştıran değer. Oyuncuya 2 açık taş,
   Kasa'ya 1 açık 1 kapalı. Taş Çek / Dur / Katla (yalnız ilk iki taşta: bahis ×2, tek taş, durur).
   Kasa 17'ye kadar çeker (17'de durur). Ödeme: kazanç +bahis, Blackjack (ilk iki taş 21) +1.5×bahis,
   eşitlik 0, kayıp −bahis. Taşlar 106'lık okey destesinden (2 sahte değil gerçek okey ≈ %1.9). */
/* Kasa 17'de durur (kullanıcı kararı 2026-10-28, klasik kural). Ölçüm (bj_sim, 200k el, temel strateji):
   17'de dur → oyuncu −%3.8/el (Kasa da okey çekebildiği için klasikten sert); 19'a kadar çeksin önerisi (+%5.1) reddedildi. */
const BJ = { dealerStand: 17, bjPay: 1.5, okeyP: 2 / 106 };
function bjValue(tiles) {
  let sum = 0, aces = 0, okeys = 0;
  for (const t of tiles) {
    if (t.okey) { okeys++; continue; }
    if (t.number === 1) { aces++; sum += 1; } else sum += Math.min(10, t.number);
  }
  let soft = false;
  if (aces && sum + 10 <= 21) { sum += 10; soft = true; }
  for (let i = 0; i < okeys; i++) {
    const room = 21 - sum - (okeys - 1 - i);   // kalan okeylere en az 1'er bırak
    const v = Math.max(1, Math.min(11, room));
    sum += v;
  }
  return { total: sum, soft: soft || okeys > 0 };
}
const FIS_USTASI_MULT = 0.2;
/* P69 — Rulet artık taş başına: açılımdaki seçilen renk taşı başına +RULET_PER;
   o renkten hiç taş yoksa −RULET_MISS (eski "en çok o renk" şartı büyük
   açılımlarda nadiren tutuyordu, ölçülen katkı ≈0). */
const RULET_PER = 0.3;
const RULET_HIT = RULET_PER;   // eski ad (dışa aktarım uyumu)
const RULET_MISS = 1.0;
/* P69 — Kumarhane'de store yalnız stage sonunda açıldığı için coin büyük ölçüde
   birikip kalıyor; yalnız coin veren jokerler (ilk sürüm Krupiye ×2, Hileli Zar
   +0.25 çarpan, Martingale ×2^n) coin girişini +20…+54 artırdı ama ulaşılan
   stage'i hiç değiştirmedi. Bu yüzden üçüne de KALICI ÇARPAN ayağı eklendi. */
const KRUPIYE_MULT = 2;          // tutan bahsin ödülü ×2
const KRUPIYE_SAFE_PERM = 0.35;  // Güvenli bahis tutunca da kalıcı çarpan
const MARTINGALE_CAP = 3;        // ödeme en çok 2³ = ×8
const MARTINGALE_PERM = 0.2;     // tutunca kalıcı +0.2x × katlanma (×1/×2/×4/×8)
/* denetim3 #29 (kullanıcı kararı) — Hileli Zar: her tur zar (1-13); açılımdaki o sayıdaki her taş
   +HILELI_ZAR_BASE; raund başına 1 hile (zarı istediğin sayıya çevir), her hile taş başına bonusu
   kalıcı +HILELI_ZAR_GROW büyütür. Hi-Lo bağı (doğru tahmin +0.08x, geri al) kalktı. */
const HILELI_ZAR_BASE = 0.4, HILELI_ZAR_GROW = 0.05;
const SANSLI_ZAR_MIN = 5;   // 5-6 kurtarır (1/3)

/* PLAYTEST 26 · MADDE D — STAGE'İ 8'LİK EĞRİYE TAŞI.
   Oyunun iki tablosu 8 stage için yazılmıştır: BOSS_STAGE_WEIGHTS ve
   RARITY_CURVE. 4 stage'lik run bunları DÜZ okursa iki tabloda da yalnız
   ilk yarı kullanılır — final boss orta kademe bir boss olur, store ise
   run boyunca C1-C4 bandında (Legendary %1.2-15) kalır. Eşleme her ikisi
   için de aynı olmalıdır, bu yüzden formül tek yere alındı:
       4 stage → 2, 4, 6, 8
   Temel run'da (stages == TOTAL_STAGES) sonuç stage'in kendisidir. */
function curveStage(s, stage) {
  const m = runModeOf(s);
  const n = m.curveN || m.stages || TOTAL_STAGES;
  if (!m.curveStretch || n === TOTAL_STAGES) return stage;
  return Math.round(stage * TOTAL_STAGES / n);
}

/* ==========================================================================
   MADDE D3 (kullanıcı kararı 2026-09-09) — RUN SONU ÖZETİ SAYAÇLARI
   Coin akışı motorda 38 ayrı noktada değişiyordu ve hiçbiri sayılmıyordu;
   yani "run boyunca ne kazandım, ne harcadım" sorusunun cevabı yoktu.
   Bu iki fonksiyon o 38 noktanın TEK GEÇİDİ hâline getirildi.

   Neden Game metodu DEĞİL de modül fonksiyonu: coin değişimlerinin bir
   kısmı Tüccar tekliflerinin `apply(s, G)` kapanışlarında yaşıyor ve
   orada `this` Game değildir. Modül fonksiyonu her kapsamda çalışır.

   ⚠ `s.coins = ...` biçimindeki ATAMALAR bilerek dışarıda bırakıldı:
   Şeytan'ın Teklifi (cüzdanı sıfırlar) bir harcama değil bir dönüşümdür,
   Trainer'ın başlangıç coini ise hiç kazanılmamıştır.
   ========================================================================== */
function gainCoins(s, n) {
  if (s.vipRound && s.vipRound.escrow != null) return;   // VIP Grup — Baron raundu: kasa donuk, raund içinde coin kazanılmaz
  if (n > 0) s.statCoinIn = (s.statCoinIn || 0) + n;
  s.coins += n;
}
function spendCoins(s, n) {
  if (n > 0) s.statCoinOut = (s.statCoinOut || 0) + n;
  s.coins -= n;
}

/* Kademeli başlangıç el büyüklüğü (kullanıcı kararı, 2026-07):
   C1: 15, C2: 17, C3: 19, C4+: 21 (Final Boss dahil sabit). */
/* P53 · GRUPLAR A+B (kullanıcı kararı 2026-09-19) — BAŞLANGIÇ ELİ 21'DEN
   BAŞLAR VE STAGE BAŞINA +2 BÜYÜR.
   Eski sistem (P51): 15 · 16 · 17 · 18 · 19 · 20 · 21 · 21 (tavan 21).
   Yeni:              21 · 23 · 25 · 27 · 29 · 30 · 30 · 30
   Gerekçe (kullanıcı): oyuncu daha ilk stage'den "gerçek bir el" ile oynasın,
   ve el büyümesi run boyunca hissedilir bir ilerleme ekseni olsun.
   ⚠ TAVAN 30 (kullanıcı kararı, aynı gün ikinci tur): dizi önce 35'e kadar
   gidiyordu, ama o kadar taş ıstakaya sığmıyor — hücre 57px'e iniyor ve
   ekran okunmaz hâle geliyordu ("ui bozuluyor 38'e çıkınca"). Büyüme S6'da
   30'da durur; S6-S8 arasındaki güç artışı artık elden değil joker/yükseltme
   birikiminden gelir. */
function handSizeFor(stage) {
  return Math.min(MAX_HAND_BASE, 21 + 2 * Math.max(0, (stage || 1) - 1));
}
/* Tavan = EN BÜYÜK stage'in başlangıç eli. Bu ilişki P51'de de aynıydı
   (handSizeFor tavanı 21 = MAX_HAND 21); yalnız sayı büyüdü. */
const MAX_HAND_BASE = 30;

/* ISTAKA IZGARASI — sütun sayısı BURADA tanımlıdır, ui.js onu okur.
   P53 · GRUP B: 15 → 17 (MAX_HAND 30 + 4 hücre boşluk payı). Alt satırın
   slot tabanı da budur; `setRackOrder` eskiden 15'i GÖMÜLÜ taşıyordu ve
   ui.js sütun sayısını değiştirince serbest ıstakada alt satır sessizce boş
   kalıyordu. Tek sayı, tek yer. */
const RACK_COLS = 17;

/* Grup A (2026-07-09, kullanıcı kararı): ıstakada AYNI ANDA en fazla N taş
   bulunabilir. Hiçbir mekanizma (ekstra çekiş, Uzaylı kopyaları, Tekrar Çek,
   kalıcı çekiş yükseltmeleri…) bu sınırı aşamaz — çekişler sınıra kırpılır.
   P53 · GRUP B: sabit 21 tavanı artık BAŞLANGIÇ eliyle çelişiyordu (S2'de
   23 taşla başlanıyor). Tavan, tarihsel kuralı koruyacak biçimde en büyük
   başlangıç eline (S6+ = 30) taşındı — yani "ıstakaya son stage oyuncusunun
   elinden fazlası sığmaz" kuralı aynen duruyor, yalnız ölçek büyüdü.
   UI tarafı: ıstaka ızgarası 2×15 (30 hücre) iken 2×17'ye (34 hücre)
   genişletildi; taş genişliği zaten hücre sayısından türetiliyor (81 → 70px).
   ⚠ 30 SINIRI KULLANICI KARARIDIR: dizi 35'e kadar gidince hücre 57px'e
   iniyor ve ıstaka okunmaz oluyordu. */
const MAX_HAND = 30;

/* GDD 5.2 — boss hedefleri playtest geri bildirimiyle düşürüldü
   (Normal 2 → Boss sıçraması ~1.3x; GDD'deki 1.67x çok sertti).
   Stage geçişinde Normal 1 < önceki Boss kuralı korunur.
   Playtest 3 ölçek geçmişi:
   1) MULTI_RAW_BONUS kalkınca denge için ×0.55 gerekiyordu (sim_scale:
      jokersiz bot C1 boss ~%44) ama sayılar kullanıcıya küçük geldi.
   2) KULLANICI KARARI: ara nokta ×0.8 (orijinal tabloya göre) — sayılar
      büyük kalsın, zorluk artışı kabul (jokersiz bot C1 boss ~%10-15
      bandı; jokerli gerçek oyuncu için üst zorluk).
   3) Stage yükseltmeleri artık otomatik verildiği için (4 bonus birden)
      orta oyun telafisi korunur: C2 ×1.10, C3 ×1.15 (sim_tune). */
/* v3 (2026-07-09): run 6 stage'e indi (5 + Final Boss); hedefler
   sim_balance.js ile SIFIRDAN kalibre edildi. Yöntem: gerçek motor
   üzerinde oynayan bot (jokersiz / sadece-common / gerçekçi karışık
   build senaryoları) ile her stage'in puan dağılımı ölçüldü, hedefler
   istenen geçiş bandına oturtuldu: C1 kolay (1-2 deneme), C2-3 orta,
   C4 zorlayıcı, C5 sert, C6 Final Boss = gerçek meydan okuma.
   Kural korunur: yeni stage'in 1. raundu < önceki Boss (nefes alma). */
/* v4 (2026-07-09, Gruplar E+J): C2 hedefleri yükseltildi (C1→C2 zorluk
   sıçraması hissedilir olmalı — kullanıcı isteği; "yeni stage R1 <
   önceki boss" nefes kuralı bilinçli olarak hafif esnetildi: 250 ≈ 240).
   Joker buff turu (v4) sonrası tüm eğri sim_balance.js ile yeniden
   kalibre edildi. */
/* v5 (Playtest 7, Grup I) — 8 STAGE'a yeniden ölçeklendi.
   Tasarım kuralı: BOSS hedefleri C2'den sonra stage başına ~1.28-1.36x
   büyür (belirgin ve ORANTILI bir eğri; eskiden 1.18-1.41 arası dalgalıydı
   ve C5'te düzleşiyordu — güçlü build'ler oradan sonra hiç zorlanmıyordu).
   Boss ekseni: 240 → 520 → 700 → 950 → 1300 → 1700 → 2300 → 3100
   (C2 sonrası her adım ~1.35x — eski tabloda C6 boss 1280'di ve kullanıcı
   güçlü build'lerle "hiç zorlanmadığını" bildirdi; C6 artık +%33 daha
   yüksek ve üstüne iki stage daha var).
   ⚠ KALİBRASYON NOTU: tools/sim_p7.js botu C5'ten sonra bu hedeflere
   ULAŞAMIYOR (bot okey takası, tüketilebilir, taş istifleme ve store
   kullanmıyor; tavanı ~1200-1800 puan). Yani üst bandı sim DOĞRULAYAMAZ,
   yalnız alt bandı doğrular. Gerçek oyuncu geri bildirimi hâlâ "kolay"
   derse bir sonraki adım C6-C8'i ×1.15 daha yukarı çekmek; "imkânsız"
   derse C7-C8 için hazır yumuşak alternatif: C7 [1350,1700,2050],
   C8 [1750,2150,2600].
   "Yeni stage'in 1. raundu < önceki stage'in boss'u" nefes kuralı
   C1→C2 dışında her yerde korunur (o sıçrama bilinçli, bkz. v4). */
/* v6 (Playtest 8, Grup G) — TÜM TABLO YUKARI, ARTAN ORANLA.
   Gerekçe: oyuncu geri bildirimi hâlâ "genel olarak kolay geçiliyor".
   v5'in şekli (stage içi ritim + nefes kuralı) doğruydu, yalnız seviyesi
   düşüktü; bu yüzden tablo yeniden tasarlanmadı, stage başına ARTAN bir
   katsayıyla ölçeklendi:
       C1 ×1.10 · C2 ×1.13 · C3 ×1.17 · C4 ×1.22
       C5 ×1.28 · C6 ×1.34 · C7 ×1.41 · C8 ×1.50
   Böylece erken oyun "biraz daha sıkı", geç oyun "belirgin şekilde sert"
   olur — build gücü stage'le üstel büyüdüğü için sabit bir yüzde son
   stage'lerde hiç hissedilmiyordu.
   Boss ekseni: 265 → 590 → 820 → 1160 → 1665 → 2280 → 3245 → 4650
   (C2 sonrası adımlar ~1.40x; v5'te ~1.35x idi).
   Nefes kuralı ("yeni stage R1 < önceki boss") C1→C2 dışında korunur.
   ⚠ KALİBRASYON SINIRI DEĞİŞMEDİ: tools/sim_p7.js botu ~1200-1800 puanda
   tavan yapar (okey takası/tüketilebilir/istifleme/store kullanmaz), yani
   C5+ bandını sim DOĞRULAYAMAZ, yalnız C1-C4'ü doğrular.
   ÖLÇÜM (sim_p7.js, N=300, BOSS geçiş oranı — eski → yeni):
     S1_orta  C1 %76→%74 · C2 %47→%37 · C3 %54→%32 · C4 %49→%24
     S2_güçlü C1 %79→%65 · C2 %60→%43 · C3 %60→%38 · C4 %53→%26
   R1'ler nefes payını koruyor (S1/S2'de C1-C4 arası %93-100).
   Çok sert gelirse hazır geri adım: C5-C8'i ×0.90. Oyuncunun elindeki
   yeni denge valfi: Derin Nefes değneği (eski Nefes İksiri) (hedefler kalıcı -%10). */
/* v7 (Playtest 9, Grup A) — TABAN 300'E YÜKSELDİ, TAVAN NEREDEYSE AYNI.
   Kullanıcı kararı: "Stage 1'in ilk raund hedefi 300'den başlasın."
   145 → 300 (×2.07) bir zemin değişikliği; eğer tüm tablo aynı oranla
   ötelenseydi C8 boss 9600'e çıkardı ve üst bant zaten sim'le
   doğrulanamayan bir yerden çok daha uzağa giderdi. Bu yüzden ARTIŞ ORANI
   YENİDEN ÖLÇEKLENDİ: v6'nın stage başına ~1.40x boss adımı 1.36x'e
   indirildi ve C1→C2'deki bilinçli 2.23x sıçrama KALDIRILDI (o sıçrama
   yalnızca C1'in "öğretici kolaylığı" telafisiydi; C1 artık kolay değil).
   Boss ekseni: 550 → 750 → 1020 → 1390 → 1890 → 2570 → 3500 → 4750 */
/* v8 (Playtest 10, kullanıcı kararı) — TABAN 300 → 250, ARTIŞ ORANI GERİ
   YÜKSELDİ (boss adımı 1.36x → ~1.395x, tavan 4750 sabit).
   Boss ekseni v8: 460 → 640 → 890 → 1240 → 1730 → 2410 → 3390 → 4750 */
/* v9 (Playtest 10, kullanıcı kararı) — TABAN 250 → 200.
   Kural v8'deki ile AYNI tutuldu: "zemin düşer, TAVAN SABİT KALIR" — yalnız
   ilk hedefi indirip tabloyu olduğu gibi bırakmak C1→C2 arasında yapay bir
   duvar üretirdi (370 → 640 = ×1.73). Zemin ×0.80 düştüğü için stage
   başına boss adımı yeniden ölçeklendi: (4750/370)^(1/7) ≈ 1.44.
   Boss ekseni: 370 → 530 → 770 → 1100 → 1590 → 2290 → 3300 → 4750
   Net etki (v8 → v9): C1 ×0.80 · C2 ×0.83 · C3 ×0.87 · C4 ×0.89
                       C5 ×0.92 · C6 ×0.95 · C7 ×0.97 · C8 ×1.00
   Yani indirim C1'de en sert, stage ilerledikçe sönüyor ve final boss
   hiç değişmiyor — run'ın zirvesi ve uzunluğu korunuyor.
   ⚠ DENGE NOTU: 1.44x, projenin tarihsel bandının (1.36–1.40) ÜSTÜNDE.
   Sabit tavanla düşen zeminin kaçınılmaz sonucu bu; oyuncu gücü stage
   başına bu kadar hızlı büyümezse C5+ dikleşmiş hissettirir. Hazır geri
   adım (C5 sonrası çok sert derse): tavanı 4750 → 3900'e çekip oranı
   1.40'a döndürmek — tablo o durumda 370·520·730·1020·1430·2000·2800·3900.
   Stage içi ritim korundu: R1 ≈ boss×0.54→0.63 (stage'le artar),
   R2 ≈ boss×0.78→0.81.
   NEFES KURALI ("yeni stage R1 < önceki stage boss'u") istisnasız
   sağlanıyor: 310<370 · 460<530 · 680<770 · 990<1100 · 1440<1590 ·
   2080<2290 · 3000<3300.
   ⚠ KALİBRASYON SINIRI DEĞİŞMEDİ: tools/sim_p7.js botu ~1200-1800 puanda
   tavan yapar, yani C5+ bandını sim doğrulayamaz; C1-C4 doğrulanır. */
/* v10 (2026-08-23, Grup B — kullanıcı kararı) — STAGE 1 = 200 / 300 / 400.
   Kullanıcı yalnız S1'i sabitledi ("Normal 1 = 200, Normal 2 = 300, Boss =
   400"), gerisini "orantılı artırarak" istedi. Uygulanan kural v8/v9 ile
   AYNI: ZEMİN VERİLİR, TAVAN SABİT KALIR (S8 boss 4750, v7'den beri
   değişmedi) — aradaki adım yeniden ölçeklenir:
       boss adımı = (4750 / 400)^(1/7) ≈ 1.4241
   Boss ekseni: 400 → 570 → 810 → 1160 → 1650 → 2340 → 3340 → 4750
   Stage içi ritim de S1'in yeni oranlarından türetilir (v9'da R1 boss×0.54,
   R2 boss×0.78 idi; S1 artık R1 = boss×0.50, R2 = boss×0.75). Bu iki oran
   S8'deki tarihsel değerlere (0.632 / 0.811) doğrusal olarak açılır — yani
   ilk stage'ler nefes alır, son stage'ler eski ritmini korur.
   Net etki (v9 → v10): R1 ekseni S2-S7'de %1-4 DÜŞTÜ, boss ekseni S1'de
   %8, S2'de %7.5, S7'de %1.2 YÜKSELDİ, S8 hiç değişmedi. Yani "raunda
   giriş" biraz yumuşadı, "boss duvarı" biraz sertleşti; run'ın toplam
   yükü ve zirvesi neredeyse aynı kaldı.
   NEFES KURALI ("yeni stage R1 < önceki stage boss'u") istisnasız
   sağlanıyor: 300<400 · 440<570 · 650<810 · 950<1160 · 1390<1650 ·
   2050<2340 · 3000<3340.
   ⚠ KALİBRASYON SINIRI DEĞİŞMEDİ: tools/sim_p7.js botu ~1200-1800 puanda
   tavan yapar, yani S5+ bandını sim doğrulayamaz; S1-S4 doğrulanır. */
/* v11 (2026-09-14, P50 — kullanıcı kararı "normal run 250 ile başlasın,
   bütün tablo orantılı") — STAGE 1 = 250 / 375 / 500.
   v10 ile AYNI kural: ZEMİN VERİLİR, TAVAN SABİT (S8 boss 4750), stage içi
   ritim korunur (S1 R1 = boss×0.50, R2 = boss×0.75 → S8'de 0.632 / 0.811'e
   doğrusal açılır). Kullanıcı yalnız R1'i verdi (250); S1'in eski şekli
   (200/300/400) aynen ×1.25 büyütüldü → boss 500.
       boss adımı = (4750 / 500)^(1/7) ≈ 1.379   (v10: 1.424)
   Boss ekseni: 500 → 690 → 950 → 1310 → 1810 → 2500 → 3440 → 4750
   Net etki: S1 %25 zor, fark stage ilerledikçe söner, S8 hiç değişmedi.
   Adım tarihsel banda (1.36–1.40) geri döndü.
   NEFES KURALI sağlanıyor: 360<500 · 510<690 · 730<950 · 1040<1310 ·
   1490<1810 · 2110<2500 · 3000<3440. */
/* v12 (2026-09-19, P53 · GRUP C) — EL SİSTEMİ DEĞİŞTİ, TABLO SIFIRDAN
   KALİBRE EDİLDİ (tools/run_audit.js, 100 run × 2 profil).
   Sebep: başlangıç eli 15 → 21 ve stage başına +2 (21·23·25·27·29·31·33·35).
   Taş sayısı, hedefin iki katına çıktığı EN DOĞRUDAN eksendir; v11 tablosu
   eski ele göre kalibreydi ve yeni elde çöküyordu — ölçüm (v11 tablosu +
   yeni el, tutumlu bot): boss geçişi S1 %88 · S2 %90 · S3 %90 · S4 %75 ·
   S5 %75 · S6 %58 · S7 %62 · S8 %56, "1. turda kazanma" %18-52. Oyun
   fiilen kendini oynuyordu.
   YÖNTEM: hedef, P52'de kullanıcının ONAYLADIĞI zorluk profilini yeni el
   sisteminde YENİDEN ÜRETMEKTİ (tabloyu yeniden tasarlamak değil). Boss
   ekseni ve raund oranları bot ölçümüyle o profile oturtuldu.
     · boss ekseni: 730 · 1300 · 1780 · 2300 · 2900 · 3620 · 4450 · 5400
       adım: ×1.78 · 1.37 · 1.29 · 1.26 · 1.25 · 1.23 · 1.21
       S1→S2 adımı bilinçli olarak ÇOK büyük: Grup D ile normal run artık
       açılış jokeri almıyor, yani S1 gerçekten çıplak elle oynanıyor;
       S2'ye gelen oyuncunun elinde zaten 2-3 store ziyareti var.
     · raund oranları ARTIK STAGE'LE AÇILIYOR (v10 precedent'i):
       R1 boss×0.44 → 0.70, R2 boss×0.72 → 0.86 (S1 → S8, doğrusal).
       v11'in sabit 0.50/0.75'i yeni elde R1'i bedavaya çeviriyordu.
   ÖLÇÜM (100 run, AUDIT_CONTINUE=1 — sol: tutumlu, sağ: avcı):
     stage  R1      R2      BOSS    1.tur
     S1     82/84   59/64   45/48   4/7
     S2     95/91   80/85   54/52   21/19
     S3     89/90   84/75   40/41   20/21
     S4     82/82   72/64   53/41   23/15
     S5     80/85   67/63   41/50   15/22
     S6     73/77   62/73   30/33   23/18
     S7     75/79   64/60   35/31   20/13
     S8     69/58   57/54   21/23   16/11
   P52'de yayınlanan tablonun bot profili: boss %36/69/51/42/43/36/32/21 —
   yani zorluk kapıları KORUNDU, yalnız el sistemi değişti.
   ⚠ KALAN SAPMA: "1. turda kazanma" %11-23 (P52'de %3-15). Bu, büyük elin
   YAPISAL sonucudur — 25-35 taşlık elden ilk turda çok daha büyük bir döküm
   yapılabiliyor. R1 oranını daha yukarı çekmek raundun "nefes" işlevini
   tamamen silerdi; bilinçli olarak kabul edildi.
   NEFES KURALI ("yeni stage R1 < önceki stage boss'u") istisnasız sağlanır:
   620<730 · 915<1300 · 1270<1780 · 1705<2300 · 2265<2900 · 2950<3620 ·
   3780<4450.
   ⚠ KALİBRASYON SINIRI: bot değnek kullanmaz, okey takası yapmaz, taş
   biriktirip son turda dökmez — oranlar ALT SINIRDIR, gerçek oyuncu daha
   yüksek geçer. */
const STAGE_TARGETS = [
  /* P67c (kullanıcı kararı 2026-10-05): sabit raf (3 joker + 4 ürün) S1 boss geçişini tutumlu
     botta %47 → %56'ya çıkardı; boss hedefi %5 yükseltildi (730 → 767). P67d: R1/R2 de %5
     (290 → 305, 510 → 536) — oran yine 0.40/0.70. */
  [300, 550, 800],      // S1 — el 21 · oran 0.40/0.70
  /* P51 · GRUP B (kullanıcı onayı 2026-09-15) — BALATRO EĞRİSİ, tam run botuyla
     ölçülerek kuruldu (tools/run_audit.js).
     v2 (10.3) S4-S8'de sabit 1.42x adımla büyüyordu: erken stage'ler (el 15→21
     büyürken) rahat kalıyor, 1. turda kazanma S3-S4'te ~%20'ye çıkıyor; geç
     stage'ler ise duvara dönüyordu. Balatro'nun ante eğrisi TERSİDİR: erken sert
     büyür (×2.5), geç yavaşlar (×1.4). Uyarlama:
       · raund şekli Balatro'nun Small : Big : Boss = 1 : 1.5 : 2 oranı
         → R1 %50 · R2 %75 · Boss %100 (S1 zaten tam bu şekildeydi),
       · boss adımı ÖNE YÜKLÜ: ×1.50 · ×1.45 · ×1.33 · ×1.24 · ×1.18 · ×1.13 · ×1.12.
     S1 aynı (kullanıcı: "hakkıyla zorlu"). Final boss 5765 → 4440 → 3350 → 2680.
     v7 (KAZANILABİLİRLİK, çekirdek denge kuralı 2026-09-16): tools/sim_p7.js güçlü kadrosu
     S4'ten sonra hiçbir boss'u geçemiyordu (S5-S8 %0-3, "tüm bossları geçme" %0) — P51 güç
     kısmalarından sonra oyuncu gücü S4-S8 arasında düzleşiyor, 1.25-1.35x adım oyunu
     kazanılamaz yapıyordu. Balatro'da iyi oyuncu her blind'ı yüksek oranla geçer; risk run
     boyunca kabaca sabittir. S5-S8 boss hedefleri -%6 / -%12 / -%18 / -%25.
     v8: v7 tam run botunda boss S4 %38 → S8 %21, temiz run bitirme %0 (P51 öncesi "fazla kolay"
     oyunda bot %1 bitiriyordu). S4-S8 boss hedefleri bir kez daha -%8 ile -%20 arası indi;
     hedef: bot S4-S8 boss geçişi ~%45-50, 1. turda kazanma %12 altında kalsın.
     P52 (kullanıcı oyun testi 2026-09-17): "ilk raundlar çok zor, ilerledikçe oyun çok ama çok
     basitleşiyor, kaybedeceğim korkusu yok". Gerçek oyuncunun geç oyun gücü BOTUNKİNDEN çok
     daha hızlı büyüyor (bot motor kuramıyor), bu yüzden v8'in düzleşen eğrisi insanda erken
     zor / geç kolay hissi veriyordu. S5-S8 boss adımı yeniden ×1.30-1.32'ye çekildi
     (S5 1925 · S6 2550 · S7 3340 · S8 4340); erken taraf ise HEDEFLE değil GÜÇLE yumuşatıldı:
     run artık 1 Common joker ile başlar (RUN_MODES.base.openJokers).
     Nefes kuralı korunur: her R1 önceki boss'un altında. */
/* v13 (2026-09-19, P53 · 2. tur) — EL TAVANI 30'A İNDİ, GEÇ OYUN YENİDEN
   KALİBRE EDİLDİ. v12 el dizisinin 35'e kadar gittiğini varsayıyordu;
   kullanıcı ıstaka okunmaz hâle geldiği için tavanı 30'a çekti
   (21·23·25·27·29·30·30·30), yani S6-S8'de oyuncu gücü v12'nin beklediğinden
   DÜŞÜK kaldı. Ölçüm (tools/human_audit.js, 150 run, v12 tablosu + yeni el):
   S7 boss %21 · S8 boss %12, S7-S8 ilk raund geçme %62-63 — geç oyun duvara
   dönmüştü. Yeni boss ekseni S4'ten itibaren yumuşatıldı ve raund oranı
   rampası daraltıldı (R1 0.40 → 0.60, R2 0.70 → 0.80; v12'de 0.44 → 0.70 /
   0.72 → 0.86 idi — S8'in ilk raundu tek başına final boss'un %70'iydi).
   ÖLÇÜM (human_audit, 200 run, AUDIT_CONTINUE):
     stage        S1   S2   S3   S4   S5   S6   S7   S8
     R1 geçme    %75  %93  %90  %83  %84  %81  %75  %76
     BOSS geçme  %37  %40  %40  %30  %41  %26  %24  %13
     KAYIPTA skor/hedef  0.73 0.66 0.64 0.66 0.63 0.67 0.70 0.72
   "KAYIPTA skor/hedef" stage'ler arası tek karşılaştırılabilir zorluk
   ölçüsüdür (kazanılan raundda skor hedefe değince kesilir): 0.63-0.73
   bandında DÜZ — yani hedef eğrisi oyuncu gücünü birebir takip ediyor,
   oyun ilerledikçe ne kolaylaşıyor ne duvara dönüyor.
   ⚠ Boss geçişinin S6-S8'de düşmesinin ölçülmüş sebebi hedef DEĞİL: boss
   kayıplarının yalnız %5'i koşul ihlali, %95'i puan; ama o bantta bot
   yalnız KURTARILMIŞ (zayıf kadrolu) run'larla temsil ediliyor. Temiz run
   örneği n=0 olduğu için S6-S8 bandı bot ile DOĞRULANAMAZ, insan geri
   bildirimi gerekir. */
  /* P56 · v14 (2026-09-30, kullanıcı isteği: "hem zorlasın hem kazanılabilir
     olsun") — ÖLÇÜM ARACI DEĞİŞTİ, EĞRİ ONA GÖRE KALİBRE EDİLDİ.
     Önceki botlar her tur eldekini HEMEN açıyordu; oysa çarpan aynı anda
     açılan grup SAYISIYLA büyür (Per 2.0x → 4.6x) ve iyi oyuncu
     biriktirip tek büyük açılım yapar. Yeni `tools/expert_audit.js` (uzman:
     biriktir-patlat + okey-farkında arama + Çift modu + akıllı atış) v13'te
     boss geçişini S1 %68 · S2 %58 · S3 %52 · S4 %46 · S5 %56 · S6 %47 ·
     S7 %42 · S8 %35 ölçtü: iyi oyuncu için S2-S5 bir ÇUKURDU ve temiz run
     %1'di. Boss ekseni kayıp raundların skor/hedef dağılımından
     hesaplandı (hedef %X inince hangi kayıplar kazanca döner), sonra adımlar
     azalan kalacak biçimde düzleştirildi. S1 DEĞİŞMEDİ (çekirdek kural:
     tutumlu bot S1 boss ≈%40-50). Raund oranları v13'teki gibi 0.40→0.60 /
     0.70→0.80 doğrusal açılır; boss adımı ×1.40 · 1.31 · 1.28 · 1.28 · 1.19 ·
     1.19 · 1.16 (azalan).
     SONUÇ (boss geçişi, AUDIT_CONTINUE):
                 S1   S2   S3   S4   S5   S6   S7   S8
       uzman    %73  %76  %73  %67  %75  %63  %59  %50   (v13: 68…35)
       tutumlu  %49  %70  %72  %67  %69  %58  %49  %42   (v13: 47…29)
       avcı     %52  %65  %71  %67  %65  %59  %56  %43   (≈ tutumlu: reroll avantajı yok)
     Uzman botun temiz run bitirmesi %1 → %4; asıl eleyen hâlâ S1 (jokersiz
     başlangıç, kullanıcı kararı) ve joker ömrü varyansı. */
  [750, 1050, 1300],    // S2 — el 23 · oran 0.43/0.72 · boss ×1.40
  /* P106 (kullanıcı): yeni stage'in R1'i önceki stage'in R2'sine eşit ya da altındaydı (S3 R1 1050 =
     S2 R2 1050). Kural: R1(n+1) önceki R2'den YÜKSEK, önceki boss'tan biraz (~%10) DÜŞÜK. Yalnız
     R1'ler değişti (bot: uzman stage geçme S3 %41→%35, S8 %28→%25; diğerleri gürültü içinde). */
  [1200, 1400, 1750],    // S3 — el 25 · R1 = S2 boss ×0.92
  [1600, 1850, 2250],    // S4 — el 27 · R1 = S3 boss ×0.91
  [2100, 2350, 2900],   // S5 — el 29 · R1 = S4 boss ×0.93
  [2600, 2900, 3500],   // S6 — el 30 · R1 = S5 boss ×0.90
  [3150, 3500, 4200],   // S7 — el 30 · R1 = S6 boss ×0.90
  [3800, 4100, 4900],   // S8 — el 30 · FINAL BOSS · R1 = S7 boss ×0.90
];
/* Tablo dışına taşan stage'ler için (Trainer Sonsuz Mod) büyüme çarpanı.
   P51 · Grup B: eğrinin son adımıyla aynı (sonsuz modda yavaşlayan uç). */
const TARGET_GROWTH = 1.16;
/* P105 (kullanıcı isteği 2026-10-15: "hedefler 400, 800, 2000, 750, 4500 gibi olsun, 762 gibi küsuratlı
   olmasın") — ekrana çıkan HER hedef yuvarlak: 10 000'in altı 50'nin (750, 1750, 4500), üstü 500'ün
   katı. dir = 1 yukarı (ceza / artış küçülmesin), -1 aşağı, 0 en yakın. */
function niceTarget(x, dir = 0) {
  const step = x < 10000 ? 50 : 500;
  const f = dir > 0 ? Math.ceil : dir < 0 ? Math.floor : Math.round;
  return Math.max(step, f(x / step) * step);
}
/* artış: en yakın yuvarlak sayıya, ama eskisinden EN AZ bir adım yukarı (küçük %'ler kaybolmasın,
   yukarı yuvarlama da cezayı şişirmesin: Lanetli Kaptan %20 S1'de 300 → 350, 400 değil) */
function niceUp(old, x) {
  const r = niceTarget(x);
  return r > old ? r : niceTarget(old) + (old < 10000 ? 50 : 500);
}   // P53 v13: eğrinin son adımıyla aynı (Sonsuz Mod bunu kullanır)

/* Çoklu kombinasyon ham puan bonusu (MULTI_RAW_BONUS) playtest 3'te
   KALDIRILDI (kullanıcı kararı): GDD 4.2 çarpan tablosu çok grubu
   zaten ödüllendiriyordu, sabit bonus aynı davranışı ikinci kez besliyordu. */

/* v3 double-dip denetimi: 7 Çift zaten çift tablosunun tepe basamağını,
   Tam El zaten anında raund kazanmayı veriyor — eski +10x/+20x kalıcı
   çarpan run'ın kalanını önemsizleştiriyordu. Yeni değerler hâlâ oyunun
   en büyük tekil ödülleri (4-6 stage yükseltmesine denk) ama run'ı
   tek başına bitirmiyor. */
const BONUS_7_CIFT = 1.5;   // P51 · Grup B: 2.0 → 1.5
/* P58 · Grup A (bug, kullanıcı raporu 2026-10-02) — 7'DEN FAZLA ÇİFT.
   Eskiden stageCombo "aynı turda en fazla 7 Çift" diye sabit bir sınır
   koyuyordu; kaynağı çarpan tablosunun 7 kademede bitmesiydi (GDD 4.2,
   klasik Okey'in "7 çift" eli). El artık 21-30 taş olduğu için 8+ Çift
   mümkün; sınır KALKTI. Tablonun devamı: 7. kademeden sonra her ek Çift
   +CIFT_EXTRA_STEP (tablonun son adımı 3.8 → 4.2 ile aynı eğim) — 8 Çift
   4.6x, 9 Çift 5.0x … Ek, grup SAYISINA (Usta Eli/Altın Oran'ın
   kaydırdığı basamağa değil) bağlıdır; o kartlar tablonun içinde kalır,
   böylece Usta Eli ile çiftlerin çarpanı katlanarak patlamaz.
   7 ÇİFT REKORU artık "7 ve üstü" açılımda verilir. */
const CIFT_EXTRA_STEP = 0.4;
const ciftExtra = (n) => (n > 7 ? round2(CIFT_EXTRA_STEP * (n - 7)) : 0);
const BONUS_TAM_EL = 2.0;   // P51 · Grup B: 3.0 → 2.0

/* ==========================================================================
   GDD 6.1 — TEMEL COIN VE BONUSLAR
   PLAYTEST 17 · GRUP I — EKONOMİ YENİDEN DENGELENDİ (kullanıcı kararı
   2026-08-28). Denetim aracı: `tools/econ_audit.js` — her stage için o
   stage'in nadirlik eğrisinden 5 joker verip 200 raund oynatır.

   ÖLÇÜM (değişiklikten ÖNCE):
     stage:      1     2     3     4     5     6     7     8
     hedef:    300   427   613   857  1248  1763  2455  3511   (×11.7)
     ort.tur: 3.06  3.22  3.17  3.32  3.43  3.52  3.85  4.00
     NET coin: 10.8   9.8   9.1   8.3   8.4   7.8   5.2   3.6   (÷3.0)
     Legendary alım gücü: 0.49 → 0.16

   YANİ GELİR EĞRİSİ ZORLUK EĞRİSİNİN TERSİNE GİDİYORDU. Üç yapısal sebep:

   1) `COIN_BASE` HIZI ödüllendiriyor ([20,12,6,3]) ama hız hedefle
      birlikte imkânsızlaşıyor: hedef stage başına ~1.42x büyürken el 21'de,
      tur başına çekiş 5'te sabit. Ortalama bitiş turu 3.06'dan 4.00'a
      kayıyor, yani tablo oyuncuya EN ÇOK İHTİYAÇ DUYDUĞU anda EN AZ ödüyor.
   2) `overshootBonus` YÜZDE eşiklidir; 300'ü %25 aşmak +75 puandır (kolay),
      3511'i %25 aşmak +878 puandır (neredeyse imkânsız). Bonus 3.9 → 0.4.
   3) Fiyatlar DÜZ ama store nadirlik eğrisi pahalıya kayıyor: Stage 1'de
      havuz %74 Common (5 coin), Stage 8'de %28 Legendary + %18 Mythic
      (22/35 coin). GDD 6.7'deki "bir stage'in geliri ≈ 1 Legendary"
      prensibi Stage 3'ten sonra kırılıyordu.

   DÜZELTME (dört kaldıraç, hepsi aşağıda):
     ① COIN_BASE düzleştirildi — hız hâlâ en iyisi ama geç bitiş iflas değil
     ② overshoot eşiklerine ULAŞILABİLİR bir %10 kademesi eklendi
        (üst kademeler bilerek DEĞİŞMEDİ: güçlü build'in ödülü şişmesin)
     ③ Legendary 22→18, Mythic 35→30 (geç oyunun ASIL havuzu bunlar)
     ④ gelir stage ile hafifçe ölçekleniyor (STAGE_COIN_SCALE)

   ÖLÇÜM (değişiklikten SONRA, aynı araç, yalnız PUANLA kazanılan raundlar):
     stage:      1     2     3     4     5     6     7     8
     NET coin: 12.5  13.1  13.7  14.6  14.6  12.7  12.8  11.6   (÷1.1)
     Legendary(18) alım gücü: 0.71 → 0.83   (eskiden 0.49 → 0.16)
   Gelir eğimi 3.0x'ten 1.1x'e indi. Yani GDD 6.7'deki "bir stage'in geliri
   ≈ 1 Legendary VEYA 2-3 Rare" prensibi ilk kez run BOYUNCA geçerli.
   NOT: kurtarıcı jokerle "sıyrılarak" geçilen raundlar (Lanetli Kaptan vb.)
   tabana bakmaksızın sabit 1 coin öder — bu bilinçlidir ve ölçümde ayrı
   sayılır, yoksa geç stage'lerin tabanı yapay olarak düşük görünür.
   ========================================================================== */

/* ① Bitiş turuna göre taban coin. Eski: [20,12,6,3] / [35,20,10,5].
   TASARIM KARARI: 1. ve 2. tur değerlerine DOKUNULMADI. "Hızlı bitir"
   ödülü tam ağırlığıyla duruyor (20 vs 6, boss 35 vs 11). Yalnız 3. ve
   4. tur kaldırıldı (6→7 ve 3→6), çünkü geç stage'lerde oyuncu bu turlara
   BECERİSİZLİKTEN değil hedef eğrisinden dolayı MECBUR kalıyor: hedef
   stage başına ~1.42x büyürken el 21'de, tur başına çekiş 5'te sabit.
   4. turda bitirmenin bedeli 3 coin'di — yapısal bir zorunluluğun cezası.
   Eğim 6.7x'ten 3.3x'e indi; hız hâlâ en kârlı, ama geç bitiş iflas değil. */
/* P51 · GRUP B (kullanıcı onayı 2026-09-15) — HIZ KARTOPU KESİLDİ.
   Ölçüm (tools/run_audit.js, 1500 run): 1. turda bitiren güçlü build raund
   başına 32-53 coin alıyor, zorlanan 8-14 — güç paraya, para güce dönüşüyordu
   ve S5+ store cüzdanı medyan 130-180'e şişiyordu. Balatro'daki gibi raund
   ödülü küçük ve düz: hız hâlâ ödüllü ama fark 3 coin. */
const COIN_BASE_NORMAL = [10, 9, 8, 7];
const COIN_BASE_BOSS = [16, 14, 12, 11];

/* PLAYTEST 25 · MADDE C + C2 (kullanıcı kararı 2026-09-09) — CEZA YARIYA
   İNDİ VE "4 TUR" UÇURUMU KALKTI. Eski: [0,1,3,6] / [0,2,5,9] + 4 tur
   açılımsız geçilirse net gelir SIFIRLANIP 1 coine iniyordu.

   ÖLÇÜM (scratch pen_audit, 3200 raund, econ_audit harness'ı):
     raundların %84-100'ünde hiç açılımsız tur yok
     ortalama ceza 0.03-0.65 coin = brüt gelirin %0.2-3.3'ü
     "4+ tur → net 1" kuralı 3200 raundun HİÇBİRİNDE tetiklenmedi
   Yani sistem fiilen ölüydü ve parasızlığın sebebi DEĞİLDİ.

   Buna rağmen iki sebeple düzeltildi:
   1) Ölçüm botu her fırsatta açılım yapar. Oysa oyunda pas geçmeyi
      ÖDÜLLENDİREN bir kart ailesi var — Bitki ("açılımsız geçtiğin her
      tur sonraki açılıma +80"), Godzilla (açılımsız turlarda şarj),
      Ayna Kral (açılımsız turda birikeni alırsın), Katalizör (turda elde
      kalan taş +0.08x). Bu build'i oynayan oyuncu kartını DOĞRU oynadığı
      için coin cezası ödüyordu.
   2) "4 tur → net 1" bir eğim değil DUVAR'dı: 3 tur 6 coine mal olurken
      4 tur ~13 coinin hepsine mal oluyordu. Merdiven artık bir basamak
      uzayıp düzgün devam ediyor (aşağıdaki Math.min(...,4)).
   Ceza korundu, çünkü "pas geçmek acıtmalı" niyeti hâlâ geçerli. */
const NOMELD_PEN_NORMAL = [0, 1, 2, 3, 4];
const NOMELD_PEN_BOSS = [0, 1, 3, 5, 7];

/* MADDE E4-a (2026-09-09) — run açılış yastığı. Gerekçe `coins:` alanında. */
const START_COINS = 10;

/* ==========================================================================
   MADDE E1 (kullanıcı kararı 2026-09-09) — FAİZ / BİRİKİM
   Store açılışında elde TUTULAN coin ödüllendirilir: her `INTEREST_PER`
   coin için +1, en çok `INTEREST_CAP`.  25 coin tutan tam faizi alır.

   NEDEN: ölçüm iki kıtlığın birbirini kaçırdığını gösterdi — erken oyunda
   (S1-S2) coin VAR ama alacak şey yok (raf %75 Common, karşılama oranı
   1.72), geç oyunda (S4+) alacak şey var ama coin yok. Arada hiçbir köprü
   yoktu: biriktirmenin getirisi sıfır olduğu için oyuncu parayı zaten
   harcamak zorundaydı. Faiz, S1-S2'nin fazlasını S4+'a taşıyan ilk
   mekanizmadır ve ekonomiye ilk kez gerçek bir KARAR ekler.

   ⚠ ŞEYTAN'IN TEKLİFİ İLE ÇAKIŞIR: o kart cüzdanı sıfırlayıp puana
   çevirir, yani faiz biriktiren oyuncuyu cezalandırır. Bu bilinçli bir
   gerilim olarak bırakıldı (kart zaten "hepsini alır" diyor), ama denge
   turunda ilk bakılacak yer burasıdır.
   ========================================================================== */
const INTEREST_PER = 5;
const INTEREST_CAP = 3;   // P51 · Grup B: 5 → 3 (15 coin tutan tam faizi alır)
function interestFor(coins) {
  return Math.max(0, Math.min(INTEREST_CAP, Math.floor((coins || 0) / INTEREST_PER)));
}

/* P52 · GRUP F (kullanıcı kararı 2026-09-17) — TAHVİL KALDIRILDI.
   "15 coin öde, her raund +3 coin" sabit kalemi store'dan tümden çıkarıldı:
   pasif gelir, ekonomiyi kararsız bir yatırımdan çok otomatik bir musluğa
   çeviriyordu. Eski kayıtlardaki `bonds` sayacı restore()'da sıfırlanır. */

/* ④ Stage ölçeği: store'daki mal pahalılaştıkça (nadirlik eğrisi
   Legendary/Mythic'e kayar) gelir de hafifçe büyür. %8/stage seçildi:
   S1 ×1.00 … S8 ×1.56 — hedef eğrisinin (×11.7) çok altında, yani
   "zorluk artıyor" hissi korunur, yalnız ekonomik boğulma kalkar.
   Yalnız TABAN + AŞIM bonusuna uygulanır; joker coinleri (Midas, Kristal,
   Gümüş, Bal Küpü) zaten build'le birlikte ölçeklendiği için hariçtir. */
const STAGE_COIN_SCALE = 0.08;
function stageCoinScale(stage) {
  return 1 + STAGE_COIN_SCALE * (Math.max(1, stage || 1) - 1);
}

/* ② Hedef aşım bonusu. Eski eşikler: 100/50/25/1 → 12/7/4/2 (boss 18/11/6/3).
   Sorun: geç stage'de %25 bile ulaşılamıyordu, çünkü raund hedefe
   ULAŞILDIĞI ANDA biter — aşım fiilen "son açılım ne kadar taşırdı"
   demektir ve büyük hedeflerde bu oran küçülür. Ulaşılabilir bir %10
   kademesi eklendi ve orta kademeler yükseltildi; tavan (12/18) aynı
   kaldı ki güçlü build'in ödülü şişmesin. */
function overshootBonus(score, target, boss) {
  const pct = ((score - target) / target) * 100;
  /* P51 · Grup B: tavan 12/18 → 5/8 — eşikler aynı (E5 reddedilmişti), yalnız ödül küçüldü */
  if (pct >= 100) return boss ? 8 : 5;
  if (pct >= 50) return boss ? 6 : 4;
  if (pct >= 25) return boss ? 4 : 3;
  if (pct >= 10) return boss ? 3 : 2;     // ← Grup I: yeni, ULAŞILABİLİR kademe
  if (pct >= 1) return boss ? 2 : 1;
  return 0;
}

/* GDD 13.2 — boss zorluk tipleri (hafif set; koşul + hedef üst üste
   binmesin diye tek eksenli kısıtlamalar seçildi) */
/* GDD 13 — boss'lar Bölüm 10'daki Epic jokerlerdir; boss kazanılınca
   O boss'a özel Epic taş ödül verilir (GDD 13.3). Koşullar GDD 10'daki
   'Boss Koşulu' tanımlarından uyarlanmıştır. GDD dışı boss yok. */
const BOSSES = [
  /* Grup J (2026-07-09): 3 tur = %25 daha az açılım fırsatı; telafi olarak
     Godzilla boss'unda hedef %10 düşürülür (playtest: C4 Godzilla duvara
     dönüşüyordu). */
  { key: 'godzilla', name: 'Godzilla', desc: 'Raund 3 tur sürer, 4. tur yok. Karşılığında hedef %10 düşük.' },
  { key: 'karaKedi', name: 'Kara Kedi', desc: 'Desteden gelen her 13 sana 1 olarak gelir. Başlangıç eli dahil.' },
  { key: 'kirby', name: 'Sir.by', desc: 'Her tur başında 3 taşının değeri 1 azalır.' },
  /* Grup C (Playtest 18): DETERMİNİSTİK "en düşük 2" → TAMAMEN RASTGELE 2.
     Gerekçe: eski hâli Sir.by'ın aşınma mantığının ikizi gibi okunuyordu. */
  { key: 'cellat', name: 'Cellat', desc: 'Her tur başında rastgele 2 taşın idam edilir.' },
  { key: 'misunderstood', name: 'The Misunderstood', desc: 'Hedef puan %25 daha yüksek.' },
  { key: 'kelebek', name: 'Kelebek Etkisi', desc: `Her tur bir grup türü yasaktır. Yasak türü açarsan o grubun puanı %30 düşer.` },
  { key: 'ahtapot', name: 'Ahtapot', desc: 'Kazandığın her puanın %15’i emilir.' },
  /* Grup I (2026-07-09): banner jokerin NORMAL açıklamasını gösteriyordu —
     GDD 13.4 Boss Koşulu ayrı ve daha serttir: sınır her tur ARTAR,
     aşılırsa hedef %15 oynar (jokerde %10). */
  { key: 'fatality', name: 'Fatality', desc: `Skor sınırı her tur yükselir. Bir turda sınırı aşarsan hedef %15 düşer.` },

  /* ===== Playtest 6 / Grup F: GDD Bölüm 10'daki 20 Epic'in kalan 12'si.
     Metinler GDD'nin "⚔ Boss Koşulu" bölümlerinden alındı; uyarlama
     gerekçeleri her efektin yanında koddaki yorumlarda. ===== */
  { key: 'zombie', name: 'Zombie', desc: 'Her tur çektiğin 1 taş enfekte gelir (0 puan). Elindeki 1 taş daha etkisizleşir.' },
  { key: 'freedom', name: 'Freedom Fighters', desc: '5 taş işaretlenir. İşaretli taş eline gelirse açılımda kullan, yoksa Game Over.' },
  { key: 'uzayli', name: 'Alien', desc: `Her tur 3 taşın gizlice uzaylıya dönüşür. Uzaylı taş içeren grup çöker: 0 puan, taşlar eline döner.` },
  { key: 'ucKagitci', name: 'Üç Kağıtçı', desc: `Çektiğin taşlar ters gelir; onları açınca ya da sonraki tur görürsün.` },   // P54 · Grup A (eski The Cheating)
  { key: 'dervish', name: 'GLITCH', desc: 'Her tur çektiğin 3 taş glitch’li gelir, ikisi bozuktur. Bozuk taşı açarsan o açılımın puanı %25 düşer.' },
  { key: 'terziIgne', name: 'Terzi\'nin İğnesi', desc: `Her tur başında 2 taşın dikilir: o tur atamaz ve açamazsın. Tur bitince serbest kalır.` },
  { key: 'avukat', name: 'Avukat', desc: 'Her tur bir jokerin susturulur, o tur çalışmaz.' },
  { key: 'ritim', name: 'Ritim', desc: `Her açılımdan önce ritim oyunu çıkar; tutturamazsan o açılım puan vermez.` },
  { key: 'kahin', name: 'Kahin', desc: `Her tur uyman gereken bir kehanet gelir; uymazsan o turun puanı sıfırlanır. Hepsine uyarsan +500 puan.` },
  { key: 'tuccar', name: 'Tüccar', desc: 'Teklifler çok daha ağır: ya bedelini ödersin ya reddedip cezasını yersin.' },
  { key: 'corporates', name: 'The Corporates', desc: 'Raund boyu tek bir ağır şirket görevi. Tamamlayamazsan Game Over.' },
  /* denetim BE-08 — metin motora uyduruldu: borç açılımın YARISIDIR ve birikmez (bkz. confirmMelds) */
  { key: 'aynaKral', name: 'Ayna Kral', desc: `Her açılımın yarısı borç olur ve sonraki açılımından düşülür.` },
];

/* P71 · KUMARHANE FİNALİ (spec 2026-10-05) — modun SABİT final boss'u.
   Rastgele boss havuzunda (BOSSES) DEĞİLDİR; yalnız `finalBoss` alanı olan
   modun son stage'i olarak gelir. `reward` yenince kalıcı açılan joker,
   `mascotItem` ana menü maskotunun eşya katmanı: index.html'de
   `.fm-mascot-item[data-final="<anahtar>"]` (P85 — Lady Luck: süzülen kalpler,
   Figma 455:5792); final yenilince (okeyFinals) menüde görünür.
   Final hedefi (FINAL_TARGET) RUN_MODES'un üstünde tanımlıdır. */
const FINAL_BOSSES = {
  ladyLuck: { key: 'ladyLuck', name: 'Lady Luck', final: true, reward: 'ladyLuck', mascotItem: 'item-lady-luck', icon: '💋',
    desc: `Her tur bir jokerini büyüler: puanı eksiye döner, diğer etkileri susar. Istakandaki en yüksek taşı da çalar.` },
  /* P90 — Temel Run finali ORION (Gökyüzünün Avcısı; şapkalı, pardösülü,
     kemerli maskeli savaşçı — çizim bitince eklenecek). `target` = taban;
     asıl hedef raund sonunda max(taban, Orion'un puanı). */
  /* LANETLİ BOYUT finali (Aşama 6) — çizim gelene kadar modun mor-yeşil temasıyla */
  lanetliCocuk: { key: 'lanetliCocuk', name: 'Lanetli Çocuk', final: true, reward: 'oyuncakKutusu', mascotItem: 'item-lanetli-cocuk', icon: '🧸',
    desc: 'Tek turlarda sayılar gizlenir. Hedefin yarısında 3 taşın kilitlenir. Hedefi geçince değneğin kırılır, hedef +%20.' },
  orion: { key: 'orion', name: 'Orion', final: true, reward: 'orion', mascotItem: 'item-orion', icon: '🎩', target: ORION_FLOOR,
    desc: 'Seninle yarışır: raund sonunda onu ve tabanı geç. En güçlü jokerini kemerine takar.' },   // P90g: sol sütuna sığsın diye kısa
};

/* ==========================================================================
   PLAYTEST 17 · GRUP C — BOSS ZORLUK DAĞILIMI (kullanıcı kararı 2026-08-28)
   Sorun: boss sırası run başında 20 boss'un DÜZ KARIŞTIRILMASIYLA
   üretiliyordu. Yani Stage 1'de, oyuncunun henüz hiç jokeri yokken,
   "The Corporates" (görevi tamamlayamazsan doğrudan Game Over) ya da
   "Freedom Fighters" (işaretli taşı kullanmazsan Game Over) çıkabiliyordu.
   Bu, run'ı beceriyle değil kurayla bitiriyordu.

   Çözüm: her boss bir ZORLUK KADEMESİNE yazılır ve stage'e göre AĞIRLIKLI
   havuzdan çekilir. Rastgelelik korunur (aynı kademede 5-8 aday var,
   tekrar yok), ama zorluk stage ilerledikçe kademeli artar.

   Kademeler ve gerekçeleri (GDD 13.4 Boss Koşullarına göre):

   1 = ERKEN (Stage 1-3) — etkisi KADEMELİ ve TELAFİ EDİLEBİLİR; hiçbiri
       anında kaybettirmez, hiçbiri bilgi saklamaz:
         ahtapot     puanın %15'i emilir (düz, okunur bir vergi)
         kirby       her tur 3 taşın değeri -1 (yavaş aşınma)
         avukat      her tur 1 joker susturulur (erken oyunda joker az,
                     etkisi doğal olarak küçük — en yumuşak boss)
         karaKedi    desteden gelen 13'ler 1 olur (değer kaybı, kayıp yok)
         kelebek     her tur bir açılım türü yasak (-%30, ceza kısmi)
         cellat      her tur RASTGELE 2 taş silinir (Grup C, Playtest 18)
         terziIgne   her tur 2 taş dikilir (tur bitince serbest)

   2 = ORTA (Stage 4-6) — gerçek bir plan gerektirir, ama kaybettirmez:
         misunderstood hedef %25 yüksek (saf duvar; joker gerektirir)
         godzilla      4 yerine 3 tur (hedef %10 telafili)
         zombie        her tur bir taş 0 puana düşer
         ucKagitci     çekilen taşlar bir tur ters gelir (P54 · eski cheating)
         fatality      yükselen skor sınırı, aşarsan hedef %15 oynar
         dervish       çekilen 5 taşın 2'si bozuk (-%25 açılım)
         kahin         her tur zorunlu kehanet, ihlalde tur puanı 0
         tuccar        her tur bedel; reddetme hakkı yok

   3 = GEÇ (Stage 6-8) — ANINDA KAYBETTİREBİLİR ya da bilgi saklar;
       ancak dolu bir joker kadrosuyla göğüslenebilir:
         corporates  görev tamamlanmazsa doğrudan Game Over
         freedom     işaretli taşı kullanmazsan Game Over, boss puan vermez
         uzayli      GİZLİ taşlar grubu çökertir (bilgi saklar)
         aynaKral    her açılımın puanı bir sonrakinden düşülür
         ritim       her açılım bir refleks testine bağlı
   ========================================================================== */
/* ==========================================================================
   VIP GRUP (kullanıcı kararları 2026-12-17 — docs/VIP_GRUP_INCELEME.md)
   Dört gizli VIP boss'u. Normal stage boss'unun yerine çok nadir çıkar
   (uygun boss başına VIP_CHANCE, run başına en çok 1); final boss'un yerine
   geçmez. Oyunun en zor boss'larıdır; kaybetmek run'ı bitirir. Kazanınca
   boss'un adını taşıyan ödül jokeri verilir (süresiz, satılamaz).
   Çekiliş ayrı bir zar akışından gelir (seed + '|vip'): normal run'ların
   zarları ve altın kayıtlar hiç kaymaz.
   ========================================================================== */
const VIP_BOSSES = [
  { key: 'baron', name: 'Baron', vip: true,
    desc: 'Hiperenflasyon: hedef yüksek ve 2. turdan itibaren her tur büyür. Her tur bir kriz gelir. Bu raund coin harcanamaz ve kazanılamaz.' },
  { key: 'gameMaster', name: 'Game Master', vip: true,
    desc: 'Şartname: hedef yüksek, kalıcı çarpanın yarısı kapalı. Her tur bir kısıt: bir renk, tek grup, iki tür yasak ya da sistem arızası.' },
  { key: 'lionChef', name: 'Lion Chef', vip: true,
    desc: 'Cehennem Mutfağı: her tur taşlarının bir kısmı pişer (yarı puan, jokerler zayıf). Bir tur sonra yanar, bir tur daha kalırsa silinir.' },
  { key: 'masterArtist', name: 'Master Artist', vip: true,
    desc: 'Yarım Kalan Başyapıt: taşların boş tuvale döner (ilk tur 6, sonra her tur 3) ve her tur jokerlerinin yarısı susar. Her tur bir tuvali geri getirebilirsin.' },
];
const VIP_CHANCE = 0.0025;   // uygun (final olmayan) her stage boss'u için
/* boss tanımı: normal, VIP ya da final */
function bossDef(key) {
  return BOSSES.find(b => b.key === key) || VIP_BOSSES.find(b => b.key === key) || FINAL_BOSSES[key] || null;
}
function isVipKey(key) { return VIP_BOSSES.some(b => b.key === key); }
/* ayrı zar akışı (mulberry32) — ana üreteci ilerletmez */
function vipRng(seed) {
  let st = seedHash(String(seed || '') + '|vip');
  return () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = st;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BOSS_TIER = {
  ahtapot: 1, kirby: 1, avukat: 1, karaKedi: 1, kelebek: 1, cellat: 1, terziIgne: 1,
  misunderstood: 2, godzilla: 2, zombie: 2, ucKagitci: 2, fatality: 2,
  dervish: 2, kahin: 2, tuccar: 2,
  corporates: 3, freedom: 3, uzayli: 3, aynaKral: 3, ritim: 3,
  baron: 3, gameMaster: 3, lionChef: 3, masterArtist: 3,   // VIP Grup (yalnız trainer boss testi kademesi; normal kuraya girmez)
};

/* Stage → kademe ağırlıkları. Sıfır olmayan her kademe o stage'de
   çıkabilir; sayı, o kademeden çekilme ağırlığıdır. Stage 6 geçiş
   stage'idir: hem orta hem geç bossları görebilir. */
const BOSS_STAGE_WEIGHTS = [
  /* Stage 1 */ { 1: 1 },
  /* Stage 2 */ { 1: 1 },
  /* Stage 3 */ { 1: 1 },
  /* Stage 4 */ { 2: 1 },
  /* Stage 5 */ { 2: 1 },
  /* Stage 6 */ { 2: 2, 3: 3 },
  /* Stage 7 */ { 3: 3, 2: 1 },
  /* Stage 8 */ { 3: 1 },
];

/* ---------- Nadirlik (GDD 7.1 / 6.6) ---------- */

/* chance alanı artık kullanılmıyor — Grup B (2026-07-09): rarity ağırlıkları
   stage'e bağlı RARITY_CURVE tablosundan gelir (aşağıda). */
const RARITY = {
  common:    { tr: 'Common',      price: 5,  sell: 2,  discount: 0.25, discPrice: 3,  uses: 5 },
  rare:      { tr: 'Rare',        price: 10, sell: 5,  discount: 0.15, discPrice: 7,  uses: 4 },
  /* ③ PLAYTEST 17 · GRUP I — Legendary 22→18, Mythic 35→30.
     Gerekçe: bu iki nadirlik geç oyunda "seçenek" değil HAVUZUN KENDİSİDİR
     (Stage 8'de Common çıkma ihtimali yalnız %26). Erken oyunu bozmaz,
     çünkü orada zaten neredeyse hiç çıkmıyorlar (Stage 1'de Legendary %1.8).
     Satış fiyatı da yarı oranında güncellendi.

     PLAYTEST 25 · MADDE E10 (kullanıcı kararı 2026-09-09) — Legendary
     18→14, Mythic 30→20. ÖLÇÜMÜN GEREKÇESİ: fiyat tek başına anlamsızdır,
     çünkü joker HER RAUND YAŞLANIR ve süresi dolunca yok olur. Doğru birim
     "kart fiyatı" değil COIN / RAUND / SLOT'tur:
         Common     5 / 5.00 raund =  1.00
         Rare      10 / 3.45 raund =  2.90
         Legendary 18 / 2.71 raund =  6.63
         Mythic    30 / 1.10 raund = 27.27   ← havuzun en pahalı kalemi
     Bunu stage nadirlik eğrisiyle çarpınca 5 slotu dolu tutmanın raundluk
     kirası çıkar; raund gelirine bölününce "karşılama oranı":
         S1 1.72 · S3 1.01 · S4 0.70 · S6 0.51 · S8 0.30
     Yani Stage 3'te başabaş geçiliyor, S8'de gelir ihtiyacın %30'u.
     Playtest 17'de GELİR eğimi 3.0x'ten 1.1x'e indirilmişti ama GİDER
     eğimi hiç ölçülmemişti — o hâlâ 5.1x büyüyordu (7.7 → 39.2 coin).
     Yeni fiyatlarla karşılama oranı: S3 1.30 · S4 1.01 · S6 0.83 · S8 0.54.
     Satış fiyatları yarı fiyat kuralına göre birlikte güncellendi. */
  legendary: { tr: 'Legendary',   price: 14, sell: 7,  discount: 0.08, discPrice: 10, uses: 3 },
  mythic:    { tr: 'Mythic',      price: 20, sell: 10, discount: 0.04, discPrice: 15, uses: 1 },
  epic:      { tr: 'Boss (Epic)', price: 0,  sell: 12, discount: 0,    discPrice: 0,  uses: 3 },  // store'da satılmaz · denetim3 #20 (kullanıcı): satış 8 → 12
  /* P123 (kullanıcı kararı 2026-11-11: "Orion ile başlamayalım, store'da çok ucuza alınabilsin" →
     tüm final jokerleri) — final jokerleri artık run başında elde VERİLMEZ; kilidi açılmışsa store
     rafında rastgele çıkar (FINAL_SHOP_CHANCE), fiyatı 3. Satış 7 → 1: 3'e alıp 7'ye satmak coin
     basardı. */
  final:     { tr: 'Final',       price: 3,  sell: 1,  discount: 0,    discPrice: 3,  uses: 6 },
};
/* P123 — store'da her joker rafı gözünün, kilidi açılmış (ve elde / rafta olmayan) bir final jokeri
   olma ihtimali. 2-3 gözlü rafta store başına ≈ %23-32. */
const FINAL_SHOP_CHANCE = 0.12;

/* ==========================================================================
   PLAYTEST 25 · KART BAZLI FİYAT İSTİSNASI (kullanıcı kararı 2026-09-09)

   E10 Mythic fiyatını 30→20'ye indirdi. O indirimin GEREKÇESİ "30 coinlik
   kart ortalama 1.10 raund yaşıyor" idi. Ama aynı turda kabul edilen E3-c
   tam olarak bu iki kartı ÖLÜMSÜZ yapıyor (aşağıda `isRunLong`): The World
   ve Pinky Finger artık tetiklenene kadar hiç yaşlanmıyor. Yani indirimin
   gerekçesi bu iki kart için ortadan kalktı — ucuzlatmak, oyunun en güçlü
   iki kurtarıcısını hem ucuzlatıp hem kalıcılaştırmak olurdu.
   Bu yüzden E10 diğer 8 Mythic'e uygulanır, bu ikisi 30 coinde kalır.
   Tek bir tabloda durur ki geri alması bir satır olsun.
   ========================================================================== */
const JOKER_PRICE_OVERRIDE = { theWorld: 30 };   // P31 · Grup C: Pinky artık kurtarıcı değil, istisna kalktı
function jokerPrice(key, rarity) {
  return JOKER_PRICE_OVERRIDE[key] ?? RARITY[rarity].price;
}
function jokerSell(key, rarity) {
  const o = JOKER_PRICE_OVERRIDE[key];
  return o != null ? Math.round(o / 2) : RARITY[rarity].sell;
}
function jokerDiscPrice(key, rarity) {
  const o = JOKER_PRICE_OVERRIDE[key];
  return o != null ? Math.round(o * 0.73) : RARITY[rarity].discPrice;
}

/* Grup B (2026-07-09): rarity ağırlıkları stage'e göre kademeli eğri.
   Erken stage'lerde Legendary/Mythic ÇOK nadir, C3'ten itibaren belirgin
   şekilde açılır. Satır = stage (tablo dışı stage'ler son satırı kullanır). */
const RARITY_CURVE = [
  /* PLAYTEST 22 · GRUP A (kullanıcı kararı 2026-09-06) — ERKEN BANT KISILDI.
     Ölçüm: eskiden stage 1-2 boyunca (6 raund × 4 slot) rafta en az bir
     Legendary/Mythic görme ihtimali %62.7 idi; slot başına oran doğru
     görünse de MARUZİYET BİRİKİYORDU. C1-C2 satırları kısılınca bu ~%45.6'ya
     iner. C3+ satırları DEĞİŞMEDİ — kıtlık yalnız açılış bandı içindir. */
  { common: 0.755, rare: 0.232, legendary: 0.012, mythic: 0.001 }, // C1
  { common: 0.655, rare: 0.308, legendary: 0.032, mythic: 0.005 }, // C2
  { common: 0.55, rare: 0.32, legendary: 0.100, mythic: 0.030 }, // C3
  { common: 0.47, rare: 0.32, legendary: 0.150, mythic: 0.060 }, // C4
  { common: 0.41, rare: 0.31, legendary: 0.190, mythic: 0.090 }, // C5
  /* Grup I — run 8 stage'e çıktı; eğri C6'da donup kalmasın diye
     C7-C8 satırları eklendi (geç oyunda güçlü kart bulmak kolaylaşır,
     ama hedefler ondan daha hızlı büyür — bkz. STAGE_TARGETS v5). */
  /* P51 · Grup B: geç havuz kısıldı — L+M C6 %34→%31 · C7 %40→%32 · C8 %46→%34.
     Eğri hâlâ HER stage'de artar (C5 %28 → C8 %34); fark Common/Rare'e geçti. */
  { common: 0.38, rare: 0.31, legendary: 0.200, mythic: 0.110 }, // C6
  { common: 0.35, rare: 0.33, legendary: 0.210, mythic: 0.110 }, // C7
  { common: 0.31, rare: 0.35, legendary: 0.220, mythic: 0.120 }, // C8+
];

/* Boss (Epic) jokerler STORE'DA ÇIKMAZ (GDD Bölüm 10: "Kazanım: Store'da
   çıkmaz — yalnızca Boss Raund ödülü olarak gelir"). 2026-07-09'da kısa
   süreliğine store'a eklenmişti, aynı gün kullanıcı kararıyla GERİ ALINDI. */

/* GDD 7.4 — Ana Slot TABAN kapasitesi. PLAYTEST 9 · GRUP L'den beri bu
   sabit değil bir TABAN: Tacir Mektubu tüketilebiliri `s.slotBonus` ile
   kapasiteyi kalıcı büyütür. Kapasiteyi soran her yer `Game.slotCap()`
   kullanır — MAX_SLOTS'a doğrudan bakan kod kalmamalı. */
const MAX_SLOTS = 5;
const SLOT_BONUS_MAX = 1;   // 5 → 6 (tavan)

/* PLAYTEST 9 · GRUP N — GLITCH (eski Dervish) ayarları.
   BOSS: her tur çekilen 5 taşın 3'ü glitch, bunların 2'si BOZUK; bozuk taş
   açılımda kullanılırsa o açılımın puanı taş başına %25 düşer.
   JOKER: 2 taş glitch'lenir, birinde gizli +6 puan (ödül tarafı). */
const GLITCH_BOSS_TILES = 3;
const GLITCH_BOSS_CURSED = 2;
const GLITCH_MELD_CUT = 0.25;
const GLITCH_MELD_MAX_CUT = 0.50;   // tek açılımda toplam kesinti tavanı
const GLITCH_JOKER_TILES = 2;
const GLITCH_JOKER_BONUS = 100;  // P35 · Grup C: 6 → 60 · P49 · Grup B: 60 → 100

/* Grup Q — Bungie Gum: açılım başına sakızın kopma ihtimali (GDD 9'daki %25).
   ⚠ PLAYTEST 29 · GRUP M — GEÇİCİ DENEME (kullanıcı kararı 2026-09-12):
   risk %25 → %50'ye çıkarıldı. Bu bir DENEMEDİR, kalıcı denge kararı
   değil; oynanış ölçüldükten sonra yeniden değerlendirilecek. Geri almak
   için bu satırı 0.25'e döndürmek yeterli — başka hiçbir yerde sabit
   yazılı değil (açıklama metinleri de yüzdeyi buradan türetmiyor, elle
   yazıyor: BUNGIE_SNAP değişirse JOKER_DEFS.bungieGum.desc ve i18n'deki
   İngilizce karşılığı da güncellenmelidir). */
/* P79 (kullanıcı 2026-10-07: "Bungie Gum genelde çalışmıyor, eskisi gibi %25 olsun")
   → deneme bitti, %25'e dönüldü. Katla sonrası "taş geri gelmiyor" raporu da
   incelendi: Katla akışı doğru (taşlar sonraki tur başında döner), algıyı
   %50 kopma yaratıyordu. */
const BUNGIE_SNAP = 0.25;

/* PLAYTEST 10 · GRUP A — Zombie jokeri (deste jokeri, boss varyantı ayrı).
   Enfekte taş açılımda kullanılırsa taş başına bu çarpan + bu sabit puan. */
const ZOMBIE_MULT = 2.0;   // P35 · Grup E: 2.0 → 2.5 · P51: → 2.0
const ZOMBIE_FLAT = 50;    // P35 · Grup E: 5 → 50

/* PLAYTEST 18 · GRUP A — Terazi "Adil Takas" SADELEŞTİRİLDİ (kullanıcı
   kararı, Öneri 1). Eski hâli feda edilen taşın DEĞERİNİ 5'e bölüyordu
   (13 → +2.6x); oyuncu her feda öncesi kafadan bölme yapmak zorundaydı ve
   kural tek cümlede anlaşılmıyordu. Yeni hâli SABİT kazanç verir: hangi
   taşı verirsen ver +1.5x. Karar korunur ama hesap kalkar. Denge: eski
   ortalama feda ~+1.4x idi, güç seviyesi neredeyse birebir aynı kaldı. */
const TERAZI_GAIN = 1.5;   // (eski sabit kazanç — kayıt uyumu için duruyor)

/* PLAYTEST 20 · GRUP A — TERAZİ "TAŞ FEDA ET" BAŞTAN TASARLANDI.
   Eski hâli AÇILIM aşamasında çalışıyordu ve hangi taşı verirsen ver sabit
   +1.5x veriyordu: "hangi taşı gözden çıkarabilirim" kararı vardı ama
   taşın DEĞERİ hiç önemli değildi, yani feda bir seçim değil bir ritüeldi.
   Üstelik buton aksiyon barına sonradan enjekte edildiği için ızgaraya
   ait değildi ve uzun etiketlerde kutudan taşıyordu.

   YENİ HÂLİ — BİLİNÇLİ, DEĞER BAZLI, İKİ KOLLU:
     · Feda artık TAŞ ATMA (discard) aşamasında yapılır: normal atıştan
       ayrı, ek bir karar. Tur başına bir kez.
     · AĞIR TAŞ (8-13) → HEDEFİN %(taş değeri) kadarı puan, ANINDA.
       Bedel: SONRAKİ turda işlek riski +%10 (yalnız o tur).
     · HAFİF TAŞ (1-7) → +0.3x, raundun KALAN TÜM turlarına (birikir).
       Bedel yok. Erken feda daha çok tura işler; bu da ayrı bir karar.
   Puanın "hedefin yüzdesi" olması bilinçli: sabit puan bu kod tabanında
   defalarca ölçeksiz kaldı (Stage 1'de run kırıyor, Stage 8'de görünmüyor).
   Yüzde formülü kullanıcının istediği "taşın değerinin katı" okumasını
   birebir korur (11 → %11) ama her stage'de aynı ağırlıkta kalır.
   Oyuncu hesap yapmaz: UI önizlemesi gerçek sayıyı yazar.               */
/* ============================================================
   PLAYTEST 20 · GRUP D — TRADE JOKERİ "BORSA"YA ÇEVRİLDİ.
   Eski hâli ("bu raund Sıralı +1.5x, sonraki raund -0.5x") borsa temasını
   hiç taşımıyordu: tek bir grup türüne kilitliydi, oyuncu hiçbir
   şey OKUMUYOR ve hiçbir şeye göre plan YAPMIYORDU — iki raundda bir
   dönüşen sabit bir sayıydı.
   Yeni hâli gerçek bir PİYASA: her raund üç grup türünden biri
   YÜKSELİŞE, biri DÜŞÜŞE geçer, biri yatay kalır. Oyuncu elini piyasaya
   göre kurar (yükselen türü kovala, düşen türden kaçın) ve raund sonunda
   yükselen türden açtığı her grup TEMETTÜ öder.
   Sayılar eski jokerin güç bandını korur: yükseliş +1.5x (eskiyle aynı),
   düşüş -0.5x (eskiyle aynı) — değişen tek şey neyin yükselip düştüğünün
   her raund yeniden çekilmesi ve ekranda YAZMASI.
   ============================================================ */
/* ============================================================
   PLAYTEST 29 · GRUP H — BORSA "HİSSE PORTFÖYÜ"NE GEÇTİ
   (kullanıcı kararı 2026-09-12). Ad TR "Borsa" / EN "Stock" olarak
   sabitlendi (eski görünen ad "Trade Jokeri"ydi); ANAHTAR `tradeJokeri`
   OLARAK KALIR — kayıtlar jokeri anahtarla saklar (Ustura/`zimpara`,
   Damga/`ayna` emsali).
   ESKİ HÂLİ Common'lardan zayıftı: yükselen türden açılım başına +1.5x,
   düşenden -0.5x, açılım başına 2 coin. Raund başına kabaca +3.0x
   (~150 puan) üretiyordu — bu turda güçlendirilen Zincir (+8.0x),
   Yankee (+8.0x) ve Katalizör (+10x) yanında yarı yarıya geride.
   Ayrıca kartın HİÇBİR KARARI yoktu: piyasa çekiliyor, oyuncu uyuyordu.
   YENİ HÂLİ gerçek bir portföydür. Açılan her grup türüne göre
   bir HİSSE olur ve jokerin üstünde birikir; bir açılımda o türden kaç
   hissen varsa hisse başına BORSA_SHARE_MULT çarpan alırsın. Piyasa ise
   artık açılımı değil PORTFÖYÜ vurur: raund sonunda yükselen türdeki
   hisseler temettü öder, düşen türdeki hisselerin yarısı yanar.
   Doğan karar: TEK türe yüklenmek (büyük çarpan, düşerse ağır kayıp) mi,
   üç türe dağılmak (güvenli, yavaş) mı.
   ÇARPAN AÇILIMDA BULUNAN HER TÜR İÇİN BİR KEZ işler (grup sayısı
   ile çarpılmaz): 10 hisseyle 3 Sıralı açmak +12x üretirdi, bu bandı
   kırardı. Eski BORSA_UP/BORSA_DOWN açılım çarpanları KALDIRILDI —
   piyasanın tek işi artık portföyü ödüllendirmek ve budamaktır. */
/* P100 — BOĞA PİYASASI (kullanıcı kararı 2026-10-14; eski hisse portföyü 'çok karışık'):
   açılım bir öncekinden yüksek puan alırsa +BOGA_STEP birikir (en çok BOGA_CAP),
   düşük alırsa birikim yarıya iner. Her raund sıfırdan. Aşağıdaki BORSA_* sabitleri
   artık kullanılmıyor (eski kayıt alanları için yerinde). */
const BOGA_STEP = 1.0;
const BOGA_CAP = 4.0;
/* P100 — Common jokerler 'hepsi ya da hiçbiri' yerine kademeli (kullanıcı kararı). */
const PER_TILE_SIZE_MULT = 0.15;   // Bezelye (7 ve altı) / Dev Kabak (8 ve üstü) — taş başına
const BRUSH_TILE_MULT = 0.2;       // Boya Fırçası — en çok bulunan rengin taş başına
const DOMINO_STEP = 0.4;           // Domino — 2. grup +0.4x, 3. +0.8x, …
const EMPTY_GLASS_LIMIT = 12;      // Boş Bardak — elde bu sayının altı
const EMPTY_GLASS_MULT = 0.4;      // Boş Bardak — eksik taş başına
const BORSA_SHARE_MULT = 0.4;   // hisse başına açılım çarpanı
const BORSA_SHARE_CAP = 10;     // tür başına en fazla hisse (= +4.0x)
const BORSA_DIVIDEND = 2;       // yükselen türdeki hisse başına raund sonu coin (P51: 3 → 2)
const BORSA_BURN = 0.5;         // düşen türdeki hisselerden kalan oran
const BORSA_TYPES = ['per', 'sirali', 'cift'];
const BORSA_EMPTY = () => ({ per: 0, sirali: 0, cift: 0 });

const KAGIT_TILES = 1;   // P31 · Grup J: Kağıt her raund en düşük 2 taşı KALICI okeye çevirir · P51: 2 → 1

/* TERAZİ (Rare) — PLAYTEST 29 · GRUP J (kullanıcı kararı 2026-09-12).
   Üç değişiklik + bir sadeleştirme:
     · HAFİF feda 0.3x → 0.8x
     · AĞIR feda artık PUAN vermiyor, HEDEFİ İNDİRİYOR: taşın değerinin
       15 katı kadar. Eski "hedefin %(değer) kadarı puan" formülü hedefle
       birlikte ölçekleniyordu ama oyuncunun okuduğu şey bir yüzdeydi;
       yeni formül doğrudan terazinin öbür kefesine dokunur — ne kadar
       ağır taş verirsen hedef o kadar aşağı iner.
     · ESKİ BEDEL (sonraki turun işlek riski +%10) TÜMDEN KALDIRILDI.
       Yerine geçen kural daha okunur ve aynı turda çözülür: O TURDA
       İŞLEK CEZASI YERSEN O TURUN FEDA BONUSU İPTAL OLUR. Böylece feda
       ile işlek birbirini engelleyen iki kefe olur; gecikmeli borç
       defteri (teraziIslekNext/Turn) tutmaya gerek kalmaz.
   İptal, cezanın GERÇEKTEN yendiği durumda işler: Paratoner yıldırımı
   puana çevirdiyse ya da Ayna Kırığı işleği tersine döndürdüyse ceza
   yenmemiştir, bonus durur. */
const TERAZI_HEAVY_MIN = 8;      // bu değer ve üstü "ağır taş" sayılır
const TERAZI_LIGHT_MULT = 0.8;   // hafif taş: raundun kalanına eklenen çarpan
const TERAZI_HEAVY_TARGET = 15;  // ağır taş: değerinin bu katı kadar hedef düşer (ESKİ — denetim3 #37'den beri kullanılmıyor)
/* denetim3 #37 (kullanıcı kararı "tek etki: hedef düşer") — feda edilen HER taş hedefi değerinin 10 katı düşürür */
const TERAZI_CUT = 10;

/* PLAYTEST 18 · GRUP B — Altın Oran: gerçek tam sayı eklemesi.
   PLAYTEST 20 · GRUP M + P (kullanıcı kararı 2026-08-30) — RUN TAVANI
   KALDIRILDI. "Run boyunca 2 kullanım" sınırı değneği işlevsiz kılıyordu:
   değnek store'da tekrar tekrar çıkıyor, oyuncu coin ödeyip satın alıyor ve
   kullanamıyordu. Sınır artık COIN'dir — satın alabildiğin kadar kullan.
   `ALTIN_ORAN_MAX` sabiti yalnız eski kayıt alanlarının okunması için
   duruyor; hiçbir yerde sınır olarak kullanılmıyor. */
/* P47 (kullanıcı kararı 2026-09-14) — değnek değerleri: Kıvılcım +1.0x → +1.5x,
   Yıldız Tozu +0.3x → +0.5x, Muska %6 → %5. Açıklama ve etki aynı sabitten. */
const ALTIN_ORAN_GAIN = 0.8;   // P51 · Grup B: 1.5 → 0.8 (sınırsız kullanım)
const ALTIN_ORAN_MAX = 2;   // (kullanılmıyor — bkz. yukarıdaki not)
const YILDIZ_TOZU_MULT = 0.3;  // P51 · Grup B: 0.5 → 0.3
const MUSKA_ISLEK_CUT = 0.05;

/* P54 · Grup A (kullanıcı kararı 2026-09-29) — THE CHEATING → ÜÇ KAĞITÇI.
   Joker: eldeyken her tur başında desteden 3 kapalı seçenek; biri tek turluk
   okey kopyası. Seçmeden önce UC_PEEK_COST coin'e BİRİNE bakılabilir.
   Boss: tur sonunda çekilen taşlar ters gelir, bir sonraki tur başında açılır. */
const UC_PEEK_COST = 3;

/* ===== P77 · ÖTEKİ DÜNYA — AY DÖNGÜSÜ (kullanıcı kararı 2026-10-07) =====
   P59 Ay Takvimi "kullanıcı dostu değil, mythic'liği hissedilmiyor" bulundu:
   dört evre kuralı (Hilal renk serbest · Yarım ±1 · Karanlık ×2) ve turda 1
   takas KALKTI. Yerine tek döngü:
   · 🌙 AY KUYUSU (AY.wellSize yuva, motor bölgesi hâlâ s.otekiHand).
   · Her tur başında desteden 1 taş kuyuya düşer; ATTIĞIN her taş da yere değil
     kuyuya düşer ve KALICI Ay Taşı olur (özel taş `ayTasi`, kopya tavanı 5;
     tavandaysa yalnız o raund Ay Taşı = `moonTemp`). Kalıcılık kullanıcı kararı.
   · Kuyu dolunca 🌕 DOLUNAY: SONRAKİ tur başında kuyu ıstakana akar; o tur
     elindeki BÜTÜN Ay Taşları OKEY'dir (s.moonFullTurn). Kuyu boşalır, ay
     yeniden dolar → hızlı atan raundda iki Dolunay görebilir.
   · Öteki Dünya slottayken açılımda kullanılan her Ay Taşı +AY.tileMult.
   Kuyu doluyken gelen taş en eskiyi yere düşürür. */
const AY_WELL_SIZE = 4;
/* Güç ayarları (nesne içinde: denge araçları bellekte değiştirebilsin).
   ÖLÇÜM (uzman bot, tek raund, 150 raund/stage — raund başına ek puan, S1·S3·S5·S8):
     P59 Ay Takvimi (eski)                         +1026 · +797 · +1229 · +1266
     Ay Döngüsü, 1 taş/tur, sonraki tur Dolunay   +348 · +371 · +731 · +768 (+1.0x)
     2 taş/tur, dolduğu an Dolunay, +1.0x          +934 · +1015 · +806 · +837
     2 taş/tur, dolduğu an Dolunay, +1.5x (SEÇİLEN) +1275 · +1249 · +1172 · +1210
     2 taş/tur, dolduğu an Dolunay, +2.0x          +1573 · +1639 · +1469 · +1479
     Gökyüzü Ejderhası (karşılaştırma)             ≈ +500 · +600 · +650 · +750
   Bot raundda ~2 Dolunay görür. Kullanıcı: "daha güçlü olmalı" → +1.5x. */
/* P106 (kullanıcı): kalıcı Ay Taşı Öteki Dünya yokken hiçbir işe yaramıyordu; Zümrüt (+1.5x,
   store'da satılır) ile aynı olmasın diye KALICI Ay Taşı HER ZAMAN taş başı +3x (tileMult) —
   Öteki Dünya slotta olsun olmasın. Kuyudan gelen raund içi taş (moonTemp) +1.5x kalır (tempMult).
   Ölçüm (Öteki Dünya'nın raund başına katkısı, S1·S3·S5·S8): hepsi +1.5x  +784 · +675 · +496 · +479;
   hepsi +3x +1808 · +1700 · +1426 · +1390 (2.6 kat — reddedildi); kalıcı +3x / geçici +1.5x seçildi. */
const AY = { wellSize: AY_WELL_SIZE, tileMult: 3, tempMult: 1.5, drop: 2 };
/* Ayın dolma görünümü: kuyudaki taş sayısı / kuyu boyu → 🌑 🌒 🌓 🌔 🌕 */
const MOON_FILL = ['🌑', '🌒', '🌓', '🌔', '🌕'];
const moonFillIcon = (n, max) => MOON_FILL[Math.max(0, Math.min(4, Math.round(4 * n / Math.max(1, max))))];
/* Kalıcı Ay Taşı ya da bu raundun Ay Taşı mı? */
function isMoonTile(t) {
  return !!t && !t.jokerTile && (t.special === 'ayTasi' || !!t.moonTemp);
}
/* 🌕 Bu tur DOLUNAY mı? (Ay Kuyusu bir önceki tur doldu ve ıstakaya aktı).
   bukalemunColor gibi küresel okur: okey denetimi motor nesnesine erişmeden çağrılıyor. */
function moonFullNow() {
  const s = (typeof Game !== 'undefined' && Game.state) || null;
  return !!s && s.status === 'playing' && s.moonFullTurn === s.turn;
}
/* PLAYTEST 30 · GRUP F — Robin Hood KALDIRILDI, yerine VASİYET geldi.
   Vasiyet süresi dolan jokerlerin efektini `j.legacy` deposunda taşır;
   depo FIFO'dur, kapasite aşılınca en eski miras düşer. */
const VASIYET_CAP = 2;
/* PLAYTEST 30 · GRUP G — Newton KALDIRILDI, yerine İPOTEK geldi.
   Oyuncu raund içinde ELLE tetikler: o raund +N tur, borç sonraki
   raundun başında -N tur olarak tahsil edilir (en az 1 tur kalır).
   Borç kartın değil DURUMUN üstünde durur (s.ipotekDebt): kullanıp
   store'da satmak ya da kartın kırılması borcu silmez. */
const IPOTEK_TURNS = 2;   // (P54'te kart kaldırıldı — eski dışa aktarım uyumu)

/* P54 · Grup C (kullanıcı kararı 2026-09-29) — İPOTEK → SATRANÇ SAATİ.
   Boş eksen: GERÇEK ZAMAN. Her tur saat CLOCK_SECONDS'tan geri sayar
   (UI saniye saniye `clockTick` çağırır; duraklatma menüsünde, gizli
   sekmede ve açılım aşaması dışında saat işlemez). Onay anında kalan her
   CLOCK_STEP saniye +CLOCK_MULT_STEP çarpan, tavan CLOCK_MULT_CAP.
   Raund başına bir kez saat o turun sonuna kadar DURDURULABİLİR. */
const CLOCK_SECONDS = 30;
const CLOCK_STEP = 5;
const CLOCK_MULT_STEP = 0.5;
/* P110 (kullanıcı: "teoride iyi ama düzgün çalışmıyor; Legendary'ye göre olmalı") — bonus artık
   5 sn'lik basamak değil SANİYE başına: onay anında kalan her saniye +CLOCK_PER_SEC (ekranda
   görülen bonus = alınan bonus). Eski basamak +3.0x'i yalnız turun ilk saniyesinde veriyordu. */
/* Ölçüm (uzman bot, onayda 18 sn kalmış, raund başına puan, S1·S3·S5·S8 ort.): eski basamak +309 ·
   0.1/sn +356 · 0.15/sn +550 · 0.2/sn +735. Puan veren Legendary'ler: Truva +673, Medusa +426,
   Frankenstein +417, Anka +304. Kullanıcı: 0.15 (Legendary'ye yakışır). */
const CLOCK_PER_SEC = 0.15;
const CLOCK_MULT_CAP = CLOCK_SECONDS * CLOCK_PER_SEC;

/* Grup E/21 — Ahtapot: kol başına çarpan ve feda edilen kolun anlık çarpanı.
   Eski sabit puan değerlerinin (20 / 60) birbirine oranı korundu: feda,
   üç kola denktir. 8 kol = +4.0x, çarpan tablosunun iki basamağına denk. */
const AHTAPOT_ARM_MULT = 0.5;     // P35 · Grup G: kol başına 0.5 → 1.0 · P51: → 0.5
const AHTAPOT_BURST_MULT = 1.5;   // P35 · Grup G: feda edilen kol 1.5 → 2.5 · P51: → 1.5

/* PLAYTEST 11 · GRUP D — Sisyphus "Kaya": üst üste açılım yapılan turlara
   göre çarpan. Bir tur açılım yapılmazsa kaya dibe düşer (sıfırlanır). */
const SISYPHUS_STEPS = [2.0, 4.0, 8.0];
const SISYPHUS_SLIP = 2.0;   // P100 (kullanıcı kararı): açılımsız turda kaya 2.0x aşağı kayar (eskiden dibe düşerdi)   // P51 · Grup B: 3/7/15 → 2/4/8  // P30: 1.0/2.5/4.5 → 2/4/8 · P33 · Grup B: → 3/7/15

/* PLAYTEST 11 · GRUP F — Pandora'nın üç gizli varyantı. Kutu ele ilk
   geldiğinde EŞİT OLASILIKLA birine dönüşür. */
const PANDORA_VARIANTS = ['umut', 'salgin', 'armagan'];
const PANDORA_UMUT_FLAT = 50;       // açılımdaki taş başına puan (P30 · Grup H: 8 → 50)
const PANDORA_SALGIN_TILES = 2;     // her tur dertlenen taş sayısı
const PANDORA_SALGIN_MULT = 2.0;     // dertli taş açılımda (P30 · Grup H: 1.2 → 2.5)
const PANDORA_SALGIN_BURN = 30;     // dertli taş elde beklerse tur başına (P30 · Grup H: 20 → 30)
const PANDORA_ARMAGAN_TILES = 3;    // raund başında 13'e çıkan taş sayısı
const PANDORA_ARMAGAN_BONUS = 0.30; // armağan taşlı grubun puan artışı (P30 · Grup H: %25 → %30)

/* DR. FRANKENSTEIN — TEK MASA, İKİ AMELİYAT (kullanıcı kararı 2026-09-03).
   Playtest 10 · Grup B'de üç varyasyon trainer-only olarak denendi; kullanıcı
   II (Diriliş) ile III (Ekleme Ameliyatı) İKİSİNİ BİRLİKTE takıp oynadı ve
   bu ikilinin keyifli olduğunu bildirdi. Sebebi mekanik: III eli her tur
   1 taş KÜÇÜLTÜR (2 taş → 1), II ise her tur 1 taş BÜYÜTÜR (mezardan gelen);
   yan yana el boyu sabit kalır ve "attığını geri al, çöpünü birleştir"
   döngüsü kurulur. Bu yüzden ikisi tek jokerde birleştirildi: mekanikler ve
   ödüller BİREBİR korundu, yalnız tek kart altında toplandı.
   I (Ceset Torbası) seçilmediği için tamamen kaldırıldı.
     Diriliş  : mezarlıktan kalkan taşa +ADD değer, açılımda +FLAT puan
     Ameliyat : en düşük 2 taş toplanır (tavan 13), açılımda +MULT çarpan */
const FRANK_REVIVE_ADD = 3;
const FRANK_REVIVE_FLAT = 80;   // P30 · Grup L: 40 → 80
const FRANK_STITCH_MULT = 1.5;  // P30 · Grup L: 0.8 → 2.0 · P51: → 1.5
/* PLAYTEST 30 · LEGENDARY DENGE TURU (kullanıcı kararı 2026-09-13).
   Sayılar tanımların ve puanlamanın TEK kaynağıdır; açıklama metinleri
   ve olay notları da bunlardan okunur. */
const MIDAS_COIN = 2;        // Grup B — açılımdaki taş başına coin (+1 → +3) · P51: 3 → 2
const COPCU_COIN = 5;        // P51 · Grup B — Çöpçü: her 3 atılan taş (15 → 5; 5 coinlik Common raund başına ~15 coin basıyordu)
const TEKER_MULT = 2.0;      // Grup C — karışık açılımda iki tabloya da (+1.0 → +3.0 · P51: → +2.0)
/* P33 · Grup B (kullanıcı onayı 2026-09-13): Kaioken raundda en çok TEK
   açılım yapabildiği için (4 tur, 3'ünü bekliyor) açılım başı çarpanı
   Sisyphus'un tüm serisinden büyük olmalı: en iyi raund ≈ 750 puan. */
const KAIOKEN_MULT_2 = 4.0;  // 2 tur açmazsan (P30 +2.5 → P33 +6.0 · P51 → +4.0)
const KAIOKEN_MULT_3 = 9.0;  // 3+ tur açmazsan (P30 +7.0 → P33 +15.0 · P51 → +9.0)
/* P33 · Grup A — ANKA KUŞU "YÜKSELEN ALEV": ölüm dönüşümüne DOKUNULMADI;
   yaşarken ömrü azaldıkça açılımlarına çarpan verir. */
const ANKA_MULT_EARLY = 1.5; // son raundu değilken (P51: 2.0 → 1.5)
const ANKA_MULT_LAST = 3.5;  // son raundunda (usesLeft ≤ 1) (P51: 5.0 → 3.5)
/* P34 (kullanıcı onayı 2026-09-13) — iki yeni Legendary.
   RÜŞVET: taş başına coin; tur başına tek kullanım, raund sınırı YOK.
   HİDRA: atılan her okey sonraki tur 2 geçici okey doğurur (geçiciler de
   çoğalır), raund başına en çok 4. */
const RUSVET_COST = 2;      // (P100'den beri kullanılmıyor — eski taş değiştirme bedeli)
/* P100 — BAHŞİŞ KAVANOZU · BİRİKTİR-KIR (kullanıcı kararı 2026-10-14): açılımlı her tur
   kavanoza JAR_FILL coin düşer (oyuncunun cüzdanına girmez); kart kırılınca
   kavanozdaki her coin o açılıma JAR_MULT çarpan verir, kavanoz boşalır. */
const JAR_FILL = 2;
const JAR_MULT = 0.25;
const HIDRA_SPAWN = 2;
const HIDRA_ROUND_CAP = 4;
/* P35 · BOSS (EPIC) JOKER GÜÇ TURU (kullanıcı kararı 2026-09-13) — yalnız
   JOKER EFEKTİ tarafı; Boss Koşulları dokunulmadı. */
const CELLAT_EXEC = 80;        // Grup B — idam başına anlık puan (20 → 80)
const CELLAT_MOTIVE = 50;      // Grup B — idam başına sonraki açılımlara birikim (3 → 50)
const MISU_MULT = 2.0;         // Grup D — eldeyken açılım çarpanı (0.8 → 2.5 · P51: → 2.0)
/* P49e: MISU_PERM (kazanınca/süre dolunca +2.0x kalıcı) KALDIRILDI —
   The Misunderstood artık süresi dolunca V2'ye döner (bkz. _ageJokers). */
const ALIEN_COPY_FLAT = 100;   // Grup F — açılımda kullanılan kopya taş başına puan · P49 · Grup B: 80 → 100
/* P49 · Grup A — The Misunderstood V2 "Uyanış" (kullanıcı onayı 2026-09-14):
   feda anında kart kaybolmaz, V2'ye döner (bkz. _awakenMisunderstood). */
const MISU_V2_MULT = 3.0;      // uyanınca her açılıma çarpan (P51: 4.0 → 3.0)
const MISU_V2_GROW = 0.5;      // kazanılan her raund sonunda büyüme (P51: 1.0 → 0.5)
const MISU_V2_ROUNDS = 3;      // V2'nin süresi (raund)
const MISU_V2_NAME = 'The Misunderstood — Uyanış';
const MISU_V2_DESC = `Uyandı: hedef artmaz, açılımların +${MISU_V2_MULT.toFixed(1)}x alır. `
  + `Kazandığın her raund +${MISU_V2_GROW.toFixed(1)}x büyür; ${MISU_V2_ROUNDS} raund sürer.`;
/* P49 · Grup D — The Corporates şirket ödülleri (end game kartı, kullanıcı
   isteğiyle artırıldı; eski: +0.2x · +5 coin · +300 puan +3 coin · +0.3x) */
/* P51 · Grup B — şirket ödülleri kalıcı çarpan musluğu olmasın: yarıya */
const CORP_KIZIL_MULT = 0.5;   // Kurogane (1.0 → 0.5)
const CORP_DERIN_COIN = 12;    // Abyssal (25 → 12)
const CORP_ALTIN_MULT = 1.0;   // Heliox (2.0 → 1.0)
const CORP_ALTIN_COIN = 3;     // Heliox (5 → 3)
const CORP_YESIL_MULT = 0.5;   // Verdatek (1.0 → 0.5)
const KARAKEDI_FLAT = 80;      // Grup P — dönüşmüş taş açılımda (P52: 12 → 13)
const RITIM_BONUS = [1.0, 2.0, 4.0];   // Grup K — 0.8/1.2/1.8 → 1.5/3.0/6.0 · P51: → 1/2/4
const KELEBEK_MULT = 2.0;      // P47 — "puan +%50" kolu +3.0x ÇARPAN oldu · P51: 3.0 → 2.0
const KELEBEK_FLAT = 200;      // Grup N — 120 → 300 · P51: 300 → 200
const KELEBEK_COIN = 8;        // Grup N — 4 → 15 · P51: 15 → 8
/* P37 (kullanıcı kararı 2026-09-13) — AYNA KRAL "BİRİKİM + ÇARPAN".
   Eski hâli yalnız SON açılımı saklıyordu (üstüne yazıyordu, net kazanç ≈ 0).
   Artık her açılım yansımaya EKLENİR; açılımsız turda ödenirken biriktirilen
   açılımlı TUR sayısı çarpanı belirler: 1 → ×1, 2 → ×1.5, 3+ → ×2. */
const AYNA_MULT_2 = 1.5;
const AYNA_MULT_3 = 2.0;
const MEDUSA_MULT = 2.0;     // Grup E — taşlaşmış taş açılımda (+1.2 → +3.0 · P51: → +2.0)
const MEDUSA_FLAT = 80;      // Grup E — yanına sabit puan (yeni)
const NOSTRA_MULT = 1.5;     // Grup J — kehanet tutunca kalıcı çarpan (+1.5 → +2.5 · P51: → +1.5)
const TEKER_FLAT = 200;      // Grup C — karışık açılıma bir kez +200 puan (kullanıcı onayı)
/* Grup K — ATEŞ TÜCCARI (Kasım Ağa + Prometheus birleşimi) */
const ATES_HAGGLE_WIN = 0.6;   // 1. adım: pazarlık tutma şansı
const ATES_DISCOUNT = 0.4;     // pazarlık tutunca indirim
const ATES_STEAL_WIN = 0.5;    // 2. adım: ateşi çalma (bedava) şansı
const ATES_STEAL_ISLEK = 0.10; // bedava alımın sonraki raunda işlek borcu
const MAX_BACKUP = 2;   // GDD 7.4 — Backup Slot
/* denetim3 (kullanıcı kararı 2026-10-23) — backup jokeri artık zorla ana slota geçmez (false). */
const BACKUP_FORCED_MOVE = false;
/* P51 · Grup B — Sigorta artık TAM değil %75 iade eder (al-sat döngüsü kârsız kalsın). */
const SIGORTA_RATE = 0.75;
/* denetim3 #20 (kullanıcı: "boss jokerini satınca çoğu zaman 0 coin") — Sigorta'da satış alış fiyatının %75'i;
   boss/final jokerinin alış fiyatı 0 olduğu için 0 coin veriyordu. Satış hiçbir zaman normal satış değerinin altına inmez. */
function insuredSell(key, rarity) { return Math.max(jokerSell(key, rarity), Math.round(jokerPrice(key, rarity) * SIGORTA_RATE)); }

/* ---------- Tüketilebilirler v2 (Grup K, 2026-07-09) ----------
   ESKİ sistem (Tılsım/Çarpan Tozu/Ekstra Çekiş/Coin Kapsülü — tek turluk
   geçici etkiler) tamamen KALDIRILDI: boş/anlamsız hissettiriyordu.
   Yeni felsefe Balatro'nun Tarot kartları: TEK SEFERLİK ama KALICI,
   run'ı gerçekten şekillendiren "upgrade" anları.
   - target: null (anında) · 'tile' (elinden taş seç) ·
     'tileColor' (taş + renk seç) · 'joker' (jokerini seç)
   - Kalıcı deste değişiklikleri s.tileMods'a yazılır ve her raund başında
     taze desteye sırayla uygulanır (remove/add/okeyClone).
   - Store'daki tüketilebilir slotu rarity'yi stage eğrisinden
     (RARITY_CURVE) çeker — Mythic tüketilebilir erken stage'de neredeyse
     hiç çıkmaz. Envanter maks 3 (GDD 6.5b korunur). */
/* PLAYTEST 22 · GRUP D (kullanıcı kararı 2026-09-06) — DEĞNEK ENVANTERİ
   2 BAŞLAR, TAVAN 4. Eskiden 3 başlıyor ve 5'e kadar büyüyordu; envanter
   run'ın başında bile geniş olduğu için "hangi değneği taşıyayım" kararı
   geç doğuyordu. Yeni değerlerle iki büyütme basamağı kalır (2 → 3 → 4),
   yani slot artışı gerçek bir yükseltme kararıdır.
   Tavan doluyken slot büyüten HİÇBİR şey oyuncunun karşısına çıkmaz:
   · Heybe değneği   → `_consumOfferable` (store + paket havuzu)
   · Geniş Kemer    → `_genUpgradeOffer` elemesi
   İkisi de `consumCap() >= CONSUM_SLOT_MAX` diye bakar, yani tavanı
   burada değiştirmek her iki kapıyı birden ayarlar. */
const MAX_CONSUMABLES = 2;
const CONSUM_SLOT_MAX = 3;     // Heybe / Geniş Kemer ile çıkılabilecek tavan — denetim3 #36 (kullanıcı: "değnek slotu en çok 3"; 4 yuvada sol sütun kayıyordu)
/* PLAYTEST 22 · GRUP C — DEĞNEK SATIŞ ORANI.
   Neden yarısı değil de %40: Anarşist "Kara Pazar"ı store fiyatlarını
   ×0.4'e kadar indirir. Satış oranı bunun üstünde olsaydı "ucuza al,
   hemen sat" garanti kâr eden bir döngü olurdu; %40 tavanında o döngü
   en iyi ihtimalle başabaştır. Joker tarafındaki Common oranı (2/5) ile
   de aynıdır, yani ekonomi tek bir dille konuşur. */
const CONSUM_SELL_RATE = 0.4;
/* FERMAN (P28 · Grup F) — run başına kaç boss koşulu iptal edilebilir.
   2'de duruyor: 8 stage = 8 boss, yani en fazla dördünün dörtte biri.
   Tavan hem `_consumOfferable` elemesini hem kullanım kapısını besler,
   yani burayı değiştirmek iki yeri birden ayarlar. */
const FERMAN_MAX = 2;
/* MIKNATIS (P28 · Grup H) — aynı anda en fazla kaç taş mıknatıslı olabilir.
   3'te duruyor: açılış eli ~15 taş, üçü sabitlemek eli "kurulmuş" yapmaya
   yetmez ama bir build'in belkemiğini (ör. iki Altın Taş + okey) garantiler.
   Tavan hem `_consumOfferable` elemesini hem kullanım kapısını besler. */
const MAGNET_MAX = 3;
/* Vernik değneği → ürettiği özel taş (tavan kontrolü _consumOfferable'da) */
const VERNIK_KIND = { gumusVernik: 'gumus', simyaSisesi: 'altin' };
const KUMBARA_COIN = 8;   // P51 · Grup B: Kumbara 12 → 8
const CONSUMABLES = {
  /* LANETLİ BOYUT (Aşama 4) — lanetli değnekler: yalnız Lanetli Boyut'ta; bedel kullanıldığı anda ödenir */
  sessizCan: { key: 'sessizCan', name: 'Sessiz Çan', icon: '🔕', price: 4, rarity: 'common', target: null, cursed: true,
    desc: 'Bu raund lanet eşik kuralları susar. Raund sonunda lanet +1.' },
  kemikler: { key: 'kemikler', name: 'Kemikler', icon: '🦴', price: 4, rarity: 'common', target: null, cursed: true,
    desc: 'Bu raund elindeki tüm taşların sayısı rastgele ±2 kayar. Lanet +1.' },
  kanSozlesmesi: { key: 'kanSozlesmesi', name: 'Kan Sözleşmesi', icon: '🩸', price: 5, rarity: 'common', target: 'pact', cursed: true,
    desc: 'İmza seç: hedef −%40 ve lanet +1, ya da hedef +%40; kazanırsan 2× coin + lanetli eşya, kaybedersen kalıcı −0.5x.' },
  ruhAynasi: { key: 'ruhAynasi', name: 'Ruh Aynası', icon: '🪞', price: 7, rarity: 'rare', target: 'joker', cursed: true,
    desc: 'Seçtiğin joker bu raund iki kat çalışır; o joker bir raund erken biter.' },
  kiyametSaati: { key: 'kiyametSaati', name: 'Kıyamet Saati', icon: '⏳', price: 7, rarity: 'rare', target: null, cursed: true,
    desc: 'Bu raund ilk iki tur açılım yok; son turda açtığın gruplar ×3.' },
  boyutYirtigi: { key: 'boyutYirtigi', name: 'Boyut Yırtığı', icon: '🌀', price: 10, rarity: 'legendary', target: null, cursed: true,
    desc: 'Bu raund hedef −%25. Bedeli: run boyu elin 1 taş eksik.' },
  kanKadehi: { key: 'kanKadehi', name: 'Kan Kadehi', icon: '🍷', price: 5, rarity: 'common', target: null, cursed: true,
    desc: 'Elindeki bütün Lanet Taşları yok olur, her biri +6 coin. Lanet +1.' },
  lanetKalbi: { key: 'lanetKalbi', name: 'Lanet Kalbi', icon: '🫀', price: 10, rarity: 'legendary', target: null, cursed: true,
    desc: 'Bu raund elindeki Lanet Taşları okey gibi davranır. Raund sonunda lanet +1.' },
  ebediAlev: { key: 'ebediAlev', name: 'Ebedi Alev', icon: '🔥', price: 7, rarity: 'rare', target: null, cursed: true,
    desc: 'Bu raundun ilk açılımı ×2. Lanet +1.' },
  /* COMMON — deste marangozluğu */
  boya: { key: 'boya', name: 'Boya Kabı', icon: '🎨', price: 5, rarity: 'common', target: 'tileColor',
    desc: 'Bir taş seç: rengi kalıcı değişir.' },
  /* PLAYTEST 26 · GRUP G — "Zımpara" adı USTURA oldu (kullanıcı kararı
     2026-09-09). İsim çakışması YOKTUR: eski Ustura kartı 2026-09-08'de
     oyundan tamamen çıkarılmıştı (aşağıdaki nota bak), ad boşta duruyordu.
     Efekt DEĞİŞMEDİ — tek bir taşı desteden siler, eski Ustura'nın "tüm
     kopyaları siler" davranışı geri gelmedi.
     ANAHTAR `zimpara` OLARAK KALIR: kayıtlar (save) tüketilebilirleri
     anahtarla saklar, anahtarı değiştirmek eldeki kartı kayıp gösterirdi.
     Kullanıcıya görünen her yerde ad kullanılır, anahtar hiç görünmez. */
  zimpara: { key: 'zimpara', name: 'Ustura', icon: '🪒', price: 4, rarity: 'common', target: 'tile',
    desc: 'Bir taş seç: desteden kalıcı silinir.' },
  cekic: { key: 'cekic', name: 'Değer Çekici', icon: '🔨', price: 6, rarity: 'common', target: 'tile',
    desc: 'Bir taş seç: değeri kalıcı +3 artar (en çok 13).' },
  /* PLAYTEST 8 / Grup D: Kumbara 10 → 12 coin. 3 coine alınıp 10 veren bir
     kart net +7 ediyordu; bir store kalemini bile tam karşılamıyordu. */
  kumbara: { key: 'kumbara', name: 'Kumbara', icon: '🐖', price: 3, rarity: 'common', target: null,
    desc: 'Anında +8 coin.' },
  /* USTURA KALDIRILDI (kullanıcı kararı 2026-09-08). Kart bir taşın
     destedeki HER kopyasını siliyordu; hedef ELDEYSE oradaki kopyaları da
     götürüyor ama açıklaması yalnız "destedeki" diyordu. Oyuncu elindeki
     iki Siyah 13'ten birine ustura vurup ikisini birden kaybediyor ve bunu
     "taşım sebepsiz kayboldu" diye okuyordu (Playtest 25). Mesaj/defter
     tarafı düzeltilmişti; kullanıcı yine de kartın tümden çıkarılmasını
     seçti. Deste inceltme rolü tek kopya silen karta kaldı — o kart
     Playtest 26'da (2026-09-09) "Ustura" ADINI devraldı, ama efekti
     kendi efektidir: TEK taş siler, tüm kopyaları DEĞİL.
     Eski kayıtlarda kalan 'ustura' anahtarını restore() zaten düşürür. */
  /* YENİ (Grup D) — "enhancement" ailesinin ucuz basamağı: normal bir taşı
     kalıcı olarak Gümüş Taş'a çevirir (özel taş havuzuyla köprü). */
  gumusVernik: { key: 'gumusVernik', name: 'Gümüş Vernik', icon: '🥈', price: 7, rarity: 'common', target: 'tile',
    desc: 'Bir taş seç: kalıcı Gümüş Taş olur (açılımda +3 coin).' },   // P42: GUMUS_TASI_COIN (sabit burada henüz tanımlı değil)
  /* RARE — kalıcı küçük güçler */
  kopyaci: { key: 'kopyaci', name: 'Kopya Mürekkebi', icon: '🖋', price: 8, rarity: 'rare', target: 'tile',
    desc: 'Bir taş seç: kopyası desteye kalıcı eklenir.' },
  /* Grup D: +2 → +3 raund. 9 coin, bir Rare jokerin fiyatına yakın; iki
     raund uzatma o jokeri satın almanın yarısı kadar bile değer taşımıyordu. */
  zamanKumu: { key: 'zamanKumu', name: 'Zaman Kumu', icon: '⏳', price: 9, rarity: 'rare', target: 'joker',
    desc: 'Bir jokerini seç: +3 raund daha yaşar.' },
  /* Grup D: 0.2x → 0.3x. 1.0x ≈ 50 puan bütçesiyle 10 coinlik kalıcı bir
     karta 0.2x (≈10 puan/açılım) fazlasıyla sönüktü. */
  yildizTozu: { key: 'yildizTozu', name: 'Yıldız Tozu', icon: '✨', price: 10, rarity: 'rare', target: null,
    desc: `Tüm açılımlara kalıcı +${YILDIZ_TOZU_MULT.toFixed(1)}x.` },
  /* Grup D: %3 → %6. Eski hâli oyun boyunca fark edilmiyordu (işlek zaten
     %20-35 bandında); artık bir Kırmızı İp yükseltmesine yaklaşıyor. */
  muska: { key: 'muska', name: 'Muska', icon: '🧿', price: 8, rarity: 'rare', target: null,
    desc: `İşlek riski kalıcı %${Math.round(MUSKA_ISLEK_CUT * 100)} düşer.` },
  /* YENİ (Grup D) — enhancement ailesinin orta basamağı: taş → Altın Taş.
     PLAYTEST 28 · GRUP C — adı "Simya Şişesi" iken "ALTIN VERNİK" oldu
     (kullanıcı kararı 2026-09-10). EFEKT DEĞİŞMEDİ. Gerekçe: kart
     Gümüş Vernik'in bir üst basamağıdır, ikisi aynı aileden okunmalı;
     "simya" adı ise oyunun hiçbir yerinde karşılığı olmayan ayrı bir
     tema açıyordu. ANAHTAR `simyaSisesi` OLARAK KALIR — kayıtlar
     değnekleri anahtarla saklar (Ustura/`zimpara` ile aynı gerekçe). */
  simyaSisesi: { key: 'simyaSisesi', name: 'Altın Vernik', icon: '⚗', price: 10, rarity: 'rare', target: 'tile',
    desc: 'Bir taş seç: kalıcı Altın Taş olur (açılımda +60 puan).' },
  /* YENİ (Grup D) — envanterin kendisini büyüten meta kart.
     PLAYTEST 28 · GRUP D — adı "Heybe" iken "AMBAR" oldu (kullanıcı kararı
     2026-09-10). EFEKT DEĞİŞMEDİ. Gerekçe: kart taşımayı değil KAPASİTEYİ
     büyütür, "ambar" bunu doğrudan söyler. "Kemer/kuşak" ailesine
     gidilemezdi — `genisKemer` YÜKSELTMESİ zaten aynı işi yapıyor ve iki
     kart aynı adı çağrıştırırsa hangisinin ne olduğu okunmaz.
     ANAHTAR `heybe` OLARAK KALIR (kayıt uyumu). */
  /* P33 · Grup C (kullanıcı kararı 2026-09-13) — "Ambar" → "KESE" (EN "Pouch"):
     ad iki dilde de aynı nesneyi söylemeli. EFEKT ve ANAHTAR değişmedi. */
  heybe: { key: 'heybe', name: 'Kese', icon: '🎒', price: 11, rarity: 'rare', target: null,
    desc: 'Değnek envanterin kalıcı +1 slot büyür.' },   /* Grup M: tavan metni kaldırıldı — sayaç UI'da */
  /* PLAYTEST 28 · GRUP H — 20. DEĞNEK (kullanıcı kararı 2026-09-10).
     Kadro 2026-09-08'de eski Ustura kaldırılınca 20 → 19'a inmişti ve yeri
     boş kalmıştı; Mıknatıs o yeri dolduruyor.
     YENİ EKSEN — DESTE TUTARLILIĞI. Bütün değnekler desteye bir şey EKLİYOR
     ya da bir taşı GÜÇLENDİRİYOR, ama o taşı bir daha görüp görmeyeceğin
     kuraya kalmıştı: 94 taşlık destede belirli bir taşın açılış eline gelme
     ihtimali ~%16. Mıknatıs onu %100 yapar.
     Kartın asıl tasarım fikri TEK BAŞINA HİÇBİR ŞEY YAPMAMASIDIR: sıradan
     bir Sarı 7'yi mıknatıslamak hiçbir şey kazandırmaz. Değeri, o taşa daha
     önce ne yatırdığına bağlıdır — yani Altın Vernik'i, Taç Giydirme'yi,
     Okey Mührü'nü ve özel taşları HEPSİNİ BİRDEN daha iyi yapar. Kadroda
     "kendi başına güçlü" kart çoktu, "senin kurduğunu garantileyen" kart
     yoktu.
     Rare: garantili tekrar common bandının üstünde bir güç. */
  miknatis: { key: 'miknatis', name: 'Mıknatıs', icon: '🧲', price: 10, rarity: 'rare', target: 'tile',
    desc: 'Bir taş seç: her raundun başlangıç elinde garanti gelir.' },
  /* LEGENDARY — run bükücüler */
  okeyMuhru: { key: 'okeyMuhru', name: 'Okey Mührü', icon: '🃏', price: 14, rarity: 'legendary', target: null,
    desc: 'Desteye kalıcı bir okey eklenir. Her stage o stage’in okeyine dönüşür.' },
  tac: { key: 'tac', name: 'Taç Giydirme', icon: '👑', price: 13, rarity: 'legendary', target: 'tile',
    desc: 'Bir taş seç: değeri kalıcı 13 olur.' },
  /* PLAYTEST 18 · GRUP B — ALTIN ORAN BUG'I DÜZELTİLDİ.
     KÖK NEDEN: "kalıcı +1 basamak" `s.carpanStep` ile ÇARPAN TABLOSUNUN
     İNDEKSİNİ kaydırıyordu (getCarpan → CARPAN_TABLE[idx+1]). Tablo adımları
     yalnız 0.3–0.6 aralığında olduğu için 16 coinlik bir LEGENDARY gerçekte
     ~+0.3x veriyordu; üstelik indeks 7'de tavana vurduğu için çok
     gruplu turlarda etkisi TAM SIFIRDI. Oyuncunun ekranda gördüğü
     "Kalıcı Çarpan" ise hiç değişmiyordu (o `permMult`).
     DÜZELTME (kullanıcı kararı): artık gerçek bir TAM SAYI eklemesi yapılır —
     kalıcı çarpana +1.0x (7.3 → 8.3). Ondalık kısma dokunulmaz.
     `carpanStep` state'te KALDI: eski kayıtlarda Usta Eli'nden birikmiş
     basamaklar orada duruyor (bkz. loadState göçü), onlar geri alınmaz.
     Tavan (run başına 2 kullanım) artık `altinOranCount` ile sayılır. */
  /* PLAYTEST 28 · GRUP E — adı "Altın Oran" iken "KALDIRAÇ" oldu
     (kullanıcı kararı 2026-09-10). EFEKT DEĞİŞMEDİ. Üç gerekçe:
       · "altın oran" bir ORANTIDIR (1.618…); kart ise düz bir toplama
         yapar (kalıcı çarpan +1.0x). Adın vaat ettiği matematik yok.
       · Aynı efektin yükseltme sürümünün adı zaten "Kalıcı Çarpan" —
         oyun bu efekti başka her yerde düpedüz adıyla anıyordu.
       · "Altın" öneki doldu: Altın Taş · Altın Vernik
         (Grup C). Dördüncüsü ayırt ediciliği bitiriyordu.
     `ALTIN_ORAN_GAIN` sabitinin ADI DEĞİŞMEDİ: motor sabitleri kayıt ya da
     test dosyalarında geçmez ama gereksiz gürültü de yapmaz — sabit tek
     yerde tanımlı ve yorumu buraya bağlı.
     ANAHTAR `altinOran` OLARAK KALIR (kayıt uyumu). */
  /* P33 · Grup C (kullanıcı kararı 2026-09-13) — "Kaldıraç" → "KIVILCIM"
     (EN "Spark"): ad iki dilde de anlamlı olmalı. EFEKT ve ANAHTAR değişmedi. */
  altinOran: { key: 'altinOran', name: 'Kıvılcım', icon: '📐', price: 16, rarity: 'legendary', target: null,
    desc: `Kalıcı çarpanın +${ALTIN_ORAN_GAIN.toFixed(1)}x artar. Kullanım sınırı yok.` },
  /* Grup D'de eklendi, PLAYTEST 9 · GRUP L'de yeniden tasarlandı:
     artık store rafı değil ANA SLOT kapasitesi veriyor, bu yüzden
     Legendary → MYTHIC (listede yeri değişmedi, kayıt uyumu için). */
  tacirMektubu: { key: 'tacirMektubu', name: 'Tacir Mektubu', icon: '📜', price: 26, rarity: 'mythic', target: null,
    desc: 'Ana joker slotun kalıcı olarak 6 olur. Run başına bir kez.' },
  /* GRUP N (Playtest 7) — Bal Küpü buff'landı. Eski hâli (+1 coin/raund)
     12 coinlik bir LEGENDARY için fazlasıyla zayıftı: kendi maliyetini
     ancak ~12 raundda çıkarıyordu ve Okey Mührü gibi run-bükücü kardeşinin
     yanında görünmez kalıyordu. Yeni hâli hem anında geri ödeme yapar
     (peteği kır: +10 coin) hem de kalıcı gelirini üçe katlar. */
  balKupu: { key: 'balKupu', name: 'Bal Küpü', icon: '🍯', price: 12, rarity: 'legendary', target: null,
    desc: 'Anında +6 coin. Sonra her raund sonunda +2 coin.' },
  /* MYTHIC — tek büyük vuruş */
  /* PLAYTEST 28 · GRUP F — ESKİ "NEFES İKSİRİ" TAMAMEN KALDIRILDI, YERİNE
     "FERMAN" GELDİ (kullanıcı kararı 2026-09-10).
     KÖK NEDEN (ölçüm değil, kart okuması): eski kart "her raunda kalıcı
     +1 tur ve her tur +1 fazla taş" veriyordu — bu, İKİ MEVCUT
     YÜKSELTMENİN toplamıdır: `uzunSoluk` ("Her raunda kalıcı +1 tur") +
     `derinNefes` ("Her tur kalıcı +1 fazla taş"). 20 coinlik bir MYTHIC
     hiçbir yeni eksen açmadan iki yükseltmeyi tekrar ediyordu; oyuncunun
     "hiç ihtiyaç duymadım" demesinin sebebi buydu.
     YENİ EKSEN — BOSS. Oyunda 20 boss var ve oyuncunun onlara karşı TEK
     bir kartı yoktu; yalnız dayanıyordu. Ferman bu boşluğu doldurur.
     ANAHTAR YENİ (`ferman`), eski `nefesIksiri` anahtarı SİLİNDİ: kart
     yeniden adlandırılmadı, DEĞİŞTİRİLDİ (P27'deki "Temiz Açılım →
     İki Yüzlü" ile aynı durum). Eski kayıtlarda kalan `nefesIksiri`
     anahtarını restore() zaten düşürür. Ayrıca ad artık `altinCanak`'ın
     (Grup G) üstünde; iki kartın aynı anahtarla anılması okunmazdı. */
  ferman: { key: 'ferman', name: 'Ferman', icon: '🪶', price: 20, rarity: 'mythic', target: null,
    desc: 'Sıradaki boss raundunun koşulu tamamen iptal olur. Run başına 2 kez.' },
  /* YENİ (Grup D) — bir slot jokerini kalan süresiyle birlikte KOPYALAR.
     Füzyon'un aynası: Füzyon iki jokeri bir slota sıkıştırır, Klon Şişesi
     bir jokeri iki slota yayar. */
  klonSisesi: { key: 'klonSisesi', name: 'Klon Şişesi', icon: '🧬', price: 22, rarity: 'mythic', target: 'joker',
    desc: 'Bir slot jokerini seç: kalan süresiyle birlikte kopyası eklenir.' },
  /* YENİ (Grup D) — tek kalıcı "hedef" eksenli kart. Puanı büyütmek yerine
     çıtayı indirir; geç stage'lerde puan eksenindeki tavana çarpan
     build'lerin tek çıkış kapısıdır. */
  /* PLAYTEST 28 · GRUP G — adı "Altın Çanak" iken "NEFES İKSİRİ" oldu
     (kullanıcı kararı 2026-09-10). EFEKT DEĞİŞMEDİ. Gerekçe: kart
     zorluğu hafifletir (hedefler düşer), yani "rahat nefes aldırır";
     "altın çanak" adı ödül/ganimet çağrıştırıyordu.
     ANAHTAR `altinCanak` OLARAK KALIR (kayıt uyumu).
     ⚠ ADIN ESKİ SAHİBİ: bu ad Playtest 28'e kadar `nefesIksiri`
     anahtarlı MYTHIC kartın adıydı; o kart Grup F'te yeniden
     tasarlanıp YENİ BİR AD alacak. İki kart aynı adı taşıdığı
     ara durum GRUP F TAMAMLANINCA kapanır. */
  /* P38 (kullanıcı kararı 2026-09-14) — ad "Nefes İksiri" → "DERİN NEFES"
     (EN "Deep Breath"). Ad çakışmasın diye +1 çekiş YÜKSELTMESİ "Derin
     Nefes" → "Bol Çekiş" oldu. ANAHTARLAR (altinCanak / cekis) DEĞİŞMEDİ. */
  altinCanak: { key: 'altinCanak', name: 'Derin Nefes', icon: '🏆', price: 22, rarity: 'mythic', target: null,
    desc: 'Run’ın kalanında tüm hedefler kalıcı %10 düşer.' },
};

/* ---------- Özel Normal Taşlar (GDD 6.5c) ----------
   Store'dan alınır, desteye KALICI eklenir (her raund yeniden karışır).
   Satın alınırken rastgele sayı+renk atanır. Aynı taştan en fazla 2. */
/* PLAYTEST 17 · GRUP G/25 — ÖZEL TAŞ BULUNMA SINIRI 2 → 4
   (kullanıcı 4 önerdi, denge incelemesi 4'ü doğruladı — gerekçe:)
     · Özel taş bir JOKER DEĞİL, sıradan bir deste taşıdır: rengi ve sayısı
       normal taş gibi çalışır, yani kopya sayısını artırmak açılım
       olasılıklarını BOZMAZ, yalnız bonusun görülme sıklığını artırır.
     · Asıl fren fiyattır: her kopya tam fiyatına yeniden alınır (6-15 coin).
       4 Ateş Taşı 44 coin eder — iki Legendary jokerden pahalı. Yani sınır,
       gerçekten yatırım yapan oyuncunun tavanını belirler.
     · 15 taşlık elde bir raundda EN AZ bir kopya görme ihtimali:
       2 kopya ≈ %26 · 3 ≈ %36 · 4 ≈ %45 · 5 ≈ %52.
       2'de taş satın alınıp raundlarca hiç görülmüyordu ("aldım ama yok"
       hissi); 4'te yatırım çoğu raundda karşılık buluyor, 5'te ise deste
       gereğinden fazla şişip (10 tür × 5 = 50 ek taş) tur döngüsü yavaşlıyor.
     · `IS_BASE_TILE` özel taşları kapsam dışı bıraktığı için "2 kopya"
       bütünlük kuralıyla çakışma yok. */
/* PLAYTEST 20 · GRUP P (kullanıcı kararı 2026-08-30) — 4 → 5.
   Aynı özel taştan desteye kaç kopya girebileceğinin tavanı. */
const SPECIAL_MAX_COPIES = 5;

/* PLAYTEST 22 · GRUP F — KARA DELİK TAŞI (eski Çelik Taş) YOĞUNLAŞMASI.
   Taban düşük, tavan yüksek: taş satın alındığı anda havuzun en zayıf
   puan kartıdır (+25, Altın'ın +60'ına karşı), ama her kullanımda kalıcı
   +20 kazanır. Tavana (+185) ulaşmak 8 kullanım ister; taş desteye
   karıştığı için raund başına ~%15-25 ihtimalle ele gelir, yani tavan
   ancak ERKEN alınmış ve run boyunca beslenmiş bir taşta görülür.
   Böylece kart, geç oyunda alındığında bilinçli olarak zayıf kalır —
   fiyatının (9 coin) düşük tutulmasının sebebi de budur. */
/* GRUP H — Kuzey Yıldızı: açılımda kaç taş gösterilir (biri seçilir). */
const YILDIZ_SHOW = 3;

/* P42 (kullanıcı kararı 2026-09-14) — özel taş güç turu: Kara Delik 25/20/185
   → 80/25/300, Gümüş +1 → +5 coin, Bakır +0.3x → +0.5x, Zümrüt +0.8x → +1.5x,
   Ayna en yüksek taşı 2 kez → 3 kez sayar. */
const KD_TASI_BASE = 80;    // açılımda taban puan
const KD_TASI_STEP = 25;    // her kullanımda kalıcı artış
const KD_TASI_MAX  = 300;   // tek taşın ulaşabileceği tavan (9. kullanımda kırpılır)
const GUMUS_TASI_COIN = 3;     // kullanılan her Gümüş Taş → raund sonu coin (P51: 5 → 3)
const BAKIR_TASI_MULT = 0.5;
const ZUMRUT_TASI_MULT = 1.5;
const AYNA_TASI_TIMES = 3;     // grubun en yüksek taşı toplam kaç kez sayılır

/* GRUP G (kullanıcı kararı 2026-09-07) — ÖZEL TAŞ NADİRLİĞİ.
   Özel taşlar bugüne kadar store rafından TEK TEK satılıyordu; artık
   yalnız "2'li Özel Taş Paketi"nden çıkıyorlar, yani paketin içinden ne
   çıkacağını belirleyen bir NADİRLİK eksenine ihtiyaç var.
   Kademeler, havuzun zaten var olan güç/fiyat ekseninden türetildi
   (fiyat = tasarımın kendi güç ölçüsü):
     common    (6-8)   bakır, gümüş
     rare      (9-10)  kara delik, su, zaman
     epic      (11-12) ateş, altın, yıldız
     legendary (13-15) ayna, zümrüt
   ⚠ JOKER NADİRLİĞİNDEN FARKLI ÇALIŞIR (kullanıcı vurgusu): joker
   eğrisi stage'e bağlıdır ve erken stage'de Legendary/Mythic'i fiilen
   kapatır. Burada STAGE KAPISI YOKTUR — Stage 1'de bile her kademe
   çıkabilir, yalnız yukarı çıktıkça seyrekleşir. */
const SPECIAL_RARITY_W = { common: 38, rare: 30, epic: 21, legendary: 11 };

const SPECIAL_TILES = {
  /* ikon 🥇 (🪙 değil): coin para birimi ikonuyla karışmasın diye */
  altin: { key: 'altin', name: 'Altın Taş', icon: '🥇', price: 12, rarity: 'epic', maxCopies: SPECIAL_MAX_COPIES,
    desc: 'Destene kalıcı girer. Açılımda +60 puan.' },
  gumus: { key: 'gumus', name: 'Gümüş Taş', icon: '🥈', price: 8, rarity: 'common', maxCopies: SPECIAL_MAX_COPIES,
    desc: `Destene kalıcı girer. Açılımda kullanınca raund sonunda +${GUMUS_TASI_COIN} coin.` },
  yankiTasi: { key: 'yankiTasi', name: 'Su Taşı', icon: '💧', price: 10, rarity: 'rare', maxCopies: SPECIAL_MAX_COPIES,
    desc: `Destene kalıcı girer. Su gibi rengi yoktur: hangi renkteki gruba koyarsan o rengi alır, yalnız sayısı önemlidir.` },

  /* ===== PLAYTEST 8 — GRUP E: havuz 3 → 10 =====
     Tasarım kuralı: özel taş bir JOKER DEĞİLDİR (Kıyamet/jokersDisabled
     onu susturmaz) ve desteye karıştığı için raund başına ~%15-25
     ihtimalle eline gelir. Bu yüzden etkileri "geldiğinde hissedilen" tek
     seferlik vuruşlardır; kalıcı pasif güç joker tarafının işidir.
     Üç eksen: PUAN (altın/çelik), ÇARPAN (bakır/zümrüt/ayna), KAYNAK
     (gümüş/yıldız/zaman) — ateş ise risk/ödül. */
  bakir: { key: 'bakir', name: 'Bakır Taş', icon: '🟤', price: 6, rarity: 'common', maxCopies: SPECIAL_MAX_COPIES,
    desc: `Destene kalıcı girer. Açılımda +${BAKIR_TASI_MULT.toFixed(1)}x.` },
  zumrut: { key: 'zumrut', name: 'Zümrüt Taş', icon: '💚', price: 15, rarity: 'legendary', maxCopies: SPECIAL_MAX_COPIES,
    desc: `Destene kalıcı girer. Açılımda +${ZUMRUT_TASI_MULT.toFixed(1)}x.` },
  /* PLAYTEST 22 · GRUP F (kullanıcı kararı 2026-09-06) — "Çelik Taş"
     KARA DELİK TAŞI oldu. Eski hâli düz +25 puandı: havuzun en ucuz ve en
     olaysız kartı, alındığı andan run sonuna kadar aynı sayıyı veriyordu.
     Yeni tema YOĞUNLAŞMA: taş her açılımda kullanıldıkça içine düşenle
     ağırlaşır, kalıcı olarak büyür. Bu, özel taş havuzunda başka hiçbir
     kartta olmayan bir eksen — "erken al, run boyunca besle" kararı.
     ⚠ Mythic VOID JOKERİYLE KARIŞTIRILMAMALI: o joker raund başında
     ELİN YARISINI yutup taş başına kalıcı ÇARPAN verir, tek kullanımlıktır
     ve bir slot işgal eder. Bu ise bir DESTE TAŞIDIR, joker değildir
     (Kıyamet onu susturmaz), yuttuğu şey elin değil kendi geçmişidir ve
     PUAN ekseninde çalışır. Ortak olan yalnız temadır. */
  /* P57 — AY TAŞI: yalnız Öteki Dünya'nın discard'ı ile doğar (`noStore`:
     store/paket havuzuna girmez). P77: evreler kalktı — Dolunay turunda okey,
     Öteki Dünya slottayken açılımda +AY.tileMult. */
  ayTasi: { key: 'ayTasi', name: 'Ay Taşı', icon: '🌙', price: 0, rarity: 'legendary', maxCopies: SPECIAL_MAX_COPIES,
    noStore: true,
    desc: `Öteki Dünya’dan doğar ve kalıcıdır. Açılımda +${AY.tileMult.toFixed(1)}x verir; Dolunay turunda okey olur.` },
  karaDelikTasi: { key: 'karaDelikTasi', name: 'Kara Delik Taşı', icon: '🕳', price: 9, rarity: 'rare', maxCopies: SPECIAL_MAX_COPIES,
    desc: `Destene kalıcı girer. Açılımda +${KD_TASI_BASE} puan verir, her kullanımda +${KD_TASI_STEP} artar (en çok +${KD_TASI_MAX}) ve atarken işlek cezası yemez.` },
  aynaTasi: { key: 'aynaTasi', name: 'Ayna Taşı', icon: '🪞', price: 13, rarity: 'legendary', maxCopies: SPECIAL_MAX_COPIES,
    /* denetim BE-18 (kullanıcı kararı 16) — düz puan kalır, metin gerçeğe uyduruldu */
    desc: `Destene kalıcı girer. Grubun en yüksek taşının ${AYNA_TASI_TIMES - 1} katı düz puan ekler.` },
  /* PLAYTEST 24 · GRUP H (kullanıcı seçimi 2026-09-06) — "KUZEY YILDIZI".
     Eski hâli açılımda +2 RASTGELE taş çektiriyordu; el zaten MAX_HAND'de
     tavanlı olduğu için çoğu raundda hiç hissedilmiyor ve kart bir KARAR
     üretmiyordu. Yeni hâli aynı eksende (kaynak) kalır ama iki rastgele
     taş yerine BİR SEÇİLMİŞ taş verir: yıldız yol gösterir. */
  yildizTasi: { key: 'yildizTasi', name: 'Yıldız Taşı', icon: '⭐', price: 12, rarity: 'epic', maxCopies: SPECIAL_MAX_COPIES,
    desc: `Destene kalıcı girer. Açılımda kullanınca desteden ${YILDIZ_SHOW} taş açılır; birini seçip eline alırsın.` },
  zamanTasi: { key: 'zamanTasi', name: 'Zaman Taşı', icon: '⏳', price: 10, rarity: 'rare', maxCopies: SPECIAL_MAX_COPIES,
    desc: 'Destene kalıcı girer. Açılımda kullanırsan bu raund jokerlerin yaşlanmaz.' },
  ates: { key: 'ates', name: 'Ateş Taşı', icon: '🔥', price: 11, rarity: 'epic', maxCopies: SPECIAL_MAX_COPIES,
    desc: 'Destene kalıcı girer. Açılımda +120 puan verir; elinde beklerse her tur -15 puan yakar.' },
};

/* ---------- Gizli Paketler (booster pack) ----------
   Store'da beliren EKSTRA slot(lar); içerik satın alınana kadar gizlidir ve
   tek tek almaktan ucuzdur — karşılığında ne çıkacağı kumar.
   Grup D (Playtest 6): tek tür paket yerine ÜÇ tür var ve her biri store'da
   ayrı bir kartla, farklı ikon+renkle çıkar ki oyuncu paketi açmadan önce
   içinde ne olduğunu bilsin:
     special → Özel Normal Taş (Altın/Gümüş/Su)      🎁 altın
     consum  → Tüketilebilir (Tarot)                 🧪 mor
     joker   → Joker (epic hariç)                    🃏 mavi
   Aynı store'da en fazla PACK_MAX_SLOTS paket çıkar. Bir türün verecek
   içeriği kalmadıysa (örn. tüm özel taşlar 2/2) o tür hiç belirmez. */
/* ============================================================
   STORE RAF YAPISI (kullanıcı kararı 2026-09-04)
   Store iki raftan oluşur ve İKİSİNİN DE KESİN bir tavanı vardır:
     · JOKER RAFI      : 3 başlar, en çok 4 kart gösterir
     · DEĞNEK/PAKET RAFI: 3 başlar (1 değnek + 2 gizli paket),
                         en çok 5 kart gösterir (paket sayısı büyür)
       (GRUP G 2026-09-07: özel taş slotu kalktı, yeri pakete geçti)
   Tavan AŞILAMAZ: `shopJokerSlots()` / `shopExtraSlots()` her okumada
   kırpar, yani eski kayıtlardan gelen şişkin `extraShopSlots` değerleri
   bile 4'ün üstünde raf açamaz.
   Rafı büyüten TEK ödül Vitrin'dir; önce joker rafını 4'e çıkarır,
   sonra değnek/paket rafını 5'e taşır, ikisi de dolunca ödül çarkının
   havuzundan tamamen düşer (bkz. _genUpgradeOffer). Böylece oyuncunun
   karşısına hiçbir zaman "hiçbir şey yapmayan" bir raf ödülü çıkmaz.
   ============================================================ */
/* P51 · Grup B: joker rafı 3→2 (tavan 4→3). Balatro rafı 2 kart; her reroll daha az şey gösterir.
   P67 (kullanıcı kararı 2026-10-05, Figma store v1): raflar yükseltilmeden SABİT 3 joker +
   4 ürün (1 değnek + her türden 1 paket) gösterir — boş/eksik raf "ölü alan" hissi veriyordu.
   Paketler artık ihtimalle değil GARANTİ çıkar (verecek şeyi kalmayan tür hariç). Eskici
   Rafı: joker 3→4, ürün 4→5 (5. ürün ikinci bir paket). Bot ölçümü GDD 22.1b-34. */
const SHOP_JOKER_BASE  = 3;
const SHOP_JOKER_MAX   = 4;
const SHOP_EXTRA_BASE  = 4;
const SHOP_EXTRA_MAX   = 5;
/* GRUP G (2026-09-07): ikinci rafın SABİT kalemi artık yalnız DEĞNEK.
   Özel taş slotu kaldırıldı (taşlar yalnız 2'li paketten çıkıyor), boşalan
   yer paket slotuna geçti: taban 2 paket, tavan 4 — pratikte paket türü 3
   olduğu için üst sınır yine 3'tür. */
const SHOP_EXTRA_FIXED = 1;   // ikinci rafın sabit kalemi: değnek
/* PLAYTEST 25 · MADDE E9 (2026-09-09) — TAHVİL BU SAYIYA DAHİL DEĞİLDİR.
   Tahvil kartı `SHOP_EXTRA_FIXED`e eklenmek İSTENDİ, ama o sabit paket
   slotu hesabına da giriyor (`packSlots = shopExtraSlots - FIXED`) ve
   tabanı 2 paketten 1'e düşürüyordu — yani Tahvil, ödediği bedeli paket
   çeşitliliğinden çalıyordu. Bu istenmedi: Tahvil bir MENÜ KALEMİDİR,
   rastgele rafın parçası değil. Bu yüzden raf muhasebesinin dışında
   tutulur ve satırda fazladan bir kart olarak çizilir.
   Sonuç (tests/browser_p21.js ile ölçüldü): satır tabanda 4, tavanda 5
   kart gösterir, taşma/kaydırma YOK. `SHOP_EXTRA_MAX = 5` tavanı Eskici
   Rafı'nın büyütebileceği RASTGELE kısım için geçerliliğini korur. */
/* Gizli paket slotu ikinci rafın ARTAN kısmıdır: taban 1, tavan 3.
   (Üç paket türü vardır, yani 3 aynı zamanda doğal üst sınır.) */
const PACK_MAX_SLOTS = SHOP_EXTRA_MAX - SHOP_EXTRA_FIXED;
const PACK_SECOND_CHANCE = 0.55;   // pakette 2. içerik çıkma ihtimali (Grup K: 0.40 → 0.55)

/* GRUP K (Playtest 7) — GİZLİ PAKET RARITY EĞRİSİ
   Sorun: paketler normal store ile AYNI RARITY_CURVE'ü kullanıyordu, yani
   C1'de %74 Common. Paket açmak, store'dan kart çekmekle birebir aynı
   sonucu veriyor ve "gizli paket" vaadi boşa düşüyordu.
   Çözüm: paketlere kendi, belirgin biçimde daha CÖMERT eğrisi. Kabaca bir
   basamak yukarı kaydırılmış dağılım — Common azınlığa düşer, Rare omurga
   olur, Legendary erken stage'lerde bile gerçek bir ihtimaldir.
   Karşılığı fiyattır: paket, aynı parayla store'dan alınabilecek tek bir
   Common/Rare karta karşılık 1-2 kalem verir ve içeriği rastgeledir. */
const PACK_RARITY_CURVE = [
  /* PLAYTEST 22 · GRUP A — PAKETİN ERKEN LEGENDARY MUSLUĞU KAPATILDI.
     Sorun: C1'de paket Legendary+Mythic %15 veriyordu, store ise %2 —
     yani paket, stage eğrisinin bütün kıtlığını tek başına delen 7.5 katlık
     bir kaçamaktı. Paket store'dan CÖMERT kalmaya devam eder (C1'de %5'e
     karşı %1.3), ama artık açılışta Legendary dağıtmaz. C4+ DEĞİŞMEDİ: geç
     oyunda paketin cömertliği tasarımın kendisidir.
     (Not: C3 %19 → C4 %38 arasında bilinçli bir sıçrama var; kıtlık yalnız
     açılış bandını kapsasın diye C4 satırına dokunulmadı.) */
  { common: 0.52, rare: 0.430, legendary: 0.045, mythic: 0.005 }, // C1
  { common: 0.44, rare: 0.470, legendary: 0.080, mythic: 0.010 }, // C2
  { common: 0.34, rare: 0.470, legendary: 0.160, mythic: 0.030 }, // C3
  { common: 0.22, rare: 0.40, legendary: 0.28, mythic: 0.10 }, // C4
  { common: 0.18, rare: 0.37, legendary: 0.31, mythic: 0.14 }, // C5
  { common: 0.14, rare: 0.34, legendary: 0.34, mythic: 0.18 }, // C6
  { common: 0.11, rare: 0.31, legendary: 0.36, mythic: 0.22 }, // C7
  { common: 0.08, rare: 0.28, legendary: 0.38, mythic: 0.26 }, // C8+
];
/* PLAYTEST 8 — GRUP F: PAKET AÇILIŞ MEKANİĞİ
   Eskiden her paket içeriğini doğrudan cebe atıyordu; "aç ve gör" anı bir
   toast'tan ibaretti. Artık her paketin bir AÇILIŞ SAHNESİ var ve türü
   belirleyen tek kural şu:

     İçerik KALICI BİR BUILD KARARIYSA → SEÇİMLİ (3 seçenek, 1'ini al)
     İçerik ANLIK BİR ŞANS ÖDÜLÜYSE   → SLOT MAKİNESİ (çark döner)

   ⚠ PLAYTEST 9 · GRUP B — BU AYRIM KALDIRILDI (kullanıcı kararı):
   "Slot dönüp rastgele çıkartma" hissi paketin kimliği hâline geldi;
   iki farklı açılış ritüeli olması tutarsız duruyordu. ARTIK ÜÇ PAKET DE
   `mode: 'slot'`. Seçim (choice) yolu motorda ve UI'da DURUYOR ama hiçbir
   tanım onu göstermiyor — eski kayıtlarda bekleyen bir seçim kalmış
   olabilir (`pack.pending`), o yüzden silinmedi.
   Ödül sayısı türe göre ayrıldı (`second`): özel taş ve tüketilebilir
   paketleri PACK_SECOND_CHANCE ile 2 ödül verebilir, JOKER paketi ASLA —
   12 coine iki joker, 22-35 coinlik store fiyatlarının yanında kırıcıydı;
   joker paketinin cömertliği zaten PACK_RARITY_CURVE'den geliyor.        */
const PACK_CHOICES = 3;        // (eski seçimli akış — artık kullanılmıyor)
const PACK_REEL_LEN = 14;      // slot çarkındaki sembol sayısı (son sembol = kazanan)
const PACK_DEFS = {
  /* GRUP G (2026-09-07): 1'li sürümü YOKTUR — bu paket her zaman TAM 2
     farklı özel taş verir (`count: 2`). Fiyat 8 -> 14: eskiden %55
     ihtimalle 2, %45 ihtimalle 1 taş veriyordu (beklenen 1.55 taş);
     artık garanti 2. Havuzun ortalama taş fiyatı 10.6, yani iki taşın
     raf değeri ~21 — paket hâlâ belirgin biçimde ucuz, ama 8 coine
     garanti iki kalıcı deste taşı basan bir çeşme değil. */
  special: { kind: 'special', chance: 0.30, price: 14, tone: 'gold',   mode: 'slot', count: 2 },
  consum:  { kind: 'consum',  chance: 0.26, price: 9,  tone: 'violet', mode: 'slot', second: true },
  joker:   { kind: 'joker',   chance: 0.22, price: 12, tone: 'azure',  mode: 'slot', second: false },
};
/* PLAYTEST 20 · GRUP N (kullanıcı raporu: "Stage 6+ store'da değnek ve paket
   ya hiç yok ya çok nadir") — KÖK NEDEN İKİ KATMANLIYDI:

   1) ASIL NEDEN — `_packHasRoom` DOLU ENVANTERDE PAKETİ HİÇ ÜRETMİYORDU.
      Ölçüm (300 store, gerçekçi geç oyun durumu: değnek envanteri 3/3, ana
      slot 5/5, backup 2/2):
          Tüketilebilir paketi:   0/300
          Joker paketi:           0/300
          Toplam paket:        0.29/store
      Geç oyunda envanter ZATEN hep doludur, yani bu iki paket türü Stage
      4'ten sonra oyundan fiilen siliniyordu. Rarity ağırlıklarıyla hiç
      ilgisi yoktu — eğri doğru ölçekleniyor, paket üretilmeden eleniyordu.
      ÇÖZÜM: doluluk artık paketi ENGELLEMEZ. Yer yoksa ödül COIN'e çevrilir
      (aşağıda `_packFallbackCoins`) — ödül hiçbir koşulda kaybolmaz, ama
      dönüşüm SATIŞ değeriyle (yaklaşık yarı fiyat) yapılır ki paket bir
      coin basma makinesine dönüşmesin.

   2) İKİNCİL — çıkış oranları sabitti. Store geç oyunda run'ın tek güç
      kaynağıdır; oranlar stage ile birlikte hafifçe yükselir.            */
const PACK_STAGE_BONUS = 0.04;   // stage başına ek çıkış ihtimali
const PACK_STAGE_CAP = 0.20;     // en çok bu kadar eklenir
/* eski tek-paket kodu için geriye dönük sabitler (kayıt uyumu) */
const PACK_CHANCE = PACK_DEFS.special.chance;
const PACK_PRICE = PACK_DEFS.special.price;

/* ---------- Joker tanımları ----------
   effect(ctx) → {mult, flat} | null (genel açılım efekti)
   Özel anahtarlar motorda ayrıca işlenir. */

const JOKER_DEFS = {
  /* ===== COMMON (20) =====
     Güç bütçesi v5 (kullanıcı kararları 2026-09-10). Havuz hem BUDANDI
     hem YUKARI çekildi: 30 karttan 10'u kaldırıldı ve kalanların tamamı
     yeni banda oturtuldu. Kaldırılanların ortak kusuru ya bir kopyanın
     zayıf hâli olmalarıydı (İkiz Altın/Grup Zaferi/Sıra Akışı, aynı
     koşula çarpan veren İkizler/Takım/Koşucu'nun flat ikizleri) ya da
     oyuncuya karar verdirmemeleriydi (13/1 Fetişi, Renkli Dünya, Taş
     Biriktirici, Sıra Koşucusu, Sade Ustası, Atık Avcısı).
       koşulsuz 1.5x · kolay koşul 2.0x · orta 2.5x · zor 3.0x ·
       çok zor (aynı turda 3 aynı tür) 3.5x
     Flat aile: her Çift +80 · zor koşul +150 (1.0x ≈ 50 puan).
     ⚠ Silinen anahtarlar eski kayıtlarda kalabilir; restore() onları
     düşürür (bkz. "Silinen joker göçü"). */
  bereket: { key: 'bereket', name: 'Büyüteç', rarity: 'common',
    desc: 'Her açılıma +1.5x.', effect: () => ({ mult: 1.5, flat: 0 }) },
  /* kullanıcı 2026-10-28 — ad Merdiven → Ok (Yürüyen Merdiven → Sadak); anahtar aynı */
  kosucu: { key: 'kosucu', name: 'Ok', rarity: 'common',
    desc: 'Sıralı açarsan +2.0x.',
    effect: (c) => c.hasSirali ? { mult: 2.0, flat: 0 } : null },
  ikizler: { key: 'ikizler', name: 'Çift Kiraz', rarity: 'common',
    desc: 'Çift açarsan +2.0x.',
    effect: (c) => c.hasCift ? { mult: 2.0, flat: 0 } : null },
  /* P54 · Grup E (kullanıcı kararı 2026-09-29): ad "Takım Oyunu" → "SİLAHŞORLAR". Anahtar aynı. */
  takim: { key: 'takim', name: 'Bilye', rarity: 'common',
    desc: 'Per açarsan +2.0x.',
    effect: (c) => c.hasPer ? { mult: 2.0, flat: 0 } : null },
  uzunKosu: { key: 'uzunKosu', name: 'Sadak', rarity: 'common',
    desc: 'Bir turda 3 Sıralı açarsan +3.5x.',
    effect: (c) => c.siraliCount >= 3 ? { mult: 3.5, flat: 0 } : null },
  ciftFirtina: { key: 'ciftFirtina', name: 'Kiraz Sepeti', rarity: 'common',
    desc: 'Bir turda 3 Çift açarsan +3.5x.',
    effect: (c) => c.ciftCount >= 3 ? { mult: 3.5, flat: 0 } : null },
  /* Grup D/15 (2026-08-28): ad "Kalabalık Per" → "Aile" (EN: Family). Efekt aynı. */
  kalabalikPer: { key: 'kalabalikPer', name: 'Bilye Torbası', rarity: 'common',
    desc: 'Bir turda 3 Per açarsan +3.5x.',
    effect: (c) => c.perCount >= 3 ? { mult: 3.5, flat: 0 } : null },
  /* PLAYTEST 17 · GRUP E/18 — YENİDEN TASARLANDI (kullanıcı onayı 2026-08-28).
     ESKİ HÂLİ ANLAMSIZDI VE BİR KOPYAYDI: `isSirali` zaten "renkli taşların
     hepsi aynı renk olmalı" diyor, yani HER Sıralı tanımı gereği tek
     renklidir; `isPer` ise farklı renk zorunlu kıldığı için bir Per ASLA
     tek renkli olamaz. Dolayısıyla "tek renkli Per/Sıralı açarsan +1.2x"
     pratikte "Sıralı açarsan +1.2x" demekti — aynı nadirlikteki KOŞUCU
     kartının birebir aynısı.
     YENİ HÂLİ dört renk eksenini kullanır: tek renk ekseninin (Tek Renk
     Ruhu) tam karşısında durur ve gerçek bir dizilim kararı üretir.
     (2026-09-10: aradaki üçüncü basamak Renkli Dünya havuzdan çıkarıldı;
     eksen artık iki uçlu — hepsi tek renk ya da dört rengin hepsi.) */
  /* P54 · Grup E: ad "Renk Ustası" → "RESSAM PALETİ". Anahtar aynı. */
  renkUstasi: { key: 'renkUstasi', name: 'Ressam Paleti', rarity: 'common',
    desc: 'Açılımında dört rengin hepsi varsa +2.0x.',
    effect: (c) => {
      const colOf = c.colorOf || ((t) => t.color);   // denetim JA-06 — okey yerine geçtiği renkle
      const seen = new Set(c.tiles.filter(t => !t.jokerTile && colOf(t)).map(colOf));
      return seen.size >= COLORS.length ? { mult: 2.0, flat: 0 } : null;
    } },
  sayiTapinagi: { key: 'sayiTapinagi', name: 'Yin Yang', rarity: 'common',
    desc: 'Aynı turda hem Per hem Sıralı açarsan +2.0x.',
    effect: (c) => (c.hasPer && c.hasSirali) ? { mult: 2.0, flat: 0 } : null },
  doluEl: { key: 'doluEl', name: 'Dolu Bardak', rarity: 'common',
    desc: 'Açılımdan sonra elinde 10+ taş kalırsa +2.5x.',
    effect: (c) => c.handAfter >= 10 ? { mult: 2.5, flat: 0 } : null },
  bosCep: { key: 'bosCep', name: 'Boş Bardak', rarity: 'common',
    desc: `Açılımdan sonra elinde ${EMPTY_GLASS_LIMIT}'den az taş kalırsa eksik her taş +${EMPTY_GLASS_MULT}x.`,
    effect: (c) => c.handAfter < EMPTY_GLASS_LIMIT
      ? { mult: round2((EMPTY_GLASS_LIMIT - c.handAfter) * EMPTY_GLASS_MULT), flat: 0 } : null },
  /* 2026-09-10: eşikler 5→7 ve 9→8 çekildi, böylece ikisi 1–13 bandını
     tam ortadan ikiye böler — bir açılım ikisinden BİRİNİ mutlaka
     karşılar, ama asla ikisini birden. Karar "hangi yarıya oynuyorum"a
     indi; bant genişlediği için ödül de 2.2x → 3.0x. */
  kucukTas: { key: 'kucukTas', name: 'Bezelye', rarity: 'common',
    desc: `Açılımdaki 7 ve altı her taş +${PER_TILE_SIZE_MULT}x.`,
    effect: (c) => { const n = c.vals.filter(v => v <= 7).length;
      return n ? { mult: round2(n * PER_TILE_SIZE_MULT), flat: 0 } : null; } },
  buyukTas: { key: 'buyukTas', name: 'Dev Kabak', rarity: 'common',
    desc: `Açılımdaki 8 ve üstü her taş +${PER_TILE_SIZE_MULT}x.`,
    effect: (c) => { const n = c.vals.filter(v => v >= 8).length;
      return n ? { mult: round2(n * PER_TILE_SIZE_MULT), flat: 0 } : null; } },
  /* 2026-09-10 — "Temiz Açılım" (okey KULLANMADAN açarsan) yerini İKİ
     YÜZLÜ aldı (kullanıcı kararı). Eskisi ödülü yokluğa bağlıyordu:
     oyuncu zaten okeyi elinde tutmayı seçtiği için karar üretmiyordu.
     Yenisi iki fiziksel taşı BİR ARADA oynamayı ister — asıl okey ve
     onun sahtesi aynı yüzü taşır (bkz. _setupRound), yani ikisi tek bir
     Çift/Per içinde buluşabilir; oyuncu okeyi wild olarak harcamak yerine
     yüzüyle oynamayı seçer. Ölçü TAŞIN VARLIĞIDIR, wild ikamesi değil:
     okey GDD 2.9 gereği kendisi olarak da oynanabilir ve o da "okeyi
     kullanmak"tır (`ctx.usedOkey` yalnız ikameyi görür, yetmezdi).
     Anahtar YENİ (`ikiYuzlu`): ad da efekt de tümden değişti, İşlemeci
     emsali — eski `temizAcilim` kaydı restore()'da düşer. */
  /* PLAYTEST 29 · GRUP G — ANARŞİST ile TAKAS (kullanıcı kararı
     2026-09-12): İki Yüzlü Common'dan RARE'e çıktı, bonus 3.0x → 3.5x.
     Koşul DEĞİŞMEDİ. Rare'e taşınmasının gerekçesi zaten yukarıda yazılı:
     iki fiziksel taşın (asıl okey + sahtesi) AYNI açılımda buluşmasını
     ister ve bu Common bandının en zor koşulu — üstelik oyuncuyu okeyi
     wild olarak harcamaktan vazgeçirdiği için gerçek bir bedeli var.
     Kart artık RARE bloğunda duruyor. */
  tekRenkRuhu: { key: 'tekRenkRuhu', name: 'Boya Fırçası', rarity: 'common',
    desc: `Açılımında en çok bulunan rengin her taşı +${BRUSH_TILE_MULT}x.`,
    effect: (c) => {
      const cnt = {};
      const colOf = c.colorOf || ((t) => t.color);   // denetim JA-06 — okey yerine geçtiği renkle
      for (const t of c.tiles) { const col = colOf(t); if (col && !t.jokerTile) cnt[col] = (cnt[col] || 0) + 1; }
      const n = Math.max(0, ...Object.values(cnt));
      return n ? { mult: round2(n * BRUSH_TILE_MULT), flat: 0 } : null;
    } },
  /* v3: 170 flat, zincirle (Rare) aynı davranışı ikinci kez ve rare
     üstü güçte ödüllendiriyordu — common flat ailesine çekildi.
     2026-09-10: açıklama "üst üste ikinci turda" yerine oyuncunun
     okuduğu koşulu söylüyor (üst üste İKİ TUR açılım), ödül 80 → 150. */
  /* P54 · Grup E: ad "Seri Açıcı" → "DOMİNO". Anahtar aynı. */
  seriAcici: { key: 'seriAcici', name: 'Domino', rarity: 'common',
    desc: `Açılımdaki 2. grup +${DOMINO_STEP}x, 3. grup +${(DOMINO_STEP * 2).toFixed(1)}x verir; her yeni grup +${DOMINO_STEP}x daha.`,
    /* P100 — gruplar birbirini devirir: n grupta 0.4 × (1 + 2 + … + n−1) */
    effect: (c) => c.count >= 2 ? { mult: round2(DOMINO_STEP * c.count * (c.count - 1) / 2), flat: 0 } : null },
  hizliTuketici: { key: 'hizliTuketici', name: 'Timsah', rarity: 'common',
    desc: 'Bir açılımda 5+ taş kullanırsan +2.0x.',
    effect: (c) => c.tiles.length >= 5 ? { mult: 2.0, flat: 0 } : null },
  /* Eşik 2 DAHİLDİR ve tetiklendiğinde AÇILAN TÜM Çiftler sayılır (ilk
     ikisi de): 2 Çift = 160, 3 Çift = 240 (2026-09-10: 40 → 80/Çift). */
  ciftVurus: { key: 'ciftVurus', name: 'Boks Eldiveni', rarity: 'common',
    desc: 'Bir turda 2+ Çift açarsan her Çift +80 puan.',
    effect: (c) => c.ciftCount >= 2 ? { mult: 0, flat: 80 * c.ciftCount } : null },
  /* PLAYTEST 29 · GRUP A — ÇÖPÇÜ ile TAKAS EDİLDİ (kullanıcı kararı
     2026-09-12): Çöpçü Rare'den Common'a indi, Şanslı Yedili Common'dan
     Rare'e çıktı. Çöpçü artık aşağıdaki COMMON bloğunda. */
  copcu: { key: 'copcu', name: 'Kuzgun', rarity: 'common',
    desc: `Her 3 taş attığında +${COPCU_COIN} coin.` },
  /* GRUP E (Playtest 7) — "Tekrar Çek" (raundda 1 kez atılan son taşı geri
     al) yerini İşlemeci aldı. Eskisi işlevsizdi: bilerek attığın taşı geri
     almak nadiren işe yarıyordu. Yeni tasarım, oyunun en az kullanılan
     mekaniğini (işleme, GDD 3.7) destekleyen TEK joker — Common havuzunda
     bu eksene dokunan başka kart yok. Orta zorlukta koşul → 1.8x bandı. */
  islemeci: { key: 'islemeci', name: 'Yapboz Parçası', rarity: 'common',
    desc: `O tur bir gruba taş işlediysen +2.0x.`,
    effect: (c) => c.islemeTiles > 0 ? { mult: 2.0, flat: 0 } : null },

  anarsist: { key: 'anarsist', name: 'İndirim Kuponu', rarity: 'common',
    desc: 'Store fiyatları her açılışta %10-60 ucuzlar.' },

  /* ===== RARE (20) ===== */
  /* PLAYTEST 28 · GRUP B — "AYNA" YERİNİ "DAMGA"YA BIRAKTI (kullanıcı
     kararı 2026-09-10). Eski kart raundun İLK açılımına otomatik +%50
     bindiriyordu: oyuncunun verecek hiçbir kararı yoktu, kart kendi
     kendine harcanıyordu. Yeni kart aynı "raundda tek büyük vuruş"
     temasını korur ama ZAMANLAMAYI oyuncuya verir — açılımdan ÖNCE
     damgalarsan o açılımın puanı 2 katına çıkar, damgalamazsan hak
     raundun sonuna kadar cepte durur.
     ANAHTAR `ayna` OLARAK KALIR: kayıtlar jokeri anahtarla saklar,
     anahtarı değiştirmek eldeki kartı kayıp gösterirdi (Ustura/`zimpara`
     ile aynı gerekçe). İsim çakışması yok — "Ayna Kral" (boss), "Ayna
     Taşı" (özel taş) ve "Ayna Kırığı" (mythic joker) ayrı kartlardır ve
     bu ad artık yalnız onlara ait. */
  ayna: { key: 'ayna', name: 'Damga', rarity: 'rare', uses: 4,
    desc: `Raundda bir kez, açılımdan önce kartı damgala: o açılımın puanı 2 katına çıkar.` },
  kumarbaz: { key: 'kumarbaz', name: 'Kumarbaz', rarity: 'rare', uses: 3,
    desc: `Her tur yazı tura: çarpanın ya 2 katına çıkar ya yarıya iner. Para çok nadiren dik durursa o tur ×35.` },
  /* PLAYTEST 29 · GRUP A — Çöpçü ile takas: Common → RARE (kullanıcı
     kararı 2026-09-12). Efekt sayısı DEĞİŞMEDİ; yalnız nadirlik (ve ona
     bağlı fiyat/süre/renk) güncellendi. v3 double-dip denetimi: aynı
     koşula hem çarpan hem flat veriyordu — tek eksene (çarpan) indirildi. */
  sansliYedili: { key: 'sansliYedili', name: 'Şanslı Yedili', rarity: 'rare', uses: 4,
    desc: 'Açılımında 7 varsa +2.5x.',
    effect: (c) => c.vals.some(v => v === 7) ? { mult: 2.5, flat: 0 } : null },
  /* PLAYTEST 29 · GRUP B — YANKI YENİDEN TASARLANDI VE "HAYALET" OLDU
     (kullanıcı kararı
     2026-09-12, "Öneri 3"; ad değişikliği aynı gün ikinci turda).
     ESKİ HÂLİ: "önceki turla aynı türü açarsan puan +%50". İki ayrı
     kartla aynı satırı paylaşıyordu — ZİNCİR zaten üst üste açılımı
     ödüllendiriyor, KELEBEK ETKİSİ de aynı koşulun tam negatifini
     ("önceki turdan FARKLI tür") kullanıyor. Kart bu ikisinin arasında
     kendi alanı olmayan pasif bir yüzde bonusuydu.
     YENİ HÂLİ puan ekseninden tümden çıkıp TAŞ EKONOMİSİNE geçer
     (Bungie Gum / Dedikodu Masası ailesi): açılımın EN YÜKSEK taşının bir
     HAYALETİ üretilir ve sonraki turun başında ıstakaya gelir. Hayalet
     GHOST_LIFE tur yaşar, atılamaz ve el sınırına sayılmaz — yani "hangi
     grubu hayaleti besleyecek şekilde kurayım" kararı doğar.
     P52 · GRUP E (kullanıcı kararı 2026-09-17): kart Rare rafında ÖLÜ kalıyordu.
     İki kök neden vardı: (a) EN DÜŞÜK taş seçiliyordu — açılımın en değersiz
     taşının kopyası genelde 1-4 arası bir taştı ve yeni bir grup
     kurmaya yetmiyordu; (b) tek tur ömür, hayaleti "o turda tam oturmazsa
     çöp" yapıyordu. Artık EN YÜKSEK taşın kopyası gelir ve 2 tur yaşar:
     hayalet artık bir sonraki turun açılımına saklanabilecek gerçek bir
     kaynaktır. Güç bandı korunur — hâlâ atılamaz, satılamaz ve el sınırına
     girmez, yani sadece AÇILIM yakıtıdır.
     Hayalet KOPYADIR (`copied`), asıl taş masada kalır; bu yüzden deste
     bütünlük denetimi onu çoğalma saymaz (bkz. IS_BASE_TILE). */
  ikiYuzlu: { key: 'ikiYuzlu', name: 'İki Yüzlü', rarity: 'rare', uses: 4,
    desc: 'Açılımında hem sahte okey hem okey kullanırsan +3.5x.',
    effect: (c) => (c.usedFakeOkeyTile && c.usedOkeyTile) ? { mult: 3.5, flat: 0 } : null },
  /* P29 (2. tur) — GÖRÜNEN AD "Yankı" → "HAYALET" (EN "Ghost"),
     kullanıcı kararı 2026-09-12. Kartın tek işi hayalet taş üretmek
     olduğu için eski ad (yankı) artık hiçbir şeye karşılık gelmiyordu.
     ANAHTAR `yanki` OLARAK KALIR: kayıtlar jokeri anahtarla saklar,
     anahtarı değiştirmek eldeki kartı kayıp gösterirdi (Damga/`ayna`,
     Zımpara/`zimpara` emsali). "Su Taşı"nın anahtarı da `yankiTasi`
     olarak kalır — o ayrı bir karttır ve adı zaten Yankı değildir. */
  yanki: { key: 'yanki', name: 'Hayalet', rarity: 'rare', uses: 3,
    /* P100 (kullanıcı kararı 2026-10-14) — HAYALET TUR: raund kaçarken son çare olarak
       bir tur daha; o tur açılan taşlar desteden kalıcı silinir (bkz. _ghostAuto). */
    desc: 'Raundu kaybedeceksen kendiliğinden bir hayalet tur daha oynarsın (taş çekersin). O tur açtığın taşlar desteden silinir.' },
  /* PLAYTEST 29 · GRUP C — ZİNCİR KIRILMIYOR, GERİ SARIYOR (kullanıcı
     kararı 2026-09-12). Kademeler yükseldi (+1.5/+0.75, tavan 4.0 →
     +2.0/+1.0, tavan 8.0) ve "zincir kırılınca sıfırlanır" kuralının
     yerini turluk -1.0x geri sarma aldı. Birikim artık açılım formülünden
     TÜRETİLMEZ, jokerin üstünde tutulur — bkz. ZINCIR_* sabitleri. */
  zincir: { key: 'zincir', name: 'Zincir', rarity: 'rare', uses: 4,
    desc: `Her tur açılım yaptıkça büyür: 2. tur +2.0x, sonra her tur +1.0x (en fazla +5.0x). Açılım yapmadığın her tur -1.0x.` },
  vampir: { key: 'vampir', name: 'Vampir', rarity: 'rare', uses: 4,
    desc: `Açtığın her grubun en yüksek taşını emer. Raundun son turundaki açılımın, emdiklerinin 4 katı puan kazanır.` },
  bitki: { key: 'bitki', name: 'Kış Uykusu', rarity: 'rare', uses: 3,
    /* P29 · Grup E: 80 → 150 (kullanıcı kararı 2026-09-12). Koşul ve
       kademe aynı kaldı, yalnız tur başına ödül büyüdü. */
    desc: 'Açılımsız geçtiğin her tur, sonraki açılıma +150 puan ekler.',
    effect: (c) => c.skipStreak >= 1 ? { mult: 0, flat: 150 * c.skipStreak } : null },
  tercuman: { key: 'tercuman', name: 'Renk Körü', rarity: 'rare', uses: 4,
    desc: 'Aynı renkten Per açabilirsin.' },
  /* P54 · Grup D (kullanıcı kararı 2026-09-29) — ad "Paratoner" → "ŞİMŞEK AVCISI".
     EFEKT ve ANAHTAR değişmedi (kayıt uyumu, bkz. kart adı ↔ anahtar kuralı). */
  paratoner: { key: 'paratoner', name: 'Şimşek Avcısı', rarity: 'rare', uses: 3,
    desc: `İşlek tutarsa ceza yerine o kadar puan kazanırsın (atılan en yüksek taşın 10 katı).` },
  /* PLAYTEST 29 · GRUP G — İki Yüzlü ile takas: Rare → COMMON (kullanıcı
     kararı 2026-09-12). Efekt DEĞİŞMEDİ; yalnız nadirlik ve ona bağlı
     fiyat/süre/renk güncellendi. Kart artık COMMON bloğunda. */
  /* P29 · Grup H — ad "Trade Jokeri" → "Borsa" (EN "Stock"), mekanik
     hisse portföyüne geçti. Anahtar `tradeJokeri` olarak KALDI. */
  tradeJokeri: { key: 'tradeJokeri', name: 'Boğa', rarity: 'rare', uses: 3,
    /* P52: metin kısaltıldı (anlam aynı) — kart havuzunun ORTALAMA açıklama
       uzunluğu 75 karakter sınırındaydı, bkz. tests/browser_p7.js. */
    desc: `Açılımın bir öncekinden yüksek puan alırsa +${BOGA_STEP.toFixed(1)}x birikir (en çok +${BOGA_CAP}x); düşük alırsa yarıya iner.` },
  hipnotizor: { key: 'hipnotizor', name: 'Hipnotizör', rarity: 'rare', uses: 4,
    desc: 'Her raund bir sayı seçilir: o sayıdaki taşlar açılımda çift değer sayılır.' },
  /* Grup J v4: 0.05 → 0.08 (buff turu). P29 · Grup I: 0.08 → 0.2, raund
     sonu sıfırlama kalktı, tavan +10x (bkz. KATALIZOR_* sabitleri). */
  katalizor: { key: 'katalizor', name: 'Cadı Kazanı', rarity: 'rare', uses: 4,
    /* sayılar KATALIZOR_STEP / KATALIZOR_CAP ile aynı tutulmalı (sabitler aşağıda tanımlı → TDZ, şablon kullanılamaz) */
    desc: `Tur sonunda elinde kalan her taş için +0.02x biriktirir (en fazla +2x). Biriken çarpan kalıcıdır.` },
  /* PLAYTEST 11 · GRUP C (kullanıcı kararı) — TERAZİ YENİDEN TASARLANDI.
     Eski hâli ("küçük/büyük taş sayısı dengeliyse +1.8x") pasif bir
     kontrol listesiydi: oyuncu bir şey SEÇMİYOR, yalnız elinin şansına
     bakıyordu. Yeni hâli terazinin asıl fikrini kullanır — BEDEL ÖDE, GÜÇ
     AL: her turda bir kez elinden bir taşı feda edip SABİT +1.5x alırsın
     (PLAYTEST 18 · GRUP A: eskiden değerin 1/5'iydi, hesap kaldırıldı).
     Feda edilen taş yok olur; yani her tur "hangi taşı gözden
     çıkarabilirim" kararı doğar. */
  terazi: { key: 'terazi', name: 'Terazi', rarity: 'rare', uses: 3,
    desc: `Her tur bir taşını teraziye koyabilirsin: hedef, taşın 10 katı düşer.` },   // denetim3 #37
  sarmasik: { key: 'sarmasik', name: 'Sarmaşık', rarity: 'rare', uses: 3,
    desc: `Her raund sonunda en nadir jokerinin süresi azalmaz (deste jokerleri dahil).` },
  /* PLAYTEST 26 · GRUP I — Çift açmak birikimi SILMEZ, yarıya indirir.
     Bkz. YANKEE_RESET_KEEP. */
  yankee: { key: 'yankee', name: 'Balık Kavanozu', rarity: 'rare', uses: 4,
    /* sayılar YANKEE_STEP / YANKEE_CAP ile aynı tutulmalı (sabitler aşağıda tanımlı → TDZ) */
    desc: `Tur sonunda elinde en az 1 Çift tutarsan +1.0x biriktirir (en fazla +3.0x). Çift açarsan birikim sıfırlanır.` },
  /* GRUP F (Playtest 7) — Dedikodu yeniden tasarlandı (kullanıcı kararı).
     Eski hâli ("sonraki store'dan 1 ürün sızdırılır") pasifti: hangi ürünün
     sızdığını seçemediğin için çoğu raund hiçbir şey hissettirmiyordu.
     Yeni tasarım Bungie Gum gibi KENDİ ALANI olan bir alt-sistem: ıstakanın
     yanında 3 açık taşlık bir masa durur, her tur 1 kez elindeki bir taşı
     masadakiyle takas edebilirsin. Verdiğin taş masada kalır — yani takas
     geri alınabilir, masa bir "yan ıstaka" gibi çalışır. */
  dedikodu: { key: 'dedikodu', name: 'Sihirbaz Şapkası', rarity: 'rare', uses: 3,
    desc: 'Şapkadan 3 açık taş çıkar. Tur başına bir kez elindeki bir taşla takas et.' },
  /* GRUP G (Playtest 7) — görünen ad "Terzi" → "Bukalemun" (kullanıcı kararı):
     efekt renk değiştirmekle ilgili, dikişle değil; ayrıca ayrı bir
     "Terzi'nin İğnesi" jokeri ve bir "Boya" tüketilebiliri var, isim
     karışıyordu. KEY DEĞİŞMEDİ (terzi) — eski kayıtlar bozulmasın. */
  terzi: { key: 'terzi', name: 'Bukalemun', rarity: 'rare', uses: 3,
    /* P29 · Grup L (2. tur): açıklamadaki örnek cümle ("— farklı renkten
       bir Sıralı'nın arasına girebilir…") kaldırıldı; kural zaten ilk
       cümlede tam olarak duruyor ve tooltip kutusu taşıyordu. */
    desc: `Seçtiği renkteki taşlar renksiz sayılır: her grupta, her yerde kullanılabilir.` },
  /* PLAYTEST 9 · GRUP Q — DAVRANIŞ KESİNLEŞTİ (kullanıcının 3. talebi).
     GDD 9'daki yorum "açılan taşlar SABİTLENİR, ayrı bir alanda durur ve
     her tur pasif puan üretir" idi; iki kez bu şekilde uygulandı ve iki kez
     reddedildi. Kullanıcının istediği davranış farklı ve daha basit:
     taşlar SAKIZA YAPIŞIP ISTAKAYA GERİ DÖNER, oyuncu onları bir sonraki
     tur yeniden seçip yeniden açabilir. Ayrı "sabitlenen taşlar" barı YOK.
     GDD'den BİLİNÇLİ SAPMA — GDD metni bu davranışa göre güncellendi.
     Risk tarafı (GDD'deki %25 kopma) korundu ama aynı eyleme bağlandı:
     her açılımda %25 ihtimalle sakız kopar ve taşlar geri dönmez. */
  bungieGum: { key: 'bungieGum', name: 'Bungie Gum', rarity: 'rare', uses: 4,
    desc: `Açtığın taşlar puan verdikten sonra sakıza yapışır ve sonraki tur başında ıstakana döner. Her açılımda sakızın kopma ihtimali %25.` },
  fuzyon: { key: 'fuzyon', name: 'Füzyon', rarity: 'rare', uses: 3,
    desc: `İki jokerini tek kartta birleştirir: ikisinin efekti birlikte çalışır, süre uzun olanınki olur.` },

  /* ===== LEGENDARY (8) ===== */
  /* PLAYTEST 11 · GRUP D (kullanıcı kararı) — SISYPHUS'UN KOŞULU DEĞİŞTİ.
     Eski koşul "kazanma serisi"ydi; ama raundu kaybedince run bittiği için
     seri hiç bozulamıyordu — koşul bir koşul değil, yalnız "kaçıncı
     rauntasın" sayacıydı ve hiçbir karar üretmiyordu.
     Yeni koşul TUR İÇİ davranışa bağlı ve mitin kendisidir: kayayı ittikçe
     yukarı çıkar, bir tur duraksarsan en dibe düşer. Kaioken'in tam
     tersidir (o beklemeyi, bu durmamayı ödüllendirir). */
  sisyphus: { key: 'sisyphus', name: 'Sisyphus', rarity: 'legendary', uses: 3,
    /* P48 (kullanıcı kararı 2026-09-14) — KAYA RAUNDLAR ARASI TAŞINIR.
       Eskiden `consecMeldTurns` okunuyordu ve o sayaç her raund başında 0'lanıyordu:
       raund 4 turlu olduğu için +15.0x'e ancak son turda ulaşılabiliyordu.
       Artık jokere özel `sisyphusStreak` okunur; yalnız açılımsız geçen turda
       sıfırlanır. `consecMeldTurns` raund içi kalır (Seri Açıcı onu okur). */
    desc: `Her tur açılım yaptıkça kaya yükselir: 2. tur +2.0x, 3. tur +4.0x, 4. tur +8.0x. Açmadığın turda kaya ${SISYPHUS_SLIP.toFixed(1)}x aşağı kayar; yeni raundda bir kademe geriler.`,
    /* P100 — kaya artık bir YÜKSEKLİKTİR (s.sisyphusRock = çarpan değeri): açılımlı
       tur bir üst kademeye (2 → 4 → 8, araya düşmüşse 6 → 8), açılımsız tur
       SISYPHUS_SLIP kadar aşağı (bkz. _sisyphusTurnEnd). */
    effect: (c) => ((c.sisyphusRock || 0) > 0 ? { mult: c.sisyphusRock, flat: 0 } : null) },
  /* v3: +2 coin/taş raund başına ~30 coin üretiyordu (temel raund
     gelirinin üstü) — ekonomiyi kırdığı için +1'e indirildi */
  midas: { key: 'midas', name: 'Midas', rarity: 'legendary', uses: 3,
    /* P30 · Grup B (kullanıcı kararı): +1 → +3 coin (MIDAS_COIN). */
    desc: `Açılımda kullandığın her taş +${MIDAS_COIN} coin. Raund sonunda ödenir.` },
  kaptan: { key: 'kaptan', name: 'Lanetli Kaptan', rarity: 'legendary', uses: 3,
    /* denetim JB-16 — bedel kurtarıştan SONRA ve joker yaşadıkça işler (EN metniyle aynı) */
    desc: 'Game Over’ı 1 kez önler. Sonra satılamaz, yaşadığı sürece hedefler %20 artar.' },   // (browser_p7: ortalama uzunluk < 75)
  /* v3 double-dip denetimi: kural açma + çarpan + flat üçlü ödüldü;
     flat kaldırıldı (kuralın kendisi + 0.5x yeterince güçlü) */
  ucuncuTeker: { key: 'ucuncuTeker', name: 'Tek Teker', rarity: 'legendary', uses: 3,
    /* P30 · Grup C: çarpan +1.0x → +3.0x (TEKER_MULT). */
    desc: 'Çift ile Per/Sıralı aynı turda açılabilir. İkisine de +2.0x, ayrıca +200 puan.' },
  /* v3 double-dip denetimi: aynı koşula çarpan+flat ikilisi tek eksene
     (çarpan) indirildi; kademeler netleşti */
  kaioken: { key: 'kaioken', name: 'Kaioken', rarity: 'legendary', uses: 3,
    /* P30 · Grup D: kademeler +1.5x/+4.5x → +2.5x/+7.0x, yalnız çarpan. */
    desc: '2 tur açmazsan sonraki açılım +4.0x. 3 tur açmazsan +9.0x.',
    effect: (c) => c.skipStreak >= 3 ? { mult: KAIOKEN_MULT_3, flat: 0 }
      : c.skipStreak === 2 ? { mult: KAIOKEN_MULT_2, flat: 0 } : null },
  /* P33 · Grup A (kullanıcı kararı 2026-09-13) — YÜKSELEN ALEV eklendi.
     Mythic dönüşümü AYNEN kaldı; bonus _calcOpening içinde (ANKA_MULT_*). */
  ankaKusu: { key: 'ankaKusu', name: 'Anka Kuşu', rarity: 'legendary', uses: 2,
    desc: 'Açılımların +1.5x, son raundunda +3.5x. Süresi dolunca 1 raundluk rastgele bir Mythic olur.' },
  medusa: { key: 'medusa', name: 'Medusa', rarity: 'legendary', uses: 2,
    /* P30 · Grup E: +1.2x → +3.0x ve +80 puan (MEDUSA_MULT / MEDUSA_FLAT). */
    desc: `Her tur bir taşın taşa döner. Bu taş her renkle grup kurar, işlek cezası yemez ve açılımda +2.0x, +80 puan verir.` },
  /* PLAYTEST 30 · GRUP F (kullanıcı kararı 2026-09-13) — ROBIN HOOD → VASİYET.
     Robin Hood tamamen kaldırıldı. Vasiyet süresi dolup KIRILAN her
     jokerin efektini devralır: kırılan kaydın bir kopyası `j.legacy`
     deposuna girer ve slotRecs() onu Füzyon alt kaydı gibi okur — yani
     efekt, durum alanlarıyla (Bukalemun rengi, Pandora varyantı…) birlikte
     çalışmaya devam eder. Depo en fazla VASIYET_CAP efekt taşır; yenisi
     gelince en eskisi düşer. Vasiyet kırılınca mirası da onunla gider.
     Ayrıntılı kurallar: bkz. _ageJokers içindeki VASİYET bloğu. */
  vasiyet: { key: 'vasiyet', name: 'Vasiyet', rarity: 'legendary', uses: 4,   // P100: 3 → 4 (kullanıcı isteği)
    desc: `Süresi biten jokerlerin efekti bu karta geçer (en fazla 2, yeni gelen en eskiyi düşürür). Vasiyet bitince hepsi onunla gider.` },
  /* PLAYTEST 30 · GRUP G (kullanıcı kararı 2026-09-13) — NEWTON → İPOTEK.
     Newton tamamen kaldırıldı. İpotek oyuncunun ELLE tetiklediği bir
     karttır (kartın üstündeki düğme, bkz. useIpotek): o raund +2 tur,
     bedeli sonraki raundun başında -2 tur. Borç ödenmeden (yani kullanıldığı
     raund ve ceza raundu boyunca) yeniden kullanılamaz. */
  /* P54 · GRUP C (kullanıcı kararı 2026-09-29) — İPOTEK BAŞTAN TASARLANDI →
     SATRANÇ SAATİ (yeni anahtar; `ipotek` kayıtlardan restore() ile düşer).
     Karar her tur: en iyi açılımı aramak mı, hızlı çarpanı almak mı? */
  satrancSaati: { key: 'satrancSaati', name: 'Satranç Saati', rarity: 'legendary', uses: 3,
    desc: `Her tur ${CLOCK_SECONDS} saniyelik saat işler: onayladığında kalan her saniye +${CLOCK_PER_SEC}x (en çok +${(CLOCK_SECONDS * CLOCK_PER_SEC).toFixed(1)}x). Raundda bir kez saati o tur için durdurabilirsin.` },
  /* PLAYTEST 11 · GRUP F (kullanıcı kararı) — TRUVA ATI → PANDORA.
     Eski "Pandora" (her raund iyi/kötü kutu) TAMAMEN KALDIRILDI; ismi ve
     teması bu karta geçti. Store'da gizemli bir KUTU olarak satılır ve
     ELE İLK GELDİĞİNDE eşit olasılıkla üç gizli varyanttan birine dönüşür:
       🕊 Umut     — kutunun dibinde kalan: her taş +8 puan + bir kez kurtarma
       🦠 Salgın   — kutudan çıkan dertler: dertli taşlar güçlü ama yakıcı
       🎁 Armağan  — kutu boşalır: her raund 3 taş 13'e çıkar
     `key` bilinçli olarak 'truva' KALDI: kayıt uyumu ve boss/ödül
     eşleşmeleri anahtar üzerinden çalışır. Görünen ad ve açıklama
     açılışta değişir. */
  truva: { key: 'truva', name: 'Pandora', rarity: 'legendary', uses: 2,
    desc: 'Kapalı bir kutu. Eline ilk geldiğinde açılır ve üç jokerden birine dönüşür.' },
  /* PLAYTEST 30 · GRUP K (kullanıcı onayı 2026-09-13) — KASIM AĞA +
     PROMETHEUS → ATEŞ TÜCCARI. İki kart da "store'da ürünü ucuza kapmak"
     kartıydı; tek kartta iki ADIM olarak birleşti: Kasım Ağa'nın pazarlığı
     aynen durur, Prometheus'un bedava alımı pazarlığı tutmuş üründe
     isteğe bağlı ikinci bir risk olur ("indirimde dur mu, zorla mı").
     Eski anahtarlar silindi; restore() onları kayıtlardan düşürür. */
  /* P54 · Grup C (kullanıcı kararı 2026-09-29) — ad "Ateş Tüccarı" → "SİMSAR".
     EFEKT ve ANAHTAR (`atesTuccari`) değişmedi. */
  atesTuccari: { key: 'atesTuccari', name: 'Simsar', rarity: 'legendary', uses: 3,
    desc: `Her store’da bir ürüne pazarlık: %60 ihtimalle %40 indirim, olmazsa ürün kaçar. Tutarsa bir kez daha dene: %50 bedava (sonraki raund işlek +%10), olmazsa ürün kaçar.` },
  /* PLAYTEST 34 (kullanıcı onayı 2026-09-13) — LEGENDARY 13 → 15, iki YENİ kart.
     RÜŞVET — coini RAUND İÇİNDE harcamanın yolu. Taş atma aşamasında seçili
     taşlar desteye (rastgele yere) döner, desteden aynı sayıda taş gelir.
     Taşlar nesnenin kendisiyle taşınır ve `_takeTile` ile deftere yazılır
     (bkz. useRusvet). */
  /* P54 · Grup C (kullanıcı kararı 2026-09-29) — ad "Rüşvet" → "BAHŞİŞ KAVANOZU".
     EFEKT ve ANAHTAR (`rusvet`) değişmedi. */
  rusvet: { key: 'rusvet', name: 'Bahşiş Kavanozu', rarity: 'legendary', uses: 3,
    desc: `Açılım yaptığın her tur kavanoza ${JAR_FILL} coin düşer. Kartı kırınca kavanozdaki her coin o açılıma +${JAR_MULT}x verir.` },
  /* HİDRA — okeyi ATMAK artık ceza değil yatırım: "bir kafa kesilir, iki kafa
     çıkar". Ceza muafiyeti discard içinde, doğum yeni turun başında (çekişten
     sonra). Geçici okeyler `copied` taşır (asıl deste 2 kopya kuralına girmez)
     ve deste her raund yeniden kurulduğu için raund sonunda kendiliğinden gider. */
  hidra: { key: 'hidra', name: 'Hidra', rarity: 'legendary', uses: 3,
    desc: 'Okeyi cezasız atarsın: sonraki tur 2 geçici okey gelir (raundda en çok 4).' },
  /* PLAYTEST 10 · GRUP E (kullanıcı kararı) — NOSTRADAMUS MYTHIC'TEN
     LEGENDARY'E İNDİ. Gerekçe: The World Legendary'den Mythic'e taşınırken
     (Grup C) iki bandın dolgusu bozulmuştu; bu, dengeleyici ters yönlü
     taşımadır. Kart zaten Mythic kimliğine ("o raundu bambaşka bir oyuna
     çevir") uymuyordu: raundu değiştirmez, yalnız KOŞULLU bir kalıcı ödül
     verir — bu tam olarak Legendary'nin "run'ın gidişatını değiştirir"
     bandıdır. Fiyat/satış/çıkış oranı artık RARITY.legendary'den gelir
     (22 / 11 coin) ve kart altın-turuncu Legendary görünümüyle çizilir.
     Süre mythic tabanı 1'den Legendary tabanı 3'e çıktı: kehanet tek
     raundda tutmazsa kart hiç iz bırakmadan ölüyordu. EFEKT DEĞİŞMEDİ. */
  nostradamus: { key: 'nostradamus', name: 'Nostradamus', rarity: 'legendary', uses: 3,
    /* P30 · Grup J: kalıcı ödül +1.5x → +2.5x (NOSTRA_MULT). */
    desc: 'Bu raundu 2 turda bitirirsen +1.5x kalıcı. Bitiremezsen ödül yok.' },

  /* ============================================================
     DOKTOR FRANKENSTEIN (PLAYTEST 10 · GRUP B → 2026-09-03 BİRLEŞİM)
     Eski hâli ("raund sonunda 3 taşı +3 değerle DESTEYE döndürür") kullanıcı
     tarafından işlevsiz bulundu: ödül hem gecikmeli, hem görünmez, hem de
     106 taşlık destede kaybolduğu için oyuncunun eline gelmesi şansa
     kalıyordu. Tema (ölüden hayat yaratma) korunarak üç ayrı tasarım
     kuruldu ve üçü trainer-only olarak denendi. Kullanıcı II + III ikilisini
     seçti; ikisi TEK KARTTA birleştirildi (gerekçe FRANK_* sabitlerinin
     üstünde), I kaldırıldı. Artık trainer-only DEĞİL: normal Legendary
     havuzunda, store'da ve paketlerde çıkar.
     ============================================================ */
  frankenstein: { key: 'frankenstein', name: 'Dr. Frankenstein',
    rarity: 'legendary', uses: 2,
    desc: 'Her tur başında attığın en yüksek taş +3 değerle dirilir: açılımda +80 puan. En düşük 2 taşın tek taşta birleşir (en çok 13): açılımda +1.5x.' },

  /* ===== MYTHIC (10) ===== */
  /* PLAYTEST 10 · GRUP C (kullanıcı kararı) — THE WORLD LEGENDARY'DEN
     MYTHIC'E TAŞINDI. Gerekçe: etkisi bir açılımı değil RUN'IN KENDİSİNİ
     kurtarır (kaybedilen boss raundunu başa sarar) — bu, Legendary'nin
     "gidişatı değiştirir" bandının üstünde, Mythic'in "run'ı yeniden yazar"
     bandındadır. Fiyat/satış/çıkış oranı artık RARITY.mythic'ten gelir
     (35 / 17 coin, mythic eğrisi) ve kart mythic gradyanıyla çizilir.
     EFEKT DEĞİŞMEDİ. Süre bilinçli olarak 2 raunda çekildi: mythic tabanı
     1 raundtur ama tek raundluk bir SİGORTA hiç tetiklenmeden ölür
     (oyuncunun boss raunduna denk getirmesi gerekirdi) — 35 coin'lik bir
     kartın öyle bir kumar olması istenmedi. */
  /* PLAYTEST 25 · MADDE E3-c (kullanıcı kararı 2026-09-09) — `runLong`.
     Süre 2 raunda çekilmişti ama sorun sürmüştü: KOŞULLU bir sigorta,
     koşul gerçekleşmeden sayaç yüzünden ölüyordu. Kart zaten "run boyunca
     1 kez" diyor; artık gerçekten öyle — tetiklenene kadar yaşlanmaz,
     tetiklendiğinde `s.jokers`tan çıkarılır (bkz. discardAndDraw kurtarıcı
     zinciri). Karşılığında E10 fiyat indiriminden MUAF tutuldu, 30 coinde
     kaldı (bkz. JOKER_PRICE_OVERRIDE). */
  /* P54 · Grup B (kullanıcı kararı 2026-09-29) — CRIMSON KING ↔ THE WORLD.
     Bu kartın efekti (boss raundunda ölünce başa sarma + kalıcı çarpan)
     artık "CRIMSON KING" adını ve Figma çizimini (crimson-king.svg) taşır.
     Kart kimliği efektle kalır → ANAHTAR `theWorld` DEĞİŞMEDİ (eldeki kayıt
     bozulmaz). Eski Crimson King'in taç efekti (`crimsonTac`) oyundan
     çıktı; "The World" adı yeni tasarlanan Mythic'e (Öteki Dünya) yer açtı. */
  theWorld: { key: 'theWorld', name: 'Crimson King', rarity: 'mythic', uses: 2, runLong: true,
    /* P31 · Grup A: başa sarmaya ek +3.0x KALICI; bedeli run boyu hedef +%10 (permTargetUp). */
    desc: `Boss raundunu kaybedersen raund baştan başlar ve kalıcı +1.5x kazanırsın (run boyunca 1 kez). Bedeli: run boyunca hedefler %10 artar.` },
  seytan: { key: 'seytan', name: 'Şeytan\'ın Teklifi', rarity: 'mythic', uses: 1,
    desc: 'Raundun ilk turunda tüm coinlerine el koyar. Coin başına +20 puan ve +0.10x çarpan verir.' },   // SEYTAN_SCORE / SEYTAN_MULT
  /* PLAYTEST 31 · GRUP C (kullanıcı onayı 2026-09-13) — PINKY FINGER OF THE
     WARRIOR → PINKY WARRIOR "KÜÇÜKLER ORDUSU". Eski kurtarma kartı
     ("eksik puanı tamamlar, run boyunca 1 kez") tamamen kaldırıldı; yeni
     anahtar açıldı. O raund 1-3 değerli bütün taşlar okey olur — en küçük
     taşlar (serçe parmaklar) raundun en güçlü taşlarına döner. Okey
     kuralları aynen geçerli: atılırsa okey atma cezası. */
  pinkyWarrior: { key: 'pinkyWarrior', name: 'Pinky Warrior', rarity: 'mythic', uses: 1,
    desc: 'O raund 1 ve 2 değerli bütün taşlar okey olur. Okey kuralları geçerlidir: atarsan okey cezası yersin.' },
  kiyamet: { key: 'kiyamet', name: 'Kıyamet Trompeti', rarity: 'mythic', uses: 1,
    desc: 'O raund tüm jokerler susar, hedef %60 düşer.' },
  /* PLAYTEST 31 · GRUP E (kullanıcı kararı 2026-09-13) — AYNA KIRIĞI →
     TANRININ ELİ. Beş öneri turundan sonra kullanıcının kendi tarifi:
     bu kart slottayken tur sonundaki OTOMATİK çekiş kalkar, oyuncu
     çekiş hakkı kadar taşı DESTESİNDEN KENDİSİ seçer (çekiş sayısı ve
     ıstaka sınırı aynı kalır). Bkz. `s.godPick` / godPickTake(). */
  tanrininEli: { key: 'tanrininEli', name: 'Tanrının Eli', rarity: 'mythic', uses: 1,
    desc: 'Tur sonunda taş otomatik çekilmez: çekiş hakkın kadar taşı destenden kendin seçersin.' },
  ejderha: { key: 'ejderha', name: 'Gökyüzü Ejderhası', rarity: 'mythic', uses: 1,
    /* P31 · Grup F: yalnız en yüksek taş ×3 → açılımdaki HER taş ×5 (ham puanda,
       çarpandan önce). Yanan taş artık desteden de KALICI silinir. */
    desc: 'Açılımdaki her taşın değeri 2 katı sayılır. Her açılımda ıstakandan rastgele 1 taş kalıcı olarak silinir.' },
  /* v3: 0.1x/taş tek kartta ~+2.0x kalıcıydı → 0.05; v4 buff: 0.08.
     PLAYTEST 20 · GRUP L (kullanıcı raporu: "oyunu kırıyor") — KARA DELİK
     ARTIK ELİN YARISINI YUTAR. Eski hâli elin TAMAMINI (15-21 taş) alıp
     oyuncuyu taşsız bırakıyordu: ödül devasaydı (+300 puan, +1.7x kalıcı)
     ama raundun geri kalanı oynanamaz hâle geliyordu — "kazandım ama
     oynayamıyorum" durumu. Yeni hâli riski de ödülü de yarıya indirir ve
     yuttuktan HEMEN SONRA yerine yarısı kadar yeni taş çeker, yani el
     hiçbir zaman işlevsiz kalmaz. Taş başına ödül korunur (+15 / +0.08x),
     değişen tek şey KAÇ taşın yutulduğudur. */
  /* Kullanıcı düzeltmesi 2026-09-06: İngilizcede "Void", Türkçede
     "Boşluk" — Sir.by gibi sabit bir ad DEĞİL, çevrilir. */
  karaDelik: { key: 'karaDelik', name: 'Boşluk', rarity: 'mythic', uses: 1,
    /* P31 · Grup G: taş başına +15 → +150 puan, +0.08x → +1.0x kalıcı. */
    desc: 'Raund başında elinin yarısını yutar: yutulan taş başına +40 puan ve +0.15x kalıcı. Sonra yutulanın yarısı kadar yeni taş çekersin.' },   // VOID_SCORE / VOID_MULT
  /* PLAYTEST 31 · GRUP I (kullanıcı onayı 2026-09-13) — ADEM İLE HAVVA
     "YASAK ELMA". Eski hâli (tüm taşlar +2) kaldırıldı, yeni anahtar. Raund
     başında ele bir Elma taşı gelir: okey gibi her taşın yerine geçer ve
     kullanıldığı açılım ×3 puan verir. Elmayı AÇTIĞIN an cennetten
     kovulursun: raundun kalanında tur başı 2 taş eksik çekiş, işlek +%20. */
  yasakElma: { key: 'yasakElma', name: 'Adem ile Havva', rarity: 'mythic', uses: 1,
    desc: `Raund başında eline 2 Elma gelir; okey gibi her taşın yerine geçer. Tek Elmalı açılım ×2. İki Elmayı aynı açılımda açarsan ×6 — ama cennetten kovulursun: raundun kalan turlarında taş çekemezsin.` },
  /* PLAYTEST 31 · GRUP J (kullanıcı onayı 2026-09-13) — KAĞIT JOKERİ → KAĞIT
     (EN "Paper"). Eski efekt (en düşük 3 taş 13 olur) kaldırıldı, yeni
     anahtar. Her raund başında elindeki en düşük 2 asıl deste taşı KALICI
     okeye çevrilir — Okey Mührü ile AYNI defter: `tileMods` remove +
     okeyClone. Kopya her stage o stage'in okeyine dönüşür. */
  /* P54 · GRUP B (kullanıcı kararı 2026-09-29) — ÖTEKİ DÜNYA. The World'ün
     yerine baştan tasarlanan Mythic (yeni anahtar). İkinci, görünmez bir
     ıstaka: kartına tıklayınca iki el yer değiştirir (tur başına bir kez).
     P59: AY TAKVİMİ olarak yeniden kuruldu — bkz. AY_WELL_SIZE üstündeki blok. */
  otekiDunya: { key: 'otekiDunya', name: 'Öteki Dünya', rarity: 'mythic', uses: 1,
    desc: `Attığın taş Ay Kuyusu’na düşer ve açılımda +${AY.tileMult.toFixed(1)}x veren kalıcı Ay Taşı olur. Kuyu dolunca Dolunay: taşlar o tur eline okey olarak gelir.` },
  kagit: { key: 'kagit', name: 'Kağıt', rarity: 'mythic', uses: 1,
    /* denetim3 #47 (kullanıcı kararı) — Mythic 1 raund yaşar: metin "her raund" demesin */
    desc: `Elindeki en düşük taş KALICI okey olur: her stage o stage’in okeyine döner.` },

  /* ===== P61 · KUMARHANE JOKERLERİ (kullanıcı kararı 2026-10-04) =====
     `casino: true` → YALNIZ Kumarhane Run'da çıkar (store, paket, bahis
     ödülü, açılış). Temel Run'a hiçbir yoldan girmez (jokerPool süzer);
     Koleksiyon'da ayrı "Kumarhane" rafında görünür. Hepsi bahis / Katla /
     yan bahis / Yüksek mi Alçak mı sistemlerine dokunur — Temel Run'da
     anlamsız kartlar. */
  /* P69 (kullanıcı: "kumarhane jokerlerinin dengesini, bonuslarını, çalışma sistemlerini
     düzgün ayarlayalım") — uzman bot katkı ölçümü (her joker run boyu elde, 1500 run,
     ort. ulaşılan stage farkı): Krupiye +0.01 · Hileli Zar +0.02 · Martingale −0.01 ·
     Rulet +0.02 · Kart Sayıcı −0.01 → beşi etkisizdi (Şanslı Zar +0.40, Fiş Ustası
     +0.29 yerinde). Kıyas: Renk Ustası (C) +0.64 · Hipnotizör (R) +0.16 · Sisyphus (L)
     +0.33 · Medusa (L) +1.04. Fikirler korunarak güçlendirildi; sonuç GDD 22.1b-39. */
  krupiye: { key: 'krupiye', name: 'Krupiye', rarity: 'legendary', casino: true,
    desc: 'Tutan bahsin ödülü ×2 (Katla ile ×4); Güvenli tutunca da +0.35x kalıcı.' },
  sansliZar: { key: 'sansliZar', name: 'Şanslı Zar', rarity: 'rare', casino: true,
    desc: `Raundu kaybedeceğin anda zar atılır: 5-6 gelirse raundu kıl payı kazanırsın (bahis ödülü yok). Her iki durumda kart kırılır.` },
  kartSayici: { key: 'kartSayici', name: 'Kart Sayıcı', rarity: 'common', casino: true,
    desc: 'Desteden çekeceğin sıradaki 2 taşı görürsün.' },
  fisUstasi: { key: 'fisUstasi', name: 'Fiş Kulesi',   /* P105: eski ad Fiş Ustası (kullanıcı) */ rarity: 'common', casino: true,
    desc: 'Güvenli bahis tutunca kalıcı +0.2x.' },
  rulet: { key: 'rulet', name: 'Rulet', rarity: 'rare', casino: true,
    desc: `Her raund başında kırmızı ya da siyah seç: açılımındaki o renkten her taş +0.3x, hiç yoksa −1x.` },
  hileliZar: { key: 'hileliZar', name: 'Hileli Zar', rarity: 'rare', casino: true,
    /* denetim3 #29 — yeni özellik (kullanıcı kararı): zarın sayısı + raund başına 1 hile, hile yaptıkça güçlenir */
    desc: `Her tur zar atılır (1-13): açtığın o sayıdaki her taş +0.4x. Raund başına 1 kez zarı istediğin sayıya çevirebilirsin; her hile taş başına bonusu kalıcı +0.05x artırır.` },
  martingale: { key: 'martingale', name: 'Altın Jeton',   /* P105: eski ad Martingale (kullanıcı: anlamsız) */ rarity: 'rare', casino: true,
    desc: `Kaybettiğin yan bahis, sonrakinin ödemesini 2 katına çıkarır (en çok ×8). Tutunca kat başına kalıcı +0.2x.` },

  /* ===== LANETLİ BOYUT (Aşama 4) — `cursed: true` → YALNIZ Lanetli Boyut'ta çıkar (jokerPool süzer);
     elde olduğu sürece taşınan lanet +1 (curseCarried). ===== */
  sunger: { key: 'sunger', name: 'Sünger', rarity: 'common', cursed: true,
    desc: 'Lanet Seviyesi başına +0.8x. Bedeli: Pınar laneti düşüremez.',
    effect: () => ({ mult: round2(CURSED.sungerPer * Game.curseLevel()), flat: 0 }) },
  mezarci: { key: 'mezarci', name: 'Mezarcı', rarity: 'common', cursed: true,
    desc: 'Karta tıkla: elindeki Lanet Taşlarını gömersin (atış hakkı gitmez); her biri bu raund +2.0x. Bedeli: her raund 1 Lanet Taşı fazla.' },
  fisilti: { key: 'fisilti', name: 'Fısıltı', rarity: 'common', cursed: true,
    desc: 'Elinde tuttuğun her Lanet Taşı açılımlarına +1.0x. Satılamaz.' },
  karaMum: { key: 'karaMum', name: 'Kara Mum', rarity: 'rare', cursed: true, runLong: true,
    desc: 'Run boyu 8 alev: karta tıklayıp yaktığın alev sonraki açılımını ×1.5 yapar. Alevler bitince mum söner, lanet +2.' },
  fosil: { key: 'fosil', name: 'Fosil', rarity: 'rare', cursed: true,
    desc: 'Raund sonu elde kalan en büyük taş fosilleşir: sonraki raundlara elinde başlar, her raund +1 büyür; açınca yaşı ×1.0x. Atılamaz.' },
  rehinci: { key: 'rehinci', name: 'Rehinci', rarity: 'rare', cursed: true,
    desc: 'Raundda 1 kez (karta tıkla): kalıcı çarpandan 0.25x sat, bu raund her açılım +8.0x.' },
  anomali: { key: 'anomali', name: 'Anomali', rarity: 'rare', cursed: true,
    desc: 'Her tur bir taşın sayısı bir kayar; o raund iki sayı gibi sayılır ve açılımda +2.0x verir.' },
  kabus: { key: 'kabus', name: 'Kâbus', rarity: 'rare', cursed: true,
    desc: 'Raund başında eline Kâbus Taşı gelir: okey gibi kullanılır, açılımda +2.0x. Raund sonuna kadar açmazsan lanet +1.' },
  kuklaUstasi: { key: 'kuklaUstasi', name: 'Kukla Ustası', rarity: 'legendary', cursed: true,
    desc: 'Her raund bir jokerin etkisi ×5 (karta tıkla, jokeri seç).' },
  zamanTefecisi: { key: 'zamanTefecisi', name: 'Zaman Tefecisi', rarity: 'legendary', cursed: true,
    desc: 'Karta tıkla: bu raund +1 tur (raundda en çok 2). Raund sonunda her ödünç tur için 3 coin faiz ödersin.' },
  lanetTaci: { key: 'lanetTaci', name: 'Lanet Tacı', rarity: 'legendary', cursed: true,
    desc: 'Lanet Seviyesi başına +1.0x. Lanet azalmaz, her stage +1 artar.',
    effect: () => ({ mult: round2(CURSED.tacPer * Game.curseLevel()), flat: 0 }) },

  /* ===== BOSS (EPIC) — Slot Jokerleri (4) + Deste Jokerleri (4, GDD 10):
     deste jokerleri desteye karışır, eline gelince aktifleşir,
     gruba giremez, discard edilirse -100 puan (GDD 7.6) ===== */
  /* Playtest 6 (2026-08-07): GDD "her yenilen taş başına +0.3x" diyor;
     kodda 0.5 vardı → 2 taş/tur 1.0x üretiyordu (birikim raundlar arası
     taşındığı için 3. turda +3x'e ulaşıyordu). GDD formülüne dönüldü. */
  kirby: { key: 'kirby', name: 'Sir.by', rarity: 'epic', uses: 3, mech: 'deck',
    desc: 'Eldeyken her tur 2 taşının değeri 1 düşer (1’ler silinir). Yediği taş başına +0.6x biriktirir.' },
  cellat: { key: 'cellat', name: 'Cellat', rarity: 'epic', uses: 2, mech: 'deck',
    desc: 'Eldeyken her açılımdan sonra en düşük taşını idam eder: +80 puan. Sonraki açılımlara +50 puan birikir.' },
  /* PLAYTEST 9 · GRUP N — Dervish → GLITCH (key `dervish` DEĞİŞMEDİ,
     kayıt uyumu; Sir.by ile aynı desen). Joker tarafı GDD'deki "gizli
     değer işleme" fikrine sadık kalır ama artık boss'la aynı dili konuşur:
     boss BOZUK glitch üretir (ceza), joker İYİ glitch üretir (ödül) —
     ikisi de "hangi taş?" belirsizliği üzerine kurulu ve ikisi de ancak
     AÇILIMDA ortaya çıkar. Taşlar artık görünür şekilde işaretlenir
     (t.glitch) ki oyuncu "bunlardan biri" bilgisini alsın. */
  dervish: { key: 'dervish', name: 'GLITCH', rarity: 'epic', uses: 3, mech: 'deck',
    desc: `Eldeyken her tur 2 taşını bozar (glitch). Birinde gizli +100 puan var; açılımda ortaya çıkar.` },
  misunderstood: { key: 'misunderstood', name: 'The Misunderstood', rarity: 'epic', uses: 3, mech: 'deck',
    desc: `Elindeyken hedef %15 artar, açılımların +2.0x alır. Kaybedeceksen kendini feda edip eksik puanı tamamlar ve uyanır; süresi bitince de uyanır.` },
  zombie: { key: 'zombie', name: 'Zombie', rarity: 'epic', uses: 3, mech: 'deck',
    desc: `Eldeyken Zombie taşı ve her enfekte taş, her tur sağındaki ve solundaki taşa bulaşır. Enfekte taşı açarsan +2.0x ve +50 puan.` },
  uzayli: { key: 'uzayli', name: 'Alien', rarity: 'epic', uses: 3, mech: 'deck',
    desc: 'Eldeyken her tur 3 taşını kopyalar. Kopya açılımda +100 puan, raund sonunda kaybolur.' },
  /* PLAYTEST 17 · GRUP E/21 — KOLLAR ARTIK ÇARPAN VERİR (kullanıcı onayı
     2026-08-28, +0.5x/kol). KÖK NEDEN: kol başına +20 SABİT PUAN, hedef
     tablosuyla birlikte büyümüyordu — 8 kol = 160 puan, Stage 1 boss
     hedefinin (400) %40'ı ama Stage 8'in (3340) yalnızca %5'i. Joker
     ilerleyen stage'lerde matematiksel olarak görünmez hâle geliyordu.
     Kol sayısını artırmak sorunu yalnız ERTELERDİ (12 kol × 20 = 240,
     Stage 8'de hâlâ %7); tek gerçek çözüm ekseni ÇARPANA taşımaktı,
     çünkü çarpan hedefle birlikte ölçeklenir. Feda edilen kolun anlık
     ödülü de aynı oranda çevrildi (60 puan = 3 kol → +1.5x). */
  ahtapot: { key: 'ahtapot', name: 'Ahtapot', rarity: 'epic', uses: 3, mech: 'deck',
    desc: '8 kolu var: her açılıma kol başına +0.5x. Her tur bir kol feda olur ve o tur +1.5x ekstra verir.' },
  /* P54 · GRUP A (kullanıcı kararı 2026-09-29) — THE CHEATING BAŞTAN
     TASARLANDI → ÜÇ KAĞITÇI. Kart değiştiği için YENİ ANAHTAR (`ucKagitci`);
     eski `cheating` kayıtlardan restore() ile düşer. Boş eksen: GİZLİ BİLGİ.
     Her tur desteden 3 kapalı seçenek gelir, biri tek turluk okey kopyası;
     oyuncu ya kör seçer ya UC_PEEK_COST coin ödeyip birine bakar. */
  ucKagitci: { key: 'ucKagitci', name: 'Üç Kağıtçı', rarity: 'epic', uses: 3, mech: 'deck',
    desc: 'Her tur 3 kapalı taş gelir, birini alırsın; biri tek turluk okey. 3 coin\'e birine bakabilirsin.' },
  terziIgne: { key: 'terziIgne', name: 'Terzi\'nin İğnesi', rarity: 'epic', uses: 4, mech: 'deck',
    desc: 'Eldeyken her tur 2 taşını diker. Dikili taş atılamaz; açılımda kullanırsan +2.0x.' },
  /* PLAYTEST 8 — GRUP B2: SÜRE BUG'I.
     Kök neden: GDD 10'da Freedom Fighters'ın süre hücresi bir SAYI değil
     "Run boyunca"dır. Kodda bu, `uses: 99` yer tutucusuyla taklit edilmişti;
     99 gerçek bir sayaç olduğu için her raund 1 azalıyor ve UI'da "99/98
     raund" (oyuncunun gözünde "100 raund") olarak görünüyordu — hem yanlış
     bilgi hem de rozette taşan bir sayı. Artık süre AÇIKÇA run boyudur:
     `runLong: true` olan joker hiç yaşlanmaz ve her yerde ∞ / "Run boyunca"
     yazar. Sayaç tamamen ortadan kalktığı için "99" bir daha sızamaz. */
  freedom: { key: 'freedom', name: 'Freedom Fighters', rarity: 'epic', uses: 99, runLong: true, mech: 'deck',
    desc: 'Alınca 5 taş işaretlenir. İşaretli taş eline gelince değerinin 10 katı puan verir.' },
  avukat: { key: 'avukat', name: 'Avukat', rarity: 'epic', uses: 3,
    desc: 'Her raund sonunda en nadir jokerini savunur: %75 kurtarır, %25 ikisi de yok olur.' },
  kahin: { key: 'kahin', name: 'Kahin', rarity: 'epic', uses: 3,
    desc: 'Her raund bir kehanet hedefi verir. Tutturursan raund sonunda ödül alırsın.' },
  tuccar: { key: 'tuccar', name: 'Tüccar', rarity: 'epic', uses: 4,
    /* denetim JB-10 / BE-03 — teklif P17'den beri her TUR gelir, sabır eşiği TUCCAR_MAX_REFUSE (4);
       sabit JOKER_DEFS'ten sonra tanımlı olduğu için (TDZ) sayı elle yazıldı. */
    desc: `Her tur iki takas teklifi getirir: birini seç ya da reddet. Üst üste 4 kez reddedersen gider.` },
  fatality: { key: 'fatality', name: 'Fatality', rarity: 'epic', uses: 3,
    desc: 'Her tur bir skor sınırı koyar. Sınırı aşarsan hedef %10 düşer.' },
  /* P35 · Grup K — ad "Ritim Jokeri" → "Ritim" (EN "Rhythm"), kademeler RITIM_BONUS. */
  ritim: { key: 'ritim', name: 'Ritim', rarity: 'epic', uses: 3,
    desc: `Açılımı onaylamadan önce ritim çubuğu çıkar: doğru anda durdurursan +1.0x / +2.0x / +4.0x. Kaçırırsan joker yok olur.` },
  corporates: { key: 'corporates', name: 'The Corporates', rarity: 'epic', uses: 4,
    desc: 'Her raund bir şirket görevi verir: başarırsan ödül, başaramazsan ceza.' },
  godzilla: { key: 'godzilla', name: 'Godzilla', rarity: 'epic', uses: 3,
    desc: 'Açılımsız geçtiğin turlarda şarj olur. Sonraki açılıma S1 +120/+2.0x, S2 +240/+3.5x, S3 +450/+6.0x.' },
  kelebek: { key: 'kelebek', name: 'Kelebek Etkisi', rarity: 'epic', uses: 3,
    desc: `Önceki turdan farklı tür açarsan sürpriz ödül: +${KELEBEK_MULT.toFixed(1)}x, +${KELEBEK_FLAT} puan ya da +${KELEBEK_COIN} coin.` },
  aynaKral: { key: 'aynaKral', name: 'Ayna Kral', rarity: 'epic', uses: 2,
    desc: `Açılımlarının puanı aynada birikir. Açılım yapmadığın turda hepsini alırsın: 2 açılım biriktiyse ×1.5, 3 ve üstü ×2.` },
  karaKedi: { key: 'karaKedi', name: 'Kara Kedi', rarity: 'epic', uses: 2,
    desc: 'En düşük taşı çekersen bu raund 13 olur; açılımda +80 puan.' },   // denetim BE-10 — dönüşüm raundluk (deste her raund yeniden kurulur)
  /* P71 — FİNAL nadirlik: yalnız Kumarhane finalinde Lady Luck'ı yenince
     kalıcı açılır; havuzlarda (store/paket/açılış/bahis) ASLA çıkmaz. */
  ladyLuck: { key: 'ladyLuck', name: 'Lady Luck', rarity: 'final', uses: LADY_USES,
    desc: 'Çekişte elin 21\'e tamamlanır; her tur bir puan jokerin ×2 verir.' },
  /* P90 — Temel Run finalinin ödülü (spec §3). Çırak Yetiştir + Orion'un
     Istakası; mekanik motorun Orion bölümünde (setBelt, _partnerOn). */
  orion: { key: 'orion', name: 'Orion', rarity: 'final', uses: LADY_USES,
    desc: 'Bir jokerini kemerine bağlar (×1.5 → ×2 → ×4). Eşin olarak 21 taşla açar.' },
  /* LANETLİ BOYUT — Lanetli Çocuk'u yenince açılır (mode: betada kategori/kart gizli) */
  oyuncakKutusu: { key: 'oyuncakKutusu', name: 'Oyuncak Kutusu', rarity: 'final', uses: LADY_USES, mode: 'lanetli',
    desc: 'Attığın taşlar işlek yerine oyuncak kutusuna düşer (en çok 6). Kutu raundlar arası korunur; içinde grup oluşunca açılımına eklenir. Kutu çarpanı ×3\'ten başlar, her grupta +1 büyür.' },
};

/* Tüccar (GDD 10) — her raund başında sunulan takas havuzu.
   Playtest 6: eskiden tek bir "kabul et" butonu vardı; tek seçenek "doğrudan
   verme"den farksız olduğu için gerçek bir KARAR hissi yoktu. Artık her raund
   havuzdan 2 farklı teklif çekilir, oyuncu birini seçer ya da reddeder. */
const TUCCAR_OFFERS = [
  { key: 'multi',  cost: 3, text: '3 coin ver → bu raund +1.5x çarpan',
    can: (s) => s.coins >= 3,
    apply(s, G) { spendCoins(s, 3); s.roundMult = round2(s.roundMult + 1.5);
      return 'Takas: -3 coin → bu raund +1.5x çarpan'; } },
  { key: 'score',  cost: 5, text: '5 coin ver → anında +250 puan',
    can: (s) => s.coins >= 5,
    apply(s) { spendCoins(s, 5); s.score += 250; return 'Takas: -5 coin → +250 puan'; } },
  { key: 'draw',   cost: 4, text: '4 coin ver → bu raund her tur +1 taş çek',
    can: (s) => s.coins >= 4,
    apply(s) { spendCoins(s, 4); s.tuccarDraw = (s.tuccarDraw || 0) + 1;
      return 'Takas: -4 coin → bu raund her tur +1 taş'; } },
  { key: 'sell',   cost: 0, text: 'Elindeki en düşük 2 taşı sat → +6 coin',
    can: (s) => s.hand.filter(t => !t.jokerTile).length >= 2,
    apply(s, G) {
      const low = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !G.isOkeyTile(t))
        .sort((a, b) => a.number - b.number).slice(0, 2);
      for (const t of low) G._takeTile(t, 'tüccar-satış');
      gainCoins(s, 6);
      return `Takas: ${G._tileNames(low)} satıldı → +6 coin`;
    } },
  { key: 'upgrade', cost: 2, text: '2 coin ver → elindeki en düşük taş 13 olur',
    can: (s) => s.coins >= 2 && s.hand.some(t => !t.jokerTile && !t.fakeOkey),
    apply(s, G) {
      spendCoins(s, 2);
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !G.isOkeyTile(t));
      const t = cand.sort((a, b) => a.number - b.number)[0];
      if (t) { t.number = 13; retune(t, 'upgrade'); }
      return 'Takas: -2 coin → en düşük taşın 13 oldu';
    } },
  { key: 'perm',   cost: 8, text: '8 coin ver → +0.3x KALICI çarpan',
    can: (s) => s.coins >= 8,
    apply(s, G) { spendCoins(s, 8); s.permMult = round2(s.permMult + 0.3);
      return 'Takas: -8 coin → +0.3x KALICI çarpan'; } },
  /* ==========================================================================
     MADDE D6 (kullanıcı kararı 2026-09-09) — COIN KUMARI
     Tüccar'ın diğer teklifleri coin'i BAŞKA BİR ŞEYE çevirir (çarpan, puan,
     taş). Bu teklif coin'in KENDİSİ üzerine oynanan tek kumardır ve oyunun
     kumarhane temasının ekonomiye değen ayağıdır.

     Beklenen değer: 0.55×(+yatırım) + 0.45×(−yatırım) = +%10.
     Yani uzun vadede kârlı ama tek seferde %45 ihtimalle acıtır — "hafif
     pozitif, gerçek riskli" bandı bilerek seçildi: her zaman alınacak
     bedava bir ödül değil, ama hiç alınmayacak bir tuzak da değil.

     Yatırım cüzdanın YARISIDIR (tamamı değil): tam cüzdan kumarı, kaybeden
     oyuncuyu doğrudan E2 catch-up eşiğinin altına atardı ve iki sistem
     birbirini beslerdi ("iflas et, indirim al").

     ⚠ E1 FAİZİYLE ETKİLEŞİR: kumar cüzdanı yarıya indirdiği için o store'un
     faizini de düşürür, kazanınca yükseltir. Bu bilinçlidir — faiz zaten
     "elde tutmanın ödülü"dür, kumar da onun karşıt kutbudur.
     `can` eşiği 4 coin: altında yatırım 1 coine düşer ve teklif anlamsızlaşır.
     ========================================================================== */
  { key: 'kumar', cost: 0, text: 'Coinlerinin YARISINI yatır: %55 iki katı, %45 hepsi gider',
    can: (s) => s.coins >= 4,
    apply(s, G) {
      const stake = Math.floor(s.coins / 2);
      if (G.rng() < 0.55) {
        gainCoins(s, stake);
        return `🎲 Kumar TUTTU: ${stake} coin yatırdın, ${stake * 2} coin aldın (+${stake})`;
      }
      spendCoins(s, stake);
      return `🎲 Kumar KAYBEDİLDİ: ${stake} coin gitti`;
    } },
];
/* PLAYTEST 17 · GRUP B/11 — teklif artık RAUND başına değil TUR başına
   geldiği için sabır eşiği de tur ölçeğine çekildi: 2 tur üst üste
   reddetmek (yani neredeyse hiçbir turu es geçmemek) Tüccar'ı anında
   gönderiyordu. 4, tipik 5 turluk bir raundta "bu kervandan hiçbir şey
   almıyorum" kararının gerçekten verilmiş olmasını gerektirir. */
const TUCCAR_MAX_REFUSE = 4;

/* Tüccar BOSS Koşulu (GDD 13.4): "Teklifler çok daha agresif: '5 coin ver ya
   da elinden rastgele 2 taş gider'. Reddetme hakkı yoktur."
   Bu yüzden boss teklifinde "Reddet" yok — her seçenek bir bedel/ceza ikilisi;
   reddedince ceza uygulanır. */
const TUCCAR_BOSS_OFFERS = [
  { key: 'bCoin', text: '5 coin ver — yoksa elinden rastgele 2 taş gider',
    cost: 5,
    pay: (s) => { spendCoins(s, 5); return '5 coin ödendi — taşların güvende'; },
    canPay: (s) => s.coins >= 5,
    penalty(s, G) {
      const cand = s.hand.filter(t => !t.jokerTile);
      const gone = [];
      for (let i = 0; i < 2 && cand.length; i++) {
        const t = cand.splice(Math.floor(G.rng() * cand.length), 1)[0];
        G._takeTile(t, 'tüccar-bedel');
        gone.push(t);
      }
      /* Grup A: hangi taşın gittiği YAZILIR — eskiden yalnız sayı vardı ve
         oyuncu taşın sebepsiz kaybolduğunu sanıyordu. */
      return gone.length ? `Bedel ödenmedi — ${G._tileNames(gone)} kervanla gitti`
        : 'Bedel ödenmedi — verilecek taş yoktu';
    } },
  /* PLAYTEST 16 · GRUP D — "PUAN ÖDE" TEKLİFİ ARTIK GERÇEK BİR BEDEL.
     KÖK NEDEN: bu teklif RAUND BAŞINDA sunuluyor ve raund başında puan
     HER ZAMAN 0. Ödeme `Math.max(0, s.score - 250)` idi, yani 0 − 250 = 0:
     oyuncu hiçbir şey kaybetmeden cezadan kurtuluyordu. Teklif istisnai
     bir durumda değil, HER seferinde bedelsizdi.
     ÇÖZÜM: BORÇ. Elde puan varsa oradan tahsil edilir; yetmeyen kısım
     `s.scoreDebt` olarak yazılır ve bu raundta kazanılan ilk puanlardan
     düşülür (bkz. _settleScoreDebt). Böylece bedel ne zaman sunulursa
     sunulsun aynı ağırlıkta olur ve 250 puan gerçekten ödenir. */
  { key: 'bScore', text: '250 puan ver (puanın yetmezse borçlanırsın) — yoksa bu raund çarpanın -1.0x düşer',
    cost: 0,
    pay: (s) => {
      const now = Math.min(250, s.score);
      s.score -= now;
      const rest = 250 - now;
      if (rest > 0) s.scoreDebt = (s.scoreDebt || 0) + rest;
      return rest > 0
        ? `${now} puan ödendi, kalan ${rest} puan BORÇ — bu raundta kazandığın puandan düşülecek`
        : '250 puan ödendi';
    },
    canPay: () => true,
    penalty: (s) => { s.roundMult = round2(s.roundMult - 1.0); return 'Bedel ödenmedi — bu raund çarpan -1.0x'; } },
  { key: 'bTile', text: 'En yüksek taşını ver — yoksa hedef puan %10 artar',
    cost: 0,
    canPay: (s) => s.hand.some(t => !t.jokerTile),
    pay(s, G) {
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !G.isOkeyTile(t));
      const hi = cand.sort((a, b) => b.number - a.number)[0];
      if (hi) G._takeTile(hi, 'tüccar-takas');
      return hi ? `${COLOR_TR[hi.color]} ${hi.number} kervana verildi` : 'Verilecek taş yoktu';
    },
    penalty: (s) => { s.target = niceUp(s.target, s.target * 1.1); return `Bedel ödenmedi — hedef %10 arttı (${s.target})`; } },
];

/* The Corporates BOSS Koşulu (GDD 13.4): tek şirket, RAUND BOYU geçerli ve
   ağır görev; başarısızlık doğrudan Game Over.
   P81 (kullanıcı 2026-10-07: Kaioken için pas geçip son turda 3+ grup
   açtı, hedefi geçti ama Game Over oldu — "HER turunda" kuralı görünmüyordu
   ve pas geçmeye dayanan jokerlerle oynanmıyordu) → KURAL YUMUŞADI: görevler
   "her tur" değil "raund boyunca"; bir tur pas geçip sonra patlatmak mümkün.
   Görev kurtarılamaz olduğu AN Game Over olur (raundu boşuna oynatmaz) ve
   üst kutuda canlı ilerleme yazar (corpProgress). */
/* ÖLÇÜM (uzman bot, puan hedefi kapalı, 120 raund/stage — görevi raund sonunda tutma oranı S1·S3·S5·S8):
     ESKİ "HER turunda" kuralları   Kurogane %0 · Abyssal %0 · Verdatek %0-3
     ilk deneme: Abyssal "bir turda 3 + toplam 6" → %99-100 (bot ilk turda zaten 5 açıyor: görev boşaldı)
     SEÇİLEN: aşağıdaki eşikler (tablo GDD 22.1b-55). */
const CORP_BOSS_CIFT = 3;          // Kurogane: raund boyunca YALNIZ Çift, en az 3 Çift
const CORP_BOSS_TURN3 = 3;         // Abyssal: açılım yaptığın HER turda en az 3 grup (pas serbest)
const CORP_BOSS_PASS = 1;          // Verdatek: en fazla 1 tur pas
const CORPS_BOSS = {
  kizil: { text: `Raund boyunca yalnız Çift aç — en az ${CORP_BOSS_CIFT} Çift` },
  derin: { text: `Açılım yaptığın her turda en az ${CORP_BOSS_TURN3} grup aç — pas geçebilirsin` },
  altin: { text: 'Raundu en geç 2. turda geç' },
  yesil: { text: `En fazla ${CORP_BOSS_PASS} tur pas geç — diğer her turda açılım yap` },
};

/* GDD 10/18 — The Corporates şirketleri (raund bazlı görev uyarlaması)
   P49 · Grup D: tek kelimelik mega-şirket adları (Cyberpunk / Armored Core
   esintisi). Anahtarlar (kizil/derin/altin/yesil) kayıt uyumu için AYNI. */
const CORPS = [
  { key: 'kizil', name: '🔴 Kurogane', text: 'Bir turda yalnız Çift aç', rewardText: `+${CORP_KIZIL_MULT.toFixed(1)}x kalıcı`, penaltyText: '-100 puan' },
  { key: 'derin', name: '🔵 Abyssal', text: 'Bir turda en az 3 grup aç', rewardText: `+${CORP_DERIN_COIN} coin`, penaltyText: '-50 puan' },
  { key: 'altin', name: '🟡 Heliox', text: 'Raundu 1. veya 2. turda geç', rewardText: `+${CORP_ALTIN_MULT.toFixed(1)}x kalıcı +${CORP_ALTIN_COIN} coin`, penaltyText: 'raund coini yarıya' },
  { key: 'yesil', name: '🟢 Verdatek', text: 'Her turda el aç, hiç geçme', rewardText: `+${CORP_YESIL_MULT.toFixed(1)}x kalıcı`, penaltyText: '-50 puan' },
];

/* Grup J: eski değerler (100/3x → 800/8x) boss ödülünü tek başına
   run-kazandıran güce çıkarıyordu — kısıldı. v4 buff turu (2026-07-09):
   şarj artık işlek pas cezasını (Grup F) da göze aldırıyor → hafif artış.
   2026-08: 4. seviye KALDIRILDI — raund maks 4 tur olduğundan S4'e
   (4 açılımsız tur + açılım) ulaşmak imkânsızdı. S4'ün gücü S3'e
   katıldı: maks-risk hattı (3 tur bekle, 4. turda patlat) artık S3. */
/* Sir.by (GDD 10 deste jokeri) — tur başına yenen taş sayısı ve taş başına çarpan.
   Tek noktadan yönetilir ki formül ("yenen taş × 0.3x") bir daha kaymasın. */
/* Deste bütünlüğü: normal Okey destesinde her renk+sayı yüzünden en fazla
   2 adet bulunur (bkz. _auditDeck) */
const DECK_MAX_COPIES = 2;

/* PLAYTEST 29 · GRUP O — STORE'DA "BİR TAŞ SEÇ" (kullanıcı kararı
   2026-09-12). Taş hedefli değnekler (Boya Kabı, Altın Vernik, Çekiç,
   Ustura, Taç, Mıknatıs, Kopya Mürekkebi, Gümüş Vernik) bugüne kadar
   store'da HİÇ kullanılamıyordu: `findTile` raund dışında doğrudan
   "sadece raund içinde kullanılabilir" hatası veriyordu, çünkü seçilecek
   bir EL yoktu. Artık store'da oyuncuya DESTE BİLEŞİMİNDEN rastgele
   STORE_TILE_PICKS taş sunulur ve etki onlardan birine uygulanır.
   Sunulan taşlar elin ya da o anki `s.deck` dizisinin kopyaları DEĞİL,
   bir sonraki raundun deste bileşiminden türetilmiş YÜZLERDİR (bkz.
   `_deckFaces`): store'da canlı bir deste yoktur, kalıcı etki zaten
   `tileMods` / `specialTiles` üzerinden yazılır. */
const STORE_TILE_PICKS = 10;

const KIRBY_BITE = 2;
const KIRBY_MULT = 0.6;   // P35 · Grup A: 0.3 → 0.8 · P49 · Grup B: 0.8 → 1.0 · P51: → 0.6

/* PLAYTEST 18 · GRUP A — TERZİ'NİN İĞNESİ (deste jokeri).
   `IGNE_SEW` : tur başında dikilen taş sayısı (GDD 10)
   `IGNE_MULT`: dikili taş açılımda kullanılırsa gelen çarpan.
   Değer TEK YERDE tutulur: eski sürümde puanlama +0.6x veriyor ama tur
   başı bildirimi "+0.4x" yazıyordu — oyuncu jokerin ne yaptığını yanlış
   öğreniyordu. Joker kartı, GDD ve puanlama +0.6x'te birleşti.
   `IGNE_FREE_MIN`: elde her zaman bu kadar DİKİLMEMİŞ taş kalır. Dikişler
   tur boyunca birikir (tasarım: "kullanmazsan boğulursun" baskısı), ama
   elin tamamı dikilirse atılacak taş kalmaz ve tur kapanamazdı — gerçek
   bir softlock'tu. */
const IGNE_SEW = 2;
const IGNE_MULT = 2.0;   // P35 · Grup I: 0.6 → 2.5 · P51: → 2.0
const IGNE_FREE_MIN = 2;

/* Lanetli Kaptan (Grup B) — Game Over'dan kurtardıktan sonra joker yaşadığı
   sürece hedeflere uygulanan lanet çarpanı */
const KAPTAN_CURSE = 1.2;

/* GRUP N (Playtest 7) — Bal Küpü (Legendary tüketilebilir) güç değerleri */
const BAL_KUPU_INSTANT = 6;    // kırılınca anında gelen coin (P51: 10 → 6)
const BAL_KUPU_PERM = 2;       // her raund sonuna eklenen kalıcı coin (P51: 3 → 2)

/* GRUP H (Playtest 7) — Uzaylı BOSS "Sinsi Bulaşma": her tur başında elde
   kaç taş gizlice uzaylıya dönüşür. Gizli uzaylı içeren grup onay
   anında çöker (0 puan, taşlar ele döner). */
const ALIEN_HIDDEN_PER_TURN = 3;

/* Şeytan'ın Teklifi (GDD 12) — feda edilen coin başına ödül */
/* P31 · Grup B (kullanıcı kararı 2026-09-13): 50 → 100 puan, 0.2 → 4.0x (coin başına) */
/* P51 · Grup B — coin başına +4.0x: 50 coin tek raundda +200x ediyordu (1. turda kazanmayı ×5 kaldıran kart). */
const SEYTAN_SCORE = 20;     // P51 · Grup B: 30 → 20 (2. tur: bot 1. tur kaldıracı ×2.8)
const SEYTAN_MULT = 0.10;     // P51 · Grup B: 0.15 → 0.10
/* P31 · MYTHIC DENGE TURU (kullanıcı kararı 2026-09-13) */
const WORLD_PERM_MULT = 1.5;     // Grup A — The World tetiklenince kalıcı çarpan (P51: 3.0 → 1.5)
const WORLD_TARGET_UP = 0.10;    // Grup A — bedeli: run boyunca hedefler +%10
const KIYAMET_KEEP = 0.40;       // Grup D — hedefin kalan payı (%80 → %90 düşüş · P51: → %60 düşüş)
const EJDERHA_TILE_MULT = 2;     // Grup F — açılımdaki her taşın değeri ×5 · P51: ×5 → ×3 → ×2 (bot kaldıracı ×4.8)
/* P51 · Grup B — Boşluk run'ın EN BÜYÜK kalıcı çarpan musluğuydu: raund başına ~+10x
   (1500 run ölçümünde 1. turda kazanmayı ×5 kaldıran kartlardan). */
const VOID_SCORE = 40;           // Grup G — Boşluk: yutulan taş başına puan (15 → 150 · P51: 150 → 40)
const VOID_MULT = 0.15;          // Grup G — Boşluk: yutulan taş başına kalıcı çarpan (0.08 → 1.0 · P51: 1.0 → 0.15)
const GHOST_LIFE = 2;           // P52 · Grup E — Hayalet taşının ömrü (tur)
const PINKY_MAX = 2;             // Grup C — Pinky Warrior: bu değere kadar taşlar okey · P51: 1-3 → 1-2 (bot kaldıracı ×3.4)
/* P121 (kullanıcı 2026-10-30: "Mythic gibi hissettirmedi") — ADEM İLE HAVVA = İKİ ELMA.
   Mythic tek raund yaşar → karar raundun içinde: raund başında 2 Elma gelir (okey gibi
   her taşın yerine geçer). Tek Elmalı açılım ×APPLE_SOLO_MULT; iki Elma AYNI açılımda
   ×APPLE_PAIR_MULT ama "cennetten kovulma": raundun kalan turlarında desteden çekiş yok.
   Eski hâl (P51): tek elma ×1.5, açınca kalan turlarda 2 eksik çekiş + işlek +%20. */
const APPLE_COUNT = 2;           // raund başında gelen Elma sayısı (Adem + Havva)
const APPLE_SOLO_MULT = 2;       // tek Elmalı açılımın puan katı
const APPLE_PAIR_MULT = 6;       // iki Elma aynı açılımda

/* P35 · Grup M: S1 +100/2.5x → +150/2.5x · S2 +250/3.5x → +300/5.0x ·
   S3 +550/5.5x → +600/10.0x */
const GODZILLA_LEVELS = [   // P51 · Grup B: 150/2.5 · 300/5 · 600/10 → 120/2 · 240/3.5 · 450/6
  { flat: 120, mult: 2.0 }, { flat: 240, mult: 3.5 },
  { flat: 450, mult: 6.0 },
];

/* ---------- Stage sonu güçlendirmeleri (Grup H, 2026-07-08) ----------
   Boss yenilince zafer ekranından SONRA ayrı bir ekranda 4 seçenek
   sunulur, oyuncu 1'ini seçer (5 coin'e bir kez yenilenebilir).
   Eski otomatik 4'lü paket kaldırıldı — seçimler daha az ama daha GÜÇLÜ. */
/* ============================================================
   PLAYTEST 20 · GRUP I — STAGE SONU GÜÇLENDİRMELERİ 7 → 16.
   Kullanıcı raporu: seçenekler az ve bir kısmı Stage 6+'da hissedilmiyor.
   İki değişiklik yapıldı:
     1) MEVCUT DÖRT SEÇENEK BUFF'LANDI. Ölçek sorunu hep aynıydı: sabit
        büyüklükler hedef eğrisiyle birlikte büyümüyor. Kalıcı Çarpan
        0.5 → 0.8, Coin Kasası 25 → 40, Kırmızı İp %5 → %8, Zanaatkâr
        +2 → +3 raund.
     2) DOKUZ YENİ SEÇENEK eklendi ve havuz beş kategoriye yayıldı:
        kalıcı çarpan/puan · el-slot kapasitesi · ekonomi · risk azaltıcı ·
        nadir tek seferlik. Çark iki ödül verdiği için havuzun geniş olması
        doğrudan "her stage aynı şeyler çıkıyor" hissini kırar.
   `cat` alanı yalnız koleksiyon/GDD gruplaması içindir, mekaniği etkilemez.
   ============================================================ */
/* ============================================================
   GÜÇLENDİRME SAYILARI — TEK KAYNAK (2026-09-04)
   BUG: stage sonu ödül kartında rozet "+0.5x" derken açıklama
   "kalıcı +0.8x" diyordu; Coin Kasası'nda "+25" / "+40", Zanaatkâr'da
   "+2" / "+3", Kırmızı İp'te "%5" / "%8" aynı çelişkiyi taşıyordu.
   KÖK NEDEN: rozet değerleri ui.js içinde `UP_STATS` adlı ELLE YAZILMIŞ
   ikinci bir tabloda duruyordu. P20 · Grup I'de motordaki değerler
   buff'lanınca (0.5→0.8, 25→40, 2→3, %5→%8) açıklamalar güncellendi ama
   arayüzdeki kopya unutuldu — iki kaynak sessizce ayrıştı.
   ÇÖZÜM: sayılar burada bir kez tanımlanır; hem `_applyUpgrade` hem
   açıklama metni hem de rozet (`stats`) buradan okur. Arayüzde artık
   hiçbir güçlendirme sayısı yazılı DEĞİLDİR.
   ============================================================ */

/* YANKEE (Rare) — BİRİKİM SABİTLERİ
   PLAYTEST 26 · GRUP I: Çift açmak birikimi SİLMEZ, YARIYA indirir
   (kullanıcı kararı 2026-09-09).
   PLAYTEST 29 · GRUP K (kullanıcı kararı 2026-09-12): eşik 2 çiftten
   1 ÇİFTE indi, oran +0.5x → +1.0x, tavan +8.0x eklendi. "Çift açınca
   birikim" kolu ise DEĞİŞMEDİ — kullanıcı "aynı kalsın" dedi ve koddaki
   hâli P26'da bilerek yarıya indirmeye çevrilmişti. */
const YANKEE_STEP = 1.0;
const YANKEE_CAP = 3.0;   // P51 · Grup B: 8 → 5 · P100 (Balık Kavanozu): 5 → 3
const YANKEE_RESET_KEEP = 0;                     // Çift açınca kalan oran (P100: 0.5 → 0, birikim sıfırlanır)

/* ZİNCİR (Rare) — BİRİKİM SABİTLERİ · PLAYTEST 29 · GRUP C
   (kullanıcı kararı 2026-09-12). Eski kart `consecMelds`ten TÜRETİLİYORDU:
   zincir bir kez kırılınca değer anında sıfıra düşüyordu ve kart, seriyi
   tutamayan oyuncu için hiç var olmamış gibi oluyordu. Artık birikim
   jokerin ÜSTÜNDE (`j.zincirMult`) durur, Yankee ile aynı kalıp:
     · açılım yapılan ilk tur      → birikim 0'dan ZINCIR_START'a çıkar
     · sonraki her açılım turu     → +ZINCIR_STEP
     · açılımsız geçilen her tur   → -ZINCIR_DECAY (0'ın altına inmez)
   Yani zincir kırılmak yerine GERİ SARAR; tavan ZINCIR_CAP.
   İlk açılımın KENDİSİ bonus almaz (birikim tur SONUNDA işlenir), bu
   yüzden açıklamadaki kademe "2. turda +2.0x" diye okunur. */
const ZINCIR_START = 2.0;
const ZINCIR_STEP = 1.0;
const ZINCIR_DECAY = 1.0;
const ZINCIR_CAP = 5.0;   // P51 · Grup B: 8 → 5

/* VAMPİR (Rare) — PLAYTEST 29 · GRUP D (kullanıcı kararı 2026-09-12).
   Bonus 2 → 4 KAT ve ÖDEME YERİ DEĞİŞTİ: birikim artık raund sonu genel
   toplamına sessizce eklenmez, RAUNDUN SON TURUNDAKİ AÇILIMIN puanına
   girer. Yani vampir kanı ancak son turda da açılım yaparsan boşalır —
   kartın tek kararı ("son tura açacak taş sakla") tam burada doğar.
   `flat` ekseninde durur: çarpanla büyümez ama Damga onu da ikiye katlar,
   çünkü Damga açılımın TAM puanını katlar. */
const VAMPIR_MULT = 4;

/* PARATONER (Rare) — PLAYTEST 29 · GRUP F (kullanıcı kararı 2026-09-12).
   "Kum Saati" TÜMDEN KALDIRILDI; yerine gelen kart yepyeni, anahtarı da
   yeni (`paratoner`) — eski `kumSaati` kaydı restore()'da düşer, İki
   Yüzlü / İşlemeci emsali.
   Eski kart bir gelir musluğuydu: kristal kendi kendine sayılıyor, oyuncu
   hiçbir şey seçmiyordu. Yeni kart oyunun TEK TARAFLI VERGİSİNİ (işlek)
   oyuncunun yönettiği bir bahse çeviriyor: her tur ELİNDEKİ bir taşı yem
   olarak işaretlersin; o tur işlek tutarsa ceza uygulanmaz, yemin
   değerinin 10 katı PUAN yazılır — ama yem taşı yanar.
   Yemin ELDE olması (atılanlar arasında değil) bilinçlidir: atılan taşlar
   arasından seçilseydi en yükseği seçmek her zaman doğru olur, karar diye
   bir şey kalmazdı. Elde duran taş ise bir sonraki turun grubuna
   aday olduğu için "13'ü yeme koyayım mı" gerçek bir bedel taşır.
   AYNA KIRIĞI (Mythic) ile çakışmaz: o raund boyunca işleği tersine
   çevirir ve ATILAN taşın 20 katını verir; ikisi birdeyse Mythic öne
   geçer ve yem yanmaz (bkz. işlek bloğu). */
const PARATONER_MULT = 10;

/* KATALİZÖR (Rare) — PLAYTEST 29 · GRUP I (kullanıcı kararı 2026-09-12).
   Üç değişiklik: oran 0.08 → 0.2, raund sonu SIFIRLAMA KALKTI, tavan +10x.
   Birikim bu yüzden STATE'ten JOKERİN ÜSTÜNE taşındı (`j.katalizorMult`):
   artık raundu aşıyor, dolayısıyla state'te kalsaydı joker öldükten sonra
   da yaşardı. Yankee/Zincir ile aynı kalıp — birikim kartla birlikte gider.
   ⚠ Eski kayıtlardaki `s.katalizorMult` okunmaz; kayıttan dönen oyunda
   birikim 0'dan başlar (alan kayıt uyumu için yerinde bırakıldı). */
/* P100 (Cadı Kazanı, kullanıcı: 'yavaşlat, dengeyi düzgün kur') — bot ölçümünde
   2. turda +5x tavana ulaşıyordu (ort. stage 5.2, Legendary düzeyi). Adım ve tavan
   tools/expert_audit ölçümüyle Rare bandına çekildi. */
const KATALIZOR_STEP = 0.02;   // P29: 0.2 · P100: 0.02 (ölçüm: ort. stage 5.2 → 4.1)
const KATALIZOR_CAP = 2;       // P51 · Grup B: 10 → 5 · P100: 5 → 2

/* P42 (kullanıcı kararı 2026-09-14): Kalıcı Çarpan 0.8 → 1.5x, Zanaatkâr
   +3 → +2 raund, Kırmızı İp %8 → %10, Çift Hançer 1.0 → 2.0x.
   GENİŞ KEMER ve TACİR KARTI SİLİNDİ: aynı işi değnekler yapıyor (Kese /
   `heybe` değnek slotu, Tacir Mektubu ana joker slotu). */
const UP_VAL = {
  carpan: 0.8,          // kalıcı çarpan (P51 · Grup B: 1.5 → 0.8)
  cekis: 1,             // tur başına ekstra taş
  zanaat: 2,            // jokerlere eklenen raund
  raf: 1,               // store'da ekstra joker rafı
  kasaNow: 20,          // anında coin (P51: 40 → 20)
  kasaPer: 2,           // raund sonu kalıcı coin
  tilsim: 0.10,         // işlek riski düşüşü
  altinDamar: 0.10,     // ham puan artışı (P51: 0.15 → 0.10)
  bileme: 1.2,          // çok gruplu turda çarpan (P51: 2.0 → 1.2)
  uzunSoluk: 1,         // raund başına ekstra tur
  kayipSandik: 8,       // sandıkla gelen coin (P51: 15 → 8)
};
const UP_PCT = (v) => Math.round(v * 100);

const UPGRADE_DEFS = {
  carpan:  { key: 'carpan',  icon: '✖️', name: 'Kalıcı Çarpan', cat: 'mult',
    stats: [`+${UP_VAL.carpan}x`],
    desc: `Tüm açılımlara kalıcı +${UP_VAL.carpan}x.` },
  cekis:   { key: 'cekis',   icon: '🎴', name: 'Bol Çekiş',   /* P38: eski ad Derin Nefes (değneğe geçti) */ cat: 'cap',
    stats: [`+${UP_VAL.cekis} 🎴/tur`],
    desc: `Her tur kalıcı +${UP_VAL.cekis} fazla taş çekersin.` },
  /* 'el' (Geniş Istaka) KALDIRILDI — Grup H (2026-07-09): başlangıç el
     büyüklüğü artışı (15→17→19→21) seçilebilir bir yükseltme DEĞİL,
     her stage geçişinde OTOMATİK ve koşulsuz işleyen ayrı bir sistemdir
     (handSizeFor). Oyuncu el büyümesi ile başka bonus arasında seçim
     yapmaya zorlanmaz. */
  zanaat:  { key: 'zanaat',  icon: '🔧', name: 'Zanaatkâr', cat: 'risk',
    stats: [`⏳ +${UP_VAL.zanaat} raund`],
    desc: `Tüm jokerlerinin kalan süresi +${UP_VAL.zanaat} raund uzar.` },
  raf:     { key: 'raf',     icon: '🏪', name: 'Vitrin', cat: 'econ',
    stats: [`🏪 +${UP_VAL.raf} raf`],
    desc: `Store’da kalıcı +${UP_VAL.raf} joker rafı açılır. Bu store dahil.` },
  kasa:    { key: 'kasa',    icon: '💰', name: 'Coin Kasası', cat: 'econ',
    stats: [`+${UP_VAL.kasaNow} 💰`, `+${UP_VAL.kasaPer}/raund`],
    desc: `Anında +${UP_VAL.kasaNow} coin. Sonra her raund sonunda +${UP_VAL.kasaPer} coin.` },
  tilsimU: { key: 'tilsimU', icon: '🧵', name: 'Kırmızı İp', cat: 'risk',
    stats: [`⚠ -%${UP_PCT(UP_VAL.tilsim)}`],
    desc: `İşlek riski kalıcı %${UP_PCT(UP_VAL.tilsim)} düşer.` },

  /* --- YENİ (P20 · GRUP I) — kalıcı çarpan / puan --- */
  altinDamar: { key: 'altinDamar', icon: '💎', name: 'Mihenk Taşı', cat: 'mult',
    stats: [`+%${UP_PCT(UP_VAL.altinDamar)} ham`],
    desc: `Her açılımın ham puanı kalıcı %${UP_PCT(UP_VAL.altinDamar)} artar.` },
  bileme: { key: 'bileme', icon: '🔩', name: 'Çift Hançer', cat: 'mult',
    stats: [`+${UP_VAL.bileme.toFixed(1)}x`],
    desc: `2 ya da daha fazla grup açtığın her turda +${UP_VAL.bileme.toFixed(1)}x.` },
  /* --- YENİ — el / slot kapasitesi --- */
  uzunSoluk: { key: 'uzunSoluk', icon: '⏱', name: 'Cep Saati', cat: 'cap',
    stats: [`⏱ +${UP_VAL.uzunSoluk} tur`],
    desc: `Her raunda kalıcı +${UP_VAL.uzunSoluk} tur.` },
  /* --- YENİ — ekonomi --- */
  sigorta: { key: 'sigorta', icon: '🛡', name: 'Sigorta', cat: 'econ',
    stats: ['🛡 %75 iade'],
    desc: 'Sattığın jokerler alış fiyatının %75’ine gider.' },
  /* --- YENİ — nadir güçlü tek seferlik --- */
  ikinciSans: { key: 'ikinciSans', icon: '❤️‍🩹', name: 'İkinci Şans', cat: 'rare',
    stats: ['❤️‍🩹 1 kez'],
    desc: 'Run boyunca bir kez: kaybettiğin raund baştan başlar.' },
  kayipSandik: { key: 'kayipSandik', icon: '🎁', name: 'Kayıp Sandık', cat: 'rare',
    stats: ['🎴 1 değnek', `+${UP_VAL.kayipSandik} 💰`],
    desc: `Anında güçlü bir değnek ve +${UP_VAL.kayipSandik} coin.` },
  ustaninMuhru: { key: 'ustaninMuhru', icon: '🔮', name: 'Ebedi Mühür', cat: 'rare',
    stats: ['🔮 yaşlanmaz'],
    desc: 'En nadir jokerinin süresi hiç azalmaz.' },
  /* PLAYTEST 9 · GRUP E — YENİDEN TASARLANDI (kullanıcı seçimi "Çift Basamak").
     Eski hâli `carpanStep +1` idi: tek grupta +0.3x demekti, yani aynı
     ekranda duran Kalıcı Çarpan'dan (+0.5x) HER KOŞULDA zayıftı → hiç rasyonel
     seçim olmuyordu. Yeni hâli aynı ekseni korur ama OYNAYIŞLA ÖLÇEKLENİR:
     grup sayısı tabloda iki katı sayılır (1→2.3x, 2→3.1x, 3→4.0x,
     4→4.6x). Tek grupta hâlâ mütevazı (+0.3x), çok gruplu
     turlarda +1.5x'e kadar çıkar. Bir kez alınabilir (kümülatif değil). */
  usta:    { key: 'usta',    icon: '🀄', name: 'Usta Eli', cat: 'mult',
    stats: ['🀄 ×2 basamak'],
    desc: `Bir turda açtığın grup sayısı çarpan tablosunda iki kat sayılır.` },
};

/* "ASIL DESTE" TAŞI MI?  (her yüzden en çok 2 kopya kuralı yalnız bunlara
   uygulanır.) Liste TEK YERDE tutulur; eskiden iki ayrı kopyası vardı ve
   ikisi de eksikti. 2026-08-26'da 30 run'lık bir oynanış taramasıyla
   tamamlandı — iki ayrı kaynak eksikti:

   1) JOKER KAYNAKLI YENİ TAŞLAR: `revived` (Dr. Frankenstein'ın mezarlıktan
      kaldırdığı taş) ve `stitched` (aynı jokerin birleştirdiği taş) desteye
      hiç ait değildir, ama işaretsiz sayıldıkları için "çoğalma" görünüyordu.

   2) DEĞERİ SONRADAN DEĞİŞEN TAŞLAR (`retuned`): Kara Kedi, Robin Hood,
      Adem ile Havva, Kağıt Jokeri, Pandora-Armağan, The Cheating ve Tüccar
      takası taşın SAYISINI değiştirir. Böyle bir taş artık dağıtıldığı
      kimliği temsil etmez; 2 kopya kuralı ona uygulanamaz (üç "Sarı 12"
      gerçek bir bozulma değil, Kara Kedi'nin işidir).

   Denetimin ASIL yakaladığı bozulmalar (çift referans + kayıp taş) bu
   işaretlerden bağımsızdır ve etkilenmez. */
function IS_BASE_TILE(t) {
  return !t.jokerTile && !t.fakeOkey && !t.copied && !t.modded && !t.vipBlank && !t.vipSketch
    && !t.revived && !t.alien && !t.special && !t.monster && !t.stitched
    && !t.retuned
    /* P54 · Madde 5: Pinky taşı okeyin yüzünü taşır ama asıl destenin
       okey kopyası değildir — 2'lik kopya sınırına girmez. */
    && !t.pinkyOkey;
}

/* PLAYTEST 18 · GRUP B — TAŞIN KÖKENİ ARTIK TAŞIN ÜSTÜNDE YAZAR.
   Denetim "3 tane Mavi 13 var" diyebiliyordu ama HANGİ mekaniğin yaptığını
   söyleyemiyordu; kullanıcı da ıstakada bunu göremediği için sıradan bir
   deste bozulması sanıyordu. Değeri/kimliği değişen ya da yoktan üretilen
   her taş bundan böyle `origin` (mekanik anahtarı) taşır:
     · retune(t, 'kagitJokeri')  → değeri değişti, artık asıl deste taşı değil
     · origin alanı UI'da rozetin tooltip'ine, denetimde de alarm satırına
       yazılır ("çoğalma: blue-13×3 [kagitJokeri×2 + asıl×1]").
   `retuned` bayrağını ELLE yazmak yasaktır — hep bu fonksiyondan geçilir,
   yoksa Sir.by'da olduğu gibi işaretsiz bir dönüşüm sızar. */
const TILE_ORIGIN_TR = {
  kirby: 'Sir.by', kirbyBoss: 'Sir.by (boss)', karaKedi: 'Kara Kedi',
  karaKediBoss: 'Kara Kedi (boss)',
  yasakElma: 'Adem ile Havva (Elma)', kagit: 'Kağıt', pinky: 'Pinky Warrior',
  pandoraArmagan: 'Pandora — Armağan', cheating: 'The Cheating', ucKagit: 'Üç Kağıtçı (okey)',
  tuccar: 'Tüccar takası', upgrade: 'Takas (13 yükseltmesi)',
  cekic: 'Değer Çekici', tac: 'Taç', boya: 'Boya Kabı', kopyaci: 'Kopyacı',
  okeyMuhru: 'Okey Mührü', uzayli: 'Alien', frank: 'Dr. Frankenstein',
  vernik: 'Vernik', okeyBoss: 'Uzaylı (boss)',
  yanki: 'Hayalet', hidra: 'Hidra',
};
function retune(t, origin) {
  if (!t) return t;
  t.retuned = true;
  t.origin = origin;
  return t;
}
function tagOrigin(t, origin) {
  if (t) t.origin = origin;
  return t;
}

/* Kalıcı deste dönüşümlerinde remove+add satırlarını birbirine bağlayan
   sayaç (bkz. _startRound içindeki tileMods uygulaması). */
function nextModPair(state) {
  const s = state || {};
  s.modPairSeq = (s.modPairSeq || 0) + 1;
  return s.modPairSeq;
}

let _tileId = 0;
let _jokerId = 0;

/* PLAYTEST 16 · GRUP E/F — TAŞ KİMLİĞİ TEK NOKTADAN ÜRETİLİR.
   Her taşın benzersiz bir id'si OLMAK ZORUNDA: motorun her yeri taşı
   `hand.find(t => t.id === ...)` ile bulur, iki taş aynı id'yi taşırsa
   biri erişilemez olur (kaybolmuş görünür) ve diğeri iki kez seçilebilir
   (çoğalmış görünür). Sayaç geri yüklemede eksik kalırsa (eski kayıt,
   taranmayan bölge) çakışma doğardı; bu yüzden üretimde CANLI DURUM da
   denetlenir ve sayaç gerekirse ileri sarılır. */
function nextTileId(state) {
  _tileId++;
  if (state && typeof Game !== 'undefined' && Game.tileRefs) {
    let max = 0;
    try {
      /* PLAYTEST 25 · GRUP A — tarama artık `tileRefs()` üzerinden: boss
         kesesi ve Kuzey Yıldızı seçenekleri de dahil (eskiden görünmez
         oldukları için sayaç onların ALTINDA kalıp id çakıştırıyordu). */
      for (const arr of Game.tileRefs())
        for (const t of arr) if (typeof t.id === 'number' && t.id > max) max = t.id;
    } catch (e) { /* durum henüz kurulmadı */ }
    if (max >= _tileId) _tileId = max + 1;
  }
  return _tileId;
}

function createDeck(state) {
  /* 106 taş tek seferde üretilir; her taş için canlı durumu taramak
     gereksiz (O(n²)) — sayaç bir kez ileri sarılır, gerisi ardışıktır. */
  if (state) nextTileId(state);
  const deck = [];
  for (const color of COLORS)
    for (let n = 1; n <= 13; n++)
      for (let copy = 0; copy < 2; copy++)
        deck.push({ id: ++_tileId, color, number: n });
  // Sahte okey (klasik 101): okey hangi taşsa (örn. Kırmızı 5), sahte okeyler
  // yalnızca NORMAL bir Kırmızı 5 gibi oynanır — joker DEĞİLDİR. Gerçek
  // Kırmızı 5'ler ise okeydir (her taşın yerine geçer). Kimlikleri raund
  // başında o stage'in okeyine göre atanır (_startRound).
  for (let copy = 0; copy < 2; copy++)
    deck.push({ id: ++_tileId, color: 'red', number: 1, fakeOkey: true });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(seededRandom() * (i + 1));   // P114 — seed'li karıştırma
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const colorIdx = (c) => COLORS.indexOf(c);

/* ===== P114 · SEED (kullanıcı onayı: "Balatro ve Gambonanza'daki gibi") =====
   Her run'ın 8 karakterlik bir seed'i var (karışmayan harf/rakam: 0/O, 1/I yok). Motorun TÜM
   rastgeleliği (Game.rng, işlek zarı, deste karıştırma) seed'den beslenen mulberry32 üretecinden
   gelir; üretecin durumu kayda yazılır, kayıttan dönünce akış aynen sürer. Aynı seed + aynı
   hamleler = aynı run. Oyuncunun girdiği seed'le açılan run `seeded` işaretlidir (istatistik /
   keşif / kilit açmaya sayılmaz — ui.js). */
const SEED_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SEED_LEN = 8;
let _rngS = (Math.random() * 4294967296) >>> 0;
function seedHash(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
function seededRandom() {
  _rngS = (_rngS + 0x6D2B79F5) >>> 0;
  let t = _rngS;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function newSeedStr() {
  let s = '';
  for (let i = 0; i < SEED_LEN; i++) s += SEED_ABC[Math.floor(Math.random() * SEED_ABC.length)];
  return s;
}
/* oyuncunun yazdığı seed: büyük harf, yalnız izinli karakterler; boşsa null */
function normSeed(str) {
  const s = String(str || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/I/g, '1');
  return s.length ? s.slice(0, 16) : null;
}

/* ---------- Kombinasyon kuralları (GDD 3.2–3.4, 2.9) ---------- */

/* PLAYTEST 9 · GRUP O — MEDUSA'NIN TAŞLAŞTIRDIĞI TAŞLAR RENK OLARAK WILD.
   GDD 11: Medusa bir taşı "taşa çevirir" — taşın SAYISI kalır ama artık
   bir rengi yoktur (gri taş). Kodda `stoned` yalnız işlek muafiyeti +
   çarpan olarak işleniyordu, grup kuralları taşın ESKİ rengini
   okumaya devam ediyordu — yani taşlaşan taş hâlâ renk kısıtlıydı (bug).
   Artık üç kuralın da renk denetiminde taşlaşmış taşlar ATLANIR; sayı
   denetimi (per'de aynı sayı, sıralıda ardışıklık, çiftte eşitlik) aynen
   uygulanır. Terzi/Tercüman muafiyetinden farkı: bu muafiyet TAŞA ait,
   jokere değil, o yüzden freeColors parametresinden bağımsızdır. */
/* RENK YERİNİ SERBESTÇE DOLDURAN TAŞLAR.
   İki kaynağı var ve ikisi de aynı kapıdan geçer:
     · taşlaşmış taş (Grup O) — renksizleşir;
     · SU TAŞI (kullanıcı kararı 2026-09-06) — "su şeklini alır": girdiği
       grupta rengi umursanmaz, SAYISI aynen geçerlidir.
   Kural yalnız RENK DENETİMİNİ kaldırır; taş hâlâ gerçek bir renge sahiptir
   ve renk sayan jokerler (Renk Ustası, Renkli Dünya, Tek Renk Ruhu) onu
   kendi renginde görür — taşlaşmış taşta da bugün böyledir. */
/* PLAYTEST 29 · GRUP L — BUKALEMUN ÜÇÜNCÜ KAYNAK OLDU (kullanıcı kararı
   2026-09-12). Eski hâli ("seçtiği renkteki taşlar Per'de renk kuralına
   takılmaz") Tercüman'ın ("Per açılımında renk kuralı geçersiz") dar bir
   kopyasıydı; iki Rare aynı satırı paylaşıyordu.
   Yeni hâli renk muafiyetini PER'DEN ÇIKARIP HER KOMBİNASYONA yayar:
   seçilen renkteki taş artık renksiz sayılır, yani farklı renkten bir
   Sıralı'nın arasına girebilir ya da farklı renkten aynı sayıyla Çift
   kurabilir. Tercüman'la kalan tek ortak nokta Per'dir ve orada bile
   kapsam farklıdır (Tercüman tüm renkleri serbest bırakır, Bukalemun
   yalnız kendi rengini).
   Uygulama tek kapıdan geçer: taş `isColorWild` sayılır. Böylece Per,
   Çift, Sıralı ve öneri/çözümleme yolları AYNI kuralı okur — üç ayrı
   yerde üç ayrı muafiyet yazmaya gerek kalmaz. */
function bukalemunColor() {
  const s = (typeof Game !== 'undefined' && Game.state) || null;
  if (!s || s.jokersDisabled || !Array.isArray(s.jokers)) return null;
  /* denetim JA-10 — slotRecs: Füzyon alt kaydı + Vasiyet mirası + Lady Luck /
     Orion atlaması tek kapıdan (eskiden yalnız s.jokers + fused taranıyordu) */
  const recs = typeof Game.slotRecs === 'function' ? Game.slotRecs() : s.jokers;
  for (const j of recs) if (j.key === 'terzi' && j.color) return j.color;
  return null;
}
const isColorWild = (t) => {
  if (!t) return false;
  if (t.stoned || t.special === 'yankiTasi') return true;
  return !!t.color && t.color === bukalemunColor();
};

function isCift(tiles) {
  if (tiles.length !== 2) return false;
  if (tiles[0].number !== tiles[1].number) return false;
  // Grup O: taraflardan biri taşlaşmışsa renk eşleşmesi aranmaz
  if (isColorWild(tiles[0]) || isColorWild(tiles[1])) return true;
  return tiles[0].color === tiles[1].color;
}

/* freeColors: true → renk kuralı tamamen kalkar (Tercüman);
   renk adı (string) → yalnız o renkteki taşlar kuraldan muaf (Terzi) */
function perColorsOk(tiles, freeColors) {
  if (freeColors === true) return true;
  // Grup O: taşlaşmış taşlar renk yerini serbestçe doldurur → denetim dışı
  const base = tiles.filter(t => !isColorWild(t));
  const rest = typeof freeColors === 'string' ? base.filter(t => t.color !== freeColors) : base;
  return new Set(rest.map(t => t.color)).size === rest.length;
}

function isPer(tiles, freeColors) {
  if (tiles.length < 3 || tiles.length > 4) return false;
  const n = tiles[0].number;
  if (!tiles.every(t => t.number === n)) return false;
  return perColorsOk(tiles, freeColors);
}

/* Madde 23 (tasarım kararı, 2026-07): Sıralı için GDD'deki 5 taş üst
   sınırı kaldırıldı — wrap-around olmadan (13'ten 1'e dönmeden) elde
   olan kadar uzun ardışık dizi açılabilir (doğal maks 13). */
function isSirali(tiles) {
  if (tiles.length < 3 || tiles.length > 13) return false;
  // Grup O: taşlaşmış taşlar dizinin rengine uyum sağlar (renksizdirler)
  const colored = tiles.filter(t => !isColorWild(t));
  if (colored.length) {
    const c = colored[0].color;
    if (!colored.every(t => t.color === c)) return false;
  }
  const nums = tiles.map(t => t.number).sort((a, b) => a - b);
  for (let i = 1; i < nums.length; i++)
    if (nums[i] !== nums[i - 1] + 1) return false;
  return true;
}

function detectCombo(tiles) {
  if (isCift(tiles)) return 'cift';
  if (isPer(tiles)) return 'per';
  if (isSirali(tiles)) return 'sirali';
  return null;
}

/* GRUP A (Playtest 7) — SIRALI'DA OKEY'İN DEĞERİNİ KONUM BELİRLER
   Sorun: 11-12'nin yanına okey konduğunda resolveCombo geçerli pencerelerin
   EN KÜÇÜĞÜNÜ seçiyordu → okey hep "10" oluyordu, oyuncu sağa koyup "13"
   istese bile. Artık taşlar fiziksel konumlarına (ıstaka slot'u) göre dizilir
   ve her GERÇEK taş için  start = sayı − indeks  hesaplanır. Tüm gerçek
   taşlar aynı start'ta anlaşıyorsa dizinin başlangıcı odur; okey de bulunduğu
   hücrenin gerektirdiği boşluğa oturur:
     [11][12][okey] → start 11 → okey 13
     [okey][11][12] → start 10 → okey 10
   Anlaşmazlık varsa (ıstaka dağınık, konum bilgisi yok) null döner ve eski
   davranışa — en küçük geçerli pencere — düşülür. */
function siraliStartByPosition(tiles, isOkeyFn, posOf) {
  if (typeof posOf !== 'function') return null;
  const seen = new Set();
  for (const t of tiles) {
    const p = posOf(t);
    if (typeof p !== 'number' || !isFinite(p) || seen.has(p)) return null;
    seen.add(p);
  }
  const ordered = [...tiles].sort((a, b) => posOf(a) - posOf(b));
  let start = null;
  for (let i = 0; i < ordered.length; i++) {
    const t = ordered[i];
    if (isOkeyFn(t)) continue;
    const st = t.number - i;
    if (start == null) start = st;
    else if (start !== st) return null; // konum dizilişi ardışık değil
  }
  return start;
}

/* Okey (wild) destekli çözümleme — {type, values: Map(id→değer), usedOkey} | null
   Önce taşlar oldukları gibi denenir (okey kendisi olarak da oynanabilir, GDD 2.9).
   opts: { posOf(tile)→sayı  · konum bilgisi (Grup A)
           forceStart        · sıralı dizinin başlangıcını zorla (UI seçimi) } */
function resolveCombo(tiles, isOkeyFn, freePerColors, opts) {
  const asIs = isCift(tiles) ? 'cift' : isPer(tiles, freePerColors) ? 'per' : isSirali(tiles) ? 'sirali' : null;
  if (asIs) {
    const values = new Map(tiles.map(t => [t.id, t.number]));
    return { type: asIs, values, usedOkey: false };
  }
  const okeys = tiles.filter(isOkeyFn);
  const others = tiles.filter(t => !isOkeyFn(t));
  const k = okeys.length;
  if (k === 0) return null;

  /* P36 · Grup B — YALNIZ OKEYDEN OLUŞAN AÇILIM. Kağıt her raund 2, Okey
     Mührü kalıcı okey ekler; elde 3+ okey birikebiliyor ve [okey][okey][okey]
     "kurallara uymuyor" diye reddediliyordu (her dal en az bir gerçek taş
     arıyordu). Okey her taşın yerine geçebildiği için en değerli yorum
     seçilir: 3-4 okey → 13'lük Per, 5+ okey → 13'te biten Sıralı. */
  if (others.length === 0 && k >= 3 && k <= 13) {
    if (k <= 4)
      return { type: 'per', values: new Map(tiles.map(t => [t.id, 13])), usedOkey: true };
    const start = 13 - k + 1;
    const ordered = typeof opts?.posOf === 'function'
      ? [...tiles].sort((a, b) => opts.posOf(a) - opts.posOf(b)) : tiles;
    return { type: 'sirali', values: new Map(ordered.map((t, i) => [t.id, start + i])),
      usedOkey: true, altStarts: [start], start };
  }

  // Çift: 1 okey + 1 taş → okey o taşı aynalar
  if (tiles.length === 2 && k >= 1 && others.length >= 1) {
    const v = others[0].number;
    return { type: 'cift', values: new Map(tiles.map(t => [t.id, v])), usedOkey: true };
  }
  // Per: kalanlar aynı sayı (+renk kuralı), okeyler eksik renkleri doldurur
  if (tiles.length >= 3 && tiles.length <= 4 && others.length >= 1) {
    const n = others[0].number;
    const sameNum = others.every(t => t.number === n);
    const colorOk = perColorsOk(others, freePerColors);
    if (sameNum && colorOk)
      return { type: 'per', values: new Map(tiles.map(t => [t.id, n])), usedOkey: true };
  }
  // Sıralı: kalanlar aynı renk; okeyler ardışık penceredeki boşlukları doldurur
  if (tiles.length >= 3 && tiles.length <= 13 && others.length >= 1) {
    // Grup O: renk denetimi taşlaşmış taşları atlar
    const coloredOthers = others.filter(t => !isColorWild(t));
    const c = (coloredOthers[0] || others[0]).color;
    if (coloredOthers.every(t => t.color === c)) {
      const nums = others.map(t => t.number);
      if (new Set(nums).size === nums.length) {
        const L = tiles.length, mn = Math.min(...nums), mx = Math.max(...nums);
        const starts = [];
        for (let start = Math.max(1, mx - L + 1); start <= Math.min(mn, 13 - L + 1); start++) {
          const win = [];
          for (let i = 0; i < L; i++) win.push(start + i);
          if (nums.every(n => win.includes(n))) starts.push(start);
        }
        if (starts.length) {
          /* Grup A: hangi pencerenin seçileceğini oyuncunun yerleşimi belirler.
             Öncelik: açık istek (forceStart) → fiziksel konum → en küçük. */
          const posStart = siraliStartByPosition(tiles, isOkeyFn, opts?.posOf);
          const start =
            (opts?.forceStart != null && starts.includes(opts.forceStart)) ? opts.forceStart
            : (posStart != null && starts.includes(posStart)) ? posStart
            : starts[0];
          const win = [];
          for (let i = 0; i < L; i++) win.push(start + i);
          const missing = win.filter(n => !nums.includes(n));
          const values = new Map();
          /* Birden fazla okey varsa eksik değerler de KONUM sırasına göre
             dağıtılır ([okey][11][12][okey] → 10 ve 13, karışmaz). */
          const order = posStart != null
            ? [...tiles].sort((a, b) => opts.posOf(a) - opts.posOf(b))
            : tiles;
          let mi = 0;
          for (const t of order) values.set(t.id, isOkeyFn(t) ? missing[mi++] : t.number);
          return { type: 'sirali', values, usedOkey: true, altStarts: starts, start };
        }
      }
    }
  }
  return null;
}

/* Kombinasyon içi GÖRSEL sıralama (Grup E, Playtest 6)
   Sorun: grubun taşları oyuncunun SEÇİM SIRASINDA duruyordu; okey
   (ya da herhangi bir wild) rastgele bir yerde görünüyor, "hangi taşın
   yerine geçti" anlaşılmıyordu (örn. 5-6-7'de 6 yerine okey kullanıldığında
   okey en sonda duruyordu).
   Çözüm: taşlar, resolveCombo'nun ATADIĞI DEĞERE göre dizilir — okey de
   yerine geçtiği taşın olması gereken sırada durur.
     · sirali → atanan sayıya göre artan
     · per    → renk sırasına göre; okey doldurduğu eksik rengin yerinde
     · cift   → gerçek taş önce, aynalayan okey sonra
   values Map'i bozulmaz, yalnız dizi sırası değişir. */
function orderComboTiles(type, tiles, values, isOkeyFn) {
  const val = (t) => values?.get(t.id) ?? t.number;
  if (type === 'sirali')
    return [...tiles].sort((a, b) => val(a) - val(b));
  if (type === 'cift')
    return [...tiles].sort((a, b) => (isOkeyFn(a) ? 1 : 0) - (isOkeyFn(b) ? 1 : 0));
  if (type === 'per') {
    // Gerçek taşlar renk sırasına girer; okeyler kullanılmayan renklerin
    // yerine oturtulur ki Per de renk sırasında okunsun.
    const reals = tiles.filter(t => !isOkeyFn(t));
    const okeys = tiles.filter(isOkeyFn);
    const used = new Set(reals.map(t => t.color));
    const free = COLORS.filter(c => !used.has(c));
    const slots = reals.map(t => ({ t, ci: colorIdx(t.color) }));
    okeys.forEach((t, i) => {
      // eksik renk kalmadıysa (Terzi/Tercüman muafiyeti) sona ekle
      const c = free[i];
      slots.push({ t, ci: c != null ? colorIdx(c) : COLORS.length + i });
    });
    return slots.sort((a, b) => a.ci - b.ci).map(x => x.t);
  }
  return tiles;
}

/* ---------- Akıllı sıralama (GDD 2.4) ---------- */

function groupBy(arr, keyFn) {
  const m = new Map();
  for (const x of arr) {
    const k = keyFn(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
}

function sortPer(hand) {
  const byNum = groupBy(hand, t => t.number);
  const front = [], rest = [];
  for (const num of [...byNum.keys()].sort((a, b) => a - b)) {
    let tiles = [...byNum.get(num)];
    while (true) {
      const seen = new Set(), pick = [];
      for (const t of tiles) if (!seen.has(t.color)) { seen.add(t.color); pick.push(t); }
      if (pick.length < 3) break;
      pick.sort((a, b) => colorIdx(a.color) - colorIdx(b.color));
      front.push(...pick);
      tiles = tiles.filter(t => !pick.includes(t));
    }
    rest.push(...tiles);
  }
  rest.sort((a, b) => a.number - b.number || colorIdx(a.color) - colorIdx(b.color));
  return [...front, ...rest];
}

function sortCift(hand) {
  const byKey = groupBy(hand, t => t.color + ':' + t.number);
  const entries = [...byKey.values()]
    .sort((a, b) => a[0].number - b[0].number || colorIdx(a[0].color) - colorIdx(b[0].color));
  const front = [], rest = [];
  for (const tiles of entries) {
    const arr = [...tiles];
    while (arr.length >= 2) front.push(arr.pop(), arr.pop());
    rest.push(...arr);
  }
  rest.sort((a, b) => a.number - b.number || colorIdx(a.color) - colorIdx(b.color));
  return [...front, ...rest];
}

function sortSirali(hand) {
  const front = [], rest = [];
  for (const color of COLORS) {
    const byNum = groupBy(hand.filter(t => t.color === color), t => t.number);
    const nums = [...byNum.keys()].sort((a, b) => a - b);
    let run = [];
    const flush = () => {
      if (run.length >= 3)
        for (const n of run) front.push(byNum.get(n).shift());
      run = [];
    };
    for (const n of nums) {
      if (run.length && n !== run[run.length - 1] + 1) flush();
      run.push(n);
    }
    flush();
    for (const arr of byNum.values()) rest.push(...arr);
  }
  rest.sort((a, b) => colorIdx(a.color) - colorIdx(b.color) || a.number - b.number);
  return [...front, ...rest];
}

/* ---------- Puanlama (GDD 4.1–4.3) ---------- */

const round2 = (x) => Math.round(x * 100) / 100;

let _carpanBoost = 1;
function getCarpan(mode, comboCount, permMult) {
  const idx = Math.min(Math.max(comboCount, 1), 7) - 1;
  /* PLAYTEST 17 — SAVUNMA: bilinmeyen/boş mod tüm ekranı çökertmesin.
     `turnMode` normal akışta stageCombo'da mutlaka yazılır; ama bir
     kayıttan dönüşte ya da bir yan yoldan boş kalırsa `CARPAN_TABLE[mode]`
     undefined olur ve `previewScore` → `render()` zinciri TypeError ile
     kırılırdı: oyun ekranı tamamen çizilmez hâle geliyordu. Bilinmeyen mod
     artık "per" tablosuna düşer (çift dışı varsayılan), oyun akmaya devam
     eder. */
  const table = CARPAN_TABLE[mode] || CARPAN_TABLE.per;
  return round2(table[idx] * _carpanBoost + (permMult || 0));   // _carpanBoost: Game Master'ın Açık Mimari Projesi (normalde 1)
}

function ceilMul(raw, carpan) {
  return Math.ceil(Math.round(raw * carpan * 1000) / 1000);
}

function computeScore(tiles, carpan) {
  const raw = tiles.reduce((s, t) => s + t.number, 0);
  return { raw, final: ceilMul(raw, carpan) };
}

/* ---------- Oyun durumu ---------- */

/* P142 — kayıt sürümü. Durumun biçimi kayıtla uyumsuz biçimde değişince artırılır; eski sürümlü kayıt
   açılmaz (Game.restore reddeder, arayüz yeni run başlatır). */
const SAVE_VERSION = 2;

const Game = {
  state: null,
  rng: seededRandom,        // genel rastgelelik — P114: run seed'inden (test için değiştirilebilir)
  rngIslek: seededRandom,   // işlek zarı — P114: run seed'inden (test için değiştirilebilir)
  tutorialMode: false,     // öğretici: hedefler ×0.5, UI akışı TUT yönetir
  trainerMode: false,      // Grup H (2026-08): sandbox test modu — kayıt yok

  /* MADDE D4: `mode` verilmezse temel run. Bilinmeyen bir anahtar gelirse
     sessizce temel run'a düşülür — eski kayıtlar ve eski çağrılar için. */
  newRun(mode, opts = {}) {
    this.trainerMode = false;
    /* P114 — seed: oyuncu girdiyse o, yoksa yeni; üretici run kurulmadan ÖNCE tohumlanır */
    const userSeed = normSeed(opts.seed);
    const runSeed = userSeed || newSeedStr();
    _rngS = seedHash(runSeed);
    const rm = RUN_MODES[mode] ? mode : 'base';
    /* MADDE D — modun AÇILIŞ GÜCÜ. İki alan da run'ın BAŞLANGIÇ
       değerini kurar; yükseltmeler (Geniş Istaka, Altın Oran…) bunların
       ÜSTÜNE eklenir, yani mod bonusu bir tavan değil bir tabandır. */
    const rmDef = RUN_MODES[rm];
    this.state = {
      runMode: rm,          // MADDE D4 — run modu anahtarı
      stage: 1,
      roundInStage: 1,
      permMult: rmDef.startPermMult || 0,
      permDraw: 0,          // GDD 5.3 yükseltmesi — kalıcı +1 taş çekme hakkı (madde 24)
      permTurns: 0,         // Cep Saati yükseltmesi: raund başına kalıcı +1 tur
      /* GRUP I (P20) — yeni stage sonu güçlendirmelerinin kalıcı alanları */
      permRawBonus: 0,      // Mihenk Taşı: ham puana kalıcı yüzde
      permComboBonus: 0,    // Çift Hançer: 2+ gruplu turlarda çarpan
      sellFull: false,      // Sigorta: satış = alış fiyatı
      secondChance: 0,      // İkinci Şans: kalan kullanım (0 veya 1)
      /* GRUP E (P22) — İkinci Şans RUN BOYUNCA BİR KEZ TEKLİF EDİLİR.
         Eskiden tek bekçi `secondChance >= 1` idi; hak KULLANILINCA o
         sayaç 0'a düştüğü için güçlendirme çarka geri giriyor ve aynı run
         içinde ikinci, üçüncü kez kazanılabiliyordu. Bu bayrak bir kez
         `true` olur ve bir daha sıfırlanmaz. */
      secondChanceTaken: false,
      permHandBonus: rmDef.handBonus || 0,  // Grup H (Geniş Istaka) + MADDE D (mod tabanı)
      permCoin: 0,          // Grup H — Coin Kasası (+2 coin/raund)
      permIslekReduce: 0,   // Grup H — Kırmızı İp (işlek -%5)
      stealFlash: [],       // Grup G (P19) — UI'ın büyük bildirimini çizeceği hile olayı KUYRUĞU
                            //   (kuyruk, çünkü tek bir discard() hem boss'un tur sonu
                            //    çözümünü hem jokerin yeni tur atışını içerebilir)
      sisyphusRock: 0,      // P100 — Sisyphus kayasının yüksekliği (çarpan), RAUNDLAR ARASI taşınır
      sisyphusTurnKey: null, // P48 — aynı tur iki kez sayılmasın (tur sonu + raund kazanma)
      altinOranCount: 0,    // Grup B (P18) — Altın Oran kaç kez kullanıldı (tavan ALTIN_ORAN_MAX)
      carpanScale: 0,       // Grup E — Usta Eli (grup sayısı 2 kat sayılır)
      consumSlotBonus: 0,   // Grup D (P8) — Heybe: tüketilebilir envanteri büyütür
      permTargetCut: 0,     // Grup D (P8) — Derin Nefes (altinCanak): hedef puanlar kalıcı düşer
      /* FERMAN (P28 · Grup F) — `fermanUsed` RUN boyunca sayar (tavan
         FERMAN_MAX), `fermanPending` yazılmış ama henüz işlememiş fermanı
         taşır, `bossVoided` ise YALNIZ o raundluktur (raund başında
         sıfırlanır, boss kurulumu atlanınca kurulur). */
      fermanUsed: 0,
      fermanPending: false,
      bossVoided: false,
      extraShopSlots: 0,    // Grup H — Vitrin (+1 joker rafı, tavan 4)
      extraRowSlots: 0,     // Vitrin — değnek/paket rafı büyümesi (tavan 5)
      slotBonus: 0,         // Grup L — Tacir Mektubu (+1 ana joker slotu)
      upgradeOffer: null,   // Grup H — boss sonrası seçim ekranı
      /* MADDE E4-a (kullanıcı kararı 2026-09-09): başlangıç coini 0 → 10.
         Run eskiden sıfır coinle başlıyordu; ilk store'a ancak R1'i
         kazanarak (~13 coin) girilebiliyordu. 10 coin ilk store'da 2
         Common ya da 1 Rare demek. Ölçüm Stage 1-2'de ekonomik sıkışma
         OLMADIĞINI gösteriyor (karşılama oranı 1.72/1.40), yani bu bir
         denge düzeltmesi değil AÇILIŞ YASTIĞIDIR. */
      coins: START_COINS,
      catchUpStage: 0,      // MADDE E2 — catch-up rafının tetiklendiği stage
      catchUpAt: -1,        // MADDE E2 — tetiklendiği store (stage*10+raund)
      jokers: [],
      backup: [],           // GDD 7.4 — Backup Slot (maks 2, dondurulmuş)
      consumables: [],      // GDD 6.5b — envanter (maks 3, run boyunca taşınır)
      finalJokersGiven: [], // P71 — kalıcı final jokerleri (UI'dan gelen anahtarlar)
      /* P123 — kilidi açılmış final jokerleri: store rafına rastgele girer (UI: opts.finalPool) */
      finalPool: [...new Set(opts.finalPool || [])].filter(k => JOKER_DEFS[k] && JOKER_DEFS[k].rarity === 'final'),
      storeTilePick: null,  // P29 · Grup O — store'da sunulan 10 taş
      tileMods: [],         // Grup K — tüketilebilirlerin kalıcı deste değişiklikleri
      specialTiles: [],     // GDD 6.5c — desteye kalıcı eklenen özel normal taşlar
      magnets: [],          // Grup H (P28) — Mıknatıs: her raund ele çekilen taşlar
      deckJokers: [],       // GDD 10 — deste jokerleri (eline gelince aktifleşir)
      teraziUsed: false,    // Grup C — Terazi: bu turda feda hakkı kullanıldı mı
      /* GRUP A (P20) — hafif taş fedası RAUND boyu birikir, ağır taş fedası
         SONRAKİ TURUN işlek riskini artırır. */
      teraziRoundMult: 0,   // hafif fedalardan biriken çarpan (raund boyu)
      teraziTurnGain: null, // P29 · Grup J — bu turda kazanılan feda bonusu
      umutRunUsed: false,   // P30 · Grup H — Pandora·Umut kurtarması RUN boyunca 1 kez
      graveTiles: [],       // Frankenstein — bu raund atılan taşlar (mezarlık)
      promDebt: 0,          // Ateş Tüccarı (eski Prometheus alanı) — sonraki raundun işlek borcu
      store: null,
      pendingLocks: null,   // kilitli store ürünleri sonraki store'a taşınır
      lastExpired: [],
      nextTargetMult: 1,
      permTargetUp: 0,      // P31 · Grup A — The World bedeli: hedefler run boyunca kalıcı artar
      worldUsed: false,
      gossipTable: [],      // Grup F — Dedikodu Masası: 3 açık taş
      gossipSwapUsed: false,
      fuzyonPending: null,  // Grup F/23 — alınmış ama henüz kullanılmamış Füzyon
      runFinished: false,   // Grup M — son boss geçildi, store açılmayacak
      roundsWon: 0, bossesBeaten: 0, totalScore: 0,
      /* MADDE D3 — run sonu özeti sayaçları. Bunlar YALNIZ raporlama
         içindir, hiçbir kural okumaz; oyuncunun "nerede kaybettim"
         sorusuna cevap verirler ve denge ölçümünün gerçek oyuncudan
         gelen tek kaynağıdır (şu ana kadar yalnız bot simülasyonu vardı). */
      statCoinIn: 0,        // run boyunca kazanılan toplam coin
      statCoinOut: 0,       // run boyunca harcanan toplam coin
      statExpired: 0,       // süresi dolarak kaybedilen joker sayısı
      statBestMeld: 0,      // en yüksek tekli açılım puanı
      /* P59 — oyun sonu ekranı (Balatro tarzı istatistik paneli) sayaçları */
      statTilesMelded: 0,   // açılımda/işlemede kullanılan taş
      statDiscarded: 0,     // atılan taş
      statBought: 0,        // store'dan alınan joker / değnek / paket
      statRerolls: 0,       // store yenilemesi
      statTypes: { per: 0, sirali: 0, cift: 0 },   // açılan grup türleri
      status: 'playing',
      seed: runSeed,        // P114 — run seed'i (duraklat / oyun sonu ekranında)
      seeded: !!userSeed,   // P114 — oyuncu seed girdi: istatistik / keşif / kilit sayılmaz
    };
    this.state.okey = this._rollOkey();
    this.state.bossOrder = this._rollBossOrder();
    this._rollVip();   // VIP Grup — ayrı zar akışı
    /* MADDE D4 — açılış çarkı: modun `openJokers` kadar joker verir.
       Sonuçlar BURADA belirlenir (kayıt/geri yükleme güvenli); UI onları
       `s.openingJokers` üzerinden çark animasyonuyla gösterir. */
    this._grantOpeningJokers();
    /* P123 — oyun artık `finals` GÖNDERMEZ (final jokerleri store'dan alınır: `finalPool`);
       `finals` yalnız testlerin / denge botlarının "elde başlat" kancası olarak durur. */
    this._grantFinalJokers(opts.finals);
    this._startRound();
    /* LANETLİ RUN — run stage haritasıyla açılır; ilk durak seçilince raund kurulur */
    if (this.lanetliOn()) { this._genStageMap(); this.state.status = 'map'; }
  },

  /* MADDE D4 — run açılış jokerleri (yalnız `openJokers > 0` olan modlarda).
     Mythic ve Epic HARİÇTİR: Epic yalnız boss ödülüdür (GDD 13.3), Mythic
     ise tek raundluk patlama kartlarıdır — run'ın ilk raundunda verilmesi
     hem israf hem de açılış varyansını uçurur. */
  _grantOpeningJokers() {
    const s = this.state;
    const m = runModeOf(s);
    s.openingJokers = null;
    s.openingReels = null;
    if (!m.openJokers) return;
    const got = [];
    const taken = new Set();
    for (let i = 0; i < m.openJokers; i++) {
      const rarity = this._weightedRarity(m.openRarity);
      let cand = this.jokerPool(d => d.rarity === rarity && !taken.has(d.key) && !d.cursed);   // açılış jokeri lanetli olmaz
      if (!cand.length) cand = this.jokerPool(d => d.rarity !== 'epic' && d.rarity !== 'final'
        && d.rarity !== 'mythic' && !taken.has(d.key));
      if (!cand.length) break;
      const def = cand[Math.floor(this.rng() * cand.length)];
      taken.add(def.key);
      const j = this._initJoker({ id: ++_jokerId, key: def.key, name: def.name,
        desc: def.desc, rarity, usesLeft: this._usesFor(def, rarity), fresh: true });
      if (def.mech === 'deck') s.deckJokers.push(j);
      else s.jokers.push(j);
      got.push({ type: 'joker', key: def.key, name: def.name, desc: def.desc, rarity,
        jokerId: j.id, placed: def.mech === 'deck' ? 'deck' : 'slot' });
    }
    s.openingJokers = got;
    /* PLAYTEST 26 · MADDE D (kullanıcı kararı 2026-09-09) — AÇILIŞ ARTIK
       GERÇEK BİR SLOT ÇARKI. Sonuç yine BURADA kesinleşir (kayıt/geri
       yükleme güvenliği bozulmasın diye), UI yalnız çeviriyor: her ödül
       için `_packReel` ile aynı biçimde bir sahte sembol şeridi üretilir,
       ŞERİDİN SON ELEMANI kazanandır. Böylece açılış ritüeli store'daki
       paket çarkıyla BİREBİR aynı dili konuşur — oyuncu daha önce
       öğrendiği okumayı burada da kullanır. */
    s.openingReels = got.map(w => this._openingReel(m, w));
  },

  /* Açılış çarkının sahte sembolleri: modun kendi nadirlik dağılımından
     çekilir (yani şeritte gördüğün her yüz, gerçekten çıkabilecek bir
     karttır — çark yalan söylemez). */
  _openingReel(mode, winner) {
    const strip = [];
    for (let i = 0; i < PACK_REEL_LEN - 1; i++) {
      const rarity = this._weightedRarity(mode.openRarity);
      const cand = this.jokerPool(d => d.rarity === rarity);
      const def = cand.length ? cand[Math.floor(this.rng() * cand.length)] : null;
      strip.push(def ? { type: 'joker', key: def.key, name: def.name, desc: def.desc, rarity }
        : winner);
    }
    strip.push(winner);
    return strip;
  },

  /* P71 — kalıcı final jokerleri yeni run'ın 1. slotuna, taze süreyle.
     Anahtar listesi UI'dan gelir (localStorage.okeyFinals); motor yalnız
     'final' nadirlikli tanımları kabul eder. */
  _grantFinalJokers(keys) {
    const s = this.state;
    s.finalJokersGiven = [];
    for (const k of keys || []) {
      const def = JOKER_DEFS[k];
      if (!def || def.rarity !== 'final' || s.jokers.length >= this.slotCap()) continue;
      const j = this._initJoker({ id: ++_jokerId, key: def.key, name: def.name, desc: def.desc,
        rarity: 'final', usesLeft: this._usesFor(def, 'final'), fresh: true });
      s.jokers.unshift(j);
      s.finalJokersGiven.push(k);
    }
  },

  /* P71 — run, modun final boss'u yenilerek bitti mi → açılacak joker */
  finalBeaten() {
    const s = this.state;
    const m = runModeOf(s);
    if (this.trainerMode || !m.finalBoss || !s.runFinished) return null;
    if (!s.boss || s.boss.key !== m.finalBoss) return null;
    return FINAL_BOSSES[m.finalBoss].reward;
  },

  /* Ağırlık sözlüğünden ({common: 0.33, ...}) rarity çeker. */
  _weightedRarity(w) {
    const keys = Object.keys(w || {});
    if (!keys.length) return 'common';
    const total = keys.reduce((a, k) => a + w[k], 0);
    let roll = this.rng() * total;
    for (const k of keys) { roll -= w[k]; if (roll <= 0) return k; }
    return keys[keys.length - 1];
  },

  /* PLAYTEST 17 · GRUP C — STAGE'E GÖRE AĞIRLIKLI BOSS SIRASI.
     Run başında her stage için BİR boss seçilir (tekrar yok). Seçim,
     o stage'in kademe ağırlıklarından (BOSS_STAGE_WEIGHTS) bir kademe
     çekip o kademenin kalan adaylarından rastgele bir boss almaktır.
     Kademe tükendiyse önce KOMŞU kademelere, en son tüm kalanlara
     düşülür — böylece sıra her koşulda 8 farklı bossla dolar. */
  _rollBossOrder() {
    const remaining = [...BOSSES];
    const order = [];
    const takeFrom = (tier) => {
      const cand = remaining.filter(b => (BOSS_TIER[b.key] || 2) === tier);
      if (!cand.length) return null;
      const pick = cand[Math.floor(this.rng() * cand.length)];
      remaining.splice(remaining.indexOf(pick), 1);
      return pick;
    };
    /* MADDE D4 — ZORLUK KONUMU MODA GÖRE ÖLÇEKLENİR.
       BOSS_STAGE_WEIGHTS 8 stage'e göre yazılmıştır. Hızlı Run 4 stage
       olduğu için tabloyu düz okusaydık yalnız ilk 4 satır kullanılır,
       yani oyuncu FİNAL BOSS olarak orta kademe bir boss görürdü.
       Bunun yerine stage, 8'lik eğrideki karşılığına eşlenir:
       4 stage → 2, 4, 6, 8. Böylece kısa run da kademeli olarak
       sertleşir ve finalinde gerçek bir geç-oyun boss'u çıkar. */
    const nStages = runModeOf(this.state).stages || TOTAL_STAGES;
    for (let stage = 1; stage <= nStages; stage++) {
      /* MADDE D — eşleme formülü artık `curveStage`de tek yerde durur;
         store nadirlik eğrisi de aynı kuralı okur (iki tablo ayrışmasın). */
      const pos = Math.round(stage * TOTAL_STAGES / nStages);
      const w = BOSS_STAGE_WEIGHTS[Math.min(pos, BOSS_STAGE_WEIGHTS.length) - 1];
      // ağırlıklı kademe kurası
      const bag = [];
      for (const tier in w) for (let i = 0; i < w[tier]; i++) bag.push(Number(tier));
      let boss = null;
      const tried = new Set();
      while (bag.length && !boss) {
        const tier = bag.splice(Math.floor(this.rng() * bag.length), 1)[0];
        if (tried.has(tier)) continue;
        tried.add(tier);
        boss = takeFrom(tier);
      }
      // kademe tükendi: önce yakın kademeler, sonra ne kalırsa
      if (!boss) {
        const base = Number(Object.keys(w)[0]);
        for (const t of [base, base - 1, base + 1, 1, 2, 3]) {
          boss = takeFrom(t);
          if (boss) break;
        }
      }
      if (!boss) boss = remaining.shift();
      if (boss) order.push(boss);
    }
    /* P71 — modun sabit final boss'u en sona eklenir; nStages (eğri) değişmez */
    const fb = runModeOf(this.state).finalBoss;
    if (fb && FINAL_BOSSES[fb]) order.push(FINAL_BOSSES[fb]);
    return order;
  },

  /* VIP Grup — run başında, ayrı zar akışıyla: final olmayan her stage boss'u için VIP_CHANCE;
     ilk başarı o stage'in boss'unu dört VIP'den birine çevirir (eşit ihtimal). Trainer'da kapalı
     (trainer'da VIP elle seçilir). */
  _rollVip() {
    const s = this.state;   // alan yalnız VIP çıkınca yazılır (altın kayıtlarda durum aynı kalsın)
    if (this.trainerMode || !Array.isArray(s.bossOrder)) return;
    const r = vipRng(s.seed);
    for (let i = 0; i < s.bossOrder.length; i++) {
      const b = s.bossOrder[i];
      if (!b || b.final) continue;
      if (r() < VIP_CHANCE) {
        const v = VIP_BOSSES[Math.floor(r() * VIP_BOSSES.length)];
        s.bossOrder[i] = v;
        s.vip = { stage: i + 1, key: v.key };
        break;
      }
    }
  },

  _rollOkey() {
    /* GDD 2.9 — her stage başında rastgele sayı+renk ilan edilir.
       Grup K (Playtest 6): Trainer modunda okey elle sabitlenebilir
       (trainerOkey); seçim yoksa davranış aynen rastgele kalır. */
    const fixed = this.trainerMode ? this.state?.trainerOkey : null;
    if (fixed && COLORS.includes(fixed.color) && fixed.number >= 1 && fixed.number <= 13)
      return { color: fixed.color, number: fixed.number };
    return {
      color: COLORS[Math.floor(this.rng() * 4)],
      number: 1 + Math.floor(this.rng() * 13),
    };
  },

  /* Trainer: stage okeyini elle sabitle / serbest bırak (Grup K).
     color+number verilirse o grup her stage'de geçerli olur;
     null gönderilirse rastgele belirlemeye geri dönülür. */
  setTrainerOkey(color, number) {
    if (!this.trainerMode) return { ok: false, error: 'Yalnız Trainer modunda.' };
    const s = this.state;
    if (color == null) {
      s.trainerOkey = null;
      s.okey = this._rollOkey();
      this._startRound(['🧪 Trainer: Okey Taşı yeniden rastgele belirleniyor']);
      return { ok: true, okey: s.okey, fixed: false };
    }
    const n = Math.floor(number);
    if (!COLORS.includes(color) || !(n >= 1 && n <= 13))
      return { ok: false, error: 'Geçersiz okey taşı.' };
    s.trainerOkey = { color, number: n };
    s.okey = { color, number: n };
    // raundu yeniden kur ki sahte okeyler ve isOkeyReal işaretleri uysun
    this._startRound([`🧪 Trainer: Okey Taşı ${COLOR_TR[color]} ${n} olarak sabitlendi`]);
    return { ok: true, okey: s.okey, fixed: true };
  },

  /* Okey = FİZİKSEL taş işareti (2026-08, Kara Kedi düzeltmesi).
     Eskiden renk+sayı kimliği anlık karşılaştırılıyordu; Kara Kedi boss'u
     13'leri 1'e çevirince (okey Siyah 1 iken) dönüşen taşlar yanlışlıkla
     okey sayılıyordu. Artık asıl okey taşları raund başında isOkeyReal ile
     işaretlenir: değer dönüşümleri (Kara Kedi, Sir.by...) okey YARATAMAZ,
     var olan okeyi de BOZAMAZ. */
  isOkeyTile(t) {
    if (t && t.curseTile) return this.curseWild();   // Lanet Taşı: yalnız Lanetin Efendisi / Lanet Kalbi açıkken okey
    /* P77 · 🌕 DOLUNAY turu — elindeki HER Ay Taşı okeydir (sahte okey kopyası Ay Taşı olduysa o da) */
    if (isMoonTile(t) && moonFullNow()) return true;
    if (t.fakeOkey) return false;                                        // Sahte okey joker DEĞİL — normal okey kopyası
    return !!t.isOkeyReal;
  },

  isBossRound() {
    return this.state.roundInStage === 3;
  },

  /* PLAYTEST 28 · GRUP F — BOSS KOŞULU AÇIK MI (Ferman kapısı).
     `isBossRound()` YAPISAL bir sorudur: "bu, stage'in 3. raundu mu?"
     Ödül dağıtımı, `bossesBeaten` sayacı, coin raporu ve haritanın/üst
     şeridin "BOSS" yazması ona bağlıdır ve Ferman bunların HİÇBİRİNİ
     değiştirmez — boss yenilmiş sayılır, Epic kartını verir.
     Değişen tek şey KOŞULUN İŞLEYİP İŞLEMEDİĞİDİR; bütün koşul
     kontrolleri bu kapıdan geçer. İkisini ayırmasaydık ferman yazan
     oyuncu boss ödülünü de kaybederdi.
     TEK İSTİSNA — The World jokeri (`worldUsed`): o da boss raunduna
     bağlıdır ama bir OYUNCU KAZANIMIDIR, boss koşulu değil; bilerek
     `isBossRound()` üzerinde bırakıldı. */
  bossOn() {
    return this.isBossRound() && !this.state.bossVoided;
  },

  /* Per renk kuralı esnekliği: yalnız Tercüman → tamamen serbest (true).
     P29 · Grup L: Bukalemun'un kolu BURADAN KALKTI. Seçilen renk artık
     taş düzeyinde renksiz sayılıyor (`isColorWild`), yani Per denetimi
     onu zaten kapsam dışı bırakıyor — burada ikinci bir yol tutmak aynı
     muafiyeti iki yerde tarif etmek olurdu. */
  _freePerColors() {
    return this.hasActive('tercuman') ? true : false;
  },

  /* Füzyon (GDD 9): slot jokerleri + içlerine erimiş alt kayıtlar (j.fused).
     Efekt aramaları bu listeyi kullanır — birleşik joker her iki kaynağın
     efektini de (durum alanları dahil: terzi.color, truva.revealed vb.) taşır. */
  slotRecs() {
    const out = [];
    const skip = this._recSkipIds();
    /* denetim karar 10 — `_calcSkipRec`: kemer katkısı hesabında yalnız TEK kayıt (ve mirası) düşer */
    const sr = this._calcSkipRec;
    const drop = sr ? new Set([sr, ...(sr.legacy || [])]) : null;
    for (const j of this.state.jokers) if (!skip.has(j.id))
      out.push(...(drop ? this._recsOf(j).filter(r => !drop.has(r)) : this._recsOf(j)));
    /* denetim BE-01/JA-01/JB-04 (kullanıcı onayı: "gerçekten sustursun") — Avukat boss'unun
       susturduğu joker bu tur HİÇBİR yolda çalışmaz. Tek kapı burası: effect döngüsü,
       Godzilla/Zincir/Vampir/Boğa… blokları ve bütün hasActive kapıları buradan okur.
       Eskiden yalnız effect döngüsü susuyordu (59 effect'siz kart çalışmaya devam ediyordu). */
    const muted = this._mutedKey();
    return muted ? out.filter(r => r.key !== muted) : out;
  },
  /* Susturmadan bağımsız liste: Avukat'ın seçimi ve arayüzde susturulan jokerin adı */
  _allSlotRecs() {
    this._noMute = true;
    try { return this.slotRecs(); } finally { this._noMute = false; }
  },
  /* Bu tur susturulan joker anahtarı (yalnız Avukat boss raundu oynanırken; raund kazanılınca
     yaşlanma / Sarmaşık / Kahin ödülü gibi raund sonu etkileri normal işler) */
  _mutedKey() {
    const s = this.state;
    if (this._noMute || !s || !s.boss || s.boss.key !== 'avukat' || s.status !== 'playing') return null;
    return this.bossOn() ? (s.bossMutedJoker || null) : null;
  },

  /* P71 — Lady Luck: büyülü joker o tur yok sayılır (mekanikleri susar);
     puan katkısı _calcOpening'de ters uygulanır. `_calcSkipId` yalnız
     _calcOpening'in "jokersiz" hesabı içindir (yıldız). */
  _recSkipIds() {
    const s = this.state;
    const ids = new Set();
    if (this._calcSkipId != null) ids.add(this._calcSkipId);
    if (s && s.bossCharmId != null && !this._calcWithCharm && this._ladyCurseOn()) ids.add(s.bossCharmId);
    /* P90 — finalde Orion'un kaptığı çırak sana çalışmaz; oyuncunun kendi
       Orion jokeri finalde susar (masada iki Orion olmaz). */
    if (s && this._calcOnlyId == null && this._raceOn && this._raceOn()) {
      if (s.orionBeltId != null) ids.add(s.orionBeltId);
      for (const j of s.jokers) if (j.key === 'orion') ids.add(j.id);
    }
    /* VIP Grup — Şartname (Sistem Arızası) ve Yarım Kalan Başyapıt: bu tur susan jokerler */
    if (s && s.vipRound && (s.vipRound.mute || []).length && this.bossOn() && s.status === 'playing')
      for (const id of s.vipRound.mute) ids.add(id);
    /* P90 — eş/Orion katkı hesabı: yalnız tek joker (ya da hiç) */
    if (this._calcOnlyId != null && s)
      for (const j of s.jokers) if (j.id !== this._calcOnlyId) ids.add(j.id);
    return ids;
  },
  _ladyCurseOn() {
    const s = this.state;
    return !!(s && s.boss && s.boss.key === 'ladyLuck' && this.bossOn());
  },
  /* Lady Luck çalışıyor mu — Avukat boss'u onu bu tur susturduysa tamamlama
     ve yıldız durur, süre yine işler (spec §3 etkileşimler). */
  _ladyActive() {
    const s = this.state;
    if (!this.hasActive('ladyLuck')) return false;
    return !(this.bossOn() && s.boss && s.boss.key === 'avukat' && s.bossMutedJoker === 'ladyLuck');
  },
  _ladyStarCandidates() {
    const s = this.state;
    if (this._ladyCurseOn()) return [];   // Lady Luck boss raundında yıldız ilan edilmez
    const muted = this.bossOn() && s.boss && s.boss.key === 'avukat' ? s.bossMutedJoker : null;
    return s.jokers.filter(j => j.key !== 'ladyLuck' && this._recsOf(j).some(r =>
      r.key !== muted && (typeof JOKER_DEFS[r.key]?.effect === 'function' || STAR_SCORE_KEYS.includes(r.key))));
  },

  /* Bir slot kaydının taşıdığı TÜM efekt kayıtları: kendisi + Vasiyet
     mirası (j.legacy, P30 · Grup F) + Füzyon alt kayıtları (j.fused) ve
     onların mirası (Vasiyet başka bir jokere eritildiyse miras alt kayıtta
     durur). */
  _recsOf(j) {
    const out = [j];
    if (j.legacy) out.push(...j.legacy);
    for (const f of (j.fused || [])) {
      out.push(f);
      if (f.legacy) out.push(...f.legacy);
    }
    return out;
  },

  /* denetim JB-14 — bir efekt kaydının GERÇEK kalan ömrü: Füzyon alt kaydı / Vasiyet mirası
     yaşlanmaz, ömrü onu taşıyan slot kartınınkidir (★★★ kartta alt kayıt kendi süresiyle yaşar). */
  _lifeOf(rec) {
    const card = (this.state.jokers || []).find(c => c === rec || this._recsOf(c).includes(rec));
    if (!card || card === rec) return rec.usesLeft;
    if (card.beltStars === 3 && (card.fused || []).includes(rec)) return rec.usesLeft;
    return card.usesLeft;
  },

  hasActive(key) {
    return !this.state.jokersDisabled && this.slotRecs().some(j => j.key === key);
  },

  targetFor(stage, ric) {
    /* MADDE D4 — mod kendi hedef tablosunu getirebilir (Hızlı Run).
       Tablo dışına taşma kuralı (Trainer Sonsuz Mod) aynen korunur. */
    const tbl = runModeOf(this.state).targets || STAGE_TARGETS;
    let base;
    const fm = runModeOf(this.state);
    /* denetim SY-01 — final boss'lu modda tablonun son satırı (Kumarhane S5 = [1200, 1500,
       FINAL_TARGET]) yalnız finalin yer tutucusudur: tablo dışı büyüme (Trainer Sonsuz) onu değil
       son NORMAL stage'i taban alır. Final tabanı da yalnız boss raunduna (ric 3) uygulanır —
       Trainer'da final stage'i 3 raundludur, R1/R2'ye 5700/5200 düşüyordu. Normal run'da final
       stage zaten yalnız 3. raunddur; sayılar değişmez. */
    const last = fm.finalBoss ? Math.min(tbl.length, fm.stages) : tbl.length;
    const fb = fm.finalBoss && stage === fm.stages + 1 && ric === 3 ? FINAL_BOSSES[fm.finalBoss] : null;
    const ln = fm.lanetli && ric < 3 && tbl[stage - 1] ? this.state?.lnode : null;
    if (fm.lanetli && ric < 3 && tbl[stage - 1]) {   // LANETLİ RUN — haritadaki adım: 1 = R1, 2 = R1/R2 ortası, 3 = R2
      const [r1, r2] = tbl[stage - 1], step = ln && ln.row != null ? ln.row : ric - 1;
      base = niceTarget((step <= 0 ? r1 : step >= 2 ? r2 : (r1 + r2) / 2) * LMAP.roundScale);
    } else if (fb && fb.target) base = fb.target;          // P90 — Orion: sabit taban
    else if (fb && tbl[stage - 1]) base = tbl[stage - 1][2];   // denetim SY-01 — Lady Luck: tablonun final satırı (FINAL_TARGET)
    else if (stage <= last) base = tbl[stage - 1][ric - 1];
    else {
      const scale = Math.pow(TARGET_GROWTH, stage - last);
      base = niceTarget(tbl[last - 1][ric - 1] * scale);
    }
    // Derin Nefes (değnek, altinCanak) — run'ın kalanında tüm hedefler kalıcı düşer
    const cut = this.state?.permTargetCut || 0;
    if (cut) base = niceTarget(base * (1 - cut));
    /* The World (P31 · Grup A) — tetiklendiği andan run sonuna kadar tüm
       hedefler kalıcı +%10. Bir kerelik değil, çarpan gibi her hedefe. */
    const up = this.state?.permTargetUp || 0;
    /* LANETLİ RUN — her lanet seviyesi +%10, Lanetli Raund ×1.3 */
    const cm = this.curseTargetMult();
    return cm !== 1 ? niceUp(base, base * (1 + up) * cm) : up ? niceUp(base, base * (1 + up)) : niceTarget(base);
  },
  /* ── LANET TAŞI (b) ── gruba girmez, ıstakada yer kaplar, atılabilir (atıldığı tur işlek +%15).
     Eşik 9 (Lanetin Efendisi) ya da Lanet Kalbi (bu raund) açıkken okey gibi davranır. */
  curseWild() {
    const s = this.state;
    if (!s || !this.lanetliOn()) return false;
    return (s.kalpRound != null && s.kalpRound === s.roundSerial) || this.curseRule('efendi');
  },
  curseTilesHeld() {
    const s = this.state;
    return (s && s.hand ? s.hand.filter((t) => t.curseTile).length : 0);
  },
  /* bu raund desteye karışacak Lanet Taşı sayısı */
  curseTileCount() {
    const s = this.state;
    if (!s || !this.lanetliOn()) return 0;
    let n = Math.ceil(this.curseLevel() / 2);
    if (this.hasActive('mezarci')) n += CURSED.mezarciExtra;
    return n;
  },
  /* sıradan bir sayı taşı mı (Fosil, Anomali, Kemikler bunlara dokunur) */
  _plainTile(t) {
    return !!t && !t.jokerTile && !t.fakeOkey && !t.special && !t.hidra && !t.curseTile && !this.isOkeyTile(t);
  },
  /* raund başı: önceki raundun geçici değerleri geri döner, Lanet Taşları ilk çekişlere karışır */
  _curseTilesSeed() {
    const s = this.state;
    for (const t of [...s.hand, ...s.deck]) {
      delete t.anomAlt;
      if (t.tmpOrig != null) { t.number = t.tmpOrig; delete t.tmpOrig; }   // Anomali / Kemikler kalıcı değil
    }
    if (!this.lanetliOn()) return;
    const n = this.curseTileCount();
    /* farklı son sıralar seçilir ve küçükten büyüğe eklenir: sonraki ekleme öncekini ilk 15 çekişin dışına itmez */
    const pool = [...Array(Math.min(CURSE.tileZone, s.deck.length + n)).keys()], at = [];
    for (let k = 0; k < n && pool.length; k++) at.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    for (const p of at.sort((x, y) => x - y)) {
      s.deck.splice(p, 0, { id: nextTileId(s), color: 'lanet', number: 0, curseTile: true, copied: true, origin: 'lanet' });
    }
    if (n) s.roundStartNotes.push(`Lanet Taşı: bu raund ${n} tane destene karıştı`);
  },
  _cursedAfterOpen() {
    const s = this.state;
    if (s.mumArmed) {
      s.mumArmed = false;
      const j = this._recOf('karaMum');
      if (j) {
        j.flames = (j.flames == null ? CURSED2.mumFlames : j.flames) - 1;
        if (j.flames <= 0) {   // mum söner: kart gider, lanet +2
          s.jokers = s.jokers.filter((x) => x !== j);
          this._curseAdd(CURSED2.mumCurse);
          (s.roundStartNotes = s.roundStartNotes || []).push('🕯 Kara Mum söndü: lanet +2');
        }
      }
    }
    if (s.fossil && (s.opened || []).some((c) => c.tiles.some((t) => t.fossil))) s.fossil = null;   // fosil açıldı: tükenir
  },
  _cursedTurnStart(events) {
    const s = this.state;
    if (!this.lanetliOn()) return;
    if (this.hasActive('anomali')) {
      const pool = s.hand.filter((t) => this._plainTile(t) && t.anomAlt == null);
      if (pool.length) {
        const t = pool[Math.floor(this.rng() * pool.length)];
        t.anomAlt = t.number === 1 ? 2 : t.number === 13 ? 12 : t.number + (this.rng() < 0.5 ? -1 : 1);
        events.push(`👾 Anomali: ${COLOR_TR[t.color]} ${t.number} bu raund ${t.anomAlt} gibi de sayılır`);
      }
    }
  },
  /* raund başı: Fosil ve Kâbus taşları ele gelir; Zaman Tefecisi borcu ödenir */
  _cursedRoundStart() {
    const s = this.state;
    if (!this.lanetliOn()) { s.fossil = null; return; }
    if (s.fossil && this.hasActive('fosil')) {
      s.fossil.age++;
      s.fossil.number = Math.min(13, s.fossil.number + (s.fossil.age > 1 ? 1 : 0));
      s.hand.push({ id: nextTileId(s), color: s.fossil.color, number: s.fossil.number, fossil: true, origin: 'fosil' });
    }
    if (this.hasActive('kabus'))
      s.hand.push({ id: nextTileId(s), color: s.okey.color, number: s.okey.number, isOkeyReal: true, copied: true, kabus: true, origin: 'kabus' });
    s.mezarciMult = 0;   // (Zaman Tefecisi borcu maxTurns kurulduktan sonra ödenir)
  },
  lanetliOn() { return !!runModeOf(this.state).lanetli; },
  stageStoreOn() { return !!runModeOf(this.state).stageStore; },
  /* Lanet = birikmiş (yol / sunak / değnek; yalnız arınma düşürür) + taşınan (lanetli eşyalar, Aşama 4). */
  curseCarried() {
    const s = this.state;
    if (!s) return 0;
    let n = 0;
    for (const j of [...(s.jokers || []), ...(s.backup || [])]) if (JOKER_DEFS[j.key]?.cursed) n++;
    return n;
  },
  curseLevel() {
    const s = this.state;
    if (!s || !this.lanetliOn()) return 0;
    return Math.min(CURSE.max, (s.curseStored || 0) + this.curseCarried());
  },
  curseTargetMult() {
    const s = this.state;
    if (!s || !this.lanetliOn()) return 1;
    const elite = s.lnode && s.lnode.type === 'elit' && s.lnode.serial === s.roundSerial ? CURSE.eliteMult : 1;
    return (1 + CURSE.targetPer * this.curseLevel()) * elite;
  },
  /* raund coin'i çarpanı (faiz hariç) */
  curseCoinMult() {
    return this.state && this.lanetliOn() ? 1 + CURSE.coinPer * this.curseLevel() : 1;
  },
  _curseAdd(n) {
    const s = this.state;
    /* Lanet Tacı (joker): birikmiş lanet hiç azalmaz */
    if (n < 0 && this.hasActive('lanetTaci')) return;
    s.curseStored = Math.max(0, Math.min(CURSE.max, (s.curseStored || 0) + n));
  },
  /* ── EŞİK KURALLARI ── geçince açılır, lanet düşünce kalkar; Sessiz Çan bu raund susturur */
  curseRule(key) {
    const s = this.state;
    if (!s || !this.lanetliOn()) return false;
    if (s.canRound != null && s.canRound === s.roundSerial && s.status === 'playing') return false;
    const th = { kuruEl: CURSE.th1, kanPazari: CURSE.th1, kanliAcilim: CURSE.th1, kisaGece: CURSE.th2, sonNefes: CURSE.th2,
      okeysiz: CURSE.th3, curuyen: CURSE.th3, efendi: CURSE.th3 }[key];
    return th != null && this.curseLevel() >= th;
  },
  curseRules() {
    return ['kuruEl', 'kanPazari', 'kanliAcilim', 'kisaGece', 'sonNefes', 'okeysiz', 'curuyen', 'efendi'].filter((k) => this.curseRule(k));
  },
  /* asıl okey taşlarını yeniden işaretler (Okeysiz eşiği raund içinde Sessiz Çan'la susunca) */
  _markOkeyTiles() {
    const s = this.state, off = this.curseRule('okeysiz');
    for (const t of [...s.deck, ...s.hand])
      t.isOkeyReal = !off && !t.fakeOkey && !t.jokerTile && !t.curseTile && t.color === s.okey.color && t.number === s.okey.number;
  },

  /* ── STAGE HARİTASI (c, M1) ── boss'tan önce 3 satır × 3 şerit. Sol şerit 0-1'e, sağ şerit 1-2'ye, orta şerit
     ya 0-1'e ya 1-2'ye gider; stage başında 1. satırın hepsi seçilebilir. Düğüm türü önceden görünür. */
  _genStageMap() {
    const s = this.state, rng = () => this.rng();
    const W = LMAP.w, L = LMAP.lanes;
    const evLeft = LEVENT.pool.filter((k) => !(s.levUsed || []).includes(k)).length;
    const pick = (ban) => {
      const keys = Object.keys(W).filter((k) => !ban.has(k));
      let r = rng() * keys.reduce((a, k) => a + W[k], 0);
      for (const k of keys) { r -= W[k]; if (r < 0) return k; }
      return keys[keys.length - 1];
    };
    const rows = [];
    for (let r = 0; r < LMAP.rows; r++) {
      const row = [];
      for (let l = 0; l < L; l++) {
        const flat = [...rows.flat(), ...row];
        const ban = new Set();
        if (flat.some((x) => x.type === 'sunak')) ban.add('sunak');
        if (flat.filter((x) => x.type === 'olay').length >= evLeft) ban.add('olay');
        if (r === 0) ban.add('store');
        row.push({ type: pick(ban) });
      }
      if (!row.some((x) => x.type === 'raund')) row[Math.floor(rng() * L)] = { type: 'raund' };
      rows.push(row);
    }
    if (s.stage === 1) {   // run'ın ilk kararı: raund mu, lanetli raund mu
      const first = [{ type: 'raund' }, { type: 'raund' }, { type: 'elit' }];
      for (let i = first.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [first[i], first[j]] = [first[j], first[i]]; }
      rows[0] = first;
    }
    for (let r = 1; r < LMAP.rows; r++) {   // 2. ve 3. satırda birer store: boss'tan önce alışveriş şansı
      if (rows[r].some((x) => x.type === 'store')) continue;
      const cand = rows[r].map((x, l) => l).filter((l) => rows[r][l].type !== 'raund' || rows[r].filter((x) => x.type === 'raund').length > 1);
      rows[r][cand[Math.floor(rng() * cand.length)]] = { type: 'store' };
    }
    for (let r = 0; r < LMAP.rows - 1; r++)
      rows[r].forEach((n, l) => { n.to = l === 0 ? [0, 1] : l === L - 1 ? [L - 2, L - 1] : (rng() < 0.5 ? [0, 1] : [1, 2]); });
    s.lmap = { stage: s.stage, rows, row: -1, lane: null, walked: [] };
    s.lnode = null;
  },
  lmapState() {
    const s = this.state;
    if (!s || !this.lanetliOn() || !s.lmap) return null;
    const m = s.lmap;
    const reach = m.row < 0 ? m.rows[0].map((_, l) => l) : m.row < LMAP.rows - 1 ? [...m.rows[m.row][m.lane].to] : [];
    return { stage: m.stage, rows: m.rows, row: m.row, lane: m.lane, walked: m.walked, reach,
      bossNext: m.row === LMAP.rows - 1, final: this.isFinalStage(), boss: this._stageBossKey(), pending: this.needsNode() };
  },
  _stageBossKey() {
    const s = this.state, ord = s.bossOrder || BOSSES;
    const b = ord[(s.stage - 1) % ord.length];
    return b ? b.key : null;
  },
  /* haritada durak seçimi bekleniyor mu */
  needsNode() {
    const s = this.state;
    return !!s && this.lanetliOn() && s.status === 'map';
  },
  /* düğümün raund hedefi (haritada önizleme; durum değişmez) */
  nodeTarget(row, type) {
    const s = this.state;
    const keep = [s.curseStored, s.lnode, s.roundInStage];
    if (type === 'elit') this._curseAdd(1);
    s.lnode = { type, row, serial: s.roundSerial };
    s.roundInStage = type === 'boss' ? 3 : row === LMAP.rows - 1 ? 2 : 1;
    const v = this.targetFor(s.stage, s.roundInStage);
    [s.curseStored, s.lnode, s.roundInStage] = keep;
    return v;
  },
  /* arg: şerit (0-2) ya da 'boss' */
  chooseNode(arg) {
    const s = this.state;
    if (!this.needsNode()) return { ok: false, error: 'Şu an harita seçimi yok.' };
    const m = this.lmapState();
    s.store = null;
    if (arg === 'boss') {
      if (!m.bossNext) return { ok: false, error: 'Önce haritadaki yolu bitir.' };
      s.lmap.row = LMAP.rows; s.lmap.lane = null; s.lmap.walked.push([LMAP.rows, 1]);
      s.roundInStage = 3;
      s.lnode = { type: 'boss', row: LMAP.rows, serial: (s.roundSerial || 0) + 1 };
      this._startRound(s.roundStartNotes || []);
      return { ok: true, type: 'boss', target: s.target };
    }
    if (!m.reach.includes(arg)) return { ok: false, error: 'Bu düğüme yol yok.' };
    const r = s.lmap.row + 1, node = s.lmap.rows[r][arg];
    s.lmap.row = r; s.lmap.lane = arg; s.lmap.walked.push([r, arg]);
    s.lnode = { type: node.type, row: r, serial: (s.roundSerial || 0) + 1 };
    if (node.type === 'raund' || node.type === 'elit') {
      s.roundInStage = r === LMAP.rows - 1 ? 2 : 1;
      if (node.type === 'elit') this._curseAdd(1);
      this._startRound(s.roundStartNotes || []);
      return { ok: true, type: node.type, target: s.target };
    }
    s.status = 'node';
    if (node.type === 'store') { s.store = this._generateStore(s.pendingLocks); s.pendingLocks = null; s.store.lanetBuy = false; }
    else if (node.type === 'pinar') s.lnode.pinar = { ups: this._genUpgradeOffer(3).rolled, done: false };
    else if (node.type === 'sunak') this._rollAltar();
    else if (node.type === 'olay') this._rollEvent();
    return { ok: true, type: node.type };
  },
  /* duraktan haritaya dön (store'un "Devam"ı da buraya düşer) */
  leaveNode() {
    const s = this.state;
    if (!s || s.status !== 'node') return { ok: false };
    this._resolvePendingPacks([]);   // seçilmeden bırakılan paket / ödül boşa gitmesin (nextRound'daki güvenlik ağı)
    this._resolveBetPicks([]);
    if (s.store) s.pendingLocks = this._locksFrom(s.store);
    s.store = null;
    s.lnode = null;
    s.status = 'map';
    return { ok: true };
  },
  /* store'da lanet satın alma: 10 + 2 × lanet coin, lanet −1, store başına 1 kez */
  curseBuyPrice() { return CURSE.buyBase + CURSE.buyPer * this.curseLevel(); },
  curseBuyOk() {
    const s = this.state;
    return !!(s && this.lanetliOn() && s.store && !s.store.lanetBuy && (s.curseStored || 0) > 0
      && !this.hasActive('lanetTaci') && s.coins >= this.curseBuyPrice());
  },
  curseBuy() {
    const s = this.state;
    if (!this.curseBuyOk()) return { ok: false, error: 'Lanet şu an satın alınamaz.' };
    const price = this.curseBuyPrice();
    spendCoins(s, price);
    this._curseAdd(-1);
    s.store.lanetBuy = true;
    return { ok: true, price, curse: this.curseLevel() };
  },
  /* ── PINAR ── coin ile laneti düşür (8 coin / −1, en çok −2) YA DA stage güçlendirmesi seç (3'te 1) */
  pinarState() {
    const s = this.state;
    if (!s || s.status !== 'node' || !s.lnode || s.lnode.type !== 'pinar') return null;
    const p = s.lnode.pinar;
    const cleanseMax = Math.min(CURSE.pinarMax, s.curseStored || 0, Math.floor(s.coins / CURSE.pinarPrice));
    return { ups: p.ups, done: p.done, price: CURSE.pinarPrice, cleanseMax,
      cleanseOk: !p.done && cleanseMax > 0 && !this.hasActive('sunger') && !this.hasActive('lanetTaci'),
      blockedBy: this.hasActive('sunger') ? 'sunger' : this.hasActive('lanetTaci') ? 'lanetTaci' : null };
  },
  pinarCleanse(n) {
    const s = this.state, st = this.pinarState();
    n = Math.max(1, Math.min(n || 1, st ? st.cleanseMax : 0));
    if (!st || !st.cleanseOk) return { ok: false, error: 'Pınar şu an laneti düşüremez.' };
    spendCoins(s, n * CURSE.pinarPrice);
    this._curseAdd(-n);
    s.lnode.pinar.done = true;
    return { ok: true, n, price: n * CURSE.pinarPrice, curse: this.curseLevel() };
  },
  pinarUpgrade(key) {
    const s = this.state, st = this.pinarState();
    if (!st || st.done || !st.ups.includes(key)) return { ok: false, error: 'Bu güçlendirme seçilemez.' };
    const notes = this._applyUpgrade(key);
    s.lnode.pinar.done = true;
    return { ok: true, key, notes };
  },
  /* ── PARTİ 2: elle kullanılan lanetli jokerler (UI: jokerActs) ── */
  _recOf(key) { return (this.state.jokers || []).find((j) => j.key === key) || null; },
  /* MEZARCI (g): elindeki Lanet Taşlarını gömersin (atış hakkı gitmez); her biri bu raund +2.0x */
  mezarciCan() {
    const s = this.state;
    return s.status === 'playing' && this.hasActive('mezarci') && s.hand.some((t) => t.curseTile);
  },
  mezarciBury() {
    const s = this.state;
    if (!this.mezarciCan()) return { ok: false, error: 'Gömülecek Lanet Taşı yok.' };
    const tiles = s.hand.filter((t) => t.curseTile);
    for (const t of tiles) this._takeTile(t, 'mezarcı');
    s.mezarciMult = round2((s.mezarciMult || 0) + CURSED.mezarciPer * tiles.length);
    return { ok: true, n: tiles.length, note: `Mezarcı: ${tiles.length} Lanet Taşı gömüldü, bu raund +${s.mezarciMult.toFixed(1)}x` };
  },
  mumState() {
    const s = this.state, j = this._recOf('karaMum');
    if (!j || !this.hasActive('karaMum')) return null;
    if (j.flames == null) j.flames = CURSED2.mumFlames;
    return { id: j.id, flames: j.flames, armed: !!s.mumArmed, canUse: s.status === 'playing' && s.phase === 'meld' && j.flames > 0 };
  },
  mumToggle() {
    const st = this.mumState();
    if (!st || (!st.canUse && !st.armed)) return { ok: false };
    this.state.mumArmed = !st.armed;
    return { ok: true, armed: this.state.mumArmed };
  },
  rehinciCan() {
    const s = this.state;
    return s.status === 'playing' && this.hasActive('rehinci') && s.rehinRound !== s.roundSerial && (s.permMult || 0) >= CURSED2.rehinCost;
  },
  rehinciUse() {
    const s = this.state;
    if (!this.rehinciCan()) return { ok: false, error: 'Rehinci şu an kullanılamaz.' };
    s.permMult = round2(s.permMult - CURSED2.rehinCost);
    s.rehinRound = s.roundSerial;
    return { ok: true, note: `💰 Rehinci: kalıcı −${CURSED2.rehinCost}x, bu raund her açılım +${CURSED2.rehinMult.toFixed(1)}x` };
  },
  kuklaCan() {
    const s = this.state;
    return s.status === 'playing' && this.hasActive('kuklaUstasi') && !(s.puppet && s.puppet.round === s.roundSerial);
  },
  kuklaSet(jokerId) {
    const s = this.state;
    if (!this.kuklaCan()) return { ok: false, error: 'Bu raund kukla zaten seçildi.' };
    const j = s.jokers.find((x) => x.id === jokerId && x.key !== 'kuklaUstasi');
    if (!j) return { ok: false, error: 'Kukla yapılacak jokeri seç.' };
    s.puppet = { id: j.id, round: s.roundSerial };
    if (CURSED2.kuklaAge) j.extraAge = (j.extraAge || 0) + CURSED2.kuklaAge;
    return { ok: true, note: `🎭 Kukla Ustası: ${j.name} bu raund ×${CURSED2.kuklaK}` };
  },
  tefeciCan() {
    const s = this.state;
    return s.status === 'playing' && this.hasActive('zamanTefecisi') && (s.tefeciRoundN || 0) < CURSED2.tefeciMax
      && s.tefeciRoundSerial !== -1;
  },
  tefeciBorrow() {
    const s = this.state;
    if (s.tefeciRoundSerial !== s.roundSerial) { s.tefeciRoundSerial = s.roundSerial; s.tefeciRoundN = 0; }
    if (!this.tefeciCan()) return { ok: false, error: 'Bu raund daha fazla tur ödünç alamazsın.' };
    s.tefeciRoundN++;
    s.maxTurns++;
    s.tefeciCoinDebt = (s.tefeciCoinDebt || 0) + CURSED2.tefeciCoin;   // borç raund sonunda coin olarak ödenir
    return { ok: true, note: `⏳ Zaman Tefecisi: bu raund +1 tur; raund sonunda ${s.tefeciCoinDebt} coin ödersin` };
  },
  _rollCursedPick(rar, avoid) {
    const s = this.state, skip = new Set(avoid || []);
    const owned = this._ownedJokerKeys();
    const pool = [
      ...this.jokerPool((d) => d.cursed && d.rarity === rar && !owned.has(d.key), { cursedAll: true })
        .map((d) => ({ type: 'joker', key: d.key, name: d.name, rarity: d.rarity, desc: d.desc })),
      ...Object.values(CONSUMABLES).filter((d) => d.cursed && d.rarity === rar && this._consumOfferable(d.key, { cursedAll: true }))
        .map((d) => ({ type: 'consum', key: d.key, name: d.name, rarity: d.rarity, desc: d.desc, icon: d.icon })),
    ].filter((o) => !skip.has(o.key));
    const options = [];
    while (options.length < BET_PICK_CHOICES && pool.length) options.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    if (options.length < BET_PICK_CHOICES) {   // lanetli havuz küçükse normal jokerle tamamlanır
      const extra = this._rollBetPick(rar, new Set([...skip, ...options.map((o) => o.key)]));
      for (const o of (extra ? extra.options : [])) if (options.length < BET_PICK_CHOICES) options.push(o);
    }
    return options.length ? { kind: rar, options } : null;
  },
  /* ── ADAK SUNAĞI (e) ── 3 kart: 2 kısa bedel → Rare, 1 kalıcı bedel → Legendary; her kartın ödülü belli bir eşya.
     Kısa: −1 tur (2 raund) · −2 taş (2 raund) · coin'in %30'u · lanet +2.  Kalıcı: −1 taş · −1 joker slotu. Yalnız biri alınır. */
  _pactRoundCuts() {
    const s = this.state, out = { turns: 0, hand: 0 };
    s.pactsNow = [];
    if (!Array.isArray(s.pacts)) return out;
    for (const pc of s.pacts) {
      if (pc.kind !== 'short' || !(pc.left > 0)) continue;
      if (pc.type === 'tur') out.turns += ALTAR.turCut;
      if (pc.type === 'el') out.hand += ALTAR.handShort;
      pc.left--;
      s.pactsNow.push({ type: pc.type, after: pc.left });
    }
    s.pacts = s.pacts.filter((pc) => pc.kind === 'perm' || pc.left > 0);
    return out;
  },
  /* bu bedel şu an ödenebilir mi (taban sınırları) */
  pactOk(type, kind) {
    const s = this.state;
    const shortHand = (s.pacts || []).filter((pc) => pc.type === 'el' && pc.kind === 'short' && pc.left > 0).length * ALTAR.handShort;
    const hand = handSizeFor(s.stage) + (s.permHandBonus || 0) - shortHand;
    if (kind === 'short') {
      if (type === 'tur') return 4 + (s.permTurns || 0) - ALTAR.turCut >= ALTAR.minTurns;
      if (type === 'el') return hand - ALTAR.handShort >= ALTAR.minHand;
      if (type === 'coin') return s.coins >= 4;
      if (type === 'lanet') return (s.curseStored || 0) + ALTAR.curseShort <= CURSE.max;
      return false;
    }
    if (type === 'el') return hand - ALTAR.handPerm >= ALTAR.minHand;
    if (type === 'slot') return this.slotCap() - ALTAR.slotCut >= ALTAR.minSlots;
    return false;
  },
  _rollAltar() {
    const s = this.state, avoid = new Set();
    const card = (kind, type) => {
      const pk = this._rollCursedPick(kind === 'short' ? 'rare' : 'legendary', avoid);
      if (!pk) return null;
      avoid.add(pk.options[0].key);
      return { kind, type, reward: pk.options[0], taken: false };
    };
    const shorts = ['tur', 'el', 'coin', 'lanet'].filter((ty) => this.pactOk(ty, 'short'));
    const perms = ['el', 'slot'].filter((ty) => this.pactOk(ty, 'perm'));
    const offers = [];
    for (let k = 0; k < 2 && shorts.length; k++) offers.push(card('short', shorts.splice(Math.floor(this.rng() * shorts.length), 1)[0]));
    if (perms.length) offers.push(card('perm', perms[Math.floor(this.rng() * perms.length)]));
    s.lnode.altar = { offers: offers.filter(Boolean) };
  },
  altarState() {
    const s = this.state;
    if (!s || s.status !== 'node' || !s.lnode || s.lnode.type !== 'sunak' || !s.lnode.altar) return null;
    const done = s.lnode.altar.offers.some((o) => o.taken);
    return { offers: s.lnode.altar.offers.map((o) => ({ ...o, ok: !done && this.pactOk(o.type, o.kind) })), done };
  },
  acceptAltar(i) {
    const s = this.state, st = this.altarState();
    const o = st && st.offers[i];
    if (!o || !o.ok) return { ok: false, error: 'Bu teklif şu an kabul edilemez.' };
    if (o.type === 'slot' && s.jokers.length > this.slotCap() - ALTAR.slotCut && s.backup.length >= MAX_BACKUP)
      return { ok: false, error: 'Önce bir joker slotunu boşalt (slot −1 bedeli).' };
    if (o.type === 'coin') { const lost = Math.floor(s.coins * ALTAR.coinPct); spendCoins(s, lost); s.lnode.altar.offers[i].lost = lost; }
    if (o.type === 'lanet') this._curseAdd(ALTAR.curseShort);
    if (o.type === 'slot') {
      s.permSlotCut = (s.permSlotCut || 0) + ALTAR.slotCut;
      while (s.jokers.length > this.slotCap()) s.backup.push(s.jokers.pop());   // fazla joker backup'a iner
    }
    if (o.type === 'el' && o.kind === 'perm') s.permHandBonus = (s.permHandBonus || 0) - ALTAR.handPerm;
    if (o.kind === 'short' && (o.type === 'tur' || o.type === 'el')) {
      if (!Array.isArray(s.pacts)) s.pacts = [];
      s.pacts.push({ type: o.type, kind: 'short', left: ALTAR.rounds });
    }
    s.lnode.altar.offers[i].taken = true;
    s.altarPaid = (s.altarPaid || 0) + 1;
    if (!Array.isArray(s.betPicks)) s.betPicks = [];
    s.betPicks.unshift({ kind: o.kind === 'short' ? 'rare' : 'legendary', options: [o.reward], source: 'altar' });   // kuyruğun başına: hemen verilir
    const r = this.chooseBetPick(0);   // ödül belli: ikinci seçim ekranı yok (raf doluysa takas sorusu kalır)
    return { ok: true, curse: this.curseLevel(), reward: o.reward, pick: r };
  },
  /* ── LANETLİ ÇOCUK (final) ── */
  _cocukOn() {
    const s = this.state;
    return !!(s && s.boss && s.boss.key === 'lanetliCocuk' && this.bossOn());
  },
  cocukFog() {
    const s = this.state;
    return this._cocukOn() && s.status === 'playing' && s.turn % 2 === 1;
  },
  cocukState() {
    if (!this._cocukOn()) return null;
    const s = this.state, c = s.cocuk || {};
    return { phase: c.feda ? 3 : c.lock ? 2 : 1, fog: this.cocukFog(), triesLeft: Math.max(0, COCUK.fogTries - (c.tries || 0)),
      tries: COCUK.fogTries, showMs: COCUK.fogShowMs, locked: s.hand.filter((t) => t.cocukLock).length, feda: c.feda || null,
      lockAt: Math.round(s.target * COCUK.lockAt) };
  },
  _cocukTurnStart(events) {
    const s = this.state;
    if (!this._cocukOn()) return;
    if (!s.cocuk || s.cocuk.serial !== s.roundSerial) s.cocuk = { serial: s.roundSerial };
    s.cocuk.tries = 0;
    for (const t of s.hand) if (t.cocukLock && s.turn > t.cocukLock) { delete t.cocukLock; events.push(`🧸 Dokunaç ${COLOR_TR[t.color]} ${t.number} taşını bıraktı`); }
    if (this.cocukFog()) events.push(`🧸 İllüzyon Gözlükleri: sayılar ${COCUK.fogShowMs / 1000} sn görünür, sonra kaybolur`);
  },
  _cocukGate(tiles) {
    const s = this.state;
    if (!this._cocukOn()) return null;
    if ((tiles || []).some((t) => t.cocukLock)) return { ok: false, error: '🧸 Dokunaç bu taşı sardı — kilit bitene kadar açılamaz.' };
    if (this.cocukFog() && ((s.cocuk && s.cocuk.tries) || 0) >= COCUK.fogTries)
      return { ok: false, error: '🧸 Sis: bu tur deneme hakkın bitti.' };
    return null;
  },
  /* açılım puanı yazıldıktan sonra: Faz 2 kilidi ve Faz 3 Nihai Feda */
  _cocukAfterMeld(result) {
    const s = this.state;
    if (!this._cocukOn()) return;
    const c = s.cocuk || (s.cocuk = { serial: s.roundSerial });
    if (!c.lock && s.score >= s.target * COCUK.lockAt && s.score < s.target) {
      const cand = s.hand.filter((t) => !t.jokerTile && !this.isOkeyTile(t) && !t.special)
        .sort((a, b) => b.number - a.number).slice(0, COCUK.lockTiles);
      for (const t of cand) t.cocukLock = s.turn + COCUK.lockTurns;
      c.lock = { tiles: cand.map((t) => t.id), until: s.turn + COCUK.lockTurns };
      result.bonuses.push(`🧸 Dokunaç Kilidi: ${cand.map((t) => COLOR_TR[t.color] + ' ' + t.number).join(', ')} ${COCUK.lockTurns} tur kilitli`);
      result.cocukLock = c.lock;
    }
    if (!c.feda && s.score >= s.target) {
      const RANK = { common: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
      const items = [
        ...(s.consumables || []).map((k, i) => ({ kind: 'consum', i, key: k, icon: (CONSUMABLES[k] || {}).icon, name: (CONSUMABLES[k] || {}).name || k, r: RANK[(CONSUMABLES[k] || {}).rarity] || 1 })),
      ];
      let lost = null;
      if (items.length) {
        lost = items.reduce((a, x) => (x.r > a.r ? x : a), items[0]);
        s.consumables.splice(lost.i, 1);
      } else {
        const js = s.jokers.filter((j) => j.rarity !== 'final');
        if (js.length) {
          const j = js.reduce((a, x) => ((RANK[x.rarity] || 0) > (RANK[a.rarity] || 0) ? x : a), js[0]);
          s.jokers = s.jokers.filter((x) => x !== j);
          lost = { kind: 'joker', key: j.key, name: j.name, icon: (JOKER_DEFS[j.key] || {}).icon };
        }
      }
      const old = s.target;
      s.target = niceUp(s.target, s.target * COCUK.fedaMult);
      const extra = s.turn >= s.maxTurns;
      if (extra) s.maxTurns++;
      c.feda = { lost, old, target: s.target, extra };
      result.bonuses.push(`🧸 Nihai Feda: ${lost ? lost.name + ' kırıldı, ' : ''}hedef ${old} → ${s.target}${extra ? ', +1 tur' : ''}`);
      result.cocukFeda = c.feda;
    }
  },
  /* ── OYUNCAK KUTUSU (final jokeri) ── */
  _toyOn() {
    const s = this.state;
    return !s.jokersDisabled && this.hasActive('oyuncakKutusu');
  },
  _toyMult() {
    const j = this._recOf('oyuncakKutusu');
    return (j && j.toyMult) || OYUNCAK.multStart;
  },
  toyState() {
    const s = this.state;
    if (!this._toyOn()) return null;
    return { box: (s.toyBox || []).slice(), ready: s.toyReady || null, cap: OYUNCAK.cap, mult: this._toyMult() };
  },
  _toyCheck(events) {
    const s = this.state, box = s.toyBox || [];
    if (s.toyReady || box.length < 3) return;
    const free = this._freePerColors();
    let best = null;
    for (let m = 1; m < (1 << box.length); m++) {
      const g = box.filter((_, i) => m & (1 << i));
      if (g.length < 3 || (best && g.length <= best.tiles.length)) continue;
      const r = resolveCombo(g, (t) => this.isOkeyTile(t), free, null);
      if (r && (r.type === 'per' || r.type === 'sirali'))
        best = { type: r.type, tiles: orderComboTiles(r.type, g, r.values, (t) => this.isOkeyTile(t)), values: r.values, usedOkey: r.usedOkey };
    }
    if (!best) return;
    s.toyBox = box.filter((t) => !best.tiles.includes(t));
    s.toyReady = best;
    events.push(`🧸 Oyuncak Kutusu: Çocuk bir ${best.type === 'per' ? 'Per' : 'Sıralı'} kurdu — sonraki açılımına eklenecek`);
  },
  /* bekleyen kutu grubu bu açılıma eklenir: katkısı (grupla – grupsuz) × kutu çarpanı */
  _toyApply(r) {
    const s = this.state;
    if (!s.toyReady || !this._toyOn()) return;
    const keep = s.staged;
    let withToy;
    s.staged = [...keep, s.toyReady];
    try { withToy = this._calcOpening().final; } finally { s.staged = keep; }
    const mult = this._toyMult();
    const add = Math.max(0, Math.round((withToy - r.final) * mult));
    r.final += add;
    r.triggered = [...(r.triggered || []), { id: 'oyuncakKutusu', name: 'Oyuncak Kutusu', text: `kutu grubu ×${mult}: +${add} puan` }];
    const j = this._recOf('oyuncakKutusu');
    if (j) j.toyMult = mult + OYUNCAK.multStep;
    s.discardPile.push(...s.toyReady.tiles);
    s.toyReady = null;
    s.toyPlayed = (s.toyPlayed || 0) + 1;
  },
  /* ── OLAYLAR (d) ── havuz 4, run'da tekrar yok. Mini oyunlar giriş ister (E coin ya da lanet +1); kısa olaylar tek soru. */
  levEntry() { return LEVENT.entryBase + LEVENT.entryPer * (this.state ? this.state.stage : 1); },
  _rollEvent() {
    const s = this.state;
    if (!Array.isArray(s.levUsed)) s.levUsed = [];
    const left = LEVENT.pool.filter((k) => !s.levUsed.includes(k));
    const key = left.length ? left[Math.floor(this.rng() * left.length)] : null;
    if (key) s.levUsed.push(key);
    s.lnode.ev = { key, mini: LEVENT.mini.includes(key), phase: key ? 'offer' : 'done' };
  },
  levState() {
    const s = this.state;
    if (!s || s.status !== 'node' || !s.lnode || s.lnode.type !== 'olay' || !s.lnode.ev) return null;
    const ev = s.lnode.ev, E = this.levEntry();
    const out = { key: ev.key, mini: ev.mini, phase: ev.phase, entry: E, result: ev.result || null };
    if (ev.mini) out.ladder = this.levLadder();
    if (ev.key === 'merdiven' && ev.m) {
      const m = ev.m;
      out.m = { cur: m.cur, step: m.step, left: m.bag.length, curseLeft: m.bag.filter((t) => t === 'L').length,
        hi: m.bag.filter((t) => t !== 'L' && t >= m.cur).length, lo: m.bag.filter((t) => t !== 'L' && t <= m.cur).length, last: m.last || null };
    }
    if (ev.key === 'hafiza' && ev.h)
      out.h = { cards: ev.h.cards.map((c, i) => ({ face: c.gone || ev.h.open.includes(i) ? c.face : null, gone: !!c.gone })),
        open: [...ev.h.open], moves: ev.h.moves, got: [...ev.h.got] };
    if (ev.key === 'kayipOkey' && ev.k) out.k = { step: ev.k.step, cups: ev.k.cups, round: ev.k.round || null, last: ev.k.last || null };
    return out;
  },
  /* basamak ödülleri (Merdiven / Kayıp Okey) */
  levLadder() {
    const E = this.levEntry();
    return LEVENT.ladder.map((k, i) => ({ coin: Math.round(k * E), curse: i === 2 ? -1 : 0,
      pick: i === 4 ? 'rare' : i === 5 ? 'legendary' : null }));
  },
  /* mini oyuna gir: pay = 'coin' | 'curse' */
  levEnter(pay) {
    const s = this.state, ev = s.lnode && s.lnode.ev;
    if (!ev || !ev.mini || ev.phase !== 'offer') return { ok: false };
    if (pay === 'coin') { if (s.coins < this.levEntry()) return { ok: false, error: 'Yetersiz coin.' }; spendCoins(s, this.levEntry()); }
    else if (pay === 'curse') this._curseAdd(1);
    else return { ok: false };
    ev.phase = 'play';
    if (ev.key === 'merdiven') {
      const bag = [];
      for (let c = 0; c < 2; c++) for (let n = 1; n <= 13; n++) bag.push(n);
      const cur = bag.splice(Math.floor(this.rng() * bag.length), 1)[0];
      for (let k = 0; k < LEVENT.merdivenCurse; k++) bag.push('L');
      ev.m = { bag, cur, step: 0 };
    }
    if (ev.key === 'hafiza') {
      const faces = ['kirmizi', 'mavi', 'sari', 'siyah', 'okey', 'lanet'].flatMap((f) => [f, f]);
      for (let i = faces.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]]; }
      ev.h = { cards: faces.map((face) => ({ face, gone: false })), open: [], moves: LEVENT.hafizaMoves, got: [] };
    }
    if (ev.key === 'kayipOkey') { ev.k = { step: 0, cups: LEVENT.kayipCups[0] }; this._kayipRound(); }
    return { ok: true };
  },
  /* basamak ödülünü ver (BIRAK ya da son basamak) */
  _levPayLadder(step) {
    const s = this.state, ev = s.lnode.ev;
    if (step <= 0) { ev.phase = 'done'; ev.result = { kind: 'stop', step: 0 }; return ev.result; }
    const r = this.levLadder()[step - 1];
    gainCoins(s, r.coin);
    if (r.curse) this._curseAdd(r.curse);
    if (r.pick) { const pk = this._rollBetPick(r.pick, new Set()); if (pk) { if (!Array.isArray(s.betPicks)) s.betPicks = []; s.betPicks.push(pk); } }
    ev.phase = 'done';
    ev.result = { kind: 'win', step, coin: r.coin, curse: r.curse, pick: r.pick };
    return ev.result;
  },
  /* çöküş: basamak ödülü yanar; curse → lanet +1 (Merdiven'de Lanet Taşı, Kayıp Okey'de yanlış örtü) */
  _levCrash(curse) {
    const s = this.state, ev = s.lnode.ev;
    if (curse) this._curseAdd(1);
    ev.phase = 'done';
    ev.result = { kind: 'crash', curse: curse ? 1 : 0 };
    return ev.result;
  },
  /* LANET MERDİVENİ — dir: 'hi' (büyük ya da eşit) | 'lo' (küçük ya da eşit) */
  merdivenGuess(dir) {
    const s = this.state, ev = s.lnode && s.lnode.ev;
    if (!ev || ev.key !== 'merdiven' || ev.phase !== 'play') return { ok: false };
    const m = ev.m;
    const tile = m.bag.splice(Math.floor(this.rng() * m.bag.length), 1)[0];
    m.last = { tile, dir, from: m.cur };
    if (tile === 'L') return { ok: true, tile, crashed: true, res: this._levCrash(true) };
    const right = dir === 'hi' ? tile >= m.cur : tile <= m.cur;
    m.cur = tile;
    if (!right) return { ok: true, tile, crashed: true, res: this._levCrash(false) };
    m.step++;
    if (m.step >= LEVENT.ladder.length) return { ok: true, tile, step: m.step, res: this._levPayLadder(m.step) };
    return { ok: true, tile, step: m.step };
  },
  /* Merdiven / Kayıp Okey: BIRAK — ulaşılan basamağın ödülü */
  levStop() {
    const s = this.state, ev = s.lnode && s.lnode.ev;
    if (!ev || ev.phase !== 'play' || !(ev.key === 'merdiven' || ev.key === 'kayipOkey')) return { ok: false };
    return { ok: true, res: this._levPayLadder(ev.key === 'merdiven' ? ev.m.step : ev.k.step) };
  },
  /* KEMİK HAFIZASI — bir kart çevir; ikinci kartta hamle düşer, eş çıkarsa ödül hemen verilir */
  hafizaFlip(i) {
    const s = this.state, ev = s.lnode && s.lnode.ev;
    if (!ev || ev.key !== 'hafiza' || ev.phase !== 'play') return { ok: false };
    const h = ev.h, c = h.cards[i];
    if (!c || c.gone || h.open.includes(i)) return { ok: false };
    h.open.push(i);
    if (h.open.length < 2) return { ok: true, face: c.face };
    h.moves--;
    const [a, b] = h.open.map((k) => h.cards[k]);
    h.open = [];   // ikinci taştan sonra açık kalan yok: eş değilse ikisi de kapanır (kullanıcı 2026-12-16: "kapanmıyorlar")
    let pair = null;
    if (a.face === b.face) {
      a.gone = b.gone = true;
      pair = this._hafizaPay(a.face);
      h.got.push(pair);
    }
    if (h.moves <= 0 || h.cards.every((x) => x.gone || x.face === 'lanet')) { ev.phase = 'done'; ev.result = { kind: 'hafiza', got: h.got }; }
    return { ok: true, face: c.face, pair, moves: h.moves, done: ev.phase === 'done' };
  },
  _hafizaPay(face, inner) {
    const s = this.state;
    if (face === 'kirmizi') { const c = this.levEntry(); gainCoins(s, c); return { face, coin: c }; }
    if (face === 'mavi') { this._curseAdd(-1); return { face, curse: -1 }; }
    if (face === 'sari') {
      const ups = this._genUpgradeOffer(1).rolled;
      const notes = ups.length ? this._applyUpgrade(ups[0]) : [];
      return { face, up: ups[0] || null, notes };
    }
    if (face === 'siyah') {
      const pk = this._rollBetPick('rare', new Set());
      if (pk) { if (!Array.isArray(s.betPicks)) s.betPicks = []; s.betPicks.push(pk); }
      return { face, pick: 'rare' };
    }
    if (face === 'lanet') { this._curseAdd(1); return { face, curse: 1 }; }
    if (face === 'okey' && !inner) {   // okey çifti: iki renkli çiftin ödülü
      const pool = ['kirmizi', 'mavi', 'sari', 'siyah'];
      const two = [pool.splice(Math.floor(this.rng() * pool.length), 1)[0], pool.splice(Math.floor(this.rng() * pool.length), 1)[0]];
      return { face, both: two.map((f) => this._hafizaPay(f, true)) };
    }
    return { face };
  },
  /* KAYIP OKEY — tur kurgusu: örtüler karışır (görünür takaslar), karanlıkta lanetli el iki örtünün yerini değiştirir */
  _kayipRound() {
    const ev = this.state.lnode.ev, k = ev.k, n = k.cups;
    const start = Math.floor(this.rng() * n);
    const swaps = [];
    const cnt = 3 + k.step * 2;
    for (let q = 0; q < cnt; q++) {
      const a = Math.floor(this.rng() * n);
      let b = Math.floor(this.rng() * (n - 1)); if (b >= a) b++;
      swaps.push([a, b]);
    }
    const ha = Math.floor(this.rng() * n);
    let hb = Math.floor(this.rng() * (n - 1)); if (hb >= ha) hb++;
    let pos = start;
    for (const [a, b] of [...swaps, [ha, hb]]) pos = pos === a ? b : pos === b ? a : pos;
    k.round = { start, swaps, hand: [ha, hb], speed: 1 + 0.25 * k.step };
    k.answer = pos;
  },
  kayipPick(i) {
    const s = this.state, ev = s.lnode && s.lnode.ev;
    if (!ev || ev.key !== 'kayipOkey' || ev.phase !== 'play') return { ok: false };
    const k = ev.k, answer = k.answer;
    k.last = { pick: i, answer };
    if (i !== answer) return { ok: true, right: false, answer, res: this._levCrash(true) };
    k.step++;
    if (k.step >= LEVENT.ladder.length) return { ok: true, right: true, answer, step: k.step, res: this._levPayLadder(k.step) };
    k.cups = LEVENT.kayipCups[k.step];
    this._kayipRound();
    return { ok: true, right: true, answer, step: k.step };
  },
  /* KISA OLAYLAR — opt: seçenek, arg: joker id (gerekirse) */
  levChoose(opt, arg) {
    const s = this.state, ev = s.lnode && s.lnode.ev;
    if (!ev || ev.phase !== 'offer') return { ok: false };
    if (opt === 'gec') { ev.phase = 'done'; ev.result = { kind: 'gec' }; return { ok: true, res: ev.result }; }
    if (ev.mini) return { ok: false };
    const findJ = () => [...s.jokers, ...s.backup].find((j) => j.id === arg);
    const dropJ = (j) => { s.jokers = s.jokers.filter((x) => x !== j); s.backup = s.backup.filter((x) => x !== j); };
    let res = null;
    if (ev.key === 'kanliPazarlik') {
      const j = findJ();
      if (!j || !this.canSellJoker(j.id).ok) return { ok: false, needsJoker: true, error: 'Vereceğin jokeri seç.' };
      if (opt !== 'coin' && opt !== 'curse') return { ok: false };   // seçenek geçersizse joker gitmez
      dropJ(j);
      if (opt === 'coin') { const c = jokerSell(j.key, j.rarity) * LEVENT.pazarlikMult; gainCoins(s, c); res = { coin: c, joker: j.name }; }
      else if (opt === 'curse') { this._curseAdd(-LEVENT.pazarlikCurse); res = { curse: -LEVENT.pazarlikCurse, joker: j.name }; }
      else return { ok: false };
    } else return { ok: false };
    ev.phase = 'done';
    ev.result = { kind: opt, ...res };
    return { ok: true, res: ev.result };
  },
  /* lanetli eşya ödülünde Legendary şansı: %20 + lanet başına %5 */
  cursedLegChance() { return Math.min(1, CURSE.legBase + CURSE.legPer * this.curseLevel()); },
  /* raund kazanılınca: Lanetli Raund ödül kartı; Sessiz Çan ve Lanet Kalbi raund sonunda lanet +1 */
  _lanetRoundEnd(notes) {
    const s = this.state;
    if (!this.lanetliOn()) return;
    if (s.lnode && s.lnode.type === 'elit' && s.lnode.serial === s.roundSerial) {
      const pk = this._rollCursedPick(this.rng() < this.cursedLegChance() ? 'legendary' : 'rare', new Set());
      if (pk) { pk.source = 'elit'; if (!Array.isArray(s.betPicks)) s.betPicks = []; s.betPicks.push(pk); }
      notes.push('Lanetli Raund ödülü: 3 karttan birini seç');
    }
    if (s.canRound === s.roundSerial) { this._curseAdd(1); notes.push('Sessiz Çan: lanet +1'); }
    if (s.kalpRound === s.roundSerial) { this._curseAdd(1); notes.push('Lanet Kalbi: lanet +1'); }
  },
  /* boss kazanılınca: Lanet Tacı her stage +1 */
  _lanetStageEnd(notes) {
    if (!this.lanetliOn()) return;
    if (this.hasActive('lanetTaci')) { this._curseAdd(1); notes.push('Lanet Tacı: lanet +1'); }
  },

  /* Tüketilebilir envanter kapasitesi — taban GDD 6.5b'deki 3, Heybe ile
     kalıcı olarak büyür (maks CONSUM_SLOT_MAX). */
  consumCap() {
    return Math.min(CONSUM_SLOT_MAX, MAX_CONSUMABLES + (this.state?.consumSlotBonus || 0));
  },

  /* PLAYTEST 9 · GRUP L — ANA SLOT KAPASİTESİ ARTIK DİNAMİK.
     Taban MAX_SLOTS (5); Tacir Mektubu tüketilebiliri `slotBonus` ile
     tavana (SLOT_BONUS_MAX) kadar büyütür. Kapasiteyi soran TÜM kod bunu
     kullanır — MAX_SLOTS'a doğrudan bakan yer kalmamalı. */
  slotCap() {
    return MAX_SLOTS + Math.min(SLOT_BONUS_MAX, this.state?.slotBonus || 0) - (this.state?.permSlotCut || 0)   // Adak Sunağı bedeli
      + this._vipExtraSlots();   // VIP Grup — VIP jokerinin kendi yeri + Master Artist'in çizim slotları
  },

  /* GRUP E (P22) — "elimde zaten Game Over'ı önleyen bir kart var mı?"
     Kurtarıcı zincirinin (bkz. discardAndDraw → Game Over dalı) joker
     ayağıyla BİREBİR aynı listedir; oradaki bir kart değişirse burası da
     değişmelidir. Ana Slot dışında Backup ve Deste de sayılır: ikisi de
     oyuncunun sahip olduğu kartlardır, biri sıra bekler diğeri desteye
     karışmıştır.
     ⚠ Pandora (truva) YALNIZ Umut'a dönüşmüşse sayılır: varyant kart ele
     gelene kadar belli olmaz, üçte bir ihtimalli bir olasılığa bakıp
     gerçek bir güvenlik ağını oyuncudan saklamak yanlış olurdu. */
  /* GRUP F (P22) — ÖZEL TAŞ KAYDI EKLEMENİN TEK KAPISI.
     Kara Delik Taşı KOPYA BAZINDA yoğunlaştığı için her kaydın kalıcı bir
     kimliği (`sid`) olmalı: desteye her raund YENİ bir taş nesnesi
     basılır (bkz. _startRound), o nesne `sid` ile kendi kaydına bağlanır.
     Kimliksiz takip değer bazlı olurdu ve iki aynı yüzlü kopya birbirinin
     yoğunluğunu okurdu. */
  /* Grup I: bir özel taş desteden kalkarken KAYDI da düşmeli, yoksa
     "destede kaç kopya var" sayacı şişer ve store o türü hiç göstermez. */
  _dropSpecialRecord(tile) {
    const s = this.state;
    if (!tile || !tile.special || !Array.isArray(s.specialTiles)) return false;
    const i = tile.sid != null
      ? s.specialTiles.findIndex(x => x.sid === tile.sid)
      : s.specialTiles.findIndex(x => x.kind === tile.special);
    if (i < 0) return false;
    s.specialTiles.splice(i, 1);
    return true;
  },

  _addSpecialTile(kind, color, number) {
    const s = this.state;
    s.spSeq = (s.spSeq || 0) + 1;
    const rec = { kind, color, number, sid: s.spSeq };
    s.specialTiles.push(rec);
    return rec;
  },

  /* ============================================================
     MIKNATIS (PLAYTEST 28 · GRUP H)
     Kayıt kimliği iki türlüdür ve bu bilinçlidir:
       · ÖZEL taş  → `sid` (kalıcı ve benzersiz, specialTiles ile aynı dil)
       · NORMAL taş → renk + sayı
     Normal taşın kalıcı bir kimliği YOKTUR — deste her raund sıfırdan
     kurulur (bkz. _startRound), tıpkı `tileMods`'un remove/add kayıtları
     gibi. Değer bazlı takibin tehlikesi (taş çoğalması/kaybolması) burada
     DOĞMAZ, çünkü mıknatıs taş ÜRETMEZ ya da SİLMEZ: yalnız var olan bir
     taşı desteden ele TAŞIR, sayılar sabit kalır.
     Belirsizliği tümden kapatmak için aynı renk+sayıdan İKİNCİ bir taşın
     mıknatıslanması engellenir (bkz. useConsumable) — böylece bir kaydın
     hangi taşa ait olduğu her zaman tektir ve Çekiç/Taç/Boya bir taşı
     dönüştürdüğünde kaydı doğru şekilde güncelleyebiliriz.
     ============================================================ */
  _magnetOf(tile) {
    const list = this.state?.magnets || [];
    if (tile.sid != null) return list.find(m => m.sid === tile.sid) || null;
    return list.find(m => m.sid == null
      && m.color === tile.color && m.number === tile.number) || null;
  },

  _dropMagnet(tile) {
    const s = this.state;
    const rec = this._magnetOf(tile);
    if (!rec) return false;
    s.magnets.splice(s.magnets.indexOf(rec), 1);
    return true;
  },

  /* Çekiç / Taç / Boya bir taşı kalıcı olarak dönüştürdüğünde kaydı da
     taşı: yoksa kayıt eski renk+sayıya bakmaya devam eder, o taş bir daha
     hiç bulunamaz ve 10 coinlik kart sessizce ölürdü. */
  _retuneMagnet(tile, oldColor, oldNumber) {
    const list = this.state?.magnets || [];
    const rec = tile.sid != null
      ? list.find(m => m.sid === tile.sid)
      : list.find(m => m.sid == null && m.color === oldColor && m.number === oldNumber);
    if (!rec) return false;
    rec.color = tile.color;
    rec.number = tile.number;
    return true;
  },

  /* Raund başında çalışır: mıknatıslı taşlar ele çekilir.
     TAKAS eder, kopyalamaz — elden rastgele bir taş desteye geri gider, yani
     el büyüklüğü de deste sayısı da değişmez (el bütünlüğü nöbetçisi bunu
     denetler). Taş ne elde ne destede bulunamıyorsa kayıt ÖLMÜŞTÜR (taş
     Ustura ile silinmiş ya da dönüşüp kaydı kaçırmış olabilir) ve düşürülür;
     ölü kayıt her raund boşuna aranmaz. */
  _applyMagnets(notes) {
    const s = this.state;
    if (!Array.isArray(s.magnets) || !s.magnets.length) return;
    const pulled = [];
    for (const rec of [...s.magnets]) {
      const match = (t) => (rec.sid != null
        ? t.sid === rec.sid
        : t.sid == null && t.color === rec.color && t.number === rec.number);
      const inHand = s.hand.find(match);
      if (inHand) { inHand.magnet = true; continue; }
      const di = s.deck.findIndex(match);
      if (di === -1) { s.magnets.splice(s.magnets.indexOf(rec), 1); continue; }
      const tile = s.deck.splice(di, 1)[0];
      tile.magnet = true;
      /* Yerine gidecek taş: elden MIKNATISLI OLMAYAN rastgele biri. Hepsi
         mıknatıslıysa (tavan 3 < el 15 olduğu için pratikte imkânsız) takas
         yapılmaz, taş desteye geri konur — el şişirilmez. */
      const cands = s.hand.map((t, i) => ({ t, i })).filter(x => !x.t.magnet);
      if (!cands.length) { s.deck.splice(di, 0, tile); continue; }
      const pick = cands[Math.floor(this.rng() * cands.length)];
      const out = s.hand.splice(pick.i, 1)[0];
      s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0, out);
      s.hand.push(tile);
      pulled.push(`${COLOR_TR[tile.color]} ${tile.number}`);
    }
    if (pulled.length && notes)
      notes.push(`🧲 Mıknatıs: ${pulled.join(', ')} eline çekildi`);
  },

  /* Bir Kara Delik Taşı nesnesinin ŞU ANKİ puan değeri (taban + yoğunluk) */
  kdTasiValue(tile) {
    const rec = (this.state?.specialTiles || []).find(x => x.sid === tile.sid);
    return Math.min(KD_TASI_MAX, KD_TASI_BASE + ((rec && rec.kdGrow) || 0));
  },

  hasRescueJoker() {
    const s = this.state;
    if (!s) return false;
    return [...(s.jokers || []), ...(s.backup || []), ...(s.deckJokers || [])].some(j =>
         j.key === 'theWorld'
      || (j.key === 'misunderstood' && !j.awakened)   // P49: uyanmış V2 bir daha kurtarmaz
      || (j.key === 'kaptan' && !j.saveUsed)
      || (j.key === 'truva' && j.pandora === 'umut' && !j.umutUsed && !s.umutRunUsed));
  },

  /* Bu raundun destesindeki TOPLAM taş sayısı — UI'daki "kalan/toplam"
     sayacı için (Figma oyun ekranı 210:3627). Deste dışına çıkmış taşlar da
     o destenin parçasıdır, bu yüzden taşın bulunabileceği tüm yerler
     taranır. Bungie kopyaları gibi türetilmiş taşlar da sayılır: oyuncu
     ekranda kaç taşla oynadığını görmelidir. */
  /* PLAYTEST 25 · GRUP A — sayaç artık TEK KAYNAKTAN (tileZones) okuyor.
     Eskiden kendi elle yazılmış listesi vardı ve boss'un çaldığı taşı
     saymıyordu: boss taşı çalar çalmaz ekrandaki toplam düşüyordu
     (104 → 103), yani sayacın kendisi "bir taş yok oldu" diyordu. */
  totalTilesInPlay() {
    if (!this.state) return 0;
    let n = 0;
    for (const arr of Object.values(this.tileZones())) n += arr.length;
    return n;
  },

  /* Açık store'a anında bir joker rafı ekle (Vitrin yükseltmesi +
     Tacir Mektubu tüketilebiliri ortak kullanır). */
  /* Store raflarının GÜNCEL genişliği. Tavan burada uygulanır: bu
     fonksiyonlardan geçmeyen hiçbir yer raf sayısı okumaz. */
  /* "Slot/raf büyüten" bir değnek tavana vurduysa artık SATIŞA da,
     PAKETE de girmez (kullanıcı kuralı 2026-09-04: oyuncunun karşısına
     hiçbir şey yapmayan bir seçenek çıkmasın). Heybe envanteri büyütür;
     envanter zaten en büyük hâldeyse kart satın alınabilir ama
     kullanılamaz durumdaydı — artık havuza hiç girmiyor. */
  _consumOfferable(key, opts) {
    if (CONSUMABLES[key]?.cursed && !this.lanetliOn()) return false;   // lanetli değnek yalnız Lanetli Boyut'ta
    if (CONSUMABLES[key]?.cursed && CONSUMABLES[key].rarity !== 'common' && !(opts && opts.cursedAll)) return false;   // Rare+ yalnız yol/sunak
    if (key === 'heybe') return this.consumCap() < CONSUM_SLOT_MAX;
    /* Ferman hakkı dolduysa kart artık satılmaz/paketten çıkmaz —
       Ambar'ın tavan elemesiyle aynı kural (ölü kart teklif edilmez). */
    if (key === 'ferman') return (this.state?.fermanUsed || 0) < FERMAN_MAX;
    /* Mıknatıs tavanı doluysa kart ölü teklif olurdu — Ambar/Ferman kuralı. */
    if (key === 'miknatis') return (this.state?.magnets || []).length < MAGNET_MAX;
    /* P54 · Bölüm 1 · Madde 7 (bug) — VERNİKLER TAVANDA DA TEKLİF EDİLİYORDU.
       Gümüş Vernik / Altın Vernik destede o özel taştan SPECIAL_MAX_COPIES
       (5) varken kullanılamaz ("vernik tutmaz"), ama bu süzgeçte yoktular →
       store'da ve pakette ölü kart olarak çıkmaya devam ediyorlardı. Aynı
       "işe yaramaz ödül havuza girmez" kuralı. */
    const vernik = VERNIK_KIND[key];
    if (vernik) {
      const def = SPECIAL_TILES[vernik];
      return (this.state?.specialTiles || []).filter(x => x.kind === vernik).length < def.maxCopies;
    }
    return true;
  },

  shopJokerSlots() {
    return Math.min(SHOP_JOKER_MAX,
      SHOP_JOKER_BASE + (this.state?.extraShopSlots || 0));
  },
  shopExtraSlots() {
    return Math.min(SHOP_EXTRA_MAX,
      SHOP_EXTRA_BASE + (this.state?.extraRowSlots || 0));
  },
  /* İkinci rafta yalnız değnek sabittir; büyüme paket slotuna gider. */
  shopPackSlots() {
    return Math.max(0, this.shopExtraSlots() - SHOP_EXTRA_FIXED);
  },
  /* İki raf da tavanda mı? (raf ödülü havuzdan bu bilgiyle düşer) */
  shopShelvesFull() {
    return this.shopJokerSlots() >= SHOP_JOKER_MAX
      && this.shopExtraSlots() >= SHOP_EXTRA_MAX;
  },

  /* Mevcut store'a HEMEN bir gizli paket ekler (Vitrin ikinci rafı
     büyüttüğünde "anında etki" hissi joker rafındakiyle aynı olsun). */
  _addExtraSlotNow() {
    const s = this.state;
    if (!s.store) return false;
    const packs = s.store.packs || (s.store.packs = []);
    if (packs.length >= this.shopPackSlots()) return false;
    const taken = new Set(packs.map(p => p.kind));
    const useful = Object.values(PACK_DEFS).filter(d => this._packUseful(d.kind));
    /* P67 — üç tür de raftaysa (artık taban böyle) ikinci paket herhangi bir tür olabilir */
    const fresh = useful.filter(d => !taken.has(d.kind));
    const pool = fresh.length ? fresh : useful;
    if (!pool.length) return false;
    const def = pool[Math.floor(this.rng() * pool.length)];
    packs.push({ kind: def.kind, price: def.price, sold: false });
    return true;
  },

  /* denetim SY-12 — "sahip olduğun jokerler" (store/paket/bahis ödülü tekrar süzgeci) susturma
     süzgeci OLMADAN: slotRecs() Lady Luck'ın büyülediği / Orion'un kemerine taktığı jokeri o raund
     dışarıda bırakıyor, aynı joker yeniden teklif ediliyordu. */
  _ownedJokerKeys() {
    const s = this.state;
    return new Set([...s.jokers.flatMap(j => this._recsOf(j)), ...(s.backup || []), ...(s.deckJokers || [])].map(j => j.key));
  },

  _addShopSlotNow() {
    const s = this.state;
    if (!s.store) return false;
    const owned = this._ownedJokerKeys();   // denetim SY-12
    const taken = new Set(s.store.items.map(i => i.key));
    const pool = this.jokerPool(d =>
      d.rarity !== 'epic' && !owned.has(d.key) && !taken.has(d.key));
    if (!pool.length) return false;
    const rarity = this._rollRarity();
    const inR = pool.filter(d => d.rarity === rarity);
    const def = (inR.length ? inR : pool)[Math.floor(this.rng() * (inR.length ? inR.length : pool.length))];
    s.store.items.push({ key: def.key, name: def.name, desc: def.desc,
      rarity: def.rarity, price: RARITY[def.rarity].price, discounted: false, sold: false });
    return true;
  },

  nextRound() {
    const s = this.state;
    // NOT: Joker süre azalması (GDD 7.2) artık burada DEĞİL — raund
    // kazanıldığı anda, store üretilmeden ÖNCE _ageJokers() ile yapılır.
    // Böylece süresi dolan joker store'a hiç girmez.
    /* LANETLİ RUN — duraktan (store/pınar/sunak/olay) çıkış ve boss dışı raund sonu haritaya döner */
    if (this.lanetliOn() && s.status === 'node') return void this.leaveNode();
    if (this.lanetliOn() && s.status === 'map') return;
    s.roundStartNotes = [];
    this._resolvePendingPacks(s.roundStartNotes); // Grup F güvenlik ağı
    this._resolveBetPicks(s.roundStartNotes);     // P58 · Kumarhane güvenlik ağı
    this.bjClose();                               // yarım kalan Blackjack eli kapanır (oyuncu durmuş sayılır)

    /* denetim3 #21/#35/#43 (kullanıcı kararı 2026-10-23: "backup'ta beklesin") — ZORUNLU GEÇİŞ KALKTI.
       Eskiden backup jokeri 3 raund (son hakkıysa 1) sonra zorla ana slota geçiyor, ana slot doluysa
       en düşük nadirlikteki joker SESSİZCE satılıyordu (bildirimler kapalı → "jokerim yok oldu").
       Artık backup'taki joker oyuncu taşıyana kadar donmuş bekler; hiçbir joker kendiliğinden satılmaz.
       Aşağıdaki eski blok `waitLeft` hiç azalmadığı için çalışmaz (eski kayıtlar için yerinde). */
    for (const b of [...s.backup]) {
      if (BACKUP_FORCED_MOVE) b.waitLeft--;
      if (BACKUP_FORCED_MOVE && b.waitLeft <= 0) {
        s.backup = s.backup.filter(x => x !== b);
        if (s.jokers.length < this.slotCap()) {
          b.fresh = true;
          s.jokers.push(b);
          s.roundStartNotes.push(`${b.name} backup süresi doldu → Ana Slot'a geçti`);
        } else {
          // ana slot dolu → en düşük nadirlik otomatik satılır (GDD 7.4)
          const order = ['common', 'rare', 'epic', 'legendary', 'mythic', 'final'];
          const lowest = [...s.jokers].sort((a, c) => order.indexOf(a.rarity) - order.indexOf(c.rarity))[0];
          s.jokers = s.jokers.filter(x => x !== lowest);
          gainCoins(s, jokerSell(lowest.key, lowest.rarity));
          b.fresh = true;
          s.jokers.push(b);
          s.roundStartNotes.push(
            `${b.name} zorla Ana Slot'a geçti; ${lowest.name} otomatik satıldı (+${jokerSell(lowest.key, lowest.rarity)} coin)`);
        }
      }
    }

    // raund/stage ilerlemesi. Trainer: stage sayısı oyuncu seçimi
    // (Sonsuz Mod = Infinity → hiç bitmez, stage'ler TARGET_GROWTH ile sertleşir).
    if (s.roundInStage >= 3 && s.stage >= this.totalStages()) {
      // Son stage'in boss'u da geçildi — RUN TAMAMLANDI
      s.status = 'runComplete';
      return;
    }
    if (this.lanetliOn() && s.roundInStage < 3) {   // boss dışı raund bitti: sıradaki durak haritadan seçilir
      if (s.store) s.pendingLocks = this._locksFrom(s.store);
      s.store = null; s.lnode = null; s.status = 'map';
      return;
    }
    if (s.roundInStage >= 3) {
      s.stage++;
      /* P71 — final stage normal raund taşımaz: doğrudan boss raunduna açılır (Lanetli Run'da final de haritalı) */
      s.roundInStage = this.isFinalStage() && !this.lanetliOn() ? 3 : 1;
      if (this.isFinalStage()) {
        const fd = FINAL_BOSSES[runModeOf(s).finalBoss];
        s.roundStartNotes.push(`${fd.icon} FİNAL: ${fd.name} masada seni bekliyor`);
      }
      s.okey = this._rollOkey();
      s.roundStartNotes.push(
        `Stage ${s.stage} — yeni okey ilan edildi: ${COLOR_TR[s.okey.color]} ${s.okey.number}`);
      // Grup H — el büyümesi otomatik ve koşulsuz bir sistemdir; oyuncuya duyurulur
      if (handSizeFor(s.stage) > handSizeFor(s.stage - 1))
        s.roundStartNotes.push(
          `🖐️ Istakan büyüdü: raundlara artık ${handSizeFor(s.stage)} taşla başlıyorsun`);
    } else {
      s.roundInStage++;
    }
    /* P58 · Kumarhane: raund arası store yoksa önceki stage sonu store'unun
       kilitleri sonraki store'a kadar korunur. */
    if (s.store) s.pendingLocks = this._locksFrom(s.store); // kilitli ürünler sonraki store'a
    s.store = null;
    if (this.lanetliOn()) {   // LANETLİ RUN — yeni stage haritası; ilk durak seçilene kadar raund kurulmaz
      s.boss = null;
      this._genStageMap();
      s.status = 'map';
      return;
    }
    this._startRound(s.roundStartNotes);
  },


  /* Bu run'ın toplam stage sayısı — normalde sabit TOTAL_STAGES, trainer
     modunda oyuncunun seçtiği değer (Infinity = Sonsuz Mod). */
  totalStages() {
    /* P53 · SONSUZ MOD (kullanıcı kararı 2026-09-19): AYRI BİR MOD DEĞİLDİR.
       Temel run'ın 8 stage'i bitince oyuncuya zafer ekranında sorulur; "devam"
       derse bu bayrak açılır ve run'ın sonu kalkar. Stage'ler TARGET_GROWTH ile
       sertleşmeye devam eder (bkz. targetFor, tablo dışı dal). */
    if (this.state && this.state.endless) return Infinity;
    if (this.trainerMode && this.state.trainerStages) return this.state.trainerStages;
    const m = runModeOf(this.state);
    return m.stages + (m.finalBoss ? 1 : 0);   // MADDE D4 · P71 — Kumarhane 4 + FİNAL
  },

  /* P71 — finale gelindi mi: modun 4 stage'inin ÜSTÜNDEKİ tek raundluk stage */
  isFinalStage() {
    const s = this.state;
    const m = runModeOf(s);
    return !this.trainerMode && !!m.finalBoss && s.stage === m.stages + 1;
  },

  /* P53 — SONSUZ MODA GEÇ. Zafer ekranındaki "Devam et" düğmesi çağırır.
     Run bitmiş sayılmaz: mühür kaldırılır ve son boss'un ÜRETİLMEYEN iki
     ödülü (yükseltme çarkı + store) burada üretilir — yani oyuncu sanki
     sıradan bir stage geçişindeymiş gibi devam eder. */
  continueEndless() {
    const s = this.state;
    if (!s) return { ok: false, error: 'Run yok.' };
    if (!s.runFinished && s.status !== 'runComplete')
      return { ok: false, error: 'Sonsuz Mod yalnız run tamamlanınca açılır.' };
    s.endless = true;
    s.runFinished = false;
    s.status = 'won';              // raund sonu akışı normal şekilde sürsün
    if (!s.upgradeOffer) s.upgradeOffer = this._genUpgradeOffer();
    if (!s.store) { s.store = this._generateStore(s.pendingLocks); s.pendingLocks = null; }
    return { ok: true, stage: s.stage };
  },

  /* MADDE D4 — aktif run modunun tanımı (UI ve testler için tek kaynak). */
  runMode() { return runModeOf(this.state); },
  /* P58 · Grup D — mod listesi tek kaynaktan (Trainer kurulum ekranı okur) */
  runModeKeys() { return Object.keys(RUN_MODES); },
  runModeStages(key) { return (RUN_MODES[key] || RUN_MODES.base).stages; },

  /* ===== P58 · GRUP C — KUMARHANE RUN ===== */
  kumarhaneOn() { return !!runModeOf(this.state).kumarhane; },
  needsBet() {
    const s = this.state;
    return !!s && this.kumarhaneOn() && s.status === 'playing' && !s.bet;
  },
  betOptions() {
    const s = this.state;
    const base = s.betBaseTarget ?? s.target;
    return BET_KEYS.map(k => ({ ...BETS[k], ...this.betReward(k), target: niceTarget(base * BETS[k].targetMult) }));
  },
  /* P61 — bahis ödülü STAGE'E GÖRE (kullanıcı isteği: "ilk stage'de ödüller
     küçük, stage ilerledikçe büyüsün"). BETS[k].permByStage / coinByStage /
     pickByStage dizileri varsa stage'in değeri (dizi sonundan taşan stage —
     trainer sonsuz — son değeri alır), yoksa sabit perm / coinMult / pick. */
  betReward(key) {
    const s = this.state;
    const b = BETS[key] || BETS.guvenli;
    const at = (arr, dflt) => (Array.isArray(arr) && arr.length ? arr[Math.min(Math.max(1, s.stage || 1), arr.length) - 1] : dflt);
    return { coinMult: at(b.coinByStage, b.coinMult), perm: at(b.permByStage, b.perm),
      picks: b.picks, pick: at(b.pickByStage, b.pick) };
  },
  /* KÖR bahis: raunda girerken, el görülmeden (UI haritadan oyuna geçişte sorar) */
  placeBet(key) {
    const s = this.state;
    const b = BETS[key];
    if (!b) return { ok: false, error: 'Geçersiz bahis.' };
    if (!this.kumarhaneOn()) return { ok: false, error: 'Bahis yalnız Kumarhane Run\'da konur.' };
    if (!s || s.status !== 'playing') return { ok: false, error: 'Şu an oynanan bir raund yok.' };
    if (s.bet) return { ok: false, error: 'Bu raundun bahsi zaten konuldu.' };
    s.bet = key;
    s.betBaseTarget = s.target;
    s.target = niceTarget(s.target * b.targetMult);
    return { ok: true, note: `🎰 Bahis: ${b.name} — hedef ${s.target}` };
  },
  _katlaEligible() {
    const s = this.state;
    /* Boss raundunda da KATLA AÇIK (kullanıcı kararı 2026-10-02). Bilinen
       risk: boss şartlarının bir kısmı zamana bağlı (Heliox "1-2. turda geç",
       Kahin tur kehaneti…) — katlayıp raundu uzatan oyuncu şartı bozarsa
       Game Over olur; "yalnız katlama ödülü yanar" güvencesi bossta şarta
       tabidir. UI teklifte bunu ayrıca uyarır (katlaBossWarn). */
    return this.kumarhaneOn() && !s.katla && !s.katlaOffer && s.status === 'playing'
      && s.turn < s.maxTurns && !this.bossFailReason();
  },
  /* "Kasada kal": ödülü al, raund biter */
  katlaStay() {
    const s = this.state;
    if (!s.katlaOffer) return { ok: false, error: 'Açık bir Katla teklifi yok.' };
    s.katlaOffer = null;
    if (s.wonOnTurn == null) s.wonOnTurn = s.turn;
    this._finishWin();
    return { ok: true, won: s.status === 'won' };
  },
  /* "Katla": hedef ×2, raund sürer; tutarsa bahis ödülü ×2 */
  katlaDouble() {
    const s = this.state;
    if (!s.katlaOffer) return { ok: false, error: 'Açık bir Katla teklifi yok.' };
    s.katla = { base: s.katlaOffer.base, burned: false };
    s.katlaOffer = null;
    s.target = s.katla.base * 2;
    return { ok: true, note: `🎲 KATLA! Yeni hedef ${s.target} — tutarsa bahis ödülü ×2` };
  },
  _betPayout(notes) {
    const s = this.state;
    const b = BETS[s.bet] || BETS.guvenli;
    const rw = this.betReward(b.key);   // P61 — stage'e göre ödül
    /* P69 · 🎩 Krupiye — tutan her bahsin ödülü ×2 (Katla da tutarsa ×4) */
    const katla = s.katla && !s.katla.burned && s.score >= s.target ? KATLA.reward : 1;
    const kat = katla * (this.hasActive('krupiye') ? KRUPIYE_MULT : 1);
    const coinMult = rw.coinMult * kat;
    let perm = round2(rw.perm * kat);
    if (b.key === 'guvenli' && this.hasActive('krupiye')) perm = round2(perm + KRUPIYE_SAFE_PERM);   // P69 · Krupiye
    if (perm) s.permMult = round2(s.permMult + perm);
    /* P61 · 🪙 Fiş Ustası — Güvenli bahis de kalıcı çarpan bırakır */
    if (b.key === 'guvenli' && this.hasActive('fisUstasi')) {
      s.permMult = round2(s.permMult + FIS_USTASI_MULT);
      notes.push(`🪙 Fiş Kulesi: Güvenli bahis tuttu → +${FIS_USTASI_MULT.toFixed(1)}x kalıcı`);
    }
    const picks = rw.picks * kat;
    if (!Array.isArray(s.betPicks)) s.betPicks = [];
    const avoid = new Set();
    for (let i = 0; i < picks; i++) {
      const p = this._rollBetPick(rw.pick, avoid);
      if (p) { s.betPicks.push(p); p.options.forEach(o => avoid.add(o.key)); }
    }
    notes.push(`🎰 ${b.name} bahis: coin ×${coinMult}`
      + (perm ? ` · +${perm.toFixed(1)}x kalıcı` : '')
      + (picks ? ` · ${picks} joker seçimi` : '')
      + (katla > 1 ? ` (KATLA tuttu: ödül ×${kat})` : kat > 1 ? ` (🎩 Krupiye: ödül ×${kat})` : ''));
    return { key: b.key, name: b.name, coinMult, kat, perm, picks };
  },
  /* Bahis ödülü: 3 jokerden 1'i. 'legendary' → yalnız Legendary, 'any' → paket eğrisi */
  _rollBetPick(kind, avoid) {
    const s = this.state;
    const options = [];
    const skip = new Set(avoid || []);
    const owned = this._ownedJokerKeys();   // denetim SY-12
    for (let i = 0; i < BET_PICK_CHOICES; i++) {
      let o = null;
      /* P61 — 'legendary' | 'rare' (yalnız Rare) | 'low' (Common/Rare) | 'any' (paket eğrisi) */
      const rarOk = kind === 'legendary' ? (r) => r === 'legendary'
        : kind === 'rare' ? (r) => r === 'rare'
        : kind === 'low' ? (r) => r === 'common' || r === 'rare' : null;
      if (rarOk) {
        let pool = this.jokerPool(d => rarOk(d.rarity) && !owned.has(d.key) && !skip.has(d.key));
        if (!pool.length) pool = this.jokerPool(d => rarOk(d.rarity) && !skip.has(d.key));
        if (pool.length) {
          const d = pool[Math.floor(this.rng() * pool.length)];
          o = { type: 'joker', key: d.key, name: d.name, rarity: d.rarity, desc: d.desc };
        }
      } else o = this._rollPackOption('joker', skip);
      if (!o) break;
      skip.add(o.key);
      options.push(o);
    }
    return options.length ? { kind, options } : null;
  },
  /* denetim3 #41 (kullanıcı: "slotlarım doluydu ve alamadım") — raflar doluyken joker ödülü
     coin'e çevrilmeden önce oyuncuya sorulur: `swapId` verilirse o joker satılır (satış değeri
     cüzdana) ve yerine ödül gelir; `swapId === 'coins'` eski davranış (ödül coin'e döner). */
  chooseBetPick(optIndex = 0, swapId = null) {
    const s = this.state;
    const p = (s.betPicks || [])[0];
    if (!p) return { ok: false, error: 'Bekleyen bir seçim yok.' };
    const opt = p.options[optIndex];
    if (!opt) return { ok: false, error: 'Geçersiz seçim.' };
    const full = opt.type === 'joker' && opt.key !== 'fuzyon'
      && s.jokers.length >= this.slotCap() && s.backup.length >= MAX_BACKUP;
    if (full && swapId == null) return { ok: false, needsSwap: true };
    let gave = null;
    if (full && swapId !== 'coins') {
      const out = s.jokers.find(j => j.id === swapId) || s.backup.find(j => j.id === swapId);
      if (!out) return { ok: false, error: 'Yerine konacak jokeri seç.' };
      const lock = this.canSellJoker(out.id);
      if (!lock.ok) return { ok: false, error: lock.error || 'Bu joker satılamaz.' };
      const inMain = s.jokers.includes(out);
      s.jokers = s.jokers.filter(j => j !== out);
      s.backup = s.backup.filter(j => j !== out);
      const coins = jokerSell(out.key, out.rarity);
      gainCoins(s, coins);
      gave = { name: out.name, coins, inMain };
    }
    const got = this._grantPackOption(opt, 6);
    if (got && gave) got.gave = gave;
    /* ADAK SUNAĞI — bedeli kalıcı (lanet +1) olduğu için armağan da YAŞLANMAZ (ölçüm: yaşlanan tek joker bedeli
       hiçbir zaman karşılamıyordu). Ebedi Mühür ile aynı bayrak: runLong → ∞ */
    if (got && got.jokerId != null && p.source === 'altar') {
      const j = [...s.jokers, ...s.backup].find((x) => x.id === got.jokerId);
      if (j) { j.runLong = true; j.altarGift = true; got.altarGift = true; }
    }
    s.betPicks.shift();
    return { ok: true, got, left: s.betPicks.length };
  },
  /* ---------- P61 · YAN BAHİS ---------- */
  _rollSideOffer() {
    const s = this.state;
    if (!this.kumarhaneOn() || s.status !== 'playing') return null;
    const pool = SIDE_KEYS.slice();
    const out = [];
    while (out.length < SIDE_OFFERS && pool.length) out.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    return { options: out, stake: SIDE_STAKE };
  },
  sideOdds(key) {
    const b = SIDE_BETS[key];
    if (!b) return 0;
    const mg = this.slotRecs().find(j => j.key === 'martingale');
    /* P69 · 📈 Martingale — kayıp serisinde ödeme 2^n katına çıkar (en çok ×8):
       etkin oran = (oran + 1) × 2^n − 1, yani ödeme = yatırılan × (etkin oran + 1). */
    const n = mg && !this.state.jokersDisabled ? Math.min(MARTINGALE_CAP, mg.mg || 0) : 0;
    return (b.odds + 1) * Math.pow(2, n) - 1;
  },
  sideBetState() {
    const s = this.state;
    if (!s || !this.kumarhaneOn()) return null;
    return {
      offer: s.sideOffer ? s.sideOffer.options.map(k => ({ key: k, name: SIDE_BETS[k].name, odds: this.sideOdds(k) })) : null,
      stake: SIDE_STAKE, canAfford: s.coins >= SIDE_STAKE,
      bet: s.sideBet ? { ...s.sideBet, name: SIDE_BETS[s.sideBet.key].name } : null,
    };
  },
  placeSideBet(key) {
    const s = this.state;
    if (!s.sideOffer || !s.sideOffer.options.includes(key)) return { ok: false, error: 'Bu yan bahis teklif edilmedi.' };
    if (s.coins < SIDE_STAKE) return { ok: false, error: `Yan bahis için ${SIDE_STAKE} coin gerekir.` };
    spendCoins(s, SIDE_STAKE);
    s.sideBet = { key, odds: this.sideOdds(key), stake: SIDE_STAKE, target: s.target };
    s.sideOffer = null;
    return { ok: true, note: `🎲 Yan bahis: ${SIDE_BETS[key].name} (${s.sideBet.odds}:1)` };
  },
  skipSideBet() { this.state.sideOffer = null; return { ok: true }; },
  /* denetim3 #39 — `partnerCombos`: eş Orion'un açılımları da yan bahsin "grup" koşullarını
     (4'lü Per, 5'li Sıralı, Çift, aynı turda 5 grup) sağlar; okey koşulu yalnız oyuncunun taşlarına bakar. */
  _sideTrackMeld(partnerCombos) {
    const s = this.state;
    if (!s.sideTrack) s.sideTrack = { per4: false, sirali5: false, maxCombos: 0, okeyUsed: false, cift: false };
    const T = s.sideTrack;
    if (partnerCombos) {
      for (const c of partnerCombos) {
        if (c.type === 'per' && c.tiles.length >= 4) T.per4 = true;
        if (c.type === 'sirali' && c.tiles.length >= 5) T.sirali5 = true;
        if (c.type === 'cift') T.cift = true;
      }
      T.maxCombos = Math.max(T.maxCombos, partnerCombos.length);
      return;
    }
    for (const c of s.staged) {
      if (c.type === 'per' && c.tiles.length >= 4) T.per4 = true;
      if (c.type === 'sirali' && c.tiles.length >= 5) T.sirali5 = true;
      if (c.type === 'cift') T.cift = true;
    }
    T.maxCombos = Math.max(T.maxCombos, s.staged.length);
    const all = [...s.staged.flatMap(c => c.tiles), ...s.islemeler.flatMap(e => e.tiles)];
    if (all.some(t => t.isOkeyReal || this.isOkeyTile(t))) T.okeyUsed = true;
  },
  _sideBetHit(key) {
    const s = this.state, T = s.sideTrack || {};
    switch (key) {
      case 'per4': return !!T.per4;
      case 'sirali5': return !!T.sirali5;
      case 'combo5': return (T.maxCombos || 0) >= 5;
      case 'big': return s.score >= 1.5 * (s.sideBet ? s.sideBet.target : s.target);
      case 'noOkey': return !T.okeyUsed;
      case 'fast': return (s.wonOnTurn || 99) <= 1;
      case 'cift': return !!T.cift;
    }
    return false;
  },
  /* raund sonu: kazanılan raundda koşul tutarsa öder; sıyrılan raundda yan bahis yanar */
  _sideBetResolve(notes, survived) {
    const s = this.state;
    const sb = s.sideBet;
    if (!sb || sb.resolved) return;
    sb.resolved = true;
    const mg = this.slotRecs().find(j => j.key === 'martingale');
    sb.hit = !survived && s.status === 'won' && this._sideBetHit(sb.key);
    if (sb.hit) {
      sb.paid = sb.stake * (sb.odds + 1);
      gainCoins(s, sb.paid);
      notes.push(`🎲 Yan bahis tuttu: ${SIDE_BETS[sb.key].name} → +${sb.paid} coin (${sb.odds}:1)`);
      if (mg && !s.jokersDisabled) {   // P69 · Martingale: seri sonrası kazanç kalıcı çarpan da bırakır
        const k = Math.pow(2, Math.min(MARTINGALE_CAP, mg.mg || 0));
        const add = round2(MARTINGALE_PERM * k);
        s.permMult = round2(s.permMult + add);
        notes.push(`📈 Altın Jeton: seri bitti → +${add.toFixed(2)}x kalıcı`);
      }
      if (mg) mg.mg = 0;
    } else {
      notes.push(`🎲 Yan bahis tutmadı: ${SIDE_BETS[sb.key].name} (−${sb.stake})`);
      if (mg && !s.jokersDisabled) { mg.mg = Math.min(MARTINGALE_CAP, (mg.mg || 0) + 1); notes.push(`📈 Altın Jeton: sonraki yan bahsin ödemesi ×${Math.pow(2, mg.mg)}`); }
    }
  },

  /* ---------- P61 · 🎡 Rulet / 🃏 Kart Sayıcı ---------- */
  needsRulet() {
    const s = this.state;
    return !!s && this.kumarhaneOn() && s.status === 'playing' && !s.ruletColor && this.hasActive('rulet');
  },
  ruletPick(color) {
    if (color !== 'red' && color !== 'black') return { ok: false, error: 'Rulet rengi kırmızı ya da siyah olmalı.' };
    this.state.ruletColor = color;
    return { ok: true, note: `🎡 Rulet: ${color === 'red' ? 'Kırmızı' : 'Siyah'}` };
  },
  /* denetim3 #40 (kullanıcı kararı) — 🃏 Kart Sayıcı: destenin üstü açık,
     çekeceğin sıradaki 2 taş görünür (eski: bahis penceresinde elden 6 taş). */
  deckPeek() {
    const s = this.state;
    if (!s || !s.deck || !this.hasActive('kartSayici')) return null;
    return s.deck.slice(0, 2);
  },

  /* ---------- P61 · 🎲 Şanslı Zar (kayıp zincirinde) ---------- */
  _sansliZar(events) {
    const s = this.state;
    if (s.jokersDisabled || !this.kumarhaneOn()) return false;
    /* denetim JA-09 — Füzyon alt kaydı / Vasiyet mirası da sayılır (slotRecs);
       kırılırken yalnız Şanslı Zar kaydı taşıyıcı karttan çıkar. */
    const j = this.slotRecs().find(x => x.key === 'sansliZar');
    if (!j) return false;
    const d = 1 + Math.floor(this.rng() * 6);
    const card = s.jokers.find(c => c === j || this._recsOf(c).includes(j));
    if (!card || card === j) s.jokers = s.jokers.filter(x => x !== j);
    else {
      const drop = (list) => (list || []).filter(x => x !== j);
      if (card.fused) card.fused = drop(card.fused);
      if (card.legacy) card.legacy = drop(card.legacy);
      for (const f of card.fused || []) if (f.legacy) f.legacy = drop(f.legacy);
    }
    if (d >= SANSLI_ZAR_MIN) { events.push(`🎲 Şanslı Zar: ${d} geldi — raund kurtuldu! (kart kırıldı)`); return true; }
    events.push(`🎲 Şanslı Zar: ${d} geldi — kurtarmadı (kart kırıldı)`);
    return false;
  },

  /* ---------- BLACKJACK (Yüksek mi Alçak mı'nın yerine — kullanıcı 2026-10-28) ---------- */
  _bjTile() {
    if (this.rng() < BJ.okeyP) return { number: 0, color: 'okey', okey: true };
    return { number: 1 + Math.floor(this.rng() * 13), color: COLORS[Math.floor(this.rng() * COLORS.length)] };
  },
  _bjOffer() {
    const s = this.state;
    const net = s.coinReport && !s.coinReport.survived ? (s.coinReport.net || 0) : 0;
    if (!this.kumarhaneOn() || s.status !== 'won' || s.runFinished || net <= 0) { s.bj = null; return; }
    s.bj = { stake: net, bet: net, phase: 'offer', player: [], dealer: [], result: null, net: 0, doubled: false };
  },
  bjState() {
    const h = this.state && this.state.bj;
    if (!h) return null;
    const open = h.phase !== 'play';   // oyun sürerken Kasa'nın ikinci taşı kapalı
    const dealerShown = open ? h.dealer : h.dealer.slice(0, 1);
    return { ...h, pv: bjValue(h.player).total, dv: bjValue(dealerShown).total, dealerShown, holeHidden: !open && h.dealer.length > 1,
      canDouble: h.phase === 'play' && h.player.length === 2 && !h.doubled };
  },
  bjAccept() {
    const h = this.state.bj;
    if (!h || h.phase !== 'offer') return { ok: false };
    h.player = [this._bjTile(), this._bjTile()];
    h.dealer = [this._bjTile(), this._bjTile()];
    h.phase = 'play';
    const pBJ = bjValue(h.player).total === 21, dBJ = bjValue(h.dealer).total === 21;
    if (pBJ || dBJ) this._bjSettle(pBJ && dBJ ? 'push' : pBJ ? 'bj' : 'lose');
    return { ok: true };
  },
  bjSkip() { const h = this.state.bj; if (h && h.phase === 'offer') this.state.bj = null; return { ok: true }; },
  bjHit() {
    const h = this.state.bj;
    if (!h || h.phase !== 'play') return { ok: false };
    const t = this._bjTile();
    h.player.push(t);
    const v = bjValue(h.player).total;
    if (v > 21) this._bjSettle('bust');
    else if (v === 21) this.bjStand();
    return { ok: true, tile: t };
  },
  bjDouble() {
    const s = this.state, h = s.bj;
    if (!h || h.phase !== 'play' || h.player.length !== 2 || h.doubled) return { ok: false };
    h.bet = h.stake * 2; h.doubled = true;
    const t = this._bjTile();
    h.player.push(t);
    if (bjValue(h.player).total > 21) this._bjSettle('bust');
    else this.bjStand();
    return { ok: true, tile: t };
  },
  bjStand() {
    const h = this.state.bj;
    if (!h || h.phase !== 'play') return { ok: false };
    while (bjValue(h.dealer).total < BJ.dealerStand) h.dealer.push(this._bjTile());
    const pv = bjValue(h.player).total, dv = bjValue(h.dealer).total;
    this._bjSettle(dv > 21 || pv > dv ? 'win' : pv === dv ? 'push' : 'lose');
    return { ok: true };
  },
  _bjSettle(result) {
    const s = this.state, h = s.bj;
    h.result = result;
    h.phase = 'done';
    h.net = result === 'win' ? h.bet : result === 'bj' ? Math.round(h.bet * BJ.bjPay) : result === 'push' ? 0 : -h.bet;
    if (h.net > 0) gainCoins(s, h.net);
    else if (h.net < 0) spendCoins(s, Math.min(-h.net, Math.max(0, s.coins)));
    if (this._logBj) this._logBj(h);
    s.statBj = s.statBj || { won: 0, lost: 0, push: 0, net: 0 };
    if (h.net > 0) s.statBj.won++; else if (h.net < 0) s.statBj.lost++; else s.statBj.push++;
    s.statBj.net += h.net;
  },
  bjClose() {
    const s = this.state, h = s.bj;
    if (!h) return;
    if (h.phase === 'play') this.bjStand();   // yarım el: oyuncu durmuş sayılır
    s.bj = null;
  },

  /* Güvenlik ağı: seçilmeden geçilen ödül boşa gitmesin — ilk seçenek verilir */
  _resolveBetPicks(notes) {
    const s = this.state;
    while ((s.betPicks || []).length) {
      let r = this.chooseBetPick(0);
      /* Ana slot + backup doluysa seçim "needsSwap" döner ve ödül kuyruktan düşmez — eskiden döngü
         hiç bitmiyor, oyun donuyordu (Unity portunun altın kayıtları yakaladı). Ödül coin'e çevrilir;
         o da olmazsa ödül düşer ki döngü her koşulda biter. */
      if (!r.ok) r = this.chooseBetPick(0, 'coins');
      if (!r.ok) { s.betPicks.shift(); continue; }
      if (r.got && notes) notes.push(`🎰 Seçilmeyen bahis ödülü otomatik alındı: ${r.got.name}`);
    }
  },

  /* ---------- TRAINER MODU (Grup H, 2026-08; genişletildi 2026-08-07) ----------
     DMC "Void" tarzı sandbox: normal stage yapısı (2 normal + boss).
     İlerleme/kayıt yok, istatistik/koleksiyon sayaçlarına bulaşmaz.
     Oyuncu stage sayısını (1/3/6/12/Sonsuz), başlangıç jokerlerini/
     tüketilebilirlerini/coinini/el büyüklüğünü seçer; haritada boss seçer,
     store havuzunu filtreler ve dilediği stage'e atlar.
     cfg: { stages, jokers:[key], consumables:[key], coins, handSize } */
  newTrainerRun(cfg = {}) {
    /* P58 · Grup D (kullanıcı isteği 2026-10-02) — Trainer hangi oyun
       modunda test edileceğini seçer (cfg.mode). Seçilmezse / bilinmeyen
       anahtar gelirse temel run (newRun zaten 'base'e düşer). Yeni bir mod
       RUN_MODES'a eklendiği anda Trainer listesinde de görünür. */
    this.newRun(cfg.mode);
    this.trainerMode = true;
    const s = this.state;
    /* P52: temel run'ın AÇILIŞ JOKERİ trainer'da verilmez. Trainer bir
       sandbox'tır ve kadroyu kullanıcı kurar; araya rastgele bir Common
       karışsaydı hem ölçüm kirlenir hem de "seçtiğim kadro" sözü bozulurdu. */
    s.jokers = []; s.backup = []; s.deckJokers = [];
    s.openingJokers = null; s.openingReels = null;
    /* P61 — Kumarhane jokerleri Temel Run'da yok: trainer da süzer */
    if (Array.isArray(cfg.jokers) && !this.kumarhaneOn())
      cfg = { ...cfg, jokers: cfg.jokers.filter(k => !(JOKER_DEFS[k] && JOKER_DEFS[k].casino)) };
    // stages: pozitif tam sayı ya da Infinity (Sonsuz Mod)
    const ch = cfg.stages;
    s.trainerStages = (ch === Infinity || ch === 'inf') ? Infinity
      : (Number.isFinite(ch) && ch > 0 ? Math.floor(ch) : TOTAL_STAGES);
    s.coins = Math.max(0, cfg.coins ?? 20);
    if (cfg.handSize) s.trainerHandSize = Math.max(5, Math.min(MAX_HAND, cfg.handSize));
    /* Grup K — kurulumda Okey Taşı elle seçilebilir; seçilmezse mevcut
       rastgele belirleme mantığı aynen devam eder. */
    s.trainerOkey = null;
    if (cfg.okey && COLORS.includes(cfg.okey.color)
        && cfg.okey.number >= 1 && cfg.okey.number <= 13) {
      s.trainerOkey = { color: cfg.okey.color, number: Math.floor(cfg.okey.number) };
      s.okey = { ...s.trainerOkey };
    }
    /* Joker süresi ayarı, jokerler kurulmadan ÖNCE yazılır ki hem başlangıç
       jokerleri hem de sonraki store/ödül alımları aynı süreyi alsın. */
    s.trainerJokerUses = null;
    if (cfg.jokerUses != null && cfg.jokerUses !== 'def')
      this.setTrainerJokerUses(cfg.jokerUses);
    for (const key of cfg.jokers || []) {
      const def = JOKER_DEFS[key];
      if (!def) continue;
      const j = this._initJoker({ id: ++_jokerId, key: def.key, name: def.name,
        desc: def.desc, rarity: def.rarity, usesLeft: this._usesFor(def), fresh: true });
      if (def.mech === 'deck') s.deckJokers.push(j);
      else if (s.jokers.length < this.slotCap()) s.jokers.push(j);
      else if (s.backup.length < MAX_BACKUP) { j.waitLeft = 3; s.backup.push(j); }
      // sığmayanlar sessizce atlanır (UI seçim sınırını zaten bildirir)
    }
    for (const key of cfg.consumables || [])
      if (CONSUMABLES[key] && s.consumables.length < this.consumCap()) s.consumables.push(key);
    /* P42 (kullanıcı isteği 2026-09-14) — DESTE İÇERİĞİ (yalnız Trainer).
       Seçilen özel taş türleri destenin TAMAMINA sırayla dağıtılır: her
       (renk, sayı, kopya) yüzü gerçek bir özel taş KAYDI olur (sid'li — Kara
       Delik yoğunlaşması gibi kopyaya özel durum da çalışsın). Okey yüzleri
       normal kalır (bkz. _deckFaces), yoksa stage'in okeyi desteden kaybolurdu.
       Joker taşları kapsam dışı: onlar joker seçimiyle zaten alınıyor. */
    s.trainerDeckSpecials = null;
    const spKinds = (cfg.deckSpecials || []).filter(k => SPECIAL_TILES[k]);
    if (spKinds.length) {
      s.trainerDeckSpecials = spKinds;
      let i = 0;
      for (const color of COLORS)
        for (let n = 1; n <= 13; n++)
          for (let copy = 0; copy < DECK_MAX_COPIES; copy++)
            this._addSpecialTile(spKinds[i++ % spKinds.length], color, n);
    }
    s.trainerStoreFilter = null;
    /* PLAYTEST 20 · GRUP J — EL DÜZENİ (yalnız Trainer, deneysel).
       'classic' → 2×15 sabit hücreli ızgara (ana oyunun düzeni, varsayılan)
       'free'    → taşlar yan yana sıkışık; sürükleyip araya bırakırsın.
       Ana oyun modunda bu alan HİÇ okunmaz (ui.js yalnız trainerMode'da
       serbest düzeni çizer), yani klasik düzen hiç etkilenmez. */
    s.trainerRack = cfg.rack === 'free' ? 'free' : 'classic';
    /* Lanetli Run: run yol haritasıyla başlar (eskiden trainer doğrudan raunda giriyordu, harita ve duraklar atlanıyordu) */
    if (this.lanetliOn()) { this._genStageMap(); s.status = 'map'; return { ok: true }; }
    this._startRound(); // el/deste, seçilen konfigürasyona göre yeniden kurulur
    return { ok: true };
  },

  /* TRAINER: JOKER SÜRESİ (2026-08-26, kullanıcı isteği).
     Farklı testler için jokerin kaç raund elde kalacağı elle belirlenebilir.
     Ayar hem KURULUMDA seçilen jokerlere hem de RUN İÇİNDE store'dan
     alınanlara uygulanır; `null` ise her jokerin kendi tanımlı süresi
     (JOKER_DEFS[..].uses / nadirlik varsayılanı) kullanılır.
     `Infinity` = süresiz (yaşlanmada azalmaz, bkz. _ageJokers). */
  TRAINER_USES_MAX: 99,
  setTrainerJokerUses(n) {
    if (!this.trainerMode) return { ok: false, error: 'Yalnız Trainer modunda.' };
    const s = this.state;
    if (n == null || n === '' || n === 'def') s.trainerJokerUses = null;
    else if (n === Infinity || n === 'inf') s.trainerJokerUses = Infinity;
    else {
      const v = Math.floor(Number(n));
      if (!Number.isFinite(v) || v < 1) return { ok: false, error: 'Geçersiz süre.' };
      s.trainerJokerUses = Math.min(this.TRAINER_USES_MAX, v);
    }
    return { ok: true, uses: s.trainerJokerUses };
  },
  /* Bir jokerin başlangıç süresi — trainer ayarı varsa onu, yoksa tanımı verir */
  _usesFor(def, rarity) {
    const s = this.state;
    if (this.trainerMode && s && s.trainerJokerUses != null) return s.trainerJokerUses;
    return def?.uses ?? RARITY[rarity ?? def?.rarity].uses;
  },

  /* Trainer: boss'u elle seç — boss raundundaysa raund yeni boss'la kurulur */
  setBoss(key) {
    const s = this.state;
    const b = BOSSES.find(x => x.key === key) || VIP_BOSSES.find(x => x.key === key);
    if (!b) return { ok: false, error: 'Boss bulunamadı.' };
    s.bossOrder[(s.stage - 1) % s.bossOrder.length] = b;
    s.boss = b;
    if (this.isBossRound()) this._startRound();
    return { ok: true };
  },

  /* Trainer: bu raundun store'unda çıkabilecek jokerleri sınırla (ops.) */
  setStoreFilter(keys) {
    this.state.trainerStoreFilter = (keys && keys.length) ? [...keys] : null;
    return { ok: true };
  },

  /* TRAINER: RAUNDU ATLA (2026-08-26, kullanıcı isteği).
     Trainer sandbox'ında amaç ileri bir oyun durumuna hızlıca ulaşmaktır;
     her raundu elle oynamak test döngüsünü çok yavaşlatıyordu. Bu yüzden
     raund KAZANILMIŞ sayılarak normal zafer akışı çalıştırılır (joker
     yaşlanması, store üretimi, stage sonu yükseltmesi hepsi normal işler)
     — böylece atlanan raundlar oyunun kendi ilerlemesini bozmaz.
       · Boss koşulu denetlenmez (bkz. bossFailReason / trainerSkipped).
       · `toStore` false ise store da atlanır, doğrudan sonraki raund açılır.
     Bu yol NORMAL RUN'DA KAPALIDIR — oyuncular trainer moduna erişemez. */
  skipRound(opts) {
    if (!this.trainerMode) return { ok: false, error: 'Yalnız Trainer modunda.' };
    const s = this.state;
    if (!s || s.status !== 'playing')
      return { ok: false, error: 'Şu an oynanan bir raund yok.' };
    const from = { stage: s.stage, round: s.roundInStage };
    s.trainerSkipped = true;
    s.scoreDebt = 0;                       // atlanan raundun Tüccar borcu silinir
    s.score = Math.max(s.score, s.target); // hedefe ulaşmış say
    if (s.wonOnTurn == null) s.wonOnTurn = s.turn;
    this._finishWin();
    if (s.status !== 'won')
      return { ok: false, error: 'Raund kapatılamadı (durum: ' + s.status + ').' };
    const skippedStore = opts && opts.toStore === false;
    if (skippedStore) this.nextRound();
    return { ok: true, from, skippedStore,
      stage: s.stage, round: s.roundInStage, status: s.status };
  },

  /* Trainer: doğrudan başka bir stage'e atla (harita kolaylığı).
     Hedef stage'in 1. raundundan başlar; okey ve boss yeniden belirlenir. */
  jumpToStage(ch) {
    if (!this.trainerMode) return { ok: false, error: 'Yalnız Trainer modunda.' };
    const max = Number.isFinite(this.totalStages()) ? this.totalStages() : 99;
    ch = Math.max(1, Math.min(max, Math.floor(ch)));
    const s = this.state;
    s.stage = ch;
    s.roundInStage = 1;
    s.store = null;
    s.pendingLocks = null;
    s.upgradeOffer = null;
    s.status = 'playing';
    s.okey = this._rollOkey();
    s.boss = null; // _startRound bossOrder'dan bu stage'in boss'unu seçer
    if (this.lanetliOn()) { s.lnode = null; this._genStageMap(); s.status = 'map'; return { ok: true, stage: ch }; }   // Lanetli Run: yeni stage'in haritası
    this._startRound();
    return { ok: true, stage: ch };
  },

  /* P83 — BOSS TESTİ (kullanıcı 2026-10-08: "trainer mod'a boss raundlarını
     sadece başlatıp test edebileceğim bir arayüz"). Trainer kurulumundan seçilen
     boss'un raunduna DOĞRUDAN girilir: harita, store, önceki raundlar yok.
     Kadro (joker / değnek / deste / coin / okey) newTrainerRun ile aynı kurulur.
       · stage: boss'un zorluk kademesine göre olağan stage'i (bossTestInfo) ya da
         elle seçilen stage — hedef puan o stage'in boss hedefidir.
       · final boss (Lady Luck) kendi modunda ve final stage'inde oynanır
         (Kumarhane S5, FINAL_TARGET).
     Raund bitince UI sonuç penceresini açar (state.bossTest). Normal run'da kapalı. */
  bossTestInfo(key, mode, stage) {
    const def = bossDef(key);
    if (!def) return null;
    if (def.final) mode = Object.keys(RUN_MODES).find(k => RUN_MODES[k].finalBoss === def.key) || mode;
    const m = RUN_MODES[mode] || RUN_MODES.base;
    const tier = def.final ? 4 : (BOSS_TIER[def.key] || 2);
    let st = def.final ? m.stages + 1 : Math.floor(Number(stage));
    if (!def.final && !(st >= 1)) st = Math.max(1, Math.round(m.stages * ({ 1: .3, 2: .6, 3: .9 })[tier]));
    if (!def.final) st = Math.min(m.stages, st);
    const tbl = m.targets || STAGE_TARGETS;
    const target = def.final && def.target ? def.target : tbl[Math.min(st, tbl.length) - 1][2];
    return { key: def.key, mode: m.key, stage: st, target, tier, final: !!def.final, stages: m.stages };
  },
  startBossTest(cfg = {}) {
    const info = this.bossTestInfo(cfg.boss, cfg.mode || 'base', cfg.stage);
    if (!info) return { ok: false, error: 'Boss bulunamadı.' };
    const def = bossDef(info.key);
    this.newTrainerRun({ ...cfg, mode: info.mode, stages: info.stages + (info.final ? 1 : 0) });
    const s = this.state;
    s.bossTest = info.key;
    s.stage = info.stage;
    s.roundInStage = 3;
    s.store = null; s.pendingLocks = null; s.upgradeOffer = null;
    s.status = 'playing';
    s.okey = this._rollOkey();
    s.bossOrder[(info.stage - 1) % s.bossOrder.length] = def;
    s.boss = null;                         // _startRound bossOrder'dan bu stage'in boss'unu alır
    this._startRound();
    return { ok: true, boss: info.key, stage: info.stage, mode: info.mode, target: s.target };
  },
  /* TRAINER · LANETLİ RUN (kullanıcı 2026-12-12: "run'ı baştan oynamadan duraklarımı, mini oyunlarımı test edeyim") —
     istenen durağa doğrudan git: yolun ulaştığı ilk şerit bu türe çevrilir ve seçilir. Olayda istenen olay çıkar
     (olay havuzu o olaya daraltılır). Raund ortasındaysan raund bırakılır; satırlar bittiyse haritanın başına dönülür.
     Yalnız Trainer; normal run'a dokunmaz. */
  trainerGoNode(type, evKey) {
    if (!this.trainerMode) return { ok: false, error: 'Yalnız Trainer modunda.' };
    const s = this.state;
    if (!s || !this.lanetliOn() || !s.lmap) return { ok: false, error: 'Lanetli Run değil.' };
    if (s.status === 'node') this.leaveNode();
    if (s.status !== 'map') { s.status = 'map'; s.store = null; s.lnode = null; }
    if (type === 'boss') {
      if (s.lmap.row < LMAP.rows - 1) { s.lmap.row = LMAP.rows - 1; s.lmap.lane = 0; }
      return this.chooseNode('boss');
    }
    if (s.lmap.row >= LMAP.rows - 1) { s.lmap.row = -1; s.lmap.lane = null; }
    const r = s.lmap.row + 1, lane = s.lmap.row < 0 ? 0 : s.lmap.rows[s.lmap.row][s.lmap.lane].to[0];   // yolun ulaştığı ilk şerit
    s.lmap.rows[r][lane].type = type;
    const prev = s.levUsed;
    if (type === 'olay') s.levUsed = evKey ? LEVENT.pool.filter((k) => k !== evKey) : [];   // trainer olayı run'ın havuzundan düşmez
    const res = this.chooseNode(lane);
    if (type === 'olay') s.levUsed = prev;
    return res;
  },
  /* TRAINER · KUMARHANE (kullanıcı 2026-12-12) — raundu oynamadan pencereleri aç:
       'katla' → hedef tutmuş sayılır, Katla teklifi gelir (Kasada kal / Katla);
       'win'   → raund o an kazanılır: sonuç ekranı, bahis ödülü / JACKPOT, Blackjack teklifi, bahis jokeri seçimi. */
  trainerKumar(what) {
    if (!this.trainerMode) return { ok: false, error: 'Yalnız Trainer modunda.' };
    const s = this.state;
    if (!s || s.status !== 'playing') return { ok: false, error: 'Şu an oynanan bir raund yok.' };
    if (what === 'katla') {
      if (!this._katlaEligible()) return { ok: false, error: 'Katla bu raundda açılamaz.' };
      s.score = Math.max(s.score, s.target);
      s.katlaOffer = { base: s.target };
      s.phase = 'discard';
      return { ok: true, katlaOffer: true };
    }
    s.katlaOffer = null;
    s.score = Math.max(s.score, s.target);
    if (s.wonOnTurn == null) s.wonOnTurn = s.turn;
    this._finishWin();
    return { ok: true, won: s.status === 'won' };
  },
  /* TRAINER · lanet seviyesi doğrudan (eşik kurallarını, Lanet Taşı sayısını denemek için) */
  trainerSetCurse(n) {
    if (!this.trainerMode) return { ok: false, error: 'Yalnız Trainer modunda.' };
    const s = this.state;
    if (!s || !this.lanetliOn()) return { ok: false, error: 'Lanetli Run değil.' };
    s.curseStored = Math.max(0, Math.min(CURSE.max, Math.floor(n) - this.curseCarried()));
    return { ok: true, curse: this.curseLevel() };
  },
  /* Trainer haritası: bu stage'in boss raunduna hemen geç (aradaki raundlar
     atlanır, ödülleri verilmez — yalnız test kolaylığı). */
  trainerGoBoss() {
    if (!this.trainerMode) return { ok: false, error: 'Yalnız Trainer modunda.' };
    const s = this.state;
    if (!s || s.status !== 'playing') return { ok: false, error: 'Şu an oynanan bir raund yok.' };
    s.roundInStage = 3;
    s.store = null;
    this._startRound();
    return { ok: true, boss: s.boss && s.boss.key };
  },

  /* DESTE BÜTÜNLÜK DENETİMİ (Playtest 6, Grup A7)
     Normal Okey destesinde her (renk+sayı) grubundan EN FAZLA 2 adet
     bulunur. Playtest'te aynı elde 3 adet Mavi 13 görüldü. Kök neden:
     kalıcı deste değişiklikleri (Kopyacı tüketilebiliri → tileMods 'add',
     Okey Mührü → 'okeyClone', Frankenstein → reviveTiles) desteye ETİKETSİZ
     düz taş ekliyordu; asıl kopyalarla toplanınca 3'e çıkıyordu ve oyuncu
     hangisinin joker kaynaklı olduğunu göremiyordu.
     Çözüm iki katmanlı:
       1) joker/tüketilebilir kaynaklı her taş artık ayrı bir TÜR olarak
          işaretlenir (copied / revived / alien / special) ve UI'da ayrı
          görünür — bunlar 2'lik sınırın dışındadır;
       2) bu denetim her raund başında ASIL desteyi sayar; işaretsiz bir
          yüzden 2'den fazlası varsa fazlalık silinir ve olay kaydedilir
          (regresyon sessizce geçmesin). */
  _auditDeck(notes) {
    const s = this.state;
    const isBase = (t) => IS_BASE_TILE(t);
    const seen = new Map();
    const extra = [];
    for (const t of s.deck) {
      if (!isBase(t)) continue;
      const k = `${t.color}-${t.number}`;
      const n = (seen.get(k) || 0) + 1;
      seen.set(k, n);
      if (n > DECK_MAX_COPIES) extra.push(t);
    }
    if (!extra.length) return { ok: true, removed: 0 };
    s.deck = s.deck.filter(t => !extra.includes(t));
    const list = extra.map(t => `${COLOR_TR[t.color]} ${t.number}`).join(', ');
    notes.push(`🛠 Deste denetimi: fazla kopya temizlendi (${list})`);
    return { ok: false, removed: extra.length, tiles: extra };
  },

  /* PLAYTEST 16 · GRUP E — DESTE/EL BÜTÜNLÜK DENETİMİ.
     Eski sürüm YALNIZ deste + el + atılanları sayıyordu; masadaki açık
     gruplar (opened / prevOpen / staged / islemeler) kapsam
     dışıydı. Bungie Gum'ın ürettiği fazla taşlar tam orada saklanıyordu,
     bu yüzden denetim "ok" diyordu. Artık taşın bulunabileceği HER yer
     taranır ve üç ayrı bozulma türü yakalanır:
       1) dupFaces  — işaretsiz bir yüzden 2'den fazla kopya (çoğalma)
       2) dupIds    — aynı taş nesnesi/id'si iki ayrı yerde (referans
                      kopyalanmış; kaybolmanın da tipik habercisi)
       3) lost      — beklenen toplamdan sapma (taş kayboldu/bitti)
     Hiçbir şeyi SİLMEZ; yalnız rapor eder (çağıran karar verir). */
  /* PLAYTEST 25 · GRUP A — "ARAF" KAPLARI DA BİRER BÖLGEDİR.
     KÖK NEDEN (kullanıcı raporu 2026-09-07, "taş hâlâ kayboluyor"):
     taş nesnesi tutan iki kap bu listenin dışındaydı —
       · `bossCheatBag`      : boss'un elden ÇALDIĞI taşlar
       · `yildizPick.options`: Kuzey Yıldızı'nda önüne açılan taşlar
     Liste eksik olduğu için üç şey birden bozuluyordu:
       1) `nextTileId` sayacı bu taşları göremiyor → exe kapanıp
          açıldıktan (restore) sonra üretilen ilk taş ARAFTAKİ TAŞLA AYNI
          id'yi alıyordu. Çalınan taş ele döndüğünde elde aynı id'den iki
          taş oluyor; `hand.find(t => t.id === x)` hep birincisini
          döndürdüğü için ikincisi seçilemez/atılamaz hâle geliyor —
          oyuncunun gördüğü: TAŞ KAYBOLDU.
       2) Nöbetçi (`verifyDeckIntegrity`) çakışmayı göremiyordu.
       3) Ekrandaki toplam taş sayısı çalınan taşı düşüyordu (104 → 103),
          yani sayaç da "bir taş yok oldu" diyordu.
     İkisi de diğer bölgelerle KARŞILIKLI DIŞLAYICIDIR (çalınan taş elden
     `_takeTile` ile çıkar, yıldız seçenekleri desteden çıkarılır), o
     yüzden "çift referans" denetimini yanıltmazlar.
     ⚠ `bungiePending` BİLEREK burada DEĞİL: sakızdaki taş aynı anda
     masadaki açılımda (`opened`) da durur, buraya konsa her Bungie Gum
     kullanımı sahte "çift referans" alarmı üretirdi. O kap, çift
     referansa bakmayan yerlerde (id sayacı, el denetimi) ayrıca taranır
     — bkz. `tileRefs()`. */
  /* PLAYTEST 29 · GRUP B — ISTAKA SINIRINA SAYILAN TAŞ SAYISI.
     Hayalet'in taşı bir turluk türetilmiş kopyadır ve tasarım
     gereği "el sayısına girmez": ne çekişi kısar ne de MAX_HAND tavanını
     doldurur. Tavanla ilgili her karşılaştırma bu sayacı kullanır;
     `s.hand.length` yalnız "elde kaç nesne var" sorusunda kalır. */
  realHandCount() {
    return ((this.state && this.state.hand) || []).filter(t => !t.ghost).length;
  },

  tileZones() {
    const s = this.state || {};
    const z = {
      deck: s.deck || [], hand: s.hand || [], discard: s.discardPile || [],
      gossip: s.gossipTable || [],
      yildiz: (s.yildizPick && s.yildizPick.options) || [], // açılmış yıldız seçenekleri
      oteki: s.otekiHand || [],                // P54 · Grup B — Öteki Dünya'nın eli
      orion: s.orionHand || [],                  // P90 — Orion'un eli (rakip ya da eş)
      orionDrop: s.orionDrop ? [s.orionDrop] : [], // P90 — Orion'un attığı açık taş
      toyBox: s.toyBox || [],                    // Oyuncak Kutusu
      toyReady: (s.toyReady && s.toyReady.tiles) || [],
    };
    const spread = (name, list) => {
      (list || []).forEach((c, i) => { z[`${name}${i}`] = c.tiles || []; });
    };
    spread('opened', s.opened); spread('prevOpen', s.prevOpen);
    spread('staged', s.staged); spread('isleme', s.islemeler);
    return z;
  },

  /* Taş nesnesinin BULUNABİLECEĞİ her yer — `tileZones` + çift referansı
     meşru olan kaplar. Yalnız "bu id kullanımda mı / bu taş hâlâ oyunda
     mı" sorularında kullanılır (id sayacı, el denetimi); kopya sayımı ve
     çift referans denetimi tileZones üzerinden yürür. */
  tileRefs() {
    const s = this.state || {};
    const lists = Object.values(this.tileZones());
    lists.push(s.bungiePending || []);   // sakızda bekleyen taşlar
    return lists;
  },

  /* PLAYTEST 18 · GRUP B — DENETİM ARTIK "KİM YAPTI"YI DA SÖYLÜYOR.
     Eski rapor yalnız "blue-13×3" diyordu; hangi mekaniğin taşı ürettiğini
     ya da değerini değiştirdiğini söyleyemediği için her ihlar elle
     kovalanmak zorundaydı. Artık her taş `origin` taşır (bkz. retune /
     tagOrigin) ve rapor iki ayrı liste döndürür:
       · offenders — GERÇEK bozulma: işaretsiz asıl deste taşından 2'den
         fazla kopya. Bu bir hatadır, kovalanmalıdır.
       · lookalikes — MEŞRU ama oyuncunun ayırt edemediği yığılma: aynı
         yüzü taşıyan 3+ taş, içlerinde joker kaynaklı dönüşmüşler var.
         Bug değildir; kullanıcının "3 tane Mavi 13 geldi" raporunun asıl
         kaynağı budur ve UI'da rozetle görünür kılınır. */
  verifyDeckIntegrity(expectTotal) {
    const s = this.state;
    if (!s) return { ok: true, offenders: [], lookalikes: [], dupIds: [], total: 0 };
    const isBase = (t) => IS_BASE_TILE(t);
    const zones = this.tileZones();
    const count = new Map();
    const faceAll = new Map();   // yüz → o yüzü taşıyan TÜM taşlar (köken dahil)
    const where = new Map();     // id → ilk görüldüğü bölge
    const dupIds = [];
    let total = 0;
    for (const [zone, arr] of Object.entries(zones))
      for (const t of arr) {
        total++;
        if (t.id != null) {
          if (where.has(t.id))
            dupIds.push({ id: t.id, zones: [where.get(t.id), zone] });
          else where.set(t.id, zone);
        }
        if (t.jokerTile) continue;
        const k = `${t.color}-${t.number}`;
        if (!faceAll.has(k)) faceAll.set(k, []);
        faceAll.get(k).push(t);
        if (isBase(t)) count.set(k, (count.get(k) || 0) + 1);
      }
    const bad = [...count.entries()].filter(([, n]) => n > DECK_MAX_COPIES);
    /* Bir yüzün kökenlerini "kirby×2 + asıl×1" gibi okunur hâle getirir. */
    const originBreakdown = (tiles) => {
      const m = new Map();
      for (const t of tiles) {
        const o = t.origin ? (TILE_ORIGIN_TR[t.origin] || t.origin)
          : t.fakeOkey ? 'sahte okey' : 'asıl deste';
        m.set(o, (m.get(o) || 0) + 1);
      }
      return [...m.entries()].map(([o, n]) => `${o}×${n}`).join(' + ');
    };
    const lookalikes = [...faceAll.entries()]
      .filter(([, arr]) => arr.length > DECK_MAX_COPIES)
      .map(([face, arr]) => ({ face, count: arr.length, by: originBreakdown(arr) }));
    const lost = (typeof expectTotal === 'number' && expectTotal !== total)
      ? { expected: expectTotal, actual: total } : null;
    return {
      ok: !bad.length && !dupIds.length && !lost,
      offenders: bad.map(([k, n]) => ({
        face: k, count: n, by: originBreakdown(faceAll.get(k) || []),
      })),
      lookalikes, dupIds, lost, total,
    };
  },

  /* GRUP D — TÜCCAR PUAN BORCU TAHSİLATI.
     Raund başında puan 0 olduğu için "250 puan ver" teklifi bedelsiz
     kalıyordu; ödenemeyen kısım artık borç yazılır ve kazanılan İLK
     puanlardan tahsil edilir. Borç raundu aşmaz (_startRound sıfırlar).
     Puan hiçbir zaman eksiye düşmez — borç kapanana kadar bekler. */
  _settleScoreDebt(events) {
    const s = this.state;
    if (!s || !(s.scoreDebt > 0) || !(s.score > 0)) return 0;
    const pay = Math.min(s.scoreDebt, s.score);
    s.score -= pay;
    s.scoreDebt -= pay;
    if (events)
      events.push(`🐪 Tüccar borcu: -${pay} puan`
        + (s.scoreDebt > 0 ? ` (kalan borç ${s.scoreDebt})` : ' — borç kapandı'));
    return pay;
  },

  /* ===================== GRUP A — EL DEFTERİ =====================
     Sorun (kullanıcı raporu 2026-09-06): "Elimde 2 Kırmızı 6 vardı, 5 ve
     10'u atıp pas geçtim, sonraki turda 1 Kırmızı 6 kalmıştı."
     1457 turluk ID taraması discard→çekme akışının SAĞLAM olduğunu
     gösterdi — elden çıkan her taşın bir sahibi vardı. Asıl kusur
     mekanizmaların HANGİ taşa dokunduğunu söylememesiydi; taş ya değer
     değiştirmiş (Sir.by: 6→5) ya da yutulmuştu, oyuncu ikisini de
     "kayboldu" diye okuyordu.

     Çözüm iki katmanlı:
       (a) Eli terk eden her taş SAHİPLENİLİR — `_takeTile(t, by)`.
       (b) Tur sonunda `_handAudit()` sahipsiz kaybı arar. Bir daha
           sessizce kaybolamaz: sahibi olmayan her taş ekrana yazılır.
     Not: taşı bir bölgeye TAŞIYAN işlemler (açılım, işleme, discard)
     deftere yazılmaz — denetim onları zaten bölgelerde bulur. */
  _takeTile(t, by) {
    const s = this.state;
    if (!t) return null;
    s.hand = s.hand.filter(x => x !== t);
    (s.handLedger = s.handLedger || []).push({
      id: t.id, by, face: t.jokerTile ? `◈${t.jname || t.jokerTile}`
        : `${COLOR_TR[t.color] || t.color} ${t.number}`,
    });
    return t;
  },

  /* Elden çıkan taşların adıyla yazılmış listesi — olay metinlerinde
     kullanılır ki oyuncu HANGİ taşın gittiğini görsün. */
  _tileNames(list) {
    return (list || []).map(t => `${COLOR_TR[t.color] || t.color} ${t.number}`).join(', ');
  },

  /* Tur sonu el denetimi. Önceki turun sonunda kaydedilen el fotoğrafıyla
     şimdiki durumu karşılaştırır; elden çıkmış ama (1) hiçbir bölgede
     olmayan ve (2) deftere yazılmamış taş varsa alarm verir.
     PLAYTEST 24 · GRUP L (2026-09-07) — alarm ARTIK OYUNCUYA GÖRÜNMEZ.
     Eskiden bu satır `events`e de yazılıyordu, yani nöbetçi hiç
     tetiklenmemesi gereken bir durumda (ör. bir "lookalikes" kenar
     durumu) ateşlerse oyuncu ekranında ham, teknik bir hata metni
     ("⚠ EL DENETİMİ: 3 taş sahipsiz kayboldu — Kırmızı 6 (#357)…")
     beliriyordu — bu metin oyuncuya HİÇBİR ŞEY ifade etmez, sadece
     "taşım gerçekten kayboldu" korkusunu doğrular. Nöbetçi artık
     yalnız `state.integrityLog` (dev inceleme) ve konsola yazar;
     oyunun normal bildirim akışına (`events` → `notify()`) hiç
     girmez. Bkz. [[el-butunlugu-nobetcisi]]. */
  _handAudit(events) {
    const s = this.state;
    const prev = s.handSnapshot;
    const face = (t) => (t.jokerTile ? `◈${t.jname || t.jokerTile}`
      : `${COLOR_TR[t.color] || t.color} ${t.number}`);
    if (Array.isArray(prev)) {
      const seen = new Set();
      // Grup A (P25): tarama tileRefs üzerinden — boss kesesi, yıldız
      // seçenekleri ve sakız kuyruğu dahil HER kap.
      for (const arr of this.tileRefs())
        for (const t of arr) if (t && t.id != null) seen.add(t.id);
      const owned = new Set((s.handLedger || []).map(e => e.id));
      const orphan = prev.filter(e => !seen.has(e.id) && !owned.has(e.id));
      if (orphan.length) {
        const msg = `⚠ EL DENETİMİ: ${orphan.length} taş sahipsiz kayboldu — `
          + orphan.map(e => `${e.face} (#${e.id})`).join(', ');
        (s.integrityLog = s.integrityLog || []).push(msg);
        if (typeof console !== 'undefined') console.warn(msg);
      }
      /* ===== PLAYTEST 25 · GRUP B — TUR TUR OLAY KAYDI =====
         Kullanıcı oyunu OKEY.exe ile oynuyor; "taşım kayboldu" dediğinde
         tarayıcı konsolunu açtırmak gerçekçi değil. Bu yüzden her turun
         el değişimi kaydın İÇİNE yazılır (exe kapansa bile durur) ve
         oyun içinde Ctrl+Shift+D ile metin olarak dökülür.
         Kayıt tur BAŞINA tek satırdır ve son 40 turu tutar: hangi taş
         eli terk etti (ve HANGİ mekanik aldı), hangi taş geldi. */
      const now = new Map(s.hand.map(t => [t.id, t]));
      const ledger = new Map((s.handLedger || []).map(e => [e.id, e.by]));
      const zoneOf = (id) => {
        for (const [zone, arr] of Object.entries(this.tileZones()))
          if (arr.some(t => t && t.id === id)) return zone;
        return (s.bungiePending || []).some(t => t && t.id === id) ? 'sakız' : '?';
      };
      const giden = prev.filter(e => !now.has(e.id)).map(e =>
        `${e.face}#${e.id}→${ledger.get(e.id) || zoneOf(e.id)}`);
      const gelen = s.hand.filter(t => !prev.some(e => e.id === t.id))
        .map(t => `${face(t)}#${t.id}`);
      (s.turnTrace = s.turnTrace || []).push(
        `S${s.stage}R${s.roundInStage}T${s.turn} el:${s.hand.length}`
        + (giden.length ? ` | giden: ${giden.join(', ')}` : '')
        + (gelen.length ? ` | gelen: ${gelen.join(', ')}` : ''));
      if (s.turnTrace.length > 40) s.turnTrace.shift();
    }
    s.handSnapshot = s.hand.map(t => ({ id: t.id, face: face(t) }));
    s.handLedger = [];
  },

  /* Ctrl+Shift+D raporunun metni (ui.js buradan okur). Oyuncuya
     gösterilmez; "taşım kayboldu" denildiğinde tek tuşla kopyalanıp
     geliştiriciye gönderilecek ham kanıttır. */
  diagnosticReport() {
    const s = this.state || {};
    const dup = this.verifyDeckIntegrity();
    const L = [];
    L.push(`OKEY Roguelike — tanı raporu (${new Date().toISOString()})`);
    L.push(`stage ${s.stage}/${this.totalStages ? this.totalStages() : '?'} · raund ${s.roundInStage} · tur ${s.turn} · durum ${s.status}`);
    L.push(`el ${(s.hand || []).length} · deste ${(s.deck || []).length} · oyundaki toplam ${this.totalTilesInPlay()}`);
    L.push(`boss: ${s.boss ? s.boss.key : '-'} · jokerler: ${(s.jokers || []).map(j => j.key).join(', ') || '-'}`);
    L.push(`deste jokerleri: ${(s.deckJokers || []).map(j => j.key).join(', ') || '-'}`);
    L.push('');
    L.push('— ŞU ANKİ EL —');
    L.push((s.hand || []).map(t => `${t.jokerTile ? '◈' + (t.jname || t.jokerTile)
      : `${COLOR_TR[t.color] || t.color} ${t.number}`}#${t.id}`).join(', ') || '(boş)');
    L.push('');
    L.push('— BÜTÜNLÜK —');
    L.push(dup.ok ? 'temiz (çoğalma/çift referans yok)'
      : `SORUN: ${JSON.stringify({ offenders: dup.offenders, dupIds: dup.dupIds })}`);
    L.push(`araftakiler → `
      + `yıldız ${((s.yildizPick || {}).options || []).length} · sakız ${(s.bungiePending || []).length}`);
    L.push('');
    L.push('— NÖBETÇİ ALARMLARI —');
    L.push((s.integrityLog || []).length ? (s.integrityLog || []).join('\n') : '(hiç alarm yok)');
    L.push('');
    L.push('— SON TURLAR (en yeni en altta) —');
    L.push((s.turnTrace || []).join('\n') || '(kayıt yok)');
    return L.join('\n');
  },

  /* Tur/raund sonunda çağrılan sessiz nöbetçi. Bozulma bulursa
     `state.integrityLog`'a ve konsola tek satırlık bir uyarı düşer —
     böylece bu sınıf hatalar bir daha sessizce birikmez. Oyunu
     durdurmaz, veriyi değiştirmez, oyuncuya HİÇ görünmez (bkz.
     _handAudit üstündeki not — aynı gerekçe). */
  _integrityWatch(events, tag) {
    const s = this.state;
    if (!s) return null;
    /* Toplam taş sayısı MEŞRU olarak da değişir (Cellat/Ejderha yakar,
       Dikiş/Diriliş/Uzaylı ekler) — bu yüzden nöbetçi yalnız kesin
       bozulmalara bakar: fazla kopya ve çift referans. Toplam kıyası
       `verifyDeckIntegrity(expectTotal)` ile testlere bırakıldı. */
    const v = this.verifyDeckIntegrity();
    if (v.ok) return v;
    const parts = [];
    // Grup B: alarma KÖKEN dökümü eklenir → hangi mekanik yaptığı log'da yazar
    if (v.offenders.length)
      parts.push('çoğalma: ' + v.offenders
        .map(o => `${o.face}×${o.count} [${o.by}]`).join(', '));
    if (v.dupIds.length)
      parts.push('çift referans: ' + v.dupIds.slice(0, 4)
        .map(d => `#${d.id} (${d.zones.join(' + ')})`).join(', '));
    if (v.lost)
      parts.push(`taş sayısı ${v.lost.expected} → ${v.lost.actual}`);
    const msg = `⚠ Bütünlük denetimi (${tag}): ` + parts.join(' · ');
    (s.integrityLog = s.integrityLog || []).push(msg);
    if (typeof console !== 'undefined') console.warn(msg);
    return v;
  },

  _startRound(keepNotes) {
    const s = this.state;
    // Not listesi en başta kurulur — deste denetimi (_auditDeck) gibi erken
    // çalışan adımlar da buraya yazabilsin diye (eskiden aşağıda kuruluyordu).
    s.roundStartNotes = keepNotes || [];
    /* P90 — önceki raundun Orion eli/attığı taş yeni deste kurulmadan BOŞALIR:
       aksi hâlde eski taşlar yeni desteyle aynı anda sayılıp raund başı
       bütünlük denetiminde "çoğalma" alarmı veriyordu (ölçüm botu yakaladı). */
    if (this._orionClear) this._orionClear();
    s.roundSerial = (s.roundSerial || 0) + 1;   // P90e — kemer "raund başına 1 kez" sayacı (store bu raunda sayılır)
    // fresh bayrağı: raund başlarken temizlenir — bu raund boyunca aktif
    // olan her joker, raund sonundaki yaşlanmada (GDD 7.2) süre kaybeder
    for (const j of [...s.jokers, ...s.deckJokers]) j.fresh = false;
    s.target = niceTarget(this.targetFor(s.stage, s.roundInStage) * (s.nextTargetMult || 1));
    /* Lanetli Kaptan laneti (Grup B): bir kez kurtardıysa, joker yaşadığı
       sürece HER raundun hedefi +%20 — kurtuluşun bedeli. */
    if (this.slotRecs().some(j => j.key === 'kaptan' && j.saveUsed)) {
      s.target = niceUp(s.target, s.target * KAPTAN_CURSE);
      s.kaptanCursed = true;
    } else {
      s.kaptanCursed = false;
    }
    // Öğretici modu: hedefler yarıya iner — amaç öğretmek, zorlamak değil
    if (this.tutorialMode) s.target = niceTarget(s.target * 0.5);
    s.nextTargetMult = 1;
    /* PLAYTEST 17 · GRUP B/12 — ÖNCEKİ RAUNDUN MASASI YENİ DESTE
       KURULMADAN ÖNCE TOPLANIR.
       KÖK NEDEN (kullanıcının ekran görüntüsündeki "çoğalma: blue-7×3,
       red-7×3, … (12 değer)" alarmı): `createDeck` her raund başında
       106 taşlık YEPYENİ bir deste üretiyordu, ama önceki raundun
       ATILAN yığını ve açık grupları (discardPile / opened /
       prevOpen / staged / islemeler) bu satırların ÇOK ALTINDA, yani
       bütünlük nöbetçisi çalıştıktan SONRA temizleniyordu.
       Nöbetçi TÜM bölgeleri taradığı için her eski taş yeni destedeki
       2 kopyanın üstüne 3. kopya gibi görünüyordu → her raund başında
       oyuncuya sahte bir "taş çoğalması" uyarısı basılıyordu.
       Taşlar aslında sağlamdı (ekrandaki 91/106 = 106 − 15 el, tam
       tutuyor). Masa artık yeni deste kurulmadan ÖNCE toplanır: hem
       alarm gerçeği söyler hem de yeni raund gerçekten temiz başlar. */
    /* Oyuncak Kutusu raundlar arası korunur: eski taşlar YÜZ olarak saklanır, yeni desteden aynı yüzler kutuya alınır (taş kimliği) */
    s.toyCarry = [...(s.toyBox || []), ...((s.toyReady && s.toyReady.tiles) || [])].map((t) => ({ color: t.color, number: t.number }));
    s.toyBox = []; s.toyReady = null;
    s.discardPile = [];
    s.staged = [];
    s.opened = [];
    s.prevOpen = [];
    s.islemeler = [];
    s.gossipTable = [];
    /* P49f (2026-09-14) — "ARAF" KAPLARI DA DESTE KURULMADAN ÖNCE BOŞALIR.
       KÖK NEDEN ("Siyah 12 çoğalma" alarmı): The Cheating boss'unun çaldığı
       taşlar (`bossCheatBag`) ve Kuzey Yıldızı seçenekleri (`yildizPick`)
       tileZones'ta sayılır ama aşağıda, nöbetçiden (raund başı) SONRA
       sıfırlanıyordu. Boss raundundan sonraki raund başında önceki destenin
       çalıntı taşı yeni destedeki iki kopyanın üstüne 3. kopya görünüyordu
       (bot taraması: 800 run'da 12 alarm, hepsi cheating boss sonrası).
       Oyunda gerçek çoğalma yoktu — kap birkaç satır aşağıda boşalıyordu —
       ama F9 tanı paneline sahte "çoğalma" kanıtı yazılıyordu. */
    s.yildizPick = null;
    s.ucKagit = null;         // P54 · Grup A — Üç Kağıtçı seçimi raunda taşmaz
    s.otekiHand = [];         // P54 · Grup B — Öteki Dünya'nın eli deste kurulmadan boşalır
    s.moonFullTurn = null;    // P77 — Dolunay turu (kuyu ıstakaya aktığı tur)
    s.bungieSnap = null;      // P58 — Bungie Gum'ın son kopması (üst kutuda gösterilir)
    s.bet = null;             // P58 · Kumarhane — bu raundun bahsi (kör, raunda girerken)
    s.betBaseTarget = null;
    s.katla = null;           // P58 · Kumarhane — katlandıysa { base, burned }
    s.katlaOffer = null;
    s.sideOffer = null;       // P61 · yan bahis teklifi (el dağıtıldıktan sonra kurulur)
    s.sideBet = null;
    s.sideTrack = { per4: false, sirali5: false, maxCombos: 0, okeyUsed: false, cift: false };
    s.ruletColor = null;      // P61 · 🎡 Rulet — bu raundun rengi
    s.zarCheatUsed = false;   // denetim3 #29 · 🎲 Hileli Zar — raund başına 1 hile
    s.bj = null;              // Blackjack (raund sonu; Yüksek mi Alçak mı'nın yerine)
    s.storeTilePick = null;   // P29 · Grup O — store seçimi raunda taşmaz
    s.deck = createDeck(s);
    // Sahte okeyler bu stage'in okeyinin normal kopyaları olur:
    // okey Kırmızı 5 ise sahte okey = sıradan bir Kırmızı 5 (joker değil)
    for (const t of s.deck)
      if (t.fakeOkey) { t.color = s.okey.color; t.number = s.okey.number; }
    /* P42 — TRAINER DESTE İÇERİĞİ: normal taşlar çıkar, yerlerini aşağıda
       eklenen özel taş kayıtları alır. O stage'in okey yüzü ve sahte okeyler
       kalır — okeysiz deste okey mekaniğini test edilemez hâle getirirdi. */
    const trSpDeck = !!(this.trainerMode && s.trainerDeckSpecials && s.trainerDeckSpecials.length);
    if (trSpDeck) {
      s.deck = s.deck.filter(t => t.fakeOkey || (t.color === s.okey.color && t.number === s.okey.number));
      /* Özel taşlar normalde el dağıtıldıktan SONRA desteye karışır (aşağıda,
         "Özel Normal Taşlar desteye karışır"); burada dağıtımdan ÖNCE girer ki
         ilk el de seçilen taşlardan oluşsun. Okey yüzündeki kayıt atlanır. */
      for (const sp of s.specialTiles) {
        if (sp.color === s.okey.color && sp.number === s.okey.number) continue;
        s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0,
          { id: nextTileId(s), color: sp.color, number: sp.number, special: sp.kind, sid: sp.sid, origin: 'vernik' });
      }
    }
    // Grup K — tüketilebilirlerin kalıcı deste değişiklikleri, el dağıtılmadan
    // ÖNCE sırayla uygulanır (remove bir kopya siler; add/okeyClone ekler)
    /* PLAYTEST 18 · GRUP B — DÖNÜŞÜM MODLARI ARTIK ATOMİK.
       Çekiç / Taç / Boya desteyi "bir taşı çıkar + dönüşmüşünü ekle" ikilisi
       olarak kaydeder, ama iki satır BAĞIMSIZ uygulanıyordu: `remove`
       eşleşmezse `add` YİNE ÇALIŞIYOR ve desteye bedava bir taş ekliyordu.
       Eşleşme DEĞERE bakar (renk+sayı), o yüzden kaçırmak kolaydı: Sir.by /
       Kağıt Jokeri / Adem ile Havva gibi bir mekanik taşın değerini
       değiştirdikten sonra Çekiç o taşa vurulduğunda kaydedilen "Mavi 7'yi
       çıkar" satırının destede karşılığı olmuyordu → her kullanımda +1 taş.
       (Doğrulandı: 106 yerine 105 taş, blue-10×3.)
       Çözüm: dönüşüm çiftleri `pair` kimliğiyle bağlanır; remove eşleşmezse
       o çiftin add'i de düşer. `pair`siz eski kayıtlar (Kopyacı 'copy',
       Okey Mührü) eskisi gibi bağımsız çalışmaya devam eder. */
    const failedPairs = new Set();
    for (const m of (s.tileMods || [])) {
      if (m.op === 'remove') {
        const i = s.deck.findIndex(t => !t.fakeOkey && t.color === m.color && t.number === m.number && (m.src !== 'chef' || !t.special));
        if (i !== -1) s.deck.splice(i, 1);
        else if (m.pair != null) failedPairs.add(m.pair);
      } else if (m.op === 'add' && m.pair != null && failedPairs.has(m.pair)) {
        continue;   // eşi bulunamayan dönüşüm — taş üretme
      } else if (m.op === 'add') {
        /* Tüketilebilir kaynaklı taş. İki farklı köken var ve ayırt edilmeleri
           şart (bkz. _auditDeck): 'copy' desteye YENİ bir kopya ekler
           (Kopyacı), 'mod' ise bir remove ile eşleşip mevcut taşı dönüştürür
           (Çekiç/Taç/Boya). İkisi de asıl destenin 2'lik sınırının dışındadır
           ve UI'da ayrı işaretlenir — eski sürüm ikisini de etiketsiz düz taş
           olarak ekliyordu, bu yüzden 3. bir "Mavi 13" asıl deste sanılıyordu. */
        s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0,
          { id: nextTileId(s), color: m.color, number: m.number,
            copied: m.src !== 'mod', modded: m.src === 'mod',
            origin: m.src === 'mod' ? 'cekic' : 'kopyaci' });
      } else if (m.op === 'okeyClone') {
        s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0,
          { id: nextTileId(s), color: s.okey.color, number: s.okey.number,
            copied: true, origin: 'okeyMuhru' });
      }
    }
    this._auditDeck(s.roundStartNotes);
    // Asıl okey taşları FİZİKSEL olarak işaretlenir (bkz. isOkeyTile):
    // raund başında kimliği okeye eşit olan gerçek taşlar okeydir; sonradan
    // değeri değişen taşlar okey olmaz, okeyin değeri değişse de okey kalır.
    for (const t of s.deck)
      t.isOkeyReal = !t.fakeOkey && !t.jokerTile
        && t.color === s.okey.color && t.number === s.okey.number;
    const pactCut = this._pactRoundCuts();   // LANETLİ BOYUT — Adak Sunağı kısa bedelleri (bu raund)
    s.hand = s.deck.splice(0, Math.min(MAX_HAND, Math.max(pactCut.hand ? ALTAR.minHand : 0,
      (s.trainerHandSize || handSizeFor(s.stage)) + (s.permHandBonus || 0) - pactCut.hand)));
    /* Grup E nöbetçisi — raund yeni dağıtıldı: burada deste bozulmuş
       olamaz, bozulmuşsa hata dağıtımdan ÖNCEki adımlardadır. */
    /* Grup A: yeni raund yeni deste demek — el fotoğrafı ve defter
       sıfırlanır, yoksa eski ID'ler sahipsiz kayıp gibi görünür. */
    s.handLedger = [];
    s.handSnapshot = s.hand.map(t => ({
      id: t.id, face: t.jokerTile ? `◈${t.jname || t.jokerTile}`
        : `${COLOR_TR[t.color] || t.color} ${t.number}`,
    }));
    this._integrityWatch(s.roundStartNotes, 'raund başı');
    s.karaKediMax = null; // Kara Kedi boss eşiği her raund yeniden ölçülür
    s.turn = 1;
    this._curseTilesSeed();   // LANETLİ RUN — Lanet Taşları (diğer modlarda yalnız geçici değerleri geri alır)
    if (this.lanetliOn()) this._markOkeyTiles();   // eşik 9: Okeysiz
    this._cursedRoundStart();
    // Cep Saati yükseltmesi her raunda kalıcı +1 tur ekler
    /* LANETLİ RUN eşik 6 — Kısa Gece: raund 3 tur (Sessiz Çan susturursa kesilen tur geri gelir) */
    s.kisaCut = this.curseRule('kisaGece') ? 4 - CURSE.kisaGece : 0;
    s.maxTurns = Math.max(pactCut.turns || s.kisaCut ? ALTAR.minTurns : 0, 4 + (s.permTurns || 0) - pactCut.turns - s.kisaCut);
    s.roundOpenDone = false;   // Ebedi Alev: raundun ilk açılımı
    s.toyBox = [];
    if (this._toyOn() && (s.toyCarry || []).length) {   // Oyuncak Kutusu — önceki raundun kutusu yeni destedeki aynı yüzlerle
      for (const f of s.toyCarry) {
        const t = s.deck.find((x) => x.color === f.color && x.number === f.number && !x.special && !x.fakeOkey && !this.isOkeyTile(x));
        if (t) { s.deck = s.deck.filter((x) => x !== t); s.toyBox.push(t); }
      }
      this._toyCheck([]);
    }
    s.toyCarry = null;
    if (s.tefeciDebt) { s.maxTurns = Math.max(ALTAR.minTurns, s.maxTurns - s.tefeciDebt); s.tefeciDebt = 0; }   // Zaman Tefecisi borcu
    s.score = 0;
    s.scoreDebt = 0;     // Grup D: Tüccar puan borcu raundu aşmaz
    s.trainerSkipped = false;   // trainer raund atlama bayrağı raundu aşmaz
    s.phase = 'meld';
    s.staged = [];
    s.opened = [];       // bu tur onaylananlar
    s.prevOpen = [];     // önceki turdan işlenebilir gruplar (GDD 3.7)
    s.islemeler = [];    // bu tur bekleyen işlemeler [{comboIndex, tiles, addSum}]
    s.turnMode = null;
    s.status = 'playing';
    s.lastResult = null;
    s.openedThisTurn = false;
    s.noMeldTurns = 0;
    s.consecMeldTurns = 0;
    s.skipStreak = 0;
    s.coinReport = null;
    s.roundMult = 0;
    /* Grup G (P19) — The Cheating: biriken hile çarpanı ve boss durumu
       raund başına özeldir; yeni rauntta sıfırdan başlar. Jokerin `risk`i
       ise BİLEREK taşınır: joker run boyunca aynı jokerdir, riski de
       onunla birlikte yaşar (yalnız açılımsız tur sıfırlar). */
    /* GRUP G (P20) — çalınan taş kayıtları raund bazlıdır: deste her raund
       yeniden kurulduğu için eski id'ler artık bir şeye karşılık gelmez.
       (Taş kimliği kuralı: değer bazlı takip yasak, id bazlı takip de
       destenin ömrüyle sınırlı.) */
    s.stealFlash = [];
    /* DAMGA (P28 · Grup B) — iki ayrı bayrak:
         damgaUsed  → raundluk hak harcandı mı (açılım puanlandığında set)
         damgaArmed → oyuncu ŞU ANKİ açılım için damgayı bastı mı
       `damgaArmed` her açılımdan sonra da sıfırlanır (bkz. commitMeld),
       yoksa tek basış raundun geri kalanına yayılırdı. */
    s.damgaUsed = false;
    s.damgaArmed = false;
    s.bossVoided = false;   // Ferman (P28 · Grup F) — aşağıda yeniden kurulur
    s.prevMeld = null;
    s.copcuCount = 0;
    s.midasCoins = 0;
    s.vampirBank = 0;
    s.aynaKralBank = 0;
    s.aynaKralMelds = 0;      // P37 — yansımaya açılım yapılmış tur sayısı
    s.aynaKralTurnKey = null;
    s.godzillaLevel = 0;
    s.jokersDisabled = false;
    s.islekRateBonus = 0;
    s.hipnoNumber = null;     // Hipnotizör — bu raund transtaki sayı (Toplu Hipnoz)
    s.misuActive = false;     // The Misunderstood — bu raund aktif mi
    s.cellatMotive = 0;       // Cellat — idam başına +2 birikimi
    s.gumusPending = 0;       // Gümüş Taş — raund sonu coin
    /* Grup H: Kuzey Yıldızı seçim kuyruğu raundu aşmaz. */
    s.yildizQueue = 0;
    s.yildizPick = null;
    s.ageSkip = false;        // Grup E — Zaman Taşı: bu raund joker yaşlanması yok
    s.graveTiles = [];        // Frankenstein — bu raund atılan taşlar (mezarlık)
    s.appleEaten = false;     // P31 · Grup I — Yasak Elma: bu raund kovuldun mu
    s.godPick = null;         // P31 · Grup E — Tanrının Eli: bekleyen seçimli çekiş
    s.teraziUsed = false;     // Grup C — Terazi feda hakkı
    s.hidraPending = 0;       // P34 — Hidra: sonraki tur doğacak okey sayısı
    s.hidraSpawned = 0;       // P34 — Hidra: bu raund doğan okey (tavan HIDRA_ROUND_CAP)
    s.jarArmed = false;       // P100 — Bahşiş Kavanozu: kırma basılı mı
    s.ghostTurn = false;      // P100 — şu anki tur hayalet tur mu
    s.ghostTurnUsed = false;  // P100 — raundda bir kez
    /* GRUP A (P20) — birikimli feda çarpanı ve işlek borcu raundu aşmaz */
    s.teraziRoundMult = 0;
    s.teraziTurnGain = null;  // P29 · Grup J
    s.wonOnTurn = null;
    // Grup F — yeni boss koşullarının raund bazlı durumu
    s.bossFreedomMarks = [];  // Freedom boss: zorunlu kullanılacak işaretliler
    s.bossMutedJoker = null;  // Avukat boss: bu tur susturulan joker
    s.bossCharmId = null;  // P71 Lady Luck: bu tur büyülenen joker (slot id)
    s.bossOracle = null;      // Kahin boss: bu turun zorunlu kehaneti
    s.bossOracleMissed = false;
    s.bossMirrorDebt = 0;     // Ayna Kral boss: ters yansıma borcu
    s.bossAbsorbed = 0;       // P134 — Ahtapot boss: bu raund emilen puan (üst rozet)
    s.bossFail = null;        // boss şartı ihlali (hedefe ulaşsan da kaybettirir)
    s.ritimFailed = false;
    s.playerFinished = false;   // P90 — yarışta eli bitirdi mi

    this._vipRoundClear();   // VIP Grup — önceki VIP raundunun taş / joker izleri
    // Boss raundu (GDD 13) — kısıtlama stage başında bilinir, 3. raundda
    // uygulanır. Boss, run başında karılan tekrarsız sıradan gelir (madde 21).
    if (!s.boss || s.roundInStage === 1 || this.isFinalStage()) {
      const ord = s.bossOrder || BOSSES;
      s.boss = ord[(s.stage - 1) % ord.length];
      /* P90 — Sonsuz Mod finalden sonra döner: final boss yalnız kendi
         stage'inde gelir, döngüde sıradan boss'lar sürer. */
      if (s.boss && s.boss.final && !this.isFinalStage() && s.stage > runModeOf(s).stages + 1) {
        const plain = ord.filter(b => !b.final);
        s.boss = plain[(s.stage - 1) % plain.length];
      }
    }
    /* FERMAN (P28 · Grup F) — yazılı ferman varsa boss KURULUMU HİÇ
       ÇALIŞMAZ. İptal etmek yerine hiç kurmamak bilinçli: godzilla tur
       sayısını, misunderstood hedefi, karaKedi de doğrudan eldeki taşları
       değiştiriyor — kurulduktan sonra geri almak kısmî ve hatalı olurdu.
       Bayrak burada harcanır, yani ferman sıradaki boss raundunu tutar. */
    if (this.isBossRound() && s.fermanPending && !(s.boss && s.boss.vip)) {   // VIP raundu Ferman'la susmaz
      s.bossVoided = true;
      s.fermanPending = false;
      s.roundStartNotes.push('🪶 FERMAN: boss koşulu iptal edildi — raund sıradan bir raund gibi oynanır (hedef aynı, ödül aynı).');
    }
    /* P90 — Orion masaya oturur: final yarışı (Task 3) ya da eş (Task 7) */
    this._orionClear();
    if (this._raceOn() || (this._partnerOn && this._partnerOn())) this._orionDeal();
    s.orionBeltId = null;
    if (this._raceOn()) {
      const st = this._pickStolen();
      if (st) {
        s.orionBeltId = st.id;
        s.roundStartNotes.push(`🎩 Orion ${st.name} jokerini kemerine taktı — bu raund onun için çalışır`);
      }
    }
    if (this.bossOn()) {
      if (s.boss.key === 'godzilla') {                                     // GDD 10/15 Boss Koşulu
        s.maxTurns = 3;
        s.target = niceTarget(s.target * 0.9); // Grup J telafisi: 3 tur = %25 az fırsat
      }
      if (s.boss.key === 'misunderstood') s.target = niceUp(s.target, s.target * 1.25);
      if (s.boss.vip) this._vipRoundSetup();   // VIP Grup — dört VIP boss'unun raund kurulumu
      // Kara Kedi: başlangıç eli de dönüşümden geçer (çekilişle aynı kural)
      if (s.boss.key === 'karaKedi') this._karaKediBite(s.hand, s.roundStartNotes);
      /* Freedom Fighters BOSS Koşulu (Grup F): boss, oyuncunun jokeri
         olmasa da 5 taş işaretler; bonus 2 KATI (değerin 20 katı) ve
         eline gelen her işaretli taşı açılımda KULLANMAK ZORUNLU. */
      if (s.boss.key === 'freedom') {
        s.bossFreedomMarks = [];
        for (let i = 0; i < 5; i++)
          s.bossFreedomMarks.push({
            color: COLORS[Math.floor(this.rng() * 4)],
            number: 1 + Math.floor(this.rng() * 13),
          });
        s.roundStartNotes.push('👹 Freedom Fighters işaretledi: '
          + s.bossFreedomMarks.map(m => `${COLOR_TR[m.color]} ${m.number}`).join(', ')
          + ' — eline gelen her işaretliyi AÇILIMDA KULLANMAK ZORUNDASIN');
      }
    }

    // Kıyamet Trompeti — jokerler kapanır, hedef %60 düşer (GDD 12 · P31 · Grup D: %80 → %90 · P51: → %60)
    if (this.slotRecs().some(j => j.key === 'kiyamet')) {
      s.jokersDisabled = true;
      s.target = niceTarget(s.target * KIYAMET_KEEP);
      s.roundStartNotes.push(`Kıyamet Trompeti: tüm joker efektleri kapalı, hedef %${Math.round((1 - KIYAMET_KEEP) * 100)} düştü`);
    }
    /* PINKY WARRIOR (P31 · Grup C) — küçükler ordusu. Okey işareti fiziksel
       taşa yazılır (isOkeyReal); deste her raund yeniden kurulduğu için
       etki raundla sınırlıdır. Özel taş, sahte okey ve deste jokeri hariç. */
    if (this.hasActive('pinkyWarrior')) {
      let n = 0;
      for (const t of [...s.deck, ...s.hand]) {
        if (t.jokerTile || t.fakeOkey || t.special || t.number > PINKY_MAX) continue;
        /* P54 · Bölüm 1 · Madde 5 — DİNAMİK OKEY GÖRÜNÜMÜ. Kağıt ve Okey
           Mührü'nde olduğu gibi dönüşen taş O STAGE'İN okeyinin yüzünü alır
           (eskiden "Kırmızı 1" yüzüyle okey kalıyordu, oyuncu okey olduğunu
           yalnız köşedeki 🩷'den anlıyordu). Deste her raund yeniden
           kurulduğu için yüz değişimi de raundla sınırlıdır; asıl yüz
           `pinkyFrom`da saklanır (ipucu ve test için). */
        t.pinkyFrom = { color: t.color, number: t.number };
        t.color = s.okey.color; t.number = s.okey.number;
        t.isOkeyReal = true; t.pinkyOkey = true; t.origin = t.origin || 'pinky'; n++;
      }
      s.roundStartNotes.push(`🩷 Pinky Warrior: küçükler ordusu — 1 ve 2'ler bu raund okey (${n} taş)`);
    }
    /* ÖTEKİ DÜNYA (P54 · Grup B) — ikinci el desteden kurulur. */
    if (this.hasActive('otekiDunya')) this._setupOteki(s.roundStartNotes);
    /* ADEM İLE HAVVA · YASAK ELMA (P31 · Grup I) — ele bir Elma taşı. Kimliği
       okeyin kimliğidir ama `copied` olduğu için asıl destenin 2 kopya
       sınırına girmez; raund bitince destede yeniden kurulmaz. */
    if (this.hasActive('yasakElma')) {
      let got = 0;
      for (let a = 0; a < APPLE_COUNT && this.realHandCount() < MAX_HAND; a++, got++) {
        s.hand.push({ id: nextTileId(s), color: s.okey.color, number: s.okey.number,
          isOkeyReal: true, copied: true, apple: true, origin: 'yasakElma' });
      }
      if (got) {
        s.roundStartNotes.push(`🍎 Adem ile Havva: eline ${got} Elma geldi — tek Elmalı açılım ×${APPLE_SOLO_MULT}, ikisi birlikte ×${APPLE_PAIR_MULT} ama kalan turlarda çekiş yok.`);
      } else {
        s.roundStartNotes.push('🍎 Adem ile Havva: ıstaka dolu — elma bu raund düşmedi');
      }
    }

    // Sisyphus (Grup D): artık raund başı puanı YOK — kaya tur içinde yükselir
    // P48: kaya raundlar arası taşınır — raund başı notu kayanın o anki yerini söyler
    /* P51 · Grup B (kullanıcı kararı 2026-09-15) — KAYA HER YENİ RAUNDDA BİR KADEME
       DÜŞER. Bot ölçümünde Sisyphus 1. turda kazanmayı ×2.5-2.7 kaldırıyordu: kaya tam
       taşındığı için her raund +8.0x ile başlıyordu. Artık tepede biten kaya yeni
       raunda bir basamak aşağıda (+4.0x) başlar; tepeye dönmek için yeniden itmek gerekir. */
    /* P100: kaya bir yüksekliktir — yeni raundda bir alt kademeye iner (8 → 4, 6 → 4, 4 → 2, 2 → 0). */
    if ((s.sisyphusRock || 0) > 0) s.sisyphusRock = this._sisyphusDrop(s.sisyphusRock);
    if (this.hasActive('sisyphus')) {
      const v = s.sisyphusRock || 0;
      if (v > 0) {
        s.roundStartNotes.push(`🪨 Sisyphus: kaya +${v.toFixed(1)}x yükseklikte — açılım yaparsan alırsın`);
      } else {
        s.roundStartNotes.push('🪨 Sisyphus: kaya en dipte — üst üste açılım yaptıkça yükselecek');
      }
    }
    /* Şeytan'ın Teklifi (GDD 12) — Playtest 6 KÖK NEDEN: joker Mythic
       fiyatına satın alınıyor, dolayısıyla alındıktan SONRAKİ raund başında
       cüzdan çoğu zaman 0 oluyordu; `applied` yine de işaretlendiği için
       joker tek kullanımını boşa harcayıp "hiç çalışmamış" gibi görünüyordu.
       Artık: coin yoksa TETİKLENMEZ (applied işaretlenmez, süre de azalmaz,
       bkz. _ageJokers) ve tetiklendiğinde `seytanPending` ile UI'da net bir
       pop-up gösterilir. Ayrıca roundMult ATANMIYOR, EKLENİYOR (eski `=`
       aynı raundda çalışan diğer çarpanları siliyordu) ve katsayı GDD'deki
       coin başına +50 puan / +0.2x değerine çekildi (eski 0.25x). */
    s.seytanPending = null;
    const seytanJ = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'seytan' && !j.applied);
    if (seytanJ && s.coins > 0) {
      seytanJ.applied = true;
      const sac = s.coins;
      const gainScore = sac * SEYTAN_SCORE;
      const gainMult = round2(sac * SEYTAN_MULT);
      s.score += gainScore;
      s.roundMult = round2(s.roundMult + gainMult);
      s.coins = 0;
      s.seytanPending = { coins: sac, score: gainScore, mult: gainMult };
      s.roundStartNotes.push(`😈 Şeytan'ın Teklifi: ${sac} coin feda → +${gainScore} puan, +${gainMult.toFixed(1)}x`);
    } else if (seytanJ) {
      s.roundStartNotes.push('😈 Şeytan\'ın Teklifi bekliyor: coinin olduğu ilk raund başında feda edilecek');
    }

    // Özel Normal Taşlar desteye karışır (GDD 6.5c)
    // P42: trainer deste içeriği açıksa bunlar dağıtımdan önce zaten eklendi (bkz. trSpDeck)
    if (!trSpDeck) for (const sp of s.specialTiles) {
      // Grup F (P22): `sid` taşı kendi kalıcı kaydına bağlar (yoğunluk okuması)
      const t = { id: nextTileId(s), color: sp.color, number: sp.number,
        special: sp.kind, sid: sp.sid, origin: 'vernik' };
      s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0, t);
    }
    /* MIKNATIS (Grup H) — özel taşlar desteye karıştıktan SONRA çalışır:
       mıknatıslı taş bir Altın Taş da olabilir ve o taşlar bu satırın
       üstünde desteye giriyor. Deste jokerlerinden ÖNCE çalışır ki takasa
       konu olan el yalnız gerçek taşlardan oluşsun (deste jokeri bir taş
       değil, ele doğrudan eklenen bir karttır). */
    this._applyMagnets(s.roundStartNotes);
    /* P52 · GRUP G (kullanıcı kararı 2026-09-17) — ÖZEL TAŞ GARANTİSİ.
       Özel Normal Taşlar desteye tek tek karışıyor: ~106 taşlık destede 15-21
       taşlık açılış eline gelme ihtimali kopya başına ~%15-20 idi, yani oyuncu
       satın aldığı taşı raundlarca hiç görmüyordu ("aldım ama yok" hissi).
       Artık sahip olunan en az BİR özel taş açılış elinde garanti gelir: elde
       hiç yoksa destedeki bir özel taş, eldeki sıradan bir taşla YER DEĞİŞTİRİR
       (taş üretilmez/silinmez — el ve deste sayısı korunur, bkz. taş kimliği
       kuralı). Fazlası kuraya kalır; garanti yalnız ilk kopyayı kapsar. */
    if ((s.specialTiles || []).length && !s.hand.some(t => t.special)) {
      const di = s.deck.findIndex(t => t.special);
      const hi = s.hand.findIndex(t => !t.special && !t.jokerTile && !t.fakeOkey
        && !this.isOkeyTile(t) && !t.magnet);
      if (di >= 0 && hi >= 0) {
        const sp = s.deck.splice(di, 1)[0];
        const back = s.hand[hi];
        s.hand[hi] = sp;
        s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0, back);
      }
    }
    // Deste jokerleri (Grup I, 2026-08): artık desteye KARIŞMAZ — sahip
    // olunan her deste jokeri raund başında doğrudan ELE gelir (GDD 10'dan
    // bilinçli sapma: doğal çekilişte raund boyunca hiç gelmeme sorunu).
    // Aktivasyon yine _onTurnStart'ta "eldeyken" kuralıyla yapılır.
    for (const j of s.deckJokers) {
      /* P49 · Grup A — uyanmış The Misunderstood da V1'in YERİNE ele taş
         olarak gelir (kullanıcı kararı): adı ve çizimi V2'dir. */
      j.activeRound = false;
      s.hand.push({ id: nextTileId(s), jokerTile: j.key, jname: j.name });
    }
    // Hipnotizör — Toplu Hipnoz (yeniden tasarım 2026-08): rastgele bir
    // SAYI transa girer; o raund o sayıdaki taşlar açılımda çift değer.
    if (this.hasActive('hipnotizor')) {
      s.hipnoNumber = 1 + Math.floor(this.rng() * 13);
      s.roundStartNotes.push(`🌀 Toplu Hipnoz: ${s.hipnoNumber}'ler transta — açılımda çift değer!`);
    }
    // Pandora (Grup F) — kutu raund başında elde açılır
    const pandoraJ = this.slotRecs().find(j => j.key === 'truva' && !j.revealed);
    if (pandoraJ) this._revealPandora(pandoraJ, s.roundStartNotes);
    /* Pandora · ARMAĞAN — her raund başında 3 taş 13'e çıkar ve o raund GERÇEK
       Altın Taş olur (P121, kullanıcı 2026-10-30: "altınla işaretlenir" yerine taş altına
       dönsün). Altın Taş'ın kendi +60'ı + girdiği grubun puanı %30. Deste her raund
       yeniden kurulduğu için dönüşüm raundluktur (kalıcı özel taş kaydı açılmaz). */
    const armJ = this.slotRecs().find(j => j.key === 'truva' && j.pandora === 'armagan');
    if (armJ) {
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !this.isOkeyTile(t)
        && !t.special && t.number < 13);   /* Grup D: joker dönüşümü özel taşa dokunmaz */
      let n = 0;
      for (let k = 0; k < PANDORA_ARMAGAN_TILES && cand.length; k++) {
        const t = cand.splice(Math.floor(this.rng() * cand.length), 1)[0];
        t.number = 13;
        t.gift = true;
        t.special = 'altin';
        retune(t, 'pandoraArmagan');
        n++;
      }
      if (n) s.roundStartNotes.push(`🎁 Pandora (Armağan): ${n} taşın Altın Taş'a döndü, değeri 13 `
        + `— girdiği grubun puanı %${Math.round(PANDORA_ARMAGAN_BONUS * 100)} artar`);
    }
    /* P100 — BOĞA PİYASASI raund başında sıfırdan başlar (eski Borsa piyasa çekilişi kalktı). */
    /* P100 — Boğa birikimi (j.bogaMult) ve kıyas puanı (s.bogaLast) raundlar arası TAŞINIR:
       raund başı sıfırlama ölçümde kartı öldürüyordu (açılımların %0.8'inde tetik). */
    // Ateş Tüccarı (P30 · Grup K) — çalınan ateşin borcu işlek riskine yansır
    if (s.promDebt > 0) {
      s.islekRateBonus += s.promDebt;
      s.roundStartNotes.push(`Simsar borcu: bu raund işlek riski +%${Math.round(s.promDebt * 100)}`);
      s.promDebt = 0;
    }
    /* Void (GDD 12) — GRUP L (P20): ELİN YARISI + TELAFİ ÇEKİŞİ.
       Yutulacak taşlar rastgele seçilir (en iyileri kendin saklayamazsın —
       kumar tarafı korunur), ama okey / deste jokeri / dikili taşlar
       dokunulmazdır: onların kaybı ödülle telafi edilemeyecek kadar
       yıkıcı olurdu. */
    /* GRUP F (kullanıcı raporu 2026-09-06) — RAUND BAZLI TETİKLENME.
       Eski koşul `!j.applied` idi: joker run boyunca YALNIZ BİR KEZ
       çalışıyordu. `uses: 1` olduğu için normalde görünmüyordu, ama süresi
       uzatılan/korunan bir Boşluk (Sarmaşık, Ebedi Mühür, Zaman Kumu,
       Trainer'ın ∞ süresi) 2. raundtan itibaren hiç tetiklenmiyordu.
       Kağıt Jokeri'nde Playtest 20'de düzeltilen kalıbın aynısı. */
    const kdRoundKey = `${s.stage}-${s.roundInStage}`;
    s.voidPending = null;
    const kdJ = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'karaDelik'
      && j.appliedRound !== kdRoundKey);
    if (kdJ) {
      kdJ.appliedRound = kdRoundKey;
      kdJ.applied = true;   // eski alan (kayıt uyumu)
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey
        && !this.isOkeyTile(t) && !t.sewn && !t.bossSewn);
      const n = Math.floor(cand.length / 2);
      const eaten = [];
      for (let k = 0; k < n && cand.length; k++)
        eaten.push(cand.splice(Math.floor(this.rng() * cand.length), 1)[0]);
      for (const t of eaten) this._takeTile(t, 'void');
      s.score += n * VOID_SCORE;
      s.permMult = round2(s.permMult + VOID_MULT * n);
      // telafi: yutulanın yarısı kadar yeni taş — el işlevsiz kalmasın
      const refill = Math.ceil(n / 2);
      let drew = 0;
      for (let k = 0; k < refill && s.deck.length; k++) { s.hand.push(s.deck.shift()); drew++; }
      s.roundStartNotes.push(`🕳 Boşluk elinin yarısını (${n} taş) yuttu: `
        + `+${n * VOID_SCORE} puan, +${(VOID_MULT * n).toFixed(2)}x KALICI çarpan`
        + (drew ? ` · yerine ${drew} yeni taş çektin` : ''));
      /* Grup F: artık sessiz değil — Şeytan'ın Teklifi deseninde pop-up. */
      s.voidPending = { tiles: n, score: n * VOID_SCORE, mult: round2(VOID_MULT * n), drew };
    }
    /* İPOTEK (P30 · Grup G) — BORÇ TAHSİLATI. Boss kurulumundan (Godzilla
       tur sayısını 3'e çeker) SONRA çalışır ki kesinti gerçek tur sayısından
       düşülsün; en az 1 tur kalır. Kart satılmış ya da kırılmış olsa da
       borç ödenir — yoksa "kullan, sonra sat" bedelsiz olurdu. */
    /* SATRANÇ SAATİ (P54) — durdurma hakkı her raund yenilenir */
    s.clockPauseUsed = false;
    /* Nostradamus — kehanet ilan edilir (GDD 12).
       GRUP F/3 (2026-09-06): ilan bayrağı da RUN bazlıydı (`!j.prophecy`),
       yani 2. raundtan itibaren kehanet SESSİZCE yürürlükteydi — ödül
       raund sonunda veriliyordu ama oyuncu hedefi hiç görmüyordu. Bayrak
       raund anahtarına bağlandı; `prophecy` alanı raund sonu denetimi ve
       kayıt uyumu için aynen duruyor. */
    const nosRoundKey = `${s.stage}-${s.roundInStage}`;
    const nosJ = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'nostradamus'
      && j.prophecyRound !== nosRoundKey);
    if (nosJ) {
      nosJ.prophecyRound = nosRoundKey;
      nosJ.prophecy = true;
      s.roundStartNotes.push(`Nostradamus kehaneti: bu raundu ilk 2 turda geç → +${NOSTRA_MULT.toFixed(1)}x kalıcı çarpan`);
    }
    /* KAĞIT (P31 · Grup J) — en düşük 2 asıl deste taşı KALICI okeye döner.
       Okey Mührü ile aynı defter: `tileMods` remove (taşın eski kimliği
       desteden gider) + okeyClone (her raund okey kopyası kurulur). Eldeki
       taş anında okey olur. Raund bazlı bayrak (bkz. raund-bazlı tetiklenme
       dersi): süresi uzatılan Kağıt her raund yeniden çalışır. */
    const roundKey = `${s.stage}-${s.roundInStage}`;
    const kgJ = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'kagit'
      && j.appliedRound !== roundKey);
    if (kgJ) {
      kgJ.appliedRound = roundKey;
      /* P109 (kullanıcı: "Kara Kedi raundunda çalışmadı; değeri değişmiş taşlar da sayılsın") —
         aday artık yalnız ASIL deste taşı (IS_BASE_TILE) değil: Kara Kedi'nin 1'e çevirdiği,
         Çekiç/Taç'la değeri değişmiş, kopya taşlar da elde GÖRÜNEN değeriyle sayılır. Okey,
         deste jokeri, özel taş, hayalet, dikili ve yüzü kapalı taş aday değildir. */
      const low = [...s.hand]
        .filter(t => !t.jokerTile && !t.fakeOkey && !t.special && !t.ghost && !t.faceDown && !t.hidden
          && !this.isOkeyTile(t) && !t.sewn && !t.bossSewn && t.number > 0)
        /* denetim SY-05 — eşitlik id'nin SAYI sırasıyla bozulur (eskiden metin sırası: "1000" < "999").
           Id sayacı oturum boyunca birikir (sıfırlanmaz — testler ve öğretici geri yüklemesi düşük
           id'lerle çakışırdı), ama taşlar hep aynı sırayla üretildiği için SAYI sırası her oturumda
           aynıdır; metin sırası ise kaymaya göre değişiyor, aynı seed başka taşı seçiyordu. */
        .sort((a, b) => a.number - b.number || a.id - b.id).slice(0, KAGIT_TILES);
      const faces = [];
      for (const t of low) {
        faces.push(`${COLOR_TR[t.color]} ${t.number}`);
        // asıl deste taşıysa destedeki yüzü silinir; değeri zaten değişmiş taşın silinecek asıl yüzü yok
        if (IS_BASE_TILE(t)) s.tileMods.push({ op: 'remove', color: t.color, number: t.number });
        s.tileMods.push({ op: 'okeyClone' });
        this._dropMagnet(t);
        t.color = s.okey.color; t.number = s.okey.number;
        t.isOkeyReal = true; t.copied = true; t.origin = 'kagit';
      }
      s.roundStartNotes.push(low.length
        ? `📃 Kağıt: ${faces.join(', ')} KALICI olarak okeye dönüştü`
        : '📃 Kağıt: okeye çevrilecek uygun taş yok');
      /* P109 — bildirim kartları kapalı (NOTES_ENABLED): ui raund başında bunu toast + parlayan taşla gösterir */
      s.kagitShow = { faces, ids: low.map(t => t.id) };
    }
    // Kahin — kehanet hedefi (GDD 10, tek hedefli uyarlama)
    s.kahinGoal = null;
    if (this.hasActive('kahin')) {
      const goals = [
        { key: 'perAc', text: 'Bu raund en az 1 Per aç', reward: 'score', amount: 200 },
        { key: 'cift2', text: 'Aynı turda 2+ Çift aç', reward: 'score', amount: 150 },
        { key: 'turn2', text: 'Raundu ilk 2 turda geç', reward: 'coin', amount: 3 },
      ];
      s.kahinGoal = { ...goals[Math.floor(this.rng() * goals.length)], done: false };
      s.roundStartNotes.push(`🔮 Kahin hedefi: "${s.kahinGoal.text}" → +${s.kahinGoal.amount} ${s.kahinGoal.reward === 'coin' ? 'coin' : 'puan'}`);
    }
    /* Tüccar (GDD 10) — takas teklifi.
       PLAYTEST 17 · GRUP B/11 (kullanıcı kararı 2026-08-28): teklif artık
       HER RAUND değil HER TUR gelir. Kervan bir raund boyunca tek bir kez
       uğrayan pasif bir olay değil, her turda karar verdiren canlı bir
       pazarlıktır — hem boss varyantında (reddetme hakkı yok, her tur bir
       bedel) hem normal Slot Jokeri hâlinde. Üretim `_tuccarTurnOffer`e
       taşındı; burada yalnız RAUND bazlı sayaçlar sıfırlanır. */
    s.tuccarOffer = null;
    s.tuccarDraw = 0;
    s.tuccarTaken = [];   // bu raundta kabul edilen teklif anahtarları
    // Bungie Gum — sabitlenen taşlar ve birikim raund başında sıfırlanır
    /* Playtest 10: sakızda bekleyen taşlar raundu AŞMAZ — son turda açılan
       taşlar yeni raunda taşınmasın (yeni raund yeni el demek). */
    s.bungiePending = [];
    // The Corporates — raund görevi (GDD 10, raund bazlı uyarlama)
    s.corpTask = null;
    if (this.bossOn() && s.boss.key === 'corporates') {
      // Boss Koşulu: tek şirket, RAUND BOYU geçerli ağır görev; başarısızlık
      // doğrudan Game Over (bkz. _finishWin/discard raund sonu kontrolü)
      const keys = Object.keys(CORPS_BOSS);
      const k = keys[Math.floor(this.rng() * keys.length)];
      const base = CORPS.find(c => c.key === k);
      s.corpTask = { ...base, text: CORPS_BOSS[k].text, boss: true, done: false, failed: false };
      s.roundStartNotes.push(`👹 ${base.name} (BOSS): "${CORPS_BOSS[k].text}" — başaramazsan GAME OVER`);
    }
    const corpJ = !s.corpTask && this.hasActive('corporates') && this.slotRecs().find(j => j.key === 'corporates');
    if (corpJ) this._assignCorp(corpJ, s.roundStartNotes);
    // Dedikodu Masası (Grup F) — 3 açık taşlık yan masa kurulur
    this._setupGossipTable(s.roundStartNotes);
    this._vipRoundRewards();   // VIP Grup — Proje seçenekleri, tarif / biftek sıfırlama
    this._onTurnStart(s.roundStartNotes);
    this._rollKumarbaz();
    this._rollHileliZar();
    /* denetim BE-19 — Orion yarışının TABANI raund başındaki hedeftir (Derin Nefes, The World,
       Lanetli Kaptan, Kıyamet işlenmiş hâli); _orionTurn çıplak ORION_FLOOR'a dönmesin. */
    s.orionFloor = this._raceOn() ? s.target : null;
  },

  /* ============================================================
     GRUP F (Playtest 6) — GDD Bölüm 10'daki 20 Epic'in kalan 12'sinin
     BOSS KOŞULLARI. Burası yalnız boss raundunda çalışır; joker değildir,
     Kıyamet Trompeti'nden (jokersDisabled) etkilenmez.
     Uyarlama notları efektlerin yanında.
     ============================================================ */
  /* PLAYTEST 17 · GRUP B/11 — TÜCCAR HER TUR TEKLİF SUNAR.
     Eskiden teklif `_startRound` içinde bir kez üretiliyordu; boss
     varyantında bu, "reddetme hakkın yok" diye tanıtılan koşulu raund
     başına TEK bir bedele indiriyordu ve Tüccar boss'u 20 boss'un en
     hafifi hâline getiriyordu. Normal (Slot Jokeri) hâlinde de kervan
     raund boyunca bir kez uğrayıp kayboluyordu.
     Kurallar:
       · BOSS: her tur yeni agresif teklif. Önceki turun teklifi
         çözülmeden kaldıysa ATLANAMAZ — cezası kendiliğinden uygulanır
         (reddetme hakkı yok kuralının doğal sonucu), sonra yenisi gelir.
       · JOKER: her tur yeni teklif; çözülmeden kalan teklif sessizce
         geçer (reddediş sayılmaz, ceza yok). Bir teklif TÜRÜ raund başına
         yalnız bir kez kabul edilebilir (`tuccarTaken`) — böylece her tur
         GERÇEKTEN yeni bir teklif gelir ve "+1.5x çarpanı her tur al"
         gibi katlanan sömürüler doğmaz. */
  _tuccarTurnOffer(events) {
    const s = this.state;
    const tucBoss = this.bossOn() && s.boss.key === 'tuccar';
    const tucJ = !tucBoss && this.hasActive('tuccar') && this.slotRecs().find(j => j.key === 'tuccar');
    if (!tucBoss && !tucJ) { s.tuccarOffer = null; return; }

    // Önceki turdan kalan teklifi kapat
    if (s.tuccarOffer) {
      if (s.tuccarOffer.boss) {
        const prev = s.tuccarOffer.options[0];
        const pdef = TUCCAR_BOSS_OFFERS.find(o => o.key === prev.key);
        if (pdef) events.push('👹 Tüccar: geçen turun bedeli ödenmedi — ' + pdef.penalty(s, this));
      }
      s.tuccarOffer = null;
    }

    if (tucBoss) {
      const pool = TUCCAR_BOSS_OFFERS.filter(o => o.canPay(s));
      const picks = [];
      while (picks.length < 2 && pool.length)
        picks.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
      const chosen = picks.length ? picks : [TUCCAR_BOSS_OFFERS[1]];
      s.tuccarOffer = { boss: true,
        options: chosen.map(o => ({ key: o.key, text: o.text, cost: o.cost })) };
      events.push('👹 Tüccar (BOSS): bedeli öde ya da reddedip cezayı ye');
      return;
    }

    const taken = s.tuccarTaken || (s.tuccarTaken = []);
    const pool = TUCCAR_OFFERS.filter(o => o.can(s) && !taken.includes(o.key));
    const picks = [];
    while (picks.length < 2 && pool.length)
      picks.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    if (picks.length) {
      s.tuccarOffer = { options: picks.map(o => ({ key: o.key, text: o.text, cost: o.cost })) };
      events.push(`🐪 Tüccar kervanı: ${picks.length} takas teklifi var — birini seç ya da reddet`);
    }
  },

  _bossTurnStart(events) {
    const s = this.state;
    if (s.boss && s.boss.vip) return this._vipTurnStart(events);   // VIP Grup
    const key = s.boss.key;
    const plain = () => s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !this.isOkeyTile(t));
    const pick = (arr) => arr.splice(Math.floor(this.rng() * arr.length), 1)[0];

    /* FREEDOM FIGHTERS — PLAYTEST 9 · GRUP P (kullanıcı kararı).
       Eski hâli GDD'deki "işaretli 5 taşın bonusu 2 katına çıkar (değerin
       20 katı)" cümlesini BOSS'UN KENDİSİNİN ödediği bir bonus olarak
       uyguluyordu: oyuncu Freedom jokerine sahip olmasa bile işaretli taş
       eline gelir gelmez taş değeri × 20 puan yazılıyordu. Ölçüm (N=300):
       jokersiz oyuncu raund başına ORTALAMA +245 bedava puan alıyordu —
       C1 boss hedefinin %45'i. Yani boss'un kendisi oyuncuya çalışıyordu.
       KULLANICI KARARI: "boss raundunda bana bir artı özellik veremez,
       o boss'a karşı oynuyoruz." Artık boss YALNIZCA İŞARETLER — tek bir
       puan bile ödemez; koşul saf bir kısıttır: işaretli taşları açılımda
       kullanmak zorundasın. (Oyuncu Freedom jokerine SAHİPSE joker kendi
       bonusunu +10×değer olarak vermeye devam eder — o jokerin işi,
       boss'un değil; bkz. _onTurnStart'taki ffJ dalı.)
       GDD 10'un "20 katı" cümlesinden BİLİNÇLİ SAPMA. */
    if (key === 'freedom' && (s.bossFreedomMarks || []).length) {
      const fresh = [];
      for (const t of s.hand) {
        if (t.jokerTile || t.ffMarkedTile) continue;
        if (!s.bossFreedomMarks.some(m => m.color === t.color && m.number === t.number)) continue;
        t.ffMarkedTile = true;
        t.ffMarkedTurn = s.turn;   // Grup P: son turda gelene zorunluluk işlemez
        fresh.push(t);
      }
      if (fresh.length)
        events.push(`👹 Freedom Fighters işaretledi: ${fresh.map(t => COLOR_TR[t.color] + ' ' + t.number).join(', ')} — bu taşları açılımda kullanmalısın`);
    }

    /* ZOMBIE — "Her tur çekilen 3 taştan 1'i enfekte (boş) gelir; her tur
       yanındaki kullanılmayan taşı da etkisiz kılar."
       Uyarlama: çekiliş anındaki enfekte etiketi _bossOnDraw'da veriliyor;
       burada tur başında elde kalan bir taş daha etkisizleşiyor. Etkisiz taş
       açılıma GİREBİLİR ama ham değeri 0 sayılır (bkz. comboSum). */
    if (key === 'zombie') {
      const cand = plain().filter(t => !t.bossInfected);
      if (cand.length) {
        const t = pick(cand);
        t.bossInfected = true;
        events.push(`👹 Zombie: ${COLOR_TR[t.color]} ${t.number} enfekte oldu — açılımda 0 puan`);
      }
    }

    /* UZAYLI — "SİNSİ BULAŞMA" (Grup H, Playtest 7, kullanıcı kararı)
       Eski uyarlama hiçbir taşı yok etmiyordu: gizli uzaylı komşusunun
       kimliğini kendine EŞİTLİYORDU, yani el hiç küçülmüyor, üstelik iki
       özdeş taş = bedava Çift açılımı çıkıyordu — koşul oyuncunun LEHİNE
       çalışıyordu. Yeni kural taşları değil AÇILIMI hedefler: her tur
       başında elindeki 3 taş gizlice uzaylıya dönüşür (görünmezler) ve
       gizli uzaylı içeren HER grup onay anında ÇÖKER — 0 puan verir,
       taşları ele geri döner. Hangi taşın uzaylı olduğunu bilmediğin için
       büyük gruplar gerçek bir kumar hâline gelir.
       (Çöküş mantığı confirmMelds içindeki _bossAlienCollapse'ta.) */
    if (key === 'uzayli') {
      for (const t of s.hand) delete t.hiddenAlien;
      const cand = plain();
      let n = 0;
      for (let k = 0; k < ALIEN_HIDDEN_PER_TURN && cand.length; k++) { pick(cand).hiddenAlien = true; n++; }
      if (n) events.push(`👹 Uzaylı: elindeki ${n} taş gizlice uzaylıya dönüştü — hangileri olduğunu göremezsin`);
    }

    /* TERZİ'NİN İĞNESİ — "Her tur 2 taş dikilir: atılamaz VE açılımda
       kullanılamaz, puan değerleri 0'a düşer. Tur bitince serbest kalır."
       Uyarlama: "kullanılamaz" kuralını uyguluyoruz (0 puan yerine tam yasak
       — daha okunur ve GDD'nin ilk cümlesiyle uyumlu). */
    if (key === 'terziIgne') {
      for (const t of s.hand) delete t.bossSewn; // önceki tur serbest kaldı
      const cand = plain();
      const sewn = [];
      for (let k = 0; k < 2 && cand.length; k++) {
        const t = pick(cand);
        t.bossSewn = true;
        sewn.push(t);
      }
      if (sewn.length)
        events.push(`👹 İğne ${sewn.map(t => COLOR_TR[t.color] + ' ' + t.number).join(', ')} taşlarını dikti — bu tur ne atılır ne açılır`);
    }

    /* AVUKAT — "Her tur rastgele 1 jokerin o turki efekti iptal edilir;
       joker yok olmaz. Her tur FARKLI bir joker deaktif olur." */
    if (key === 'avukat') {
      const recs = this._allSlotRecs();   // denetim BE-01 — seçim susturmadan bağımsız havuzdan
      if (recs.length) {
        let pool = recs.filter(j => j.key !== s.bossMutedJoker);
        if (!pool.length) pool = recs;
        const j = pool[Math.floor(this.rng() * pool.length)];
        s.bossMutedJoker = j.key;
        events.push(`👹 Avukat ${j.name} jokerini bu tur susturdu — efekti çalışmayacak`);
      } else {
        s.bossMutedJoker = null;
      }
    }

    /* LADY LUCK (P71 · Kumarhane finali) — Göz Kamaştırma: her tur bir joker
       büyülenir (puan katkısı ters, diğer etkileri susar) ve ıstakadaki en
       yüksek sayılı taş çalınır (okey/sahte okey/joker taşı hariç). */
    if (key === 'ladyLuck') {
      s.bossCharmId = null;
      if (s.jokers.length) {
        const j = s.jokers[Math.floor(this.rng() * s.jokers.length)];
        s.bossCharmId = j.id;
        events.push(`💋 Lady Luck ${j.name} jokerini büyüledi — bu tur puanı eksiye döner, diğer etkileri susar`);
      }
      const cand = plain();
      if (cand.length) {
        const top = Math.max(...cand.map(t => t.number));
        const hi = cand.filter(t => t.number === top);
        const pick = hi[Math.floor(this.rng() * hi.length)];
        const slot = pick.slot;   // UI: taş ıstakadaki yerinden uçarak çalınır (kullanıcı 2026-10-25)
        const t = this._takeTile(pick, 'lady-luck');
        // UI'ın ortadaki büyük bildirimi (stealFlash kuyruğu) çalınan taşı duyurur
        if (Array.isArray(s.stealFlash)) s.stealFlash.push({ side: 'boss', kind: 'ladySteal', color: t.color, number: t.number, slot });
        events.push(`💋 Lady Luck kalbini çaldı: ${COLOR_TR[t.color]} ${t.number}`);
      }
    }

    /* KAHİN — "Her tur 1 ZORUNLU kehanet; uymazsan o turun tüm puanı
       sıfırlanır. Tüm turlarda uyarsan raund sonunda +500 puan." */
    if (key === 'kahin') {
      /* PLAYTEST 17 · GRUP B/10 — KEHANETLER GERÇEKTEN TALEP ETSİN.
         Ceza mekanizmasının kendisi çalışıyor (tests/test_kahin17.js, 17
         doğrulama), ama eski havuzun 5 kehanetinden 3'ü ("1 Per aç",
         "1 Sıralı aç", "5 taş kullan") normal bir turda zaten kendiliğinden
         tutuyordu. Ceza hiç tetiklenmediği için boss oyuncuya NET ARTI
         veriyordu. Havuz artık gerçek bir kısıt koyar: her kehanet, o turun
         açılımını bilerek şekillendirmeyi gerektirir. */
      const goals = [
        { key: 'cift2',  text: 'Bu tur en az 2 Çift aç' },
        { key: 'combo2', text: 'Bu tur en az 2 grup aç' },
        { key: 'perFull', text: 'Bu tur 4 taşlı bir Per aç' },
        { key: 'siraliLong', text: 'Bu tur en az 4 taşlı bir Sıralı aç' },
        { key: 'tiles7', text: 'Bu tur en az 7 taş kullan' },
        { key: 'noOkey', text: 'Bu tur okey KULLANMADAN aç' },
      ];
      s.bossOracle = { ...goals[Math.floor(this.rng() * goals.length)], met: false };
      events.push(`👹 Kahin kehaneti: "${s.bossOracle.text}" — uymazsan bu turun puanı sıfırlanır`);
    }

    /* AYNA KRAL — "Yansıma tersine çalışır: biriken puan kazanımdan düşülür."
       Birikim confirmOpen'da işlenir; burada yalnız bilgi satırı. */
    if (key === 'aynaKral' && (s.bossMirrorDebt || 0) > 0)
      events.push(`👹 Ayna Kral: ${s.bossMirrorDebt} puanlık yansıma borcu sıradaki açılımdan düşülecek`);

    /* RİTİM — "Her açılımdan önce ritim sekansı; tutturamazsan o açılım hiç
       puan vermez." needsRitim/setRitimResult altyapısı kullanılır. */
    if (key === 'ritim') {
      s.ritimDone = false;
      s.ritimBonus = 0;
    }
  },

  /* Çekiliş anındaki boss etkileri (Grup F) — desteden gelen taşlara uygulanır */
  _bossOnDraw(drawn, events) {
    const s = this.state;
    const key = s.boss.key;
    const plain = drawn.filter(t => !t.jokerTile && !t.fakeOkey && !this.isOkeyTile(t));

    /* ÜÇ KAĞITÇI (P54 · Grup A) — tur sonunda çekilen taşlar TERS gelir;
       bir sonraki tur başında açılır (bkz. _onTurnStart). */
    if (key === 'ucKagitci') {
      const back = drawn.filter(t => !t.jokerTile);
      for (const t of back) { t.faceDown = true; t.faceDownFresh = true; }
      if (back.length) events.push(`👹 Üç Kağıtçı: çektiğin ${back.length} taş ters geldi — gelecek tur açılır`);
    }
    /* ZOMBIE — çekilen taşların yaklaşık 1/3'ü enfekte (0 puanlık) gelir */
    if (key === 'zombie' && plain.length) {
      const n = Math.max(1, Math.round(plain.length / 3));
      const pool = [...plain];
      for (let i = 0; i < n && pool.length; i++)
        pool.splice(Math.floor(this.rng() * pool.length), 1)[0].bossInfected = true;
      events.push(`👹 Zombie: çekilen ${n} taş enfekte geldi (açılımda 0 puan)`);
    }

    /* GLITCH (eski ad: Dervish) — PLAYTEST 9 · GRUP N.
       Eski koşul: "çekilen 3 taştan 2'si glitch, birinde gizli -4 puan".
       İki sorun vardı: (1) tur başına 3 taş çekildiği varsayımı bayattı
       — oyun uzun süredir 5 taş çektiriyor, yani glitch oranı sessizce
       %67'den %40'a düşmüştü; (2) -4 puanlık sabit ceza C1'de bile
       görünmezdi, C8'de (hedef 4750) tamamen anlamsızdı.
       Yeni koşul: çekilen 5 taşın 3'ü glitch gelir ve BUNLARIN İKİSİ
       BOZUKTUR. Bozuk taşı açılımda kullanırsan ceza SABİT DEĞİL ORANSAL:
       o açılımın puanı taş başına %25 düşer (iki bozuk taş → %56 kalır).
       Böylece ceza stage'le birlikte büyür ve gerçekten boss ağırlığında
       hissedilir. Belirsizlik de arttı: 3 glitch taşın 2'si kötü (%67).
       Discard hâlâ güvenli — "kullan mı at mı" kararı koşulun kalbi. */
    if (key === 'dervish' && plain.length) {
      const pool = [...plain];
      const marked = [];
      for (let i = 0; i < GLITCH_BOSS_TILES && pool.length; i++) {
        const t = pool.splice(Math.floor(this.rng() * pool.length), 1)[0];
        t.glitch = true;
        marked.push(t);
      }
      if (marked.length) {
        const bad = [...marked];
        for (let i = 0; i < GLITCH_BOSS_CURSED && bad.length; i++)
          bad.splice(Math.floor(this.rng() * bad.length), 1)[0].glitchCurse = true;
        const nBad = marked.filter(t => t.glitchCurse).length;
        events.push(`👹 GLITCH: ${marked.length} taş glitch'li geldi — ${nBad} tanesi bozuk; açarsan puanın düşer`);
      }
    }

    /* UZAYLI — gizli uzaylılar artık yalnız TUR BAŞINDA seçilir
       (_bossTurnStart); çekilişte ayrıca işaretleme yapılmaz, yoksa aynı
       turda 4 uzaylı olurdu. */
  },

  /* Tur başı efektleri — raund başında ve her çekişten sonra çalışır */
  _onTurnStart(events) {
    const s = this.state;
    this._cursedTurnStart(events);
    this._cocukTurnStart(events);   // LANETLİ ÇOCUK — sis / kilit çözülmesi
    s.ladyStarId = null;   // P71 — yıldız _bossTurnStart'tan SONRA seçilir (aşağıda)
    this._vipTurnRewards(events);   // VIP Grup — ödül jokerlerinin tur başı güçleri
    /* ÜÇ KAĞITÇI (BOSS) — ters gelen taş BİR tur ters kalır: bu turda çekilenler
       (`faceDownFresh`) bekler, bir önceki turun ters taşları şimdi açılır. */
    for (const t of s.hand) {
      if (!t.faceDown || t.fog) continue;   // P57 — sisin ters taşı kendiliğinden açılmaz
      if (t.faceDownFresh) delete t.faceDownFresh;
      else delete t.faceDown;
    }
    // deste jokeri aktivasyonu (GDD 10 — eline gelince)
    for (const j of s.deckJokers) {
      if (!s.hand.some(t => t.jokerTile === j.key)) continue;
      j.drawnThisRound = true;
      if (!j.activeRound) {
        j.activeRound = true;
        /* PLAYTEST 9 · GRUP K — Ahtapot bu TURDA aktifleşti işareti.
           Kol fedası bir sonraki turda başlar (aşağıya bak). */
        if (j.key === 'ahtapot') j.justActivated = true;
        events.push(`◈ ${j.name} eline geldi — aktif!`);
        if (j.key === 'misunderstood' && !j.awakened && !s.misuActive && !s.jokersDisabled) {
          s.misuActive = true;
          s.target = niceUp(s.target, s.target * 1.15);
          events.push('The Misunderstood: hedef puan +%15 arttı');
        }
      }
    }
    s.clockLeft = CLOCK_SECONDS;   // P54 · Grup C — Satranç Saati her tur baştan
    s.clockFrozen = false;
    this._ucKagitDeal(events);     // P54 · Grup A — Üç Kağıtçı'nın 3 kapalı seçeneği
    this._otekiTurnStart(events);  // P57 — Öteki Dünya: unutma sisi
    /* Grup E — Ateş Taşı: elde beklerken yanar. Açılımda kullanılınca büyük
       puan verir (+120), ama elde tutulduğu her tur -15 puan. "Hemen kullan"
       baskısı yaratan tek özel taş. */
    const atesHand = s.hand.filter(t => t.special === 'ates').length;
    if (atesHand) {
      const burn = 15 * atesHand;
      s.score = Math.max(0, s.score - burn);
      events.push(`🔥 Ateş Taşı elinde yanıyor: -${burn} puan`);
    }
    s.turnScore = 0;
    s.fatalityHit = false;
    // Grup F — tur bazlı boss sayaçları
    s.turnComboCount = 0;
    s.turnAllCift = true;
    s.bossOracle = null;
    // Grup B/11 — Tüccar HER TUR yeni teklif sunar
    this._tuccarTurnOffer(events);
    // Boss koşulları (GDD 10) — joker değildir, Kıyamet'ten etkilenmez
    if (this.bossOn()) {
      if (s.boss.key === 'kirby') {
        // okey taşları değer aşınmasından muaf (fiziksel okey işareti korunur)
        const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey
          && !this.isOkeyTile(t) && !t.special   /* Grup D: joker dönüşümü özel taşa dokunmaz */
          && t.number > 1);   /* denetim BE-09 (karar 14) — 1'ler aday değil: hak boşa gitmez, 3 taş kemirilir */
        /* Grup A: HANGİ taşın kemirildiği yazılır. Eskiden yalnız sayı
           vardı; değeri düşen taş oyuncuya "kayboldu" gibi görünüyordu. */
        const bitten = [];
        for (let k = 0; k < 3 && cand.length; k++) {
          const t = cand.splice(Math.floor(this.rng() * cand.length), 1)[0];
          // Grup B: boss varyantı da değeri değiştirir → retuned İŞARETİ ŞART
          if (t.number > 1) {
            bitten.push(`${COLOR_TR[t.color]} ${t.number}→${t.number - 1}`);
            t.number--; retune(t, 'kirbyBoss');
          }
        }
        if (bitten.length)
          events.push(`👹 Sir.by kemirdi: ${bitten.join(', ')}`);
      }
      /* CELLAT (Playtest 18 · GRUP C — kullanıcı kararı 2026-08-28).
         ESKİ HÂLİ: "her tur EN DÜŞÜK 2 taş silinir" — DETERMİNİSTİKti ve
         Sir.by'ın ("her tur 3 taşın değeri -1", yani yine en ucuz taşları
         aşındıran) mantığıyla neredeyse aynı hissettiriyordu: iki boss da
         elinin dip ucunu kemiriyor, oyuncu ikisine de aynı şekilde (çöp
         taşları önce harca) tepki veriyordu.
         YENİ HÂLİ: idam edilecek 2 taş TAMAMEN RASTGELE seçilir. Fark
         mekanik değil PSİKOLOJİK: Sir.by öngörülebilir bir aşınmadır
         (hangi taşların gideceğini bilir, planına katarsın), Cellat ise
         kurduğun açılımı da götürebilen bir RİSKtir — bu yüzden "elini
         uzun tutup büyük vur" yerine "eldekini bir an önce bas" oynatır.
         Okey ve deste jokeri taşları darağacından muaftır (ikisinin de
         kaybı -100'lük ayrı bir karar; boss'un rastgelesine bırakılamaz). */
      if (s.boss.key === 'cellat') {
        const pool = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !this.isOkeyTile(t));
        const doomed = [];
        for (let k = 0; k < 2 && pool.length; k++)
          doomed.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
        if (doomed.length) {
          for (const t of doomed) this._takeTile(t, 'boss-cellat');
          events.push(`👹 Cellat ${doomed.map(t => COLOR_TR[t.color] + ' ' + t.number).join(', ')} `
            + 'taşlarını idam etti (rastgele seçim)');
        }
      }
      if (s.boss.key === 'kelebek') {
        const types = ['per', 'sirali', 'cift'];
        s.bossBan = types[Math.floor(this.rng() * 3)];
        events.push(`👹 Kelebek yasağı: bu tur ${{ per: 'Per', sirali: 'Sıralı', cift: 'Çift' }[s.bossBan]} açarsan puan %30 kesilir`);
      }
      this._bossTurnStart(events); // Grup F: yeni 12 boss'un tur başı etkileri
    }
    /* kullanıcı 2026-10-29 ("Lady Luck var ama elim 21'e tamamlanmıyor") — tamamlama çekişte yapılıyordu, Cellat gibi
       tur başı boss etkileri ondan SONRA taş götürünce el 19'da kalıyordu. Boss etkilerinden sonra el yeniden 21'e tamamlanır. */
    if (this._ladyActive()) {
      const need = Math.min(LADY_REFILL_TO, MAX_HAND) - this.realHandCount();
      if (need > 0 && s.deck.length) {
        const extra = s.deck.splice(0, Math.min(need, s.deck.length));
        s.hand.push(...extra);
        events.push(`💋 Lady Luck: el ${LADY_REFILL_TO}'e tamamlandı (+${extra.length})`);
      }
    }
    /* P71 — Sahnenin Yıldızı: her tur puan veren bir joker ×2. Boss tur başından
       SONRA seçilir ki _ladyActive() bu turun Avukat susturmasını görsün. */
    if (this._ladyActive()) {
      const c = this._ladyStarCandidates();
      if (c.length) {
        const j = c[Math.floor(this.rng() * c.length)];
        s.ladyStarId = j.id;
        events.push(`⭐ Sahnenin Yıldızı: ${j.name} bu tur ×${LADY_STAR_MULT} veriyor`);
      }
    }
    // Fatality sınırı — joker VEYA boss koşulu olarak (GDD 10).
    // Playtest 2: eski formül (el toplamının %60'ı) çok kolay aşılıyordu;
    // sınır artık hem el toplamına hem hedefin %35'ine bağlı — aşmak
    // gerçek bir "büyük tur" gerektirir.
    s.fatalityLimit = null;
    const bossFatality = this.bossOn() && s.boss.key === 'fatality';
    if (this.hasActive('fatality') || bossFatality) {
      const sum = s.hand.filter(t => !t.jokerTile).reduce((a, t) => a + t.number, 0);
      let lim = Math.max(Math.round(s.target * 0.35), Math.round(sum * 1.2));
      // Boss Koşulu (GDD 13.4): sınır her tur %20 daha yukarı taşınır
      if (bossFatality) lim = Math.round(lim * (1 + 0.20 * (s.turn - 1)));
      s.fatalityLimit = lim;
    }
    s.ritimDone = false;
    s.ritimBonus = 0;
    s.gossipSwapUsed = false;   // Grup F — masa takası her tur yenilenir
    this._refreshGossipTable(events); // Playtest 9 · Grup G — TEKLİFLER de yenilenir
    if (s.jokersDisabled) return;
    /* Grup Q: eski "sabitlenen taşlardan tur başı pasif puan" bloku KALDIRILDI.
       Bungie Gum artık pasif puan üretmez; taşları ele geri döndürür
       (bkz. confirmMelds). Kopma riski de oraya taşındı. */
    // Sir.by — her tur 2 taş yer
    const kirbyJ = s.deckJokers.find(j => j.key === 'kirby' && j.activeRound
      && s.hand.some(t => t.jokerTile === 'kirby'));
    if (kirbyJ) {
      /* GDD: tur başına TAM 2 taş, yenen taş başına +0.3x (KIRBY_BITE/KIRBY_MULT)

         PLAYTEST 18 · GRUP B — "FAZLADAN TAŞ" BUG'ININ 1 NUMARALI KÖK NEDENİ.
         `t.number--` taşın DEĞERİNİ değiştiriyor ama taşı `retuned` olarak
         İŞARETLEMİYORDU. Motorun mimari kuralı (bkz. IS_BASE_TILE): değeri
         sonradan değişen taş artık dağıtıldığı kimliği temsil etmez ve "her
         yüzden en fazla 2 kopya" sınırının dışındadır. İşaretsiz kaldığı
         için Sir.by'nin ürettiği her Mavi 4 → Mavi 3 dönüşümü desteye
         SAHTE bir 3. kopya yazıyordu; bütünlük nöbetçisi de bunu gerçek
         bozulma sanıp her turda alarm veriyordu (jokersiz tarama: 60 run,
         ihlallerin %100'ü Sir.by). Artık retune()'dan geçiyor.
         İki küçük düzeltme daha: (a) okey taşları boss varyantında muaftı
         ama jokerde değildi — okeyin değeri kemirilince okeyliği kayboluyordu;
         (b) aday listesi her ısırıkta yeniden kuruluyordu, aynı taş iki kez
         yenebiliyordu — artık ısırılan taş listeden düşer. */
      /* GRUP A (kullanıcı raporu 2026-09-06) — SIR.BY ARTIK HANGİ TAŞA
         DOKUNDUĞUNU SÖYLÜYOR. Eskiden yalnız "2 taş yedi" yazıyordu; oysa
         bu joker iki farklı şey yapar: değeri 1 düşürür (Kırmızı 6 → 5)
         ve değeri 1'e inen taşı TAMAMEN SİLER. İkisi de isimsiz olduğu
         için oyuncu "elimdeki iki Kırmızı 6'dan biri sebepsiz kayboldu"
         diye okuyordu — taş aslında ya 5 olmuştu ya da yenmişti. */
      let eaten = 0;
      const bites = [];
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey
        && !this.isOkeyTile(t) && !t.special);   /* Grup D: joker dönüşümü özel taşa dokunmaz */
      for (let k = 0; k < KIRBY_BITE && cand.length; k++) {
        const t = cand.splice(Math.floor(this.rng() * cand.length), 1)[0];
        if (t.number <= 1) {
          bites.push(`${COLOR_TR[t.color]} ${t.number} YUTULDU`);
          this._takeTile(t, 'sirby');
        } else {
          bites.push(`${COLOR_TR[t.color]} ${t.number}→${t.number - 1}`);
          t.number--; retune(t, 'kirby');
        }
        eaten++;
      }
      if (eaten) {
        kirbyJ.kirbyMult = round2((kirbyJ.kirbyMult || 0) + KIRBY_MULT * eaten);
        events.push(`Sir.by yedi: ${bites.join(', ')} `
          + `(+${round2(KIRBY_MULT * eaten).toFixed(1)}x) → birikim ${kirbyJ.kirbyMult.toFixed(1)}x`);
      }
    }
    /* GLITCH jokeri (Grup N) — boss'un aynası: 2 taşı görünür şekilde
       glitch'ler, ama BURADA glitch İYİDİR: ikisinden birinde gizli +6
       puan vardır. Hangisi olduğu açılımda ortaya çıkar. Eski hâli tek
       taşa görünmez +3/+6 işliyordu; oyuncu ne olduğunu hiç göremiyordu. */
    /* denetim BE-02 — önceki turun işaretleri temizlenirken GİZLİ BONUS da geri alınır.
       Eskiden yalnız glitch/glitchGift siliniyor, +100 taşta kalıyordu: işaretsiz taşlarda
       görünmez +100'ler birikiyordu. Temizlik joker elden çıksa da her tur başında çalışır. */
    for (const t of s.hand) if (t.glitchGift) {
      if (t.glitchLucky) { t.bonus = Math.max(0, (t.bonus || 0) - GLITCH_JOKER_BONUS); delete t.glitchLucky; }
      delete t.glitchGift; delete t.glitch;
    }
    const dervJ = s.deckJokers.find(j => j.key === 'dervish' && j.activeRound
      && s.hand.some(t => t.jokerTile === 'dervish'));
    if (dervJ) {
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !t.glitchCurse);
      const marked = [];
      for (let i = 0; i < GLITCH_JOKER_TILES && cand.length; i++)
        marked.push(cand.splice(Math.floor(this.rng() * cand.length), 1)[0]);
      for (const t of marked) { t.glitch = true; t.glitchGift = true; }
      if (marked.length) {
        const lucky = marked[Math.floor(this.rng() * marked.length)];
        lucky.bonus = (lucky.bonus || 0) + GLITCH_JOKER_BONUS;
        lucky.glitchLucky = true;   // denetim BE-02 — tur sonunda geri alınacak bonus
        events.push(`🌀 GLITCH: ${marked.length} taşın glitch'lendi — birinde gizli +${GLITCH_JOKER_BONUS} puan var`);
      }
    }
    /* Dr. Frankenstein — 1. AMELİYAT: DİRİLİŞ.
       O raund ATILAN taşların en yükseği, +3 değerle elde dirilir (tur
       başına 1 taş). Mezarlık `s.graveTiles` içinde tutulur; dirilen taş
       mezarlıktan düşer ki aynı ceset iki kez kalkmasın. Açılımda +40 puan.
       Sıra önemli: önce diriliş (el +1), hemen altında ameliyat (el -1) —
       ikisi birlikte eli aynı boyutta bırakır, kartın döngüsü budur. */
    if (this.hasActive('frankenstein') && (s.graveTiles || []).length
        && this.realHandCount() < MAX_HAND) {
      let bi = 0;
      for (let i = 1; i < s.graveTiles.length; i++)
        if (s.graveTiles[i].number > s.graveTiles[bi].number) bi = i;
      const g = s.graveTiles.splice(bi, 1)[0];
      const val = Math.min(13, g.number + FRANK_REVIVE_ADD);
      s.hand.push({ id: nextTileId(s), color: g.color, number: val,
        revived: true, origin: 'frank' });
      events.push(`⚡ Diriliş: ${COLOR_TR[g.color]} ${g.number} → ${COLOR_TR[g.color]} ${val} `
        + `olarak elinde dirildi (açılımda +${FRANK_REVIVE_FLAT} puan)`);
    }
    /* Dr. Frankenstein — 2. AMELİYAT: EKLEME.
       Elin EN DÜŞÜK 2 taşı birleştirilir: ikisi yok olur, değerleri toplamı
       (en çok 13) olan tek bir DİKİLMİŞ taş doğar. Rengi iki taştan biri.
       El bir taş küçülür; üstteki diriliş bunu geri doldurur. Açılımda +0.8x.
       Okey, sahte okey, deste jokeri ve zaten dikilmiş taşlar ameliyata
       girmez (okeyin değeri açılımda belirlenir, birleştirmek anlamsız).
       DİRİLEN TAŞ DA GİRMEZ: birleşimden önce ikisi ayrı jokerdi, şimdi
       aynı kartın iki koludur — üstteki diriliş bir cesedi +40 puanlık
       taşa çevirdiği anda alttaki ameliyat onu yutarsa kart kendi kendini
       yiyor demektir. İkisi birbirinin ürününe dokunmaz. */
    if (this.hasActive('frankenstein')) {
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey
        && !t.stitched && !t.revived && !this.isOkeyTile(t) && !t.special   /* Grup D: joker dönüşümü özel taşa dokunmaz */
        && !t.sewn && !t.bossSewn);   // denetim3 #15 (kullanıcı: "Terzinin İğnesi ile aynı taşa etki etmesin") — dikili taş ameliyata girmez
      if (cand.length >= 2) {
        cand.sort((a, b) => a.number - b.number);
        const [a, b] = [cand[0], cand[1]];
        const val = Math.min(13, a.number + b.number);
        if (val > a.number && val > b.number) {   // gerçekten kazanç varsa
          this._takeTile(a, 'frankenstein'); this._takeTile(b, 'frankenstein');
          const color = this.rng() < 0.5 ? a.color : b.color;
          s.hand.push({ id: nextTileId(s), color, number: val,
            stitched: true, origin: 'frank' });
          events.push(`🧬 Ekleme Ameliyatı: ${COLOR_TR[a.color]} ${a.number} + `
            + `${COLOR_TR[b.color]} ${b.number} → ${COLOR_TR[color]} ${val} dikildi `
            + `(açılımda +${FRANK_STITCH_MULT.toFixed(1)}x)`);
        }
      }
    }
    /* Terazi — feda hakkı her tur yenilenir.
       GRUP A (P20): biriken çarpan RAUND boyu durur (teraziRoundMult),
       tur başında SIFIRLANMAZ.
       P29 · Grup J: gecikmeli işlek borcu (teraziIslekNext/Turn) KALKTI;
       bedel artık aynı turda ve tersinden işliyor — işlek tutarsa o turun
       feda bonusu geri alınır (bkz. `s.teraziTurnGain`). */
    s.teraziUsed = false;
    s.teraziTurnGain = null;  // P29 · Grup J — bu turda kazanılan feda bonusu
    /* Pandora · SALGIN (Grup F) — her tur 2 taş dertlenir; elde bekleyen her
       dertli taş tur başına puan yakar. "Kullan yoksa acıtır" baskısı. */
    const salJ = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'truva'
      && j.pandora === 'salgin');
    if (salJ) {
      const held = s.hand.filter(t => t.plague).length;
      if (held) {
        const burn = PANDORA_SALGIN_BURN * held;
        s.score = Math.max(0, s.score - burn);
        events.push(`🦠 Pandora (Salgın): elde tuttuğun ${held} hasta taş ${burn} puan yaktı`);
      }
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !t.plague
        && !this.isOkeyTile(t));
      let n = 0;
      for (let k = 0; k < PANDORA_SALGIN_TILES && cand.length; k++) {
        cand.splice(Math.floor(this.rng() * cand.length), 1)[0].plague = true;
        n++;
      }
      if (n) events.push(`🦠 Pandora (Salgın): ${n} taşın hastalandı. `
        + `Açarsan +${PANDORA_SALGIN_MULT.toFixed(1)}x; elde tutarsan her tur -${PANDORA_SALGIN_BURN} puan.`);
    }
    // Medusa — 1 taş taşlaşır (GDD 11)
    if (this.hasActive('medusa')) {
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !t.stoned
        && !t.special);   /* Grup D: joker dönüşümü özel taşa dokunmaz */
      if (cand.length) {
        const t = cand[Math.floor(this.rng() * cand.length)];
        t.stoned = true;
        events.push(`Medusa: ${COLOR_TR[t.color]} ${t.number} taşa döndü (işlek cezası yemez, açılımda +${MEDUSA_MULT.toFixed(1)}x ve +${MEDUSA_FLAT} puan)`);
      }
    }
    /* ZOMBIE — BULAŞMA (P142, kullanıcı 2026-11-28): her tur Zombie'nin kendi taşı VE elde duran her
       enfekte taş, ıstakada hemen sağındaki ve solundaki taşa bulaşır. Kaynaklar turun başındaki hâlleriyle
       alınır; bu tur yeni enfekte olan taş ancak sonraki tur bulaştırır. Yanında taş olmayan (izole) kaynak
       kimseye bulaştıramaz. Enfekte taşı açılımda kullanırsan +ZOMBIE_MULT ve +ZOMBIE_FLAT verir. */
    if (s.deckJokers.some(j => j.key === 'zombie' && j.activeRound)
        && s.hand.some(t => t.jokerTile === 'zombie')) {
      for (const victim of this._zombieVictims()) {
        victim.infected = true;
        events.push(`🧟 Zombie ${COLOR_TR[victim.color]} ${victim.number} taşına bulaştı `
          + `(açılımda +${ZOMBIE_MULT.toFixed(1)}x ve +${ZOMBIE_FLAT} puan)`);
      }
    }
    // Uzaylı — 3 taşın kopyası eline eklenir (GDD 10)
    if (s.deckJokers.some(j => j.key === 'uzayli' && j.activeRound)
        && s.hand.some(t => t.jokerTile === 'uzayli')) {
      /* P36 · Grup B — okey KOPYALANMAZ: kopya `isOkeyReal` taşımadığı için
         ıstakada okeyin yüzüyle ("13") düz taş olarak duruyor ve açılımda
         reddediliyordu. Hayalet ve Frankenstein de okeyi kopyalamaz. */
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !t.alien && !this.isOkeyTile(t));
      let n = 0;
      // Grup A: kopyalar el üst sınırını (21) aşamaz
      for (let k = 0; k < 3 && cand.length && this.realHandCount() < MAX_HAND; k++) {
        const t = cand.splice(Math.floor(this.rng() * cand.length), 1)[0];
        s.hand.push({ id: nextTileId(s), color: t.color, number: t.number,
          alien: true, origin: 'uzayli' });
        n++;
      }
      if (n) events.push(`👽 Uzaylılar ${n} taşını kopyaladı`);
    }
    /* Ahtapot — her tur bir kol kurban (GDD 10).
       PLAYTEST 9 · GRUP K (bug, off-by-one): kol fedası, jokerin ELİNE
       GELDİĞİ turda da çalışıyordu. Deste jokerleri _startRound içinde ele
       konur ve _onTurnStart hemen ardından koşar, yani oyuncu Ahtapot'u ilk
       gördüğü an 8 değil 7 kol görüyordu (ve ilk açılımı 8×20 yerine
       7×20 puan alıyordu). Artık aktifleştiği tur feda YOK — 8 kolla
       başlar, kaybetme bir sonraki turda işler. */
    s.ahtapotBurst = 0;
    const ahtJ = s.deckJokers.find(j => j.key === 'ahtapot' && j.activeRound
      && s.hand.some(t => t.jokerTile === 'ahtapot'));
    if (ahtJ && ahtJ.justActivated) {
      ahtJ.justActivated = false;
      events.push(`🐙 Ahtapot ${ahtJ.arms || 0} kolla aktifleşti — kol fedası gelecek turda başlar`);
    } else if (ahtJ && (ahtJ.arms || 0) > 0) {
      ahtJ.arms--;
      s.ahtapotBurst = AHTAPOT_BURST_MULT;
      events.push(`🐙 Ahtapot bir kolunu kurban etti: bu tur +${AHTAPOT_BURST_MULT.toFixed(1)}x; `
        + `kalan ${ahtJ.arms} kol`);
    }
    /* TERZİ'NİN İĞNESİ — 2 taş dikilir (GDD 10).
       PLAYTEST 18 · GRUP A — jokerin "hiç çalışmıyor" görünmesinin üç ayrı
       nedeni vardı, üçü de burada / ui.js'te düzeltildi:
       (1) DİKİLİ TAŞIN HİÇBİR GÖRSEL İŞARETİ YOKTU. Motor taşı dikiyor,
           discard'ı da engelliyordu; ama oyuncu ıstakada hangi taşın dikili
           olduğunu göremediği için efekt yokmuş gibi duruyordu (Zombie
           jokerinin Playtest 10'daki hikâyesinin aynısı). Artık `sewn`
           taşlar ui.js'te 🪡 rozeti + mor kesikli konturla çizilir.
       (2) TUR BAŞI BİLDİRİMİ YANLIŞ ÇARPAN YAZIYORDU (+0.4x), puanlama ise
           +0.6x veriyordu → IGNE_MULT ile tek kaynağa bağlandı.
       (3) JOKER ELDEN ÇIKINCA DİKİŞLER ÇÖZÜLMÜYORDU: `sewn` bayrağı hiçbir
           yerde silinmiyordu, yani iğne atıldıktan/süresi dolduktan sonra da
           taşlar sonsuza dek atılamaz kalıyordu. Ayrıca dikiş tur tur
           biriktiği için elin TAMAMI dikilebiliyordu — o noktada atılacak
           taş kalmadığından tur hiç kapanamıyordu (softlock).
       Dikişler tur boyunca birikmeye devam eder (jokerin baskısı budur),
       ama elde her zaman en az IGNE_FREE_MIN serbest taş bırakılır. */
    const igneActive = !s.jokersDisabled
      && s.deckJokers.some(j => j.key === 'terziIgne' && j.activeRound)
      && s.hand.some(t => t.jokerTile === 'terziIgne');
    if (!igneActive) {
      // iğne elde değil (atıldı / süresi doldu / Kıyamet) → dikişler çözülür
      let freed = 0;
      for (const t of s.hand) if (t.sewn) { delete t.sewn; freed++; }
      if (freed) events.push(`🪡 İğne elinden çıktı — ${freed} taşın dikişi çözüldü`);
    } else {
      /* denetim3 #15 — Frankenstein'ın dirilttiği / birleştirdiği taş dikilmez (iki dönüşüm aynı taşta çakışmasın) */
      const free = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !t.sewn && !t.revived && !t.stitched);
      // softlock koruması: en az IGNE_FREE_MIN taş dikilmeden kalmalı
      const room = Math.max(0, free.length - IGNE_FREE_MIN);
      const sewn = [];
      for (let k = 0; k < Math.min(IGNE_SEW, room); k++) {
        const t = free.splice(Math.floor(this.rng() * free.length), 1)[0];
        t.sewn = true;
        sewn.push(t);
      }
      if (sewn.length)
        events.push(`🪡 İğne ${sewn.map(t => COLOR_TR[t.color] + ' ' + t.number).join(', ')} `
          + `taşlarını dikti — atılamaz, açılımda +${IGNE_MULT.toFixed(1)}x`);
      else
        events.push('🪡 İğne bu tur dikiş atmadı — elinde yeterli serbest taş yok');
    }
    // Freedom Fighters — işaretli taş ele geldiyse (GDD 10)
    const ffJ = s.deckJokers.find(j => j.key === 'freedom' && j.marked);
    if (ffJ) {
      for (const t of s.hand) {
        if (t.ffPaid) continue;
        if (this.freedomMark(t)) {   // P51: okey/sahte okey/joker taşı hariç — UI ile tek kaynak
          t.ffPaid = true;
          s.score += t.number * 10;
          events.push(`⚔ Freedom Fighters: işaretli ${COLOR_TR[t.color]} ${t.number} → +${t.number * 10} puan`);
        }
      }
    }
  },

  /* Kara Kedi BOSS koşulu (GDD 10/13) — Playtest 6 KÖK NEDEN: dönüşüm
     yalnızca `drawn.find(...)` ile TEK taşa uygulanıyordu ve sadece
     drawTiles içinde çağrılıyordu; aynı çekilişte gelen ikinci/üçüncü 13
     ile raund başında dağıtılan başlangıç eli dokunulmadan geçiyordu →
     "elimize düz 13 geliyor". Artık desteden gelen HER en-büyük-değerli
     taş 1'e döner ve başlangıç eli de bu süzgeçten geçer. */
  _karaKediBite(tiles, events) {
    const s = this.state;
    const eligible = (t) => !t.jokerTile && !t.fakeOkey && !this.isOkeyTile(t);
    // Eşik, raundun BAŞINDAKİ en büyük değer (13) üzerinden sabitlenir;
    // dönüşenler havuzu düşürüp eşiği kaydırmasın diye state'te tutulur.
    if (s.karaKediMax == null) {
      const pool = [...s.deck, ...s.hand, ...tiles].filter(eligible);
      s.karaKediMax = pool.length ? Math.max(...pool.map(t => t.number)) : 13;
    }
    for (const t of tiles) {
      if (!eligible(t) || t.number !== s.karaKediMax) continue;
      events.push(`👹 Kara Kedi: ${COLOR_TR[t.color]} ${t.number} → 1'e dönüştü`);
      t.number = 1;
      retune(t, 'karaKediBoss');
    }
  },

  /* PLAYTEST 17 · GRUP F/22 — YAZI-TURA SEKANSI.
     Kumarbaz her turun başında sessizce zar atıyordu: sonuç yalnız açılım
     anında, çarpan satırında bir yan not olarak görünüyordu. Oyuncu turun
     ×2 mi ×0.5 mi olduğunu PLAN YAPARKEN bilmiyordu, dolayısıyla jokerin
     asıl duygusu (kumar) hiç yaşanmıyordu.
     Motor tarafı: atış sonucu `kumarbazFlip` ile bir kez UI'a teslim
     edilir (bkz. takeKumarbazFlip); UI parayı havaya atar ve sonucu
     gösterir.

     PLAYTEST 26 · MADDE B (kullanıcı kararı 2026-09-09) — ÜÇÜNCÜ YÜZ:
     PARA DİK DURUYOR. Yazı ve tura, oyuncunun 3 raundluk Kumarbaz ömrü
     boyunca ~10 kez gördüğü iki sonuçtur; ikisi de tanıdıktır. Ruletin
     "0"ı gibi çok nadir ama efsanevi bir üçüncü sonuç eklendi: para
     yere dik düşer ve o turun çarpanı ×35 olur.

     OLASILIK = 1/37 (≈ %2.70) — ruletin tek sıfırının payı. Kullanıcının
     verdiği %2-3 bandının içinde ve temasıyla birebir aynı sayı, yani
     "neden bu değer" sorusunun cevabı keyfî değil.
     Kalan 36/37 İKİYE EŞİT bölünür → %48.65 yazı · %48.65 tura. Yani
     normal iki sonucun BİRBİRİNE oranı bozulmadı (hâlâ tam 50/50),
     yalnız ikisinden de eşit miktarda dilim alındı — kullanıcının
     "normal iki sonucun oranını neredeyse eşit tut" şartı budur.

     DENGE NOTU: çarpanın beklenen değeri 1.25'ten 2.20'ye çıkar. Bu
     bilinçlidir — Kumarbaz artık "yarı yarıya bir bahis" değil, ödülü
     kuyrukta duran bir bahistir; kartın ömrü boyunca dik durmayı görme
     ihtimali ≈ %24 (10 atış). Görülmediği runlarda kart eskisiyle
     BİREBİR aynı davranır, yani taban güç seviyesi kaymaz. */
  KUMARBAZ_EDGE_P: 1 / 37,     // ruletin "0"ı — dik durma ihtimali
  KUMARBAZ_EDGE_MULT: 35,      // ruletin düz bahis ödemesi
  _rollKumarbaz() {
    const s = this.state;
    const prev = s.kumarbazRoll;
    if (!this.hasActive('kumarbaz')) {
      s.kumarbazRoll = null;
      if (prev) s.kumarbazFlip = null;
      return;
    }
    const r = this.rng();
    const edge = r < this.KUMARBAZ_EDGE_P;
    s.kumarbazRoll = edge ? this.KUMARBAZ_EDGE_MULT
      : (r < this.KUMARBAZ_EDGE_P + (1 - this.KUMARBAZ_EDGE_P) / 2 ? 2 : 0.5);
    s.kumarbazFlip = { roll: s.kumarbazRoll, turn: s.turn, edge };
  },

  /* denetim3 #29 · 🎲 Hileli Zar — tur başı zarı (1-13). Kart yokken zar da yok. */
  _rollHileliZar() {
    const s = this.state;
    s.zarFace = this.hasActive('hileliZar') ? 1 + Math.floor(this.rng() * 13) : null;
  },
  hileliZarBonus() {
    const j = this.slotRecs().find(x => x.key === 'hileliZar');
    return round2(HILELI_ZAR_BASE + HILELI_ZAR_GROW * ((j && j.cheats) || 0));
  },
  canZarCheat() {
    const s = this.state;
    return !!s && s.status === 'playing' && s.phase === 'meld' && !s.zarCheatUsed && this.hasActive('hileliZar');
  },
  zarCheat(n) {
    const s = this.state;
    n = Math.floor(Number(n));
    if (!this.canZarCheat() || !(n >= 1 && n <= 13)) return { ok: false };
    const j = this.slotRecs().find(x => x.key === 'hileliZar');
    s.zarFace = n; s.zarCheatUsed = true;
    if (j) j.cheats = (j.cheats || 0) + 1;
    return { ok: true, face: n, bonus: this.hileliZarBonus(), note: `🎲 Hileli Zar: zar ${n} oldu (taş başına +${this.hileliZarBonus().toFixed(2)}x)` };
  },

  /* UI: bekleyen yazı-tura sonucunu BİR KEZ al (alınınca temizlenir). */
  takeKumarbazFlip() {
    const f = this.state.kumarbazFlip;
    this.state.kumarbazFlip = null;
    return f || null;
  },

  /* ---------- Açılım hesaplama ---------- */

  /* ============================================================
     TAŞIN AÇILIMDAKİ ETKİN DEĞERİ — TEK KAYNAK
     Okey, grupta YERİNE GEÇTİĞİ taşın değerini taşır; fiziksel
     sayısını DEĞİL. Bu çözüm `resolveCombo`nun ürettiği `values` Map'inde
     durur ve ham puan (comboSum) uzun zamandır oradan okuyordu.
     PLAYTEST 10 · GRUP D (bug): joker efektleri ise `t.number`'ı doğrudan
     okuyordu → Büyük Taş Gücü, iki 10'un yanına 10 YERİNE konan bir okeyi
     "5" sayıp bonusu kesiyordu. Değeri soran her yer artık BU fonksiyondan
     okur; kimse `t.number`'a doğrudan bakmaz.
     ============================================================ */
  /* Rastgele joker havuzu — TEK KAYNAK.
     `trainerOnly` işaretli tanımlar (şu an hiçbiri — mekanizma tasarımı
     kesinleşmemiş kartları denemek için duruyor; Frankenstein varyasyonları
     böyle test edilip 2026-09-03'te tek karta indirildi)
     normal oyunda hiçbir rastgele havuzda ÇIKMAZ: store, store rafı ekleme,
     gizli paket ve Anka Kuşu dönüşümü hepsi buradan okur. Trainer modunda
     oyuncu kurulumdan elle seçebilir — orası bu filtreye tabi değildir. */
  /* opts.cursedAll — Rare+ lanetli eşyalar store'da/pakette çıkmaz (rapor: yalnız Lanetli yol + Adak Sunağı) */
  jokerPool(filterFn, opts) {
    /* P61 — Kumarhane jokerleri (casino) yalnız Kumarhane Run'da çıkar */
    const casinoOk = !!(this.state && this.kumarhaneOn());
    const cursedOk = !!(this.state && this.lanetliOn());   // Lanetli Boyut eşyaları yalnız kendi modunda
    return Object.values(JOKER_DEFS)
      .filter(d => !d.trainerOnly && d.rarity !== 'final' && d.rarity !== 'vip' && !d.vipsCard && (casinoOk || !d.casino) && (cursedOk || !d.cursed)
        && (!d.cursed || d.rarity === 'common' || (opts && opts.cursedAll)) && (!filterFn || filterFn(d)));
  },

  tileValue(tile, combo) {
    if (!tile) return 0;
    const v = combo?.values?.get?.(tile.id);
    return v == null ? tile.number : v;
  },

  /* Zombie bulaşması — bu tur enfekte olacak taşlar. Kaynaklar: Zombie'nin kendi taşı + elde duran her
     enfekte taş. Her kaynak ıstakada hemen sağındaki ve solundaki hücreye (aynı satır, ±1) bulaşır; boşluk
     ya da satır sınırı atlanmaz. Komşuluk `slot` üzerinden okunur (oyuncunun gördüğü dizilim); slot yoksa
     el sırası kullanılır. Sıra: kaynaklar soldan sağa, her kaynakta önce sağ sonra sol komşu. */
  _zombieVictims() {
    const s = this.state;
    const pos = new Map();
    s.hand.forEach((t, i) => pos.set(t, Number.isInteger(t.slot) ? t.slot : 1000 + i));
    const order = [...s.hand].sort((a, b) => pos.get(a) - pos.get(b));
    const ok = (t) => t && !t.jokerTile && !t.infected && !this.isOkeyTile(t);   // sahte okey de enfekte olur (kullanıcı 2026-11-28)
    const cell = (q) => order.find(t => pos.get(t) === q);
    const out = [];
    for (const src of order.filter(t => t.infected || t.jokerTile === 'zombie')) {
      const p = pos.get(src);
      const sameRow = (q) => p < 1000 ? Math.floor(q / RACK_COLS) === Math.floor(p / RACK_COLS) : true;
      for (const q of [p + 1, p - 1]) {
        if (q < 0 || !sameRow(q)) continue;
        const t = cell(q);
        if (ok(t) && !out.includes(t)) out.push(t);
      }
    }
    return out;
  },

  _buildCtx() {
    const s = this.state;
    const combos = s.staged;
    const tiles = combos.flatMap(c => c.tiles);
    /* id → etkin değer. Joker efektleri sayıya `ctx.vals` / `ctx.valOf`
       üzerinden bakar (bkz. tileValue notu). */
    const valMap = new Map();
    for (const c of combos)
      for (const t of c.tiles) valMap.set(t.id, this.tileValue(t, c));
    const valOf = (t) => (t && valMap.has(t.id) ? valMap.get(t.id) : (t ? t.number : 0));
    // Açılım + işleme taşlarının tamamı (bkz. usedOkeyTile)
    const allTiles = tiles.concat(s.islemeler.flatMap(e => e.tiles));
    /* denetim JA-06 (kullanıcı kararı 2026-10-21) — okey, değerde olduğu gibi
       RENKTE de yerine geçtiği taşı taşır: Sıralı/Çift'te grubun rengi, Per'de
       grupta henüz olmayan renk (okey kendi rengi boştaysa kendi rengi).
       Renk sayan jokerler (Ressam Paleti, Boya Fırçası) `ctx.colorOf` okur. */
    const colMap = new Map();
    for (const c of combos) {
      const plain = c.tiles.filter(t => !t.jokerTile && !this.isOkeyTile(t));
      const anchor = plain.find(t => !isColorWild(t)) || plain[0];
      const used = new Set(plain.map(t => t.color));
      for (const t of c.tiles) {
        if (t.jokerTile || !this.isOkeyTile(t)) continue;
        let col = t.color;
        if ((c.type === 'sirali' || c.type === 'cift') && anchor) col = anchor.color;
        else if (c.type === 'per' && used.has(col)) col = COLORS.find(x => !used.has(x)) || col;
        used.add(col);
        colMap.set(t.id, col);
      }
    }
    const colorOf = (t) => (t && colMap.has(t.id) ? colMap.get(t.id) : (t ? t.color : null));
    return {
      combos, tiles, count: combos.length,
      vals: tiles.map(valOf),
      valOf,
      colorOf,   // denetim JA-06
      hasCift: combos.some(c => c.type === 'cift'),
      hasPer: combos.some(c => c.type === 'per'),
      hasSirali: combos.some(c => c.type === 'sirali'),
      ciftCount: combos.filter(c => c.type === 'cift').length,
      perCount: combos.filter(c => c.type === 'per').length,
      siraliCount: combos.filter(c => c.type === 'sirali').length,
      usedOkey: combos.some(c => c.usedOkey) || s.islemeler.some(e => e.usedOkey),
      /* İki Yüzlü (2026-09-10) — `usedOkey` yalnız WILD İKAMESİNİ görür;
         okey kendisi olarak oynandığında false kalır (GDD 2.9). Bu joker
         "iki taşı da masaya koydun mu" diye sorduğu için TAŞIN VARLIĞI
         ölçülür. İşleme ile eklenen taşlar da sayılır — `usedOkey` de
         işlemeleri kapsıyor, iki ölçü aynı kapsamda kalsın. */
      usedOkeyTile: allTiles.some(t => this.isOkeyTile(t)),
      usedFakeOkeyTile: allTiles.some(t => !!t.fakeOkey),
      handAfter: s.hand.length,
      handAtStart: s.hand.length + tiles.length + s.islemeler.reduce((a, e) => a + e.tiles.length, 0),
      consecMelds: s.consecMeldTurns,
      sisyphusRock: s.sisyphusRock || 0,   // P48/P100 — raundlar arası taşınan kaya (çarpan değeri)
      skipStreak: s.skipStreak,
      // Grup E (Playtest 7) — İşlemeci jokeri için: bu turda işleme yapıldı mı
      islemeTiles: s.islemeler.reduce((a, e) => a + e.tiles.length, 0),
    };
  },

  /* Freedom Fighters (GDD 10) — bu taş jokerin işaretlediklerinden biri mi?
     UI taşın üstünde işaret göstermek için kullanır (Playtest 6: işaretleme
     çalışıyordu ama ıstakada hiçbir şekilde görünmüyordu). */
  /* P51 · GRUP A — işaret renk+sayı HEDEFİDİR; okey taşı (ıstakadaki ve OKEY
     kutusundaki gösterge, ikisi de isOkeyReal) ve sahte okey kapsam DIŞIDIR.
     Eskiden okey yüzü işaretlenince okey de "işaretli" çiziliyor ve puan
     alıyordu. Tur başı ödemesi de BU fonksiyondan geçer — görsel = ödeme. */
  freedomMark(tile) {
    if (!tile || tile.jokerTile || tile.fakeOkey || this.isOkeyTile(tile)) return null;
    const j = this.state.deckJokers.find(x => x.key === 'freedom' && x.marked);
    if (!j) return null;
    const hit = j.marked.some(m => m.color === tile.color && m.number === tile.number);
    return hit ? { paid: !!tile.ffPaid, value: tile.number * 10 } : null;
  },

  /* GRUP B2 — süresi "run boyunca" olan jokerler (GDD 10 süre hücresi bir
     sayı değil "Run boyunca" diyorsa). Bu jokerler hiç yaşlanmaz ve UI'da
     raund sayacı yerine ∞ gösterilir. Tanımdan okunur ki eski kayıtlardaki
     jokerler de (usesLeft 97, 96...) aynı kurala tabi olsun. */
  /* denetim BE-16 — Ebedi Mühür'ün anlamlı hedefi: gerçekten yaşlanan joker */
  _sealable(j) {
    return !!j && !this.isRunLong(j) && j.beltStars !== 3 && Number.isFinite(j.usesLeft);
  },
  isRunLong(j) {
    /* denetim BE-16 — Ebedi Mühür KAYDA `runLong` yazar; eskiden yalnız tanıma bakılıyordu
       ve mühürlenen joker yaşlanmaya devam ediyordu (UI'da ∞ da görünmüyordu). */
    return !!(j && (j.runLong || (JOKER_DEFS[j.key] && JOKER_DEFS[j.key].runLong)));
  },


  /* Toplu Hipnoz: transtaki sayının gerçek taşları (okey/sahte okey/deste
     jokeri hariç) açılım değerinde çift sayılır */
  _hipnoBonus(t, v) {
    const s = this.state;
    if (this._calcBaseOnly) return 0;   // denetim karar 18 — saf grup değerinde Hipnotizör yok (sahnede ham adımı)
    /* denetim JA-01/JA-02 — trans yalnız Hipnotizör GERÇEKTEN aktifken (susturulmamış,
       kemer/yıldız/lanet hesabında atlanmamış) işler; eskiden state alanı tek başına yetiyordu. */
    return (!s.jokersDisabled && s.hipnoNumber && t.number === s.hipnoNumber
      && !t.jokerTile && !t.fakeOkey && !this.isOkeyTile(t) && this.hasActive('hipnotizor')) ? v : 0;
  },

  comboSum(combo) {
    // t.bonus: Dervish'in gizli puanı — açılımda ortaya çıkar (boss
    // varyantında NEGATİF olabilir, GDD 13.4 "glitch taş")
    return combo.tiles.reduce((a, t) => {
      // Zombie BOSS koşulu: enfekte taş kombinasyona girer ama ham değeri 0
      if (t.bossInfected) return a;
      const v = combo.values?.get(t.id) ?? t.number;
      return a + v + (t.bonus || 0) + this._hipnoBonus(t, v);
    }, 0);
  },

  /* Vampir'in bir açılımdan emdiği puan: her kombinasyonun EN YÜKSEK
     taşının etkin değeri (Hipnotizör/okey ikamesi gibi değer değiştiren
     etkiler `c.values` üzerinden okunur). Hem birikim hem son turun
     ödemesi buradan geçer ki iki yer ayrışmasın. */
  _vampirDrain(combos) {
    return (combos || []).reduce((a, c) =>
      a + Math.max(...c.tiles.map(t => c.values?.get(t.id) ?? t.number)), 0);
  },

  /* P71 — Lady Luck sarmalayıcısı. _calcOpeningRaw SAF bir hesaptır (durum
     yazmaz), bu yüzden jokerli ve jokersiz iki kez çağrılıp aradaki fark
     jokerin GERÇEK katkısı olarak ters (lanet) ya da ×2 (yıldız) uygulanır.
     30 ayrı joker bloğuna tek tek dokunmamak bilinçli. */
  /* P90 — unvan çarpanı (çırak 1.5 · kalfa 2 · usta 4). Unvan jokerde kalır:
     Orion jokeri gitse de, çırak bırakılsa da çarpan korunur (kullanıcı kararı). */
  _rankK(j) { return (j && BELT_K[j.beltStars]) || 1; },
  /* Bu açılımda katkısı büyütülecek jokerler: unvanlılar + Lady Luck yıldızı.
     Aynı joker hem yıldız hem unvanlıysa katsayılar ÇARPILIR. */
  _jokerBoosts() {
    const s = this.state;
    if (s.jokersDisabled) return [];
    const skip = this._recSkipIds();
    const star = s.ladyStarId != null && this._ladyActive() ? s.ladyStarId : null;
    const out = [];
    for (const j of s.jokers) {
      if (skip.has(j.id)) continue;
      /* denetim karar 10 — Füzyon kartında kemer unvanı yalnız unvanı TAŞIYAN kayda işler
         (sonradan eritilen jokere ×1.5/×2/×4 geçmez). Yıldız (Lady Luck) kartın tamamına kalır. */
      if ((j.fused || []).length) {
        if (j.id === star) out.push({ id: j.id, k: LADY_STAR_MULT, name: j.name, star: true, rank: 0 });
        for (const r of this._recsOf(j)) {
          if (r.inherited) continue;   // miras kaydı sahibinin unvanıyla birlikte düşer
          const rk = this._rankK(r);
          if (rk !== 1) out.push({ id: j.id, rec: r, k: rk, name: r.name, star: false, rank: r.beltStars || 0 });
        }
        continue;
      }
      let k = this._rankK(j);
      if (j.vipInvest) k *= VIP_INVEST[j.vipInvest - 1].k;   // VIP Grup — Baron'un Yatırım'ı
      if (j.id === star) k *= LADY_STAR_MULT;
      if (s.puppet && s.puppet.round === s.roundSerial && s.puppet.id === j.id && this.hasActive('kuklaUstasi')) k *= CURSED2.kuklaK;   // Kukla Ustası
      if (s.mirror && s.mirror.round === s.roundSerial && s.mirror.id === j.id) k *= CURSED2.aynaK;   // Ruh Aynası
      if (k !== 1) out.push({ id: j.id, k, name: j.name, star: j.id === star, rank: j.beltStars || 0 });
    }
    return out;
  },
  _boostMix(out, full, wo, b) {
    const d = full.final - wo.final;
    const add = (b.k - 1) * d;
    const res = Object.assign({}, out);
    res.final = Math.max(0, Math.round(out.final + add));
    if (out.carpan != null && full.carpan != null && wo.carpan != null) {
      res.carpan = round2(out.carpan + (b.k - 1) * (full.carpan - wo.carpan));
      res.carpanText = `${res.carpan.toFixed(1)}x`;
    }
    const tag = b.star ? `⭐ ${b.name} sahnede ×${LADY_STAR_MULT}` : `${'★'.repeat(b.rank)} ${b.name} ×${b.k}`;
    res.triggered = [...(out.triggered || []), { id: b.star ? 'ladyLuck' : 'orion', name: b.star ? 'Lady Luck' : 'Orion',
      text: `${tag}: +${Math.round(add)} puan` }];
    return res;
  },
  /* VIP Grup — açılım puanı: önce oyunun kendi hesabı, sonra VIP boss / ödül değiştiricileri */
  _calcOpening() {
    const s = this.state;
    const vb = !!(this._vipKey() && s.vipRound);
    if (!vb) {
      if (!this._vipRewardScoreOn()) return this._calcOpeningCore();
      this._carpanBoostSet();
      try { return this._vipScore(this._calcOpeningCore(), null); } finally { _carpanBoost = 1; }
    }
    this._carpanBoostSet();
    const jd = s.jokersDisabled;
    const [full, wo] = this._calcMany([() => this._calcOpeningCore(),
      () => { s.jokersDisabled = true; try { return this._calcOpeningCore(); } finally { s.jokersDisabled = jd; } }]);
    _carpanBoost = 1;
    return this._vipScore(full, wo);
  },
  _calcOpeningCore() {
    const s = this.state;
    const charm = !s.jokersDisabled && s.bossCharmId != null && this._ladyCurseOn()
      && s.jokers.find(j => j.id === s.bossCharmId);
    const boosts = this._jokerBoosts();
    const skipRun = (id) => () => { this._calcSkipId = id; try { return this._calcOpeningRaw(); } finally { this._calcSkipId = null; } };
    const fns = [() => this._calcOpeningRaw()];
    if (charm) fns.push(() => { this._calcWithCharm = true; try { return this._calcOpeningRaw(); } finally { this._calcWithCharm = false; } });
    const skipRec = (rec) => () => { this._calcSkipRec = rec; try { return this._calcOpeningRaw(); } finally { this._calcSkipRec = null; } };
    for (const b of boosts) fns.push(b.rec ? skipRec(b.rec) : skipRun(b.id));   // denetim karar 10
    if (fns.length === 1) return fns[0]();
    const res = this._calcMany(fns);
    let out = charm ? this._ladyMix(res[0], res[1], -1, charm.name) : res[0];
    const off = charm ? 2 : 1;
    boosts.forEach((b, i) => { out = this._boostMix(out, res[0], res[off + i], b); });
    return out;
  },

  /* P71 — iki hesap (jokerli/jokersiz) AYNI zarları görsün: ilk geçişin rng
     çekilişleri kaydedilir, ikinci geçiş aynılarını tekrar okur; akış yalnız
     bir kez ilerler (Kelebek _calcOpeningRaw içinde zar atıyor). `rng` Game'in
     kendi özelliğidir (Math.random); gölgelenir ve aynı referansa geri alınır. */
  _calcMany(fns) {
    const real = this.rng, tape = [];
    const out = [];
    this.rng = () => { const v = real.call(this); tape.push(v); return v; };
    try { out.push(fns[0]()); } finally { this.rng = real; }
    for (let f = 1; f < fns.length; f++) {
      let i = 0;
      this.rng = () => (i < tape.length ? tape[i++] : real.call(this));
      try { out.push(fns[f]()); } finally { this.rng = real; }
    }
    return out;
  },
  _calcTwice(first, second) { return this._calcMany([first, second]); },

  /* wo = joker yokken, full = joker varken; k katkının kaç katı uygulanır
     (−1 ters, LADY_STAR_MULT yıldız). Ters uygulamada taban: çarpan ≥ 1,
     puan ≥ min(jokersiz puan, ceil(ham)) — taban lanetten fayda üretmez. */
  _ladyMix(wo, full, k, name) {
    const dF = full.final - wo.final;
    /* Lanette büyülü jokerin puan dışı yan çıktıları (kelebekCoin, damgaBonus,
       raw/parts/flat) SUSAR → taban `wo`; yıldızda (k>0) taban `full`. */
    const out = Object.assign({}, k < 0 ? wo : full);
    let fin = wo.final + k * dF;
    let car = (full.carpan != null && wo.carpan != null) ? round2(wo.carpan + k * (full.carpan - wo.carpan)) : null;
    if (k < 0) {
      /* Lanet ASLA fayda üretmez: büyülü jokerin net katkısı negatifse (dF<0)
         tersi pozitif olurdu → sonuç jokersiz sonucu (wo) geçemez. */
      if (car != null) car = Math.max(1, Math.min(car, wo.carpan));
      fin = Math.min(fin, wo.final);
      fin = Math.max(fin, Math.min(wo.final, Math.ceil(wo.raw || 0)));
      out.triggered = [...(wo.triggered || []), { id: 'ladyLuck', name: 'Lady Luck',
        text: `💋 ${name} büyülü: ${fin - wo.final >= 0 ? '+' : ''}${Math.round(fin - wo.final)} puan` }];
    } else {
      out.triggered = [...(full.triggered || []), { id: 'ladyLuck', name: 'Lady Luck',
        text: `⭐ ${name} sahnede ×${k}: +${Math.round(fin - full.final)} puan` }];
    }
    out.final = Math.max(0, Math.round(fin));
    if (car != null) { out.carpan = car; out.carpanText = `${car.toFixed(1)}x`; }
    return out;
  },

  _calcOpeningRaw() {
    const s = this.state;
    const ctx = this._buildCtx();
    const triggered = [];
    let mult = 0, flat = 0;

    const islemeCount = s.islemeler.reduce((a, e) => a + e.tiles.length, 0);
    const islemeSum = s.islemeler.reduce((a, e) => a + e.addSum, 0);
    /* denetim CS-02 / karar 18 — SAF GRUP DEĞERİ (previewBase): onaydan önceki çubuk Balatro gibi
       yalnız grubun tablo değerini gösterir. Deste jokerleri, özel taşlar, kalıcı/raundluk çarpan,
       işleme/Bileme/Mihenk Taşı, Kumarbaz atışı ve boss kesintileri bu hesapta YOK — hepsi onaydan
       sonra puanlama sahnesinde ayrı adım olarak eklenir (her biri `triggered`'da bir satırdır). */
    const base = !!this._calcBaseOnly;
    /* kalıcı / raundluk çarpan sahnede adım olsun diye döküm satırı (sahnenin ilk adımları) */
    const fxm = (v) => { v = round2(v); return Math.abs(v * 10 - Math.round(v * 10)) > 1e-9 ? v.toFixed(2) : v.toFixed(1); };
    if (!base && (s.permMult || 0) > 0)
      triggered.push({ id: 'permMult', name: 'Kalıcı çarpan', text: `+${fxm(s.permMult)}x (kalıcı)` });
    if (!base && s.roundMult > 0)
      triggered.push({ id: 'roundMult', name: 'Raund çarpanı', text: `+${fxm(s.roundMult)}x (bu raund)` });

    if (!s.jokersDisabled && !base) {
      for (const j of this.slotRecs()) {
        // Avukat BOSS Koşulu (Grup F): bu tur susturulan jokerin efekti yok
        if (this.bossOn() && s.boss.key === 'avukat' && j.key === s.bossMutedJoker) continue;
        const def = JOKER_DEFS[j.key];
        if (!def || !def.effect) continue;
        const eff = def.effect(ctx);
        if (!eff) continue;
        mult += eff.mult;
        flat += eff.flat;
        const parts = [];
        /* P100: taş başına kademeli jokerler 0.45x gibi değer üretir — tek ondalığa yuvarlamak
           dökümde yanlış sayı yazardı (0.45 → 0.5); gerektiğinde iki ondalık. */
        if (eff.mult) parts.push(`+${Math.abs(eff.mult * 10 - Math.round(eff.mult * 10)) > 1e-9 ? eff.mult.toFixed(2) : eff.mult.toFixed(1)}x`);
        if (eff.flat) parts.push(`+${eff.flat} puan`);
        triggered.push({ id: j.id, name: j.name, text: parts.join(' ') });
      }
      // Toplu Hipnoz bilgilendirme satırı (ham puana zaten işlendi)
      if (s.hipnoNumber) {
        const hn = ctx.tiles.filter(t => this._hipnoBonus(t, 1) > 0).length;
        /* denetim karar 18 — saf grup değerinde çift değer yok; sahne bu satırda hamı `chips` kadar büyütür */
        const hChips = ctx.combos.reduce((a, c) => a + c.tiles.reduce((b, t) =>
          b + (t.bossInfected ? 0 : this._hipnoBonus(t, c.values?.get(t.id) ?? t.number)), 0), 0);
        if (hn) triggered.push({ id: 'hipno', name: 'Hipnotizör', text: `🌀 ${hn} taş çift değer`, chips: hChips });
      }
      // Godzilla şarjı
      const gz = this.slotRecs().find(j => j.key === 'godzilla');
      if (gz && s.godzillaLevel > 0) {
        const lv = GODZILLA_LEVELS[Math.min(s.godzillaLevel, 3) - 1];
        mult += lv.mult;
        flat += lv.flat;
        triggered.push({ id: gz.id, name: `Godzilla S${s.godzillaLevel}`, text: `+${lv.mult.toFixed(1)}x +${lv.flat} puan` });
      }
      // Medusa — taşlaşmış taş açılımda
      const mdj = this.slotRecs().find(j => j.key === 'medusa');
      if (mdj && ctx.tiles.some(t => t.stoned)) {
        mult += MEDUSA_MULT;
        flat += MEDUSA_FLAT;
        triggered.push({ id: mdj.id, name: mdj.name,
          text: `+${MEDUSA_MULT.toFixed(1)}x +${MEDUSA_FLAT} puan (heykel taş)` });
      }
      /* LANETLİ RUN — Kanlı Açılım (eşik 3): her açılım +1.0x · Fısıltı: elde tutulan her Lanet Taşı +1.0x */
      if (this.curseRule('kanliAcilim')) {
        mult += CURSE.kanliAcilim;
        triggered.push({ id: 'kanliAcilim', name: 'Kanlı Açılım', text: `+${CURSE.kanliAcilim.toFixed(1)}x` });
      }
      if (this.hasActive('fisilti')) {
        const nh = this.curseTilesHeld();
        if (nh) { mult += CURSED.fisiltiPer * nh; triggered.push({ id: 'fisilti', name: 'Fısıltı', text: `+${(CURSED.fisiltiPer * nh).toFixed(1)}x (${nh} Lanet Taşı)` }); }
      }
      if (this.hasActive('anomali')) {
        const na = ctx.tiles.filter((t) => t.anomAlt != null).length;
        if (na) { mult += CURSED2.anomOpen * na; triggered.push({ id: 'anomali', name: 'Anomali', text: `+${(CURSED2.anomOpen * na).toFixed(1)}x` }); }
      }
      if (ctx.tiles.some((t) => t.kabus)) { mult += CURSED2.kabusOpen; triggered.push({ id: 'kabus', name: 'Kâbus', text: `+${CURSED2.kabusOpen.toFixed(1)}x` }); }
      if (s.mezarciMult && this.hasActive('mezarci')) {
        mult += s.mezarciMult;
        triggered.push({ id: 'mezarci', name: 'Mezarcı', text: `+${s.mezarciMult.toFixed(1)}x (gömülen Lanet Taşı)` });
      }
      if (s.rehinRound === s.roundSerial && this.hasActive('rehinci')) {
        mult += CURSED2.rehinMult;
        triggered.push({ id: 'rehinci', name: 'Rehinci', text: `+${CURSED2.rehinMult.toFixed(1)}x (rehin)` });
      }
      const fos = ctx.tiles.find((t) => t.fossil);
      if (fos && s.fossil) {
        const fm = round2(CURSED2.fosilPer * s.fossil.age);
        mult += fm;
        triggered.push({ id: 'fosil', name: 'Fosil', text: `+${fm.toFixed(1)}x (yaş ${s.fossil.age})` });
      }
      // Anka Kuşu — Yükselen Alev (P33 · Grup A): son raundunda alev büyür
      const ankj = this.slotRecs().find(j => j.key === 'ankaKusu');
      if (ankj) {
        /* denetim JB-14 — Füzyon alt kaydının süresi donuktur; ömür TAŞIYICI karttan okunur */
        const life = this._lifeOf(ankj);
        const last = life != null && life <= 1;
        const am = last ? ANKA_MULT_LAST : ANKA_MULT_EARLY;
        mult += am;
        triggered.push({ id: ankj.id, name: ankj.name,
          text: `+${am.toFixed(1)}x (${last ? 'son raund alevi' : 'alev'})` });
      }
      /* Pandora (Grup F) — açılan varyanta göre açılım etkisi.
         Umut  : açılımdaki her taş sabit puan
         Salgın: açılımda kullanılan her DERTLİ taş çarpan verir
         Armağan: armağan taşı içeren grubun puanı artar (aşağıda,
                  grup döngüsünde) */
      const pdj = this.slotRecs().find(j => j.key === 'truva' && j.revealed);
      if (pdj && pdj.pandora === 'umut' && ctx.tiles.length) {
        flat += PANDORA_UMUT_FLAT * ctx.tiles.length;
        triggered.push({ id: pdj.id, name: pdj.name,
          text: `+${PANDORA_UMUT_FLAT * ctx.tiles.length} puan (taş başına +${PANDORA_UMUT_FLAT})` });
      }
      if (pdj && pdj.pandora === 'salgin') {
        const pn = ctx.tiles.filter(t => t.plague).length;
        if (pn) {
          mult += PANDORA_SALGIN_MULT * pn;
          triggered.push({ id: pdj.id, name: pdj.name,
            text: `+${(PANDORA_SALGIN_MULT * pn).toFixed(1)}x (${pn} hasta taş)` });
        }
      }
      /* P100 — BOĞA PİYASASI: birikmiş çarpan (bkz. commitMeld'de güncellenir). */
      for (const tdj of this.slotRecs().filter(j => j.key === 'tradeJokeri')) if ((tdj.bogaMult || 0) > 0) {   // denetim karar 3 — her kopya
        mult += tdj.bogaMult;
        triggered.push({ id: tdj.id, name: tdj.name, text: `+${fxm(tdj.bogaMult)}x (boğa piyasası)` });   // denetim CS-07 — 0.25x yuvarlanmasın
      }
      /* P100 — BAHŞİŞ KAVANOZU kırıldıysa kavanozdaki her coin +JAR_MULT (kavanoz commitMeld'de boşalır). */
      const jarJ = s.jarArmed && this.slotRecs().find(j => j.key === 'rusvet' && (j.jarCoins || 0) > 0);
      if (jarJ) {
        const m = round2(jarJ.jarCoins * JAR_MULT);
        mult += m;
        triggered.push({ id: jarJ.id, name: jarJ.name, text: `+${m.toFixed(2)}x (🫙 ${jarJ.jarCoins} coin)` });
      }
      // Katalizör birikimi (P29 · Grup I — birikim jokerin üstünde)
      for (const ktj of this.slotRecs().filter(j => j.key === 'katalizor')) if ((ktj.katalizorMult || 0) > 0) {   // denetim karar 3 — her kopya
        mult += ktj.katalizorMult;
        triggered.push({ id: ktj.id, name: ktj.name, text: `+${ktj.katalizorMult.toFixed(2)}x` });
      }
      // Sir.by birikimi (deste jokeri — joker yaşadıkça geçerli)
      const kbj = s.deckJokers.find(j => j.key === 'kirby' && (j.kirbyMult || 0) > 0);
      if (kbj) {
        mult += kbj.kirbyMult;
        triggered.push({ id: 'kirby', name: kbj.name, text: `+${kbj.kirbyMult.toFixed(1)}x` });
      }
      // P49 · Grup A — The Misunderstood V2 "Uyanış": her açılıma güncel çarpanı
      const misuV2 = !s.jokersDisabled && s.deckJokers.find(j => j.key === 'misunderstood' && j.awakened && j.activeRound);
      if (misuV2) {
        mult += misuV2.awakenMult;
        triggered.push({ id: misuV2.id, name: misuV2.name, text: `+${misuV2.awakenMult.toFixed(1)}x` });
      }
      // The Misunderstood — bu raund aktifse
      if (s.misuActive) {
        mult += MISU_MULT;
        triggered.push({ id: 'misu', name: 'The Misunderstood', text: `+${MISU_MULT.toFixed(1)}x` });
      }
      // Cellat motivasyonu
      if (s.cellatMotive > 0) {
        flat += s.cellatMotive;
        triggered.push({ id: 'cellatM', name: 'Cellat (motive)', text: `+${s.cellatMotive} puan` });
      }
      /* Zombie — enfekte taşlar açılımda. PLAYTEST 10 · GRUP A: çarpanın
         yanına taş başına sabit puan da eklendi; enfekte taş artık kendi
         başına bir ÖDÜL (kullan) ve kullanılmazsa bir TEHDİT (yayılır). */
      const infN = ctx.tiles.filter(t => t.infected).length;
      if (infN) {
        mult += ZOMBIE_MULT * infN;
        flat += ZOMBIE_FLAT * infN;
        triggered.push({ id: 'zombie', name: 'Zombie',
          text: `+${(ZOMBIE_MULT * infN).toFixed(1)}x ve +${ZOMBIE_FLAT * infN} puan (${infN} enfekte)` });
      }
      /* P35 · Grup F — Alien JOKERİNİN kopya taşları (alien + origin 'uzayli';
         boss'un gizli uzaylısı `hiddenAlien` bayrağıdır, buraya girmez).
         Grup P — Kara Kedi JOKERİNİN 13'e çevirdiği taşlar (origin
         'karaKedi'; boss dönüşümü 'karaKediBoss', buraya girmez). İkisi de
         Terzi'nin İğnesi gibi işleme taşlarını da sayar. */
      const p35Used = [...ctx.tiles, ...s.islemeler.flatMap(e => e.tiles)];
      const alienN = p35Used.filter(t => t.alien && t.origin === 'uzayli').length;
      if (alienN) {
        flat += ALIEN_COPY_FLAT * alienN;
        triggered.push({ id: 'uzayli', name: 'Alien',
          text: `+${ALIEN_COPY_FLAT * alienN} puan (${alienN} kopya taş)` });
      }
      const kediN = p35Used.filter(t => t.origin === 'karaKedi').length;
      if (kediN) {
        flat += KARAKEDI_FLAT * kediN;
        triggered.push({ id: 'karaKedi', name: 'Kara Kedi',
          text: `+${KARAKEDI_FLAT * kediN} puan (${kediN} dönüşmüş taş)` });
      }
      /* Dr. Frankenstein'ın açılım bonusları. İki ameliyatın ödülü de
         korundu: dirilen taş düz puan, dikilmiş taş çarpan verir. Puan
         dökümünde ayrı satır olarak kalırlar (oyuncu hangi taşın ne
         getirdiğini görsün), ikisi de aynı kartın adıyla yazılır. */
      const revN = ctx.tiles.filter(t => t.revived).length;
      if (revN) {
        flat += FRANK_REVIVE_FLAT * revN;
        triggered.push({ id: 'frankRevive', name: 'Dr. Frankenstein',
          text: `+${FRANK_REVIVE_FLAT * revN} puan (${revN} dirilen taş)` });
      }
      const stN = ctx.tiles.filter(t => t.stitched).length;
      if (stN) {
        mult += FRANK_STITCH_MULT * stN;
        triggered.push({ id: 'frankStitch', name: 'Dr. Frankenstein',
          text: `+${(FRANK_STITCH_MULT * stN).toFixed(1)}x (${stN} ucube taş)` });
      }
      /* Terazi — GRUP A (P20): hafif taş fedalarından RAUND boyu biriken çarpan. */
      /* denetim JA-01/JA-02 — banka yalnız Terazi aktifken (susturma ve kemer/yıldız hesabı ayrışsın) */
      const teraziBank = this.hasActive('terazi') ? round2(s.teraziRoundMult || 0) : 0;
      if (teraziBank > 0) {
        const tzj = this.slotRecs().find(j => j.key === 'terazi');
        mult += teraziBank;
        triggered.push({ id: tzj ? tzj.id : 'terazi', name: 'Terazi',
          text: `+${teraziBank.toFixed(1)}x (feda edilen taşlar)` });
      }
      /* Terzi'nin İğnesi — dikili taş açılımda (IGNE_MULT, tek kaynak)
         PLAYTEST 19 · GRUP D — İKİ EKSİK KAPATILDI:
         (1) İŞLEMEDE HİÇ ÇALIŞMIYORDU. Burada yalnız `ctx.tiles` (yani bu
             turda YENİ açılan gruplar) taranıyordu; oyuncu dikili
             taşı AÇIK bir gruba iliştirdiğinde (işleme, GDD 3.7)
             taş `s.islemeler`e gidiyor ve ctx.tiles'a hiç girmiyordu →
             +0.6x sessizce düşüyordu. Artık her iki yol da sayılır.
         (2) JOKER KARTI ATEŞLENMİYORDU. `triggered`e sabit 'igne' dizgisi
             yazılıyordu; ui.js kartı `[data-jid="<gerçek id>"]` ile aradığı
             için eşleşme olmuyor, joker parlaması hiç görülmüyordu — etki
             uygulansa bile oyuncuya "çalıştı" sinyali gitmiyordu. */
      const sewnUsed = ctx.tiles.some(t => t.sewn)
        || s.islemeler.some(e => e.tiles.some(t => t.sewn));
      if (sewnUsed) {
        mult += IGNE_MULT;
        const igneJ = s.deckJokers.find(j => j.key === 'terziIgne');
        triggered.push({ id: igneJ ? igneJ.id : 'igne', name: 'Terzi\'nin İğnesi',
          text: `+${IGNE_MULT.toFixed(1)}x (dikili taş)` });
      }
      // Ahtapot kolları — GDD 10: deste jokeri yalnız ELDEYKEN etki eder
      // Grup E/21: eksen SABİT PUAN'dan ÇARPAN'a taşındı (bkz. JOKER_DEFS)
      const ahJ2 = s.deckJokers.find(j => j.key === 'ahtapot' && j.activeRound);
      if (ahJ2 && ((ahJ2.arms || 0) > 0 || s.ahtapotBurst > 0)) {
        const m = round2((ahJ2.arms || 0) * AHTAPOT_ARM_MULT + (s.ahtapotBurst || 0));
        mult += m;
        triggered.push({ id: 'ahtapot', name: 'Ahtapot',
          text: `+${fxm(m)}x (${ahJ2.arms || 0} kol)` });   // denetim CS-07
      }
      /* Vampir bankası (P29 · Grup D) — YALNIZ SON TURDA ve YALNIZ
         açılım yapılırsa ödenir. `s.maxTurns` bir değnek raundu uzatırsa
         kendiliğinden kayar, bu yüzden karşılaştırma dinamiktir.
         Banka confirmMelds'te sıfırlanır (burası önizlemeden de çağrılır,
         durum değiştiremez). */
      for (const vmJ of this.slotRecs().filter(j => j.key === 'vampir')) if (s.turn >= s.maxTurns) {   // denetim karar 3 — her kopya bankayı öder
        /* BU TURUN EMİŞİ DE ÖDEMEYE GİRER: raundun son açılımı hem
           biriktirip hem ödemeseydi son turda emilen taşlar sessizce
           yanardı. Böylece kural tek cümlede kalır — "raund boyunca
           emdiğinin 4 katı, son turun açılımında". */
        const bank = (s.vampirBank || 0) + this._vampirDrain(ctx.combos);
        if (bank > 0) {
          const pay = bank * VAMPIR_MULT;
          flat += pay;
          triggered.push({ id: vmJ.id, name: vmJ.name,
            text: `+${pay} puan (${bank} × ${VAMPIR_MULT})` });
        }
      }
      // Zincir birikimi (P29 · Grup C)
      for (const zcJ2 of this.slotRecs().filter(j => j.key === 'zincir')) if ((zcJ2.zincirMult || 0) > 0) {   // denetim karar 3 — her kopya
        mult += zcJ2.zincirMult;
        triggered.push({ id: zcJ2.id, name: zcJ2.name, text: `+${zcJ2.zincirMult.toFixed(1)}x` });
      }
      // Yankee birikimi
      for (const ykJ2 of this.slotRecs().filter(j => j.key === 'yankee')) if ((ykJ2.yankeeMult || 0) > 0) {   // denetim karar 3 — her kopya
        mult += ykJ2.yankeeMult;
        triggered.push({ id: ykJ2.id, name: ykJ2.name, text: `+${ykJ2.yankeeMult.toFixed(1)}x` });
      }
      // Ritim Jokeri — mini oyun kazanıldıysa
      if ((s.ritimBonus || 0) > 0) {
        mult += s.ritimBonus;
        triggered.push({ id: 'ritim', name: 'Ritim', text: `+${fxm(s.ritimBonus)}x (ritim tuttu)` });   // denetim CS-07
      }
    }
    /* P54 · Grup C — Satranç Saati: onay anında kalan süre çarpana döner */
    const clockM = this.clockMult();
    if (clockM > 0) {
      mult += clockM;
      triggered.push({ id: 'satrancSaati', name: 'Satranç Saati',
        text: `+${fxm(clockM)}x (${s.clockLeft ?? CLOCK_SECONDS} sn kaldı)` });   // denetim CS-07 — 2.55x yuvarlanmasın
    }
    if (s.roundMult > 0 && !base) mult += s.roundMult;   // denetim karar 18 — sahnede adım
    // Özel Normal Taşlar (GDD 6.5c) — joker değildir, Kıyamet'ten etkilenmez
    /* denetim karar 18 — saf grup değerinde özel taşlar / işleme / Bileme yok (sahnede adım) */
    if (!base) {
    const spN = (k) => ctx.tiles.filter(t => t.special === k).length;
    const altinN = spN('altin');
    if (altinN) {
      flat += 60 * altinN;
      triggered.push({ id: 'altin', name: 'Altın Taş', text: `+${60 * altinN} puan` });
    }
    /* Grup E — puan/çarpan ekseninde çalışan yeni özel taşlar */
    /* GRUP F (P22) — Kara Delik Taşı: puanı KOPYAYA ÖZELDİR.
       Her kopyanın yoğunluğu `s.specialTiles` kaydında (`sid` ile eşlenir)
       durur; aynı türden iki taşın aynı puanı vermesi gerekmez. */
    const kdTiles = ctx.tiles.filter(t => t.special === 'karaDelikTasi');
    if (kdTiles.length) {
      const add = kdTiles.reduce((a, t) => a + this.kdTasiValue(t), 0);
      flat += add;
      triggered.push({ id: 'karaDelikTasi', name: 'Kara Delik Taşı', text: `+${add} puan` });
    }
    const atesN = spN('ates');
    if (atesN) {
      flat += 120 * atesN;
      triggered.push({ id: 'ates', name: 'Ateş Taşı', text: `+${120 * atesN} puan` });
    }
    /* P69 · 🎡 Rulet — açılımdaki seçilen renk taşı başına +RULET_PER; o renkten
       hiç yoksa −RULET_MISS (okey/joker taşı sayılmaz) */
    if (s.ruletColor && this.hasActive('rulet') && ctx.tiles.length) {
      const cnt = { red: 0, blue: 0, yellow: 0, black: 0 };
      for (const t of ctx.tiles) if (!t.jokerTile && !this.isOkeyTile(t) && cnt[t.color] != null) cnt[t.color]++;
      const me = cnt[s.ruletColor];
      const hit = me > 0;
      const rj = this.slotRecs().find(j => j.key === 'rulet');
      const ico = s.ruletColor === 'red' ? '🔴' : '⚫';
      if (hit) { const add = round2(RULET_PER * me); mult += add; triggered.push({ id: rj ? rj.id : 'rulet', name: 'Rulet', text: `🎡 ${ico} ×${me} taş +${add.toFixed(1)}x` }); }
      else { mult -= RULET_MISS; triggered.push({ id: rj ? rj.id : 'rulet', name: 'Rulet', text: `🎡 ${ico} tutmadı −${RULET_MISS.toFixed(1)}x` }); }
    }
    /* denetim3 #29 · 🎲 Hileli Zar — açılımdaki zarın sayısındaki her taş (okey/joker taşı sayılmaz) */
    if (s.zarFace && this.hasActive('hileliZar') && ctx.tiles.length) {
      const me = ctx.tiles.filter(t => !t.jokerTile && !this.isOkeyTile(t) && t.number === s.zarFace).length;
      if (me) {
        const add = round2(this.hileliZarBonus() * me);
        const zj = this.slotRecs().find(j => j.key === 'hileliZar');
        mult += add;
        triggered.push({ id: zj ? zj.id : 'hileliZar', name: 'Hileli Zar', text: `🎲 ${s.zarFace} ×${me} taş +${add.toFixed(2)}x` });
      }
    }
    /* P59/P77 — açılımdaki her Ay Taşı +AY.tileMult. P106: Öteki Dünya şartı KALKTI — Ay Taşı
       kendi başına çalışan özel taş (Zümrüt gibi), joker satılınca / süresi bitince de değerli. */
    if (AY.tileMult > 0) {
      const moons = ctx.tiles.filter(isMoonTile);
      const mn = moons.length;
      if (mn) {
        const perm = moons.filter(t => t.special === 'ayTasi').length;
        const m = round2(AY.tileMult * perm + AY.tempMult * (mn - perm));
        mult += m;
        const oj = this.slotRecs().find(j => j.key === 'otekiDunya');
        triggered.push({ id: oj ? oj.id : 'ayTasi', name: oj ? 'Öteki Dünya' : 'Ay Taşı', text: `🌙 ${mn} Ay Taşı +${m.toFixed(1)}x` });
      }
    }
    const bakirN = spN('bakir');
    if (bakirN) {
      mult += round2(BAKIR_TASI_MULT * bakirN);
      triggered.push({ id: 'bakir', name: 'Bakır Taş', text: `+${round2(BAKIR_TASI_MULT * bakirN).toFixed(1)}x` });
    }
    const zumrutN = spN('zumrut');
    if (zumrutN) {
      mult += round2(ZUMRUT_TASI_MULT * zumrutN);
      triggered.push({ id: 'zumrut', name: 'Zümrüt Taş', text: `+${round2(ZUMRUT_TASI_MULT * zumrutN).toFixed(1)}x` });
    }
    for (const c of ctx.combos) {
      /* Su Taşı'nın ESKİ efekti (kombinasyon puanı +%20) 2026-09-06'da
         kaldırıldı; taş artık puan değil RENK SERBESTLİĞİ verir ve etkisi
         skorlamada değil grup denetiminde durur (bkz. isColorWild). */
      /* Pandora · ARMAĞAN (Grup F) — armağan taşı içeren kombinasyonun puanı
         grup başına artar. */
      if (c.tiles.some(t => t.gift)
          && this.slotRecs().some(j => j.key === 'truva' && j.pandora === 'armagan')) {
        const b = Math.ceil(this.comboSum(c) * PANDORA_ARMAGAN_BONUS);
        flat += b;
        triggered.push({ id: 'pandoraGift', name: 'Pandora (Armağan)',
          text: `grup +%${Math.round(PANDORA_ARMAGAN_BONUS * 100)} (+${b})` });
      }
      /* Ayna Taşı — kombinasyonun en yüksek taşı toplam AYNA_TASI_TIMES kez
         sayılır (P42: 2 → 3): taş zaten bir kez sayıldığı için ek puan
         (kat − 1) × değer. */
      if (c.tiles.some(t => t.special === 'aynaTasi')) {
        const top = Math.max(...c.tiles.map(t => this.tileValue(t, c) || 0));
        if (top > 0) {
          const add = top * (AYNA_TASI_TIMES - 1);
          flat += add;
          triggered.push({ id: 'aynaT', name: 'Ayna Taşı', text: `en yüksek taş ${AYNA_TASI_TIMES} kat (+${add})` });
        }
      }
    }

    // GDD 3.7.5 — işlenen her taş +0.2x
    if (islemeCount > 0) {
      mult += round2(0.2 * islemeCount);
      triggered.push({ id: 'isleme', name: 'İşleme', text: `${islemeCount} taş → +${(0.2 * islemeCount).toFixed(1)}x` });
    }

    /* GRUP I (P20) — BİLEME TAŞI: bir turda 2+ kombinasyon açtıysan +1.0x.
       Stage sonu güçlendirmesidir, joker değildir; Kıyamet (jokersDisabled)
       onu susturmaz. */
    if ((s.permComboBonus || 0) > 0 && ctx.count >= 2) {
      mult += s.permComboBonus;
      triggered.push({ id: 'up-bileme', name: 'Çift Hançer',
        text: `+${s.permComboBonus.toFixed(1)}x (${ctx.count} grup)` });
    }
    }   // denetim karar 18 — saf grup değeri: özel taş / işleme / Bileme bloğu sonu

    /* Kelebek Etkisi — önceki turdan FARKLI tür açınca sürpriz ödül.
       P47 (kullanıcı kararı 2026-09-14): "+%50 puan" kolu +3.0x ÇARPAN oldu. Çarpan
       tablosuna girebilmesi için blok çarpan hesabından ÖNCEYE alındı (eskiden
       bitmiş puanı yüzdeyle büyütüyordu); hesap kutusu artık +3.0x'i gösterir. */
    let kelebekCoin = 0;
    {
      const klb = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'kelebek');
      const kMode = (ctx.hasCift && (ctx.hasPer || ctx.hasSirali)) ? 'mixed' : (ctx.count === 0 ? 'per' : s.turnMode);
      if (klb && s.prevMeld && s.prevMeld.turn === s.turn - 1 && s.prevMeld.mode !== kMode) {
        const pick = Math.floor(this.rng() * 3);
        if (pick === 0) {
          mult += KELEBEK_MULT;
          triggered.push({ id: klb.id, name: klb.name, text: `+${KELEBEK_MULT.toFixed(1)}x` });
        } else if (pick === 1) {
          flat += KELEBEK_FLAT;
          triggered.push({ id: klb.id, name: klb.name, text: `+${KELEBEK_FLAT} puan` });
        } else {
          kelebekCoin = KELEBEK_COIN;
          triggered.push({ id: klb.id, name: klb.name, text: `+${KELEBEK_COIN} coin` });
        }
      }
    }

    /* GÖKYÜZÜ EJDERHASI (P31 · Grup F) — açılımdaki HER taşın değeri ×5.
       Ham puana (çarpandan ÖNCE) uygulanır; işleme taşları da açılımın
       parçası olduğu için onlar da sayılır. */
    const ejMul = (this.hasActive('ejderha') && (ctx.tiles.length || islemeCount)) ? EJDERHA_TILE_MULT : 1;
    const mixed = ctx.hasCift && (ctx.hasPer || ctx.hasSirali);
    const teker = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'ucuncuTeker');
    let baseScore, raw, carpan, carpanText;
    /* PLAYTEST 18 · GRUP C — ÜÇÜNCÜ TEKER hesap dökümü.
       Karışık açılımda TEK bir `carpan` yoktur (iki ayrı tablo işler), bu
       yüzden `carpan` null döner. UI'ın bunu güvenle çizebilmesi için her
       ailenin kendi ham puanı ve kendi çarpanı `parts` ile dışarı açılır
       (önceden yalnız serbest metin `carpanText` vardı; ui.js `carpan`ı
       koşulsuz `toFixed(1)` çağırıp null'da patlıyordu — bkz. Grup C notu). */
    let parts = null;

    /* Çarpan tablosu indeksi: Usta Eli (Grup E) kombinasyon sayısını katlar. */
    const cMul = 1 + (s.carpanScale || 0);
    const step = (n) => n * cMul;
    /* denetim karar 18 — kalıcı çarpan saf grup değerine girmez (sahnede "Kalıcı çarpan" adımı) */
    const pm = base ? 0 : s.permMult;
    /* denetim CS-06 — saf değerde karışık açılım da iki tablo kalır (Tek Teker'in kuralı açık,
       bonusu yok): onay öncesi çubuk ve sahnenin başlangıcı aynı iki tabloyu gösterir */
    const tkM = teker ? TEKER_MULT : 0;
    if (mixed && (teker || base)) {
      const ciftCombos = ctx.combos.filter(c => c.type === 'cift');
      const perCombos = ctx.combos.filter(c => c.type !== 'cift');
      let cCar = round2(getCarpan('cift', step(ciftCombos.length), pm) + mult + tkM
        + ciftExtra(ciftCombos.length));   // P58 · Grup A — 8+ Çift
      let pCar = round2(getCarpan('per', step(perCombos.length), pm) + mult + tkM);
      if (s.kumarbazRoll && !base && this.hasActive('kumarbaz')) {   // denetim JA-01/JA-02 — zar yalnız Kumarbaz aktifken
        cCar = round2(cCar * s.kumarbazRoll); pCar = round2(pCar * s.kumarbazRoll);
        /* denetim JA-08 — karışık açılımda da Kumarbaz dökümde görünsün (normal dalla aynı satır) */
        const kj = this.slotRecs().find(j => j.key === 'kumarbaz');
        if (kj) triggered.push({ id: kj.id, name: kj.name, text: `çarpan ×${s.kumarbazRoll}` });
      }
      const cRaw = ciftCombos.reduce((a, c) => a + this.comboSum(c), 0) * ejMul;
      const pRaw = (perCombos.reduce((a, c) => a + this.comboSum(c), 0) + islemeSum) * ejMul;
      raw = cRaw + pRaw;
      baseScore = ceilMul(cRaw, cCar) + ceilMul(pRaw, pCar);
      carpan = null;
      carpanText = `Çift ${cCar.toFixed(1)}x + Per/Sıralı ${pCar.toFixed(1)}x`;
      parts = [
        { key: 'cift', label: 'Çift', raw: cRaw, carpan: cCar, score: ceilMul(cRaw, cCar) },
        { key: 'per', label: 'Per/Sıralı', raw: pRaw, carpan: pCar, score: ceilMul(pRaw, pCar) },
      ].filter(x => x.raw > 0);
      if (teker) {
        flat += TEKER_FLAT;   // P30 · Grup C — karışık açılım başına bir kez
        triggered.push({ id: teker.id, name: teker.name,
          text: `+${TEKER_MULT.toFixed(1)}x +${TEKER_FLAT} puan (iki tablo)` });
      }
    } else {
      // yalnız işleme varsa per tablosu tek-açılım çarpanı esas alınır (tasarım kararı)
      const mode = ctx.count === 0 ? 'per' : s.turnMode;
      carpan = round2(getCarpan(mode, step(Math.max(ctx.count, 1)), pm) + mult
        + (mode === 'cift' ? ciftExtra(ctx.count) : 0));   // P58 · Grup A — 8+ Çift
      /* denetim CS-01 — Kumarbaz atışı saf grup değerine girmez; eskiden previewBase tabanı
         zaten ×atış'lıydı, sahne "çarpan ×N" adımında bir kez daha çarpıyordu (×35 → 66150) */
      if (s.kumarbazRoll && !base && this.hasActive('kumarbaz')) {   // denetim JA-01/JA-02 — zar yalnız Kumarbaz aktifken
        carpan = round2(carpan * s.kumarbazRoll);
        const kj = this.slotRecs().find(j => j.key === 'kumarbaz');
        if (kj) triggered.push({ id: kj.id, name: kj.name, text: `çarpan ×${s.kumarbazRoll}` });
      }
      raw = (ctx.combos.reduce((a, c) => a + this.comboSum(c), 0) + islemeSum) * ejMul;
      baseScore = ceilMul(raw, carpan);
      carpanText = `${carpan.toFixed(1)}x`;
    }

    /* GRUP I (P20) — ALTIN DAMAR: ham puana kalıcı yüzde.
       Çarpandan AYRI bir eksendir: çarpan tablosu grup sayısına
       bağlıdır, bu ise taşların toplam değerine. Böylece "az ama büyük
       grup" oynayan build'ler de ölçeklenebilir bir ödül bulur. */
    if ((s.permRawBonus || 0) > 0 && !base) {   // denetim karar 18 — sahnede adım
      const before = baseScore;
      baseScore = Math.ceil(baseScore * (1 + s.permRawBonus));
      triggered.push({ id: 'up-altinDamar', name: 'Mihenk Taşı',
        text: `ham puan +%${Math.round(s.permRawBonus * 100)} (+${baseScore - before})` });
    }

    // Gökyüzü Ejderhası — taş değerleri ×5 yukarıda ham puana işlendi; burada yalnız döküm satırı
    if (ejMul > 1) {
      const ej = this.slotRecs().find(j => j.key === 'ejderha');
      triggered.push({ id: ej.id, name: ej.name, text: `her taş ×${EJDERHA_TILE_MULT} (ham ${raw / ejMul} → ${raw})` });
    }

    /* PLAYTEST 29 · GRUP B — Hayalet'in (eski Yankı) "+%50 puan" kolu BURADAN
       KALDIRILDI; kart artık puana değil taşa dokunuyor (hayalet taş,
       bkz. confirmMelds içindeki Hayalet bloğu). `curMode` Kelebek Etkisi
       için gerekli olduğu için yerinde kaldı. */
    const curMode = mixed ? 'mixed' : (ctx.count === 0 ? 'per' : s.turnMode);
    // (Kelebek Etkisi P47'de çarpan hesabından önceye taşındı — yukarıya bak)

    /* DAMGA (P28 · Grup B) — ÖNCEKİ "Ayna"nın otomatik %50'si gitti.
       Damga, açılımın TAM puanını (ham × çarpan + joker flat'leri) ikiye
       katlar; yani oyuncunun hesap kutusunda gördüğü sayı ne ise o.
       Bu yüzden `flat` EKLENDİKTEN SONRA hesaplanır — eski Ayna flat'ten
       önce giriyordu ve "puanım 2 katına çıkmadı" diye okunurdu.
       Boss kesintileri damgadan SONRA ve yüzde olarak işler, dolayısıyla
       damga onların da etkisini büyütmez/küçültmez. */
    let final = baseScore + flat;
    /* ADEM İLE HAVVA (P121) — açılımdaki Elma sayısı (işleme taşları dahil): 1 → ×2, 2 → ×6. */
    const applesIn = [...ctx.tiles, ...s.islemeler.flatMap(e => e.tiles)].filter(t => t.apple).length;
    if (!s.jokersDisabled && final > 0 && applesIn && this.hasActive('yasakElma')) {
      const m = applesIn >= 2 ? APPLE_PAIR_MULT : APPLE_SOLO_MULT;
      const b = Math.ceil(final * (m - 1));
      final += b;
      const aj = this.slotRecs().find(j => j.key === 'yasakElma');
      triggered.push({ id: aj ? aj.id : 'apple', name: 'Adem ile Havva',
        text: applesIn >= 2 ? `🍎🍎 iki Elma: ×${APPLE_PAIR_MULT} (+${b})` : `🍎 Elma: ×${APPLE_SOLO_MULT} (+${b})` });
    }
    /* KARA MUM — yakılan alev bu açılımı ×1.5 */
    if (final > 0 && s.mumArmed && this.hasActive('karaMum')) {
      const b3 = Math.ceil(final * (CURSED2.mumMult - 1));
      final += b3;
      triggered.push({ id: 'karaMum', name: 'Kara Mum', text: `🕯 alev ×${CURSED2.mumMult} (+${b3})` });
    }
    /* KIYAMET SAATİ — bu raundun son turunda açılan gruplar ×3 */
    if (final > 0 && s.doom === s.roundSerial && s.turn >= s.maxTurns) {
      const b4 = final * (CURSED2.kiyametK - 1);
      final += b4;
      triggered.push({ id: 'kiyamet', name: 'Kıyamet Saati', text: `⏳ son tur ×${CURSED2.kiyametK} (+${b4})` });
    }
    /* SON NEFES (lanet eşiği 6) — son turda açılan gruplar ×2 */
    if (final > 0 && this.curseRule('sonNefes') && s.turn >= s.maxTurns) {
      const b5 = final * (CURSE.sonNefes - 1);
      final += b5;
      triggered.push({ id: 'sonNefes', name: 'Son Nefes', text: `son tur ×${CURSE.sonNefes} (+${b5})` });
    }
    /* EBEDİ ALEV (değnek) — bu raundun ilk açılımı ×2 */
    if (final > 0 && !s.roundOpenDone && s.alevRound === s.roundSerial) {
      const b2 = Math.ceil(final * (CURSED.alevK - 1));
      final += b2;
      triggered.push({ id: 'ebediAlev', name: 'Ebedi Alev', text: `🔥 raundun ilk açılımı ×${CURSED.alevK} (+${b2})` });
    }
    let damgaBonus = 0;
    const damgaJ = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'ayna');
    if (damgaJ && !s.damgaUsed && s.damgaArmed && final > 0) {
      damgaBonus = final;
      final += damgaBonus;
      triggered.push({ id: damgaJ.id, name: damgaJ.name, text: `+${damgaBonus} puan (damga: 2 kat)` });
    }
    // Boss koşulları — açılım puanına etki edenler (GDD 10)
    /* denetim karar 19 — boss kesintisi saf grup değerine girmez; sahnede ayrı kırmızı adım.
       `d` = kesintinin puana etkisi (negatif) — sahne yüzdeyi yeniden hesaplamaz, bunu kullanır. */
    if (this.bossOn() && !base) {
      if (s.boss.key === 'kelebek' && s.bossBan && ctx.combos.some(c => c.type === s.bossBan)) {
        const b0 = final;
        final = Math.ceil(final * 0.7);
        triggered.push({ id: 'boss', name: 'Kelebek Etkisi (BOSS)', text: 'yasak tür açıldı: -%30', d: final - b0, boss: true });
      }
      if (s.boss.key === 'ahtapot' && final > 0) {
        const b0 = final;
        final = Math.ceil(final * 0.85);
        triggered.push({ id: 'boss', name: 'Ahtapot (BOSS)', text: 'puanın %15\'i emildi', d: final - b0, boss: true, ahtapot: true });
      }
      /* GLITCH (Grup N) — açılımda kullanılan her BOZUK glitch taşı bu
         açılımın puanını %25 düşürür. Ceza oransal olduğu için stage'le
         birlikte büyür (eski sabit -4 puan geç oyunda görünmezdi). */
      if (s.boss.key === 'dervish' && final > 0) {
        const bad = ctx.tiles.filter(t => t.glitchCurse).length;
        if (bad) {
          /* Bozuk taşlar elde birikebilir (temizlenmiyorlar); üst üste binen
             kesintiler raundu kazanılamaz yapmasın diye toplam kesinti
             GLITCH_MELD_MAX_CUT ile sınırlı. */
          const keep = Math.max(1 - GLITCH_MELD_MAX_CUT, Math.pow(1 - GLITCH_MELD_CUT, bad));
          const b0 = final;
          final = Math.ceil(final * keep);
          triggered.push({ id: 'boss', name: 'GLITCH (BOSS)',
            text: `${bad} bozuk taş: -%${Math.round((1 - keep) * 100)}`, d: final - b0, boss: true });
        }
      }
    }
    return { ctx, raw, carpan, carpanText, parts, final, flat, triggered, mixed, curMode, damgaBonus, kelebekCoin, islemeCount };
  },

  /* ---------- Tur akışı ---------- */

  /* Grup A — ıstaka konumu (t.slot) resolveCombo'ya bu paketle geçer.
     Slot'u olmayan taş varsa posOf undefined döner ve konum kuralı devre
     dışı kalır (motor testleri, sunucu tarafı çağrılar). */
  _posOpts() {
    return { posOf: (t) => (typeof t.slot === 'number' ? t.slot : undefined) };
  },

  /* PLAYTEST 16 · GRUP F — SEÇİMİ TAŞA ÇEVİRMENİN TEK GÜVENLİ YOLU.
     `ids.map(id => hand.find(t => t.id === id))` iki farklı seçim için
     AYNI nesneyi döndürebiliyordu (elde çakışan id varsa). Sonuç, örneğin
     [Kırmızı 10, Kırmızı 11, Kırmızı 11] gibi imkânsız bir gruptu
     ve motor bunu "Per, Sıralı veya Çift kurallarına uymuyor" diye
     reddediyordu — oyuncu ise ekranda 10-11-12 görüyordu.
     Artık her id AYRI bir nesneye bağlanır: aynı id'den iki taş varsa
     ikisi de doğru şekilde eşleşir, gerçekten eşleşmeyen seçim ise
     yanıltıcı grup hatası yerine kendi hatasını verir. */
  _tilesByIds(ids) {
    const s = this.state;
    const taken = new Set();
    const tiles = [];
    for (const id of ids) {
      const t = s.hand.find(x => x.id === id && !taken.has(x));
      if (!t) return { tiles: null, error: 'Seçilen taşlardan biri elinde değil.' };
      taken.add(t); tiles.push(t);
    }
    return { tiles };
  },

  stageCombo(ids) {
    const s = this.state;
    if (s.godPick) return { ok: false, error: 'Önce Tanrının Eli ile destenden taşlarını seç.' };
    if (s.ucKagit) return { ok: false, error: 'Önce Üç Kağıtçı\'dan bir taş seç.' };
    if (s.phase !== 'meld') return { ok: false, error: 'Şu an açılım aşamasında değilsin.' };
    const sel = this._tilesByIds(ids);
    if (!sel.tiles) return { ok: false, error: sel.error };
    const tiles = sel.tiles;
    if (tiles.length !== ids.length) return { ok: false, error: 'Seçim geçersiz.' };
    if (tiles.length === 0) return { ok: false, error: 'Önce elinden taş seç.' };
    if (tiles.some(t => t.jokerTile))
      return { ok: false, error: 'Deste jokeri gruba giremez — elde etkisini gösterir, istersen discard edilir (-100).' };
    // Terzi'nin İğnesi BOSS Koşulu (Grup F): dikili taş bu tur açılıma giremez
    if (tiles.some(t => t.bossSewn))
      return { ok: false, error: '👹 İğne bu taşı dikti — bu tur açılımda kullanılamaz (tur bitince serbest kalır).' };
    if (tiles.some(t => t.curseTile) && !this.curseWild())
      return { ok: false, error: 'Lanet Taşı hiçbir gruba giremez; atabilirsin.' };
    { const g = this._cocukGate(tiles); if (g) return g; }
    { const g = this._vipStageGate(tiles); if (g) return g; }   // VIP Grup — boss kısıtları

    /* P55 · Grup A (bug) — TERS TAŞ DENEMEDE AÇILIYORDU. Eskiden yüz burada,
       grup DENETLENMEDEN önce açılıyordu: geçersiz bir deneme
       ("Geçersiz grup") bile taşı kalıcı olarak ifşa ediyordu. Denetim
       zaten gerçek renk+sayıyla yapılır (resolveCombo); yüz yalnız sahneleme
       BAŞARILI olunca açılır (aşağıda, `_revealTiles`). */
    const freeColors = this._freePerColors();
    // Grup A: okey, ıstakada bırakıldığı hücreye göre değer alır
    let res = resolveCombo(tiles, (t) => this.isOkeyTile(t), freeColors, this._posOpts());
    /* ANOMALİ — kayan taş o raund iki sayı gibi sayılır: grup tutmazsa alternatif sayılarla denenir */
    const anoms = !res ? tiles.filter((t) => t.anomAlt != null).slice(0, 3) : [];
    for (let m = 1; !res && m < (1 << anoms.length); m++) {
      const flip = anoms.filter((_, k) => m & (1 << k));
      const swap = () => flip.forEach((t) => { if (t.tmpOrig == null) t.tmpOrig = t.number; const x = t.number; t.number = t.anomAlt; t.anomAlt = x; });
      swap();
      res = resolveCombo(tiles, (t) => this.isOkeyTile(t), freeColors, this._posOpts());
      if (!res) swap();   // tutmadı: geri al (tuttuysa taş o sayıda kalır, diğeri alternatif olur)
    }
    if (!res) res = this._gmAltCombo(tiles);   // VIP Grup — Game Master'ın Projeleri (Evrensel / Modüler / Sınırsız)
    if (!res) return { ok: false, error: 'Geçersiz grup — Per, Sıralı veya Çift kurallarına uymuyor.' };
    const type = res.type;
    { const g = this._vipTypeGate(type); if (g) return g; }   // VIP Grup — Şartname: yasak tür

    const mode = type === 'cift' ? 'cift' : 'per';
    if (s.turnMode && s.turnMode !== mode && !this.hasActive('ucuncuTeker') && !this._gmProj('open'))
      return {
        ok: false,
        error: s.turnMode === 'cift'
          ? 'Bu turda Çift açılımı başlattın — Per/Sıralı ile karıştırılamaz.'
          : 'Bu turda Per/Sıralı açılımı başlattın — Çift ile karıştırılamaz.',
      };

    if (!s.turnMode) s.turnMode = mode;

    s.hand = s.hand.filter(t => !tiles.includes(t));
    // Grup E: okey, yerine geçtiği taşın sırasında görünsün
    const ordered = orderComboTiles(type, tiles, res.values, (t) => this.isOkeyTile(t));
    s.staged.push({ type, tiles: ordered, values: res.values, usedOkey: res.usedOkey });
    this._revealTiles(tiles);   // P55 · Grup A — açılan taş doğal olarak görünür
    return { ok: true, type };
  },

  /* P55 · Grup A — Üç Kağıtçı'nın ters taşını açar (masaya inince, atılınca).
     `_revealTiles(tiles, true)` açmadan önceki hâli döndürür (geri alma için). */
  _revealTiles(tiles) {
    const was = [];
    for (const t of tiles || []) {
      if (t && t.faceDown) {
        was.push([t, !!t.faceDownFresh, !!t.fog]);
        delete t.faceDown; delete t.faceDownFresh; delete t.fog;
      }
    }
    return was;
  },
  _restoreFaceDown(was) {
    for (const [t, fresh, fog] of was || []) {
      t.faceDown = true; if (fresh) t.faceDownFresh = true; if (fog) t.fog = true;
    }
  },

  /* Çoklu seçim açma: seçim tek kombinasyon değilse otomatik parçalara
     ayırıp hepsini sahneler (tek tıkla çoklu açılım — kullanıcı isteği) */
  stageSelection(ids) {
    const r = this._stageSelection(ids);
    const s = this.state;
    if (!r.ok && this.cocukFog() && /^Geçersiz grup|aynı turda açılamaz/.test(r.error || '')) {
      s.cocuk.tries = (s.cocuk.tries || 0) + 1;
      const left = Math.max(0, COCUK.fogTries - s.cocuk.tries);
      r.error = `🧸 Sis: grup tutmadı — ${left ? left + ' deneme kaldı' : 'bu tur deneme hakkın bitti'}.`;
      r.fogTry = true;
    }
    return r;
  },
  _stageSelection(ids) {
    const s = this.state;
    const asOne = this.stageCombo(ids); // önce bütün olarak dene (okey çözümü dahil)
    if (asOne.ok) return { ok: true, count: 1 };
    if (!asOne.error || !asOne.error.startsWith('Geçersiz grup')) return asOne;

    const tiles = this._tilesByIds(ids).tiles || [];   // Grup F: cakisan id guvenli
    if (tiles.length !== ids.length) return { ok: false, error: 'Seçim geçersiz.' };
    const groups = this._partitionCombos(tiles, false, this._oraclePrefer());
    if (!groups) {
      // Seçim ancak Çift + Per/Sıralı KARIŞIK bölünebiliyorsa daha net hata ver
      if (!this.hasActive('ucuncuTeker') && this._partitionCombos(tiles, true))
        return { ok: false, error: 'Çift ile Per/Sıralı aynı turda açılamaz — seçimi ikiye böl.' };
      return asOne; // parçalanamadı — orijinal hata gösterilsin
    }
    const before = s.staged.length;
    /* P55 · Grup A: bölmenin bir parçası reddedilirse sahnelenen parçalar
       geri alınır — onların ters taşları da yeniden kapanır (deneme ifşa etmez). */
    const hidden = tiles.filter(t => t.faceDown).map(t => [t, !!t.faceDownFresh, !!t.fog]);
    for (const g of groups) {
      const r = this.stageCombo(g.map(t => t.id));
      if (!r.ok) {
        while (s.staged.length > before) this.unstage(s.staged.length - 1);
        this._restoreFaceDown(hidden);
        return r;
      }
    }
    return { ok: true, count: groups.length };
  },

  /* Seçimi geçerli kombinasyon gruplarına ayır — BACKTRACKING (Grup C, 2026-07-09).
     Eski greedy sürüm çakışan taşları yanlış gruba kaptırıyordu (örn. 6-6-6 Per
     + 7-8-9 Sıralı seçiminde per'in aynı renkteki 6'sı sıralıya çalınıp açılım
     bozuluyordu) ve artan tek taşları okeyle Çift'e bağlayıp "tür karışması"
     hatası üretiyordu. Yeni sürüm seçimi TAM kapsayan bir bölümleme arar:
     önce tur türüne uygun tek-tür çözüm (Per/Sıralı serbestçe karışır — GDD'de
     yalnız Çift ile Per/Sıralı karışımı yasak), Üçüncü Teker varsa (veya
     allowMixed bayrağıyla) karışık bölümleme de denenir. */
  /* P54 · Bölüm 1 · Madde 6 (bug) — KAHİN "4 TAŞLI SIRALI AÇ" TUTMUYORDU.
     Kök neden kehanet denetiminde DEĞİL, otomatik bölmedeydi: oyuncu
     kırmızı 4-5-6-7 + mavi/sarı/siyah 7'yi TEK seçimle açınca
     _partitionCombos ilk bulduğu geçerli bölmeyi alıyordu → 4-5-6 Sıralı +
     dört 7'li Per. Oyuncunun gözündeki 4'lü Sıralı masaya 3'lü iniyor,
     kehanet "tutmadı" deyip açılımı sıfırlıyordu. Aynısı "4 taşlı Per"
     (4'lü Per 3'lüye bölünüyordu) ve "2 Çift / 2 grup" için de
     geçerliydi. Artık bölücü, eşit derecede geçerli bölmeler arasından
     KEHANETİ TUTANI seçer; hiçbiri tutmuyorsa eskisi gibi ilkini alır. */
  _oraclePrefer() {
    const s = this.state;
    if (!this.bossOn() || s.boss.key !== 'kahin' || !s.bossOracle) return null;
    const size = (g) => g.use.length + g.okeyUse;
    const staged = s.staged || [];
    switch (s.bossOracle.key) {
      case 'siraliLong': return (sol) => sol.some(g => g.kind === 'sirali' && size(g) >= 4);
      case 'perFull': return (sol) => sol.some(g => g.kind === 'per' && size(g) >= 4);
      case 'cift2': return (sol) => staged.filter(c => c.type === 'cift').length
        + sol.filter(g => g.kind === 'cift').length >= 2;
      case 'combo2': return (sol) => staged.length + sol.length >= 2;
      default: return null;
    }
  },

  /* P90 — USTA'NIN OYUN ZEKÂSI. tools/expert_audit.js `candidatesX`/`bestX`
     (uzman bot) çekirdeğinin motor içi SAF kopyası: durum yazmaz, verilen taş
     dizisi üzerinde çalışır. Finaldeki rakip ve jokerdeki eş aynı çekirdeği
     kullanır. Çift açmaz (yalnız Per/Sıralı — tur türü karışmasın). */
  _orionCands(tiles) {
    const h = tiles.filter(t => !t.jokerTile);
    const okeys = h.filter(t => this.isOkeyTile(t));
    const plain = h.filter(t => !this.isOkeyTile(t));
    const out = [];
    const add = (ts, raw) => out.push({ tiles: ts, val: raw, okeyN: ts.filter(t => this.isOkeyTile(t)).length });
    const byNum = {};
    for (const t of plain) (byNum[t.number] = byNum[t.number] || []).push(t);
    for (const n of Object.keys(byNum).map(Number)) {
      const byCol = {};
      for (const t of byNum[n]) if (!byCol[t.color]) byCol[t.color] = t;
      const cols = Object.values(byCol);
      const subsets = [];
      const rec = (i, cur) => { if (cur.length >= 2) subsets.push([...cur]); for (let k = i; k < cols.length; k++) { cur.push(cols[k]); rec(k + 1, cur); cur.pop(); } };
      rec(0, []);
      for (const sub of subsets) for (let o = 0; o <= Math.min(okeys.length, 2); o++) {
        const size = sub.length + o;
        if (size < 3 || size > 4) continue;
        add(sub.concat(okeys.slice(0, o)), n * size);
      }
    }
    const byCol = {};
    for (const t of plain) (byCol[t.color] = byCol[t.color] || []).push(t);
    for (const col of Object.keys(byCol)) {
      const have = {};
      for (const t of byCol[col]) if (!have[t.number]) have[t.number] = t;
      for (let a = 1; a <= 11; a++) for (let b = a + 2; b <= 13; b++) {
        const ts = []; let need = 0, okk = true;
        for (let n = a; n <= b; n++) { if (have[n]) ts.push(have[n]); else if (++need > Math.min(okeys.length, 2)) { okk = false; break; } }
        if (!okk || !ts.length || ts.length + need < 3) continue;
        let raw = 0; for (let n = a; n <= b; n++) raw += n;
        add(ts.concat(okeys.slice(0, need)), raw);
      }
    }
    return out;
  },
  _orionBest(tiles, nodeCap = 6000) {
    const cands = this._orionCands(tiles).sort((a, b) => b.val / b.tiles.length - a.val / a.tiles.length || b.val - a.val);
    const table = CARPAN_TABLE.per;
    const okeyAll = tiles.filter(t => !t.jokerTile && this.isOkeyTile(t));
    let best = { score: 0, set: [] }, nodes = 0;
    const used = new Set();
    const rec = (i, set, raw) => {
      if (++nodes > nodeCap) return;
      if (set.length) {
        const sc = raw * table[Math.min(set.length, 7) - 1];
        if (sc > best.score) best = { score: sc, set: set.map(c => ({ tiles: [...c.tiles], val: c.val })) };
      }
      for (let k = i; k < cands.length; k++) {
        const c = cands[k];
        if (c.tiles.some(t => !this.isOkeyTile(t) && used.has(t.id))) continue;
        const free = okeyAll.filter(t => !used.has(t.id)).slice(0, c.okeyN);
        if (free.length < c.okeyN) continue;
        const real = c.tiles.filter(t => !this.isOkeyTile(t)).concat(free);
        real.forEach(t => used.add(t.id));
        set.push({ tiles: real, val: c.val });
        rec(k + 1, set, raw + c.val);
        set.pop();
        real.forEach(t => used.delete(t.id));
        if (nodes > nodeCap) return;
      }
    };
    rec(0, [], 0);
    return best;
  },
  _orionCombo(tiles) {
    const res = resolveCombo(tiles, (t) => this.isOkeyTile(t), this._freePerColors(), {});
    if (!res || res.type === 'cift') return null;
    return { type: res.type, tiles: orderComboTiles(res.type, tiles, res.values, (t) => this.isOkeyTile(t)),
      values: res.values, usedOkey: res.usedOkey, owner: 'orion' };
  },
  _orionWants(hand, tile) {
    if (!tile || tile.jokerTile || tile.ghost) return 0;
    return Math.max(0, this._orionBest([...hand, tile], 3000).score - this._orionBest(hand, 3000).score);
  },

  /* P90 — finalde Orion ile yarış açık mı (Ferman/boss kapalıysa yarış yok) */
  _raceOn() {
    const s = this.state;
    return !!(s && s.boss && s.boss.key === 'orion' && s.boss.final && this.isBossRound() && this.bossOn());
  },
  /* Raund başı: Orion desteden 21 taş alır (spec §2.1, §3.2) */
  _orionDeal() {
    const s = this.state;
    s.orionHand = s.deck.splice(0, Math.min(ORION_HAND, s.deck.length));
    s.orionScore = 0; s.orionDrop = null; s.orionDropFresh = false;
    s.orionLast = null; s.orionDebt = 0; s.orionHandDone = false;
  },
  _orionClear() {
    const s = this.state;
    s.orionHand = []; s.orionScore = 0; s.orionDrop = null; s.orionDropFresh = false;
    s.orionLast = null; s.orionDebt = 0; s.orionHandDone = false;
  },
  /* Oyuncunun attığı taşlardan Orion'un işine en çok yarayanı (en fazla 1) */
  _orionTakeFrom(picks) {
    const s = this.state;
    let best = null, gain = 0;
    for (const t of picks) {
      if (!s.discardPile.includes(t)) continue;
      const g = this._orionWants(s.orionHand, t);
      if (g > gain) { gain = g; best = t; }
    }
    if (!best) return null;
    s.discardPile.splice(s.discardPile.indexOf(best), 1);
    s.orionHand.push(best);
    return best;
  },
  /* USTA'NIN TURU — oyuncu attıktan SONRA oynar (okeyde sıradaki oyuncu).
     mode 'race': puanı s.orionScore'a, 1 taş atar. mode 'partner': puanı
     oyuncuya (Task 7). Açılımlar s.prevOpen'a eklenir: oyuncu sonraki tur
     işleyebilir (spec §2.3-3). */
  _orionTurn(events, mode, picks) {
    const s = this.state;
    const took = this._orionTakeFrom(picks || []);
    if (took) events.push(`🎩 Orion attığın ${COLOR_TR[took.color]} ${took.number} taşını aldı`);
    // çekiş: oyuncunun bir sonraki çekişi önceliklidir (spec §5 deste)
    const reserve = 5 + (s.permDraw || 0);
    const n = Math.max(0, Math.min(ORION_DRAW[mode] || 1, s.deck.length - reserve));
    if (n) s.orionHand.push(...s.deck.splice(0, n));
    const b = this._orionBest(s.orionHand);
    let gain = 0;
    const opened = [];
    for (const g of b.set) {
      const c = this._orionCombo(g.tiles);
      if (!c) continue;
      const ids = new Set(c.tiles.map(t => t.id));
      s.orionHand = s.orionHand.filter(t => !ids.has(t.id));
      opened.push(c);
    }
    if (opened.length) {
      const raw = opened.reduce((a, c) => a + c.tiles.reduce((x, t) => x + (c.values.get(t.id) ?? t.number), 0), 0);
      gain = mode === 'race' ? this._orionRaceGain(opened, raw) : this._partnerScore(opened, raw);
      s.prevOpen.push(...opened);
    }
    if (mode === 'race') {
      if (s.orionDrop) { s.discardPile.push(s.orionDrop); s.orionDrop = null; }
      const junk = this._orionJunk(s.orionHand);
      if (junk) {
        s.orionHand = s.orionHand.filter(t => t !== junk);
        s.orionDrop = junk; s.orionDropFresh = true;
        this._revealTiles([junk]);
      }
      s.orionScore += gain;
      if (!s.orionHand.length) {
        s.orionScore *= 2; s.orionHandDone = true;
        events.push(`🎩 Orion elini bitirdi: "Okey bitti!" — puanı ×2 (${s.orionScore})`);
        s.maxTurns = s.turn;                        // raund bu tur biter
      }
      s.target = Math.max(s.orionFloor || ORION_FLOOR, s.orionScore);   // denetim BE-19 — raund başı tabanı
      if (opened.length) events.push(`🎩 Orion ${opened.length} açılım yaptı: +${gain} (toplam ${s.orionScore})`);
    } else if (gain) {
      s.score += gain;
      events.push(`🎩 Orion (eşin) ${opened.length} açılım yaptı: +${gain} puan sana`);
    }
    if (mode === 'partner' && opened.length && s.sideBet && !s.sideBet.resolved) this._sideTrackMeld(opened);   // denetim3 #39
    s.orionLast = { opened: opened.length, gain, took };
  },
  /* Finaldeki Orion'un kazancı: ham × kombinasyon çarpanı × tur çarpanı
     + kaptığı çırağın katkısı (Task 4 — `_orionBeltGain`). */
  _orionRaceGain(opened, raw) {
    const s = this.state;
    const tm = ORION_TURN_MULT[Math.min(s.turn, ORION_TURN_MULT.length) - 1];
    const base = raw * CARPAN_TABLE.per[Math.min(opened.length, 7) - 1] * tm;
    return Math.round(base + (this._orionBeltGain ? this._orionBeltGain(opened) : 0));
  },
  /* Atılacak taş: çıkınca Orion'un en iyi açılım puanını EN AZ düşüren
     (eşitlikte düşük sayılı) — her aday için tek arama. */
  _orionJunk(hand) {
    const base = this._orionBest(hand, 3000).score;
    let best = null, bestLoss = Infinity;
    for (const t of hand) {
      if (this.isOkeyTile(t) || t.jokerTile) continue;
      const loss = base - this._orionBest(hand.filter(x => x !== t), 3000).score;
      if (loss < bestLoss || (loss === bestLoss && best && t.number < best.number)) { best = t; bestLoss = loss; }
    }
    return best;
  },
  /* Final başında kapılacak joker: puan jokerleri içinden en yüksek nadirlik,
     eşitlikte soldaki (Lady yıldızı adaylarıyla aynı "puan veren" ölçütü). */
  _pickStolen() {
    const s = this.state;
    const rar = ['common', 'rare', 'epic', 'legendary', 'mythic', 'final'];
    const cand = s.jokers.filter(j => j.key !== 'orion' && this._recsOf(j).some(r =>
      typeof JOKER_DEFS[r.key]?.effect === 'function' || STAR_SCORE_KEYS.includes(r.key)));
    if (!cand.length) return null;
    return cand.reduce((a, j) => rar.indexOf(j.rarity) > rar.indexOf(a.rarity) ? j : a);
  },
  /* combos'u oyuncu açmış gibi iki kez hesapla: jokersiz / yalnız onlyId ile.
     _calcOpeningRaw SAF; s.staged/islemeler/turnMode geçici değişir, geri alınır. */
  _partnerCalc(combos, onlyId) {
    const s = this.state;
    const keep = [s.staged, s.islemeler, s.turnMode];
    s.staged = combos; s.islemeler = []; s.turnMode = 'per';
    try {
      const run = (id) => () => { this._calcOnlyId = id; try { return this._calcOpeningRaw(); } finally { this._calcOnlyId = null; } };
      const [none, withJ] = this._calcTwice(run(-1), run(onlyId == null ? -1 : onlyId));
      return { none, withJ };
    } finally { [s.staged, s.islemeler, s.turnMode] = keep; }
  },
  _orionBeltGain(opened) {
    const s = this.state;
    if (s.orionBeltId == null || !s.jokers.some(j => j.id === s.orionBeltId)) return 0;
    const { none, withJ } = this._partnerCalc(opened, s.orionBeltId);
    return Math.max(0, withJ.final - none.final);
  },
  /* ===== P90 · KEMER BAĞLA (spec §3.1; eski adı Çırak Yetiştir) — Orion'un
     Kemeri: ★ ×1.5 → 3 raundda ★★ ×2 → 6 raundda (Orion'un ömrü) ★★★ ×4, süresiz (P105; eski 2 / 4) ===== */
  _orionJokerOn() {
    return !this.state.jokersDisabled && this.state.jokers.some(j => j.key === 'orion')
      && !(this._raceOn && this._raceOn());
  },
  beltOptions() {
    return this.state.jokers.filter(j => j.key !== 'orion' && j.beltStars !== 3);
  },
  beltNeedsPick() {
    const s = this.state;
    if (!this._orionJokerOn()) return false;
    if (s.beltId != null && s.jokers.some(j => j.id === s.beltId)) return false;
    return this.beltOptions().length > 0;
  },
  /* P90e (kullanıcı 2026-10-12) — kemer RAUND BAŞINA 1 KEZ bağlanır/değiştirilir.
     Aynı raundda art arda değiştirip bütün jokerlere ★ (×1.5) dağıtmak açığıydı
     (bırakılan joker yıldızını korur). Kemerde geçerli joker YOKSA (★★★ olup
     ayrıldı / satıldı) yeni seçim serbesttir — bu bir değişiklik sayılmaz. */
  beltLocked() {
    const s = this.state;
    const has = s.beltId != null && s.jokers.some(j => j.id === s.beltId);
    return has && s.beltPickedRound === (s.roundSerial || 0);
  },
  setBelt(id) {
    const s = this.state;
    if (!this._orionJokerOn()) return { ok: false, error: 'Orion jokerin yok.' };
    const j = this.beltOptions().find(x => x.id === id);
    if (!j) return { ok: false, error: 'Bu joker kemere bağlanamaz.' };
    if (s.beltId === id) return { ok: true };
    if (this.beltLocked()) return { ok: false, error: 'Kemeri bu raund zaten bağladın — sonraki raund değiştirebilirsin.' };
    s.beltPickedRound = s.roundSerial || 0;
    s.beltId = id;
    j.beltStars = Math.max(j.beltStars || 0, 1);
    j.beltRounds = 0;                       // yeni çıraklık sıfırdan (spec §3.1)
    return { ok: true };
  },
  /* Raund sonu (yaşlanmadan ÖNCE): çırak ilerler, unvan duyurulur. */
  _beltRoundEnd(notes) {
    const s = this.state;
    if (!this._orionJokerOn()) return;
    const j = s.jokers.find(x => x.id === s.beltId);
    if (!j) { s.beltId = null; return; }
    j.beltRounds = (j.beltRounds || 0) + 1;
    if (j.beltRounds >= BELT_FULL_AT && j.beltStars < 3) {
      j.beltStars = 3; s.beltId = null;
      notes.push(`🌟 ${j.name} ORION'UN KEMERİ'nde! Etkisi ×${BELT_K[3]}, süresi hiç bitmez`);
    } else if (j.beltRounds >= BELT_TWO_AT && j.beltStars < 2) {
      j.beltStars = 2;
      notes.push(`⭐ ${j.name} kemerin 2. yıldızını yaktı (×${BELT_K[2]})`);
    }
  },
  /* ===== P90 · ORION'UN ISTAKASI (spec §3.2) — eşli okey ===== */
  _partnerOn() {
    return this._orionJokerOn() && this.state.status === 'playing';
  },
  /* eş puanı = taş puanı + k × (kemer jokerinin bu açılıma katkısı) — spec örneği:
     Medusa +3x kemer jokeri: 24 + 1.5 × 72 = 132 */
  /* PARTNER_MODE: 'belt' — ham + yalnız kemerdeki jokerin katkısı (P90 kararı); 'full' — eşin açılımı oyuncunun açılımı
     gibi TÜM jokerlerin çarpanıyla puanlanır (kullanıcı 2026-10-29: "Zincir'den hiç yararlanamadı, çarpansız açılım"). */
  _partnerScore(opened, raw) {
    const s = this.state;
    if (PARTNER_MODE === 'full') {
      const keep = [s.staged, s.islemeler, s.turnMode];
      s.staged = opened; s.islemeler = []; s.turnMode = 'per';
      try { const full = this._calcOpening().final; return Math.max(raw, Math.round(raw + PARTNER_SHARE * (full - raw))); } finally { [s.staged, s.islemeler, s.turnMode] = keep; }
    }
    const ap = s.jokers.find(j => j.id === s.beltId);
    if (!ap) return raw;
    const { none, withJ } = this._partnerCalc(opened, ap.id);
    return Math.round(raw + this._rankK(ap) * Math.max(0, withJ.final - none.final));
  },
  takeOrionDrop() {
    const s = this.state;
    if (!this._raceOn()) return { ok: false, error: 'Masada Orion yok.' };
    if (s.phase !== 'meld') return { ok: false, error: 'Orion\'un taşını tur başında alabilirsin.' };
    if (!s.orionDrop || !s.orionDropFresh) return { ok: false, error: 'Alınacak taş yok.' };
    /* "Çekişlerinden biri yerine" (spec §2.3-2): bu tur çektiğin ve hâlâ
       elinde duran son taş desteye geri döner (finalde ıstaka hep dolu —
       30 taş). Hepsini kullandıysan yer varsa sonraki çekiş 1 azalır. */
    const back = [...(s.turnDrawnIds || [])].reverse()
      .map(id => s.hand.find(t => t.id === id)).find(t => t && !t.ghost);
    let returned = null;
    if (back) {
      s.hand = s.hand.filter(t => t !== back);
      s.deck.unshift(back);
      returned = back;
    } else if (this.realHandCount() >= MAX_HAND) return { ok: false, error: 'Istakan dolu.' };
    else s.orionDebt = 1;
    const got = s.orionDrop;
    s.hand.push(got);
    s.orionDrop = null; s.orionDropFresh = false;
    return { ok: true, tile: got, returned };
  },
  orionState() {
    const s = this.state;
    const mode = this._raceOn() ? 'race' : (this._partnerOn && this._partnerOn() ? 'partner' : null);
    if (!mode) return null;
    return { mode, handCount: (s.orionHand || []).length, score: s.orionScore || 0, drop: mode === 'race' && s.orionDropFresh ? s.orionDrop : null,
      last: s.orionLast, target: mode === 'race' ? Math.max(s.orionFloor || ORION_FLOOR, s.orionScore || 0) : null };   // denetim BE-19
  },

  _partitionCombos(tiles, allowMixed, prefer) {
    const okeyFn = (t) => this.isOkeyTile(t);
    const free = this._freePerColors();
    const normals = tiles.filter(t => !okeyFn(t));
    const okeyTiles = tiles.filter(okeyFn);
    let nodes = 0; // güvenlik: patolojik seçimde aramayı kes

    // first'ü içeren tüm geçerli grup adayları (kind, use, okeyUse)
    const candidatesFor = (first, others, okeyN, modes) => {
      const out = [];
      if (modes.cift) {
        /* GRUP J (2026-09-06): renk-serbest taş (taşlaşmış / Su Taşı) her
           renkle eşleşir. Ayrıca TÜM eşler ayrı aday olarak üretilir —
           eskiden yalnız ilk eş deneniyordu ve yanlış eş seçilince arama
           çözümü bulamadan tıkanıyordu. */
        const twins = others.filter(t => t.number === first.number
          && (isColorWild(first) || isColorWild(t) || t.color === first.color));
        for (const twin of twins) out.push({ kind: 'cift', use: [first, twin], okeyUse: 0 });
        if (okeyN >= 1) out.push({ kind: 'cift', use: [first], okeyUse: 1 });
      }
      if (modes.per) {
        const sameNum = others.filter(t => t.number === first.number);
        const subs = [];
        const build = (idx, cur) => {
          subs.push([...cur]);
          if (cur.length >= 3) return; // per en fazla 4 taş (first + 3)
          for (let i = idx; i < sameNum.length; i++) {
            const t = sameNum[i];
            /* GRUP J: renk çakışması denetimi renk-serbest taşları ATLAR
               (perColorsOk ile aynı kural). */
            if (!isColorWild(t) && free !== true && t.color !== free &&
                [first, ...cur].some(p => !isColorWild(p) && p.color === t.color
                  && p.color !== free)) continue;
            cur.push(t); build(i + 1, cur); cur.pop();
          }
        };
        build(0, []);
        for (const sub of subs)
          for (let k = 0; k <= okeyN; k++) {
            const size = 1 + sub.length + k;
            if (size >= 3 && size <= 4) out.push({ kind: 'per', use: [first, ...sub], okeyUse: k });
          }
      }
      if (modes.sirali) {
        /* GRUP J: renk-serbest taş diziye HER renkte girer. `first` de
           serbestse dizinin rengi belirsizdir — bu yüzden seçimdeki her
           gerçek renk ayrı bir referans olarak denenir. */
        const refColors = isColorWild(first)
          ? [...new Set(others.filter(t => !isColorWild(t)).map(t => t.color))]
          : [first.color];
        if (!refColors.length) refColors.push(first.color);
        for (const rc of refColors) {
          const byNum = new Map(); // sayı → ilk uygun kopya (kopyalar simetrik)
          for (const t of others)
            if ((isColorWild(t) || t.color === rc) && t.number !== first.number
                && !byNum.has(t.number))
              byNum.set(t.number, t);
          for (let start = Math.max(1, first.number - 12); start <= first.number; start++) {
            for (let end = Math.max(first.number, start + 2); end <= Math.min(13, start + 12); end++) {
              const use = [first];
              let need = 0;
              for (let n = start; n <= end; n++) {
                if (n === first.number) continue;
                const t2 = byNum.get(n);
                if (t2) use.push(t2); else need++;
              }
              if (need <= okeyN) out.push({ kind: 'sirali', use, okeyUse: need });
            }
          }
        }
      }
      return out;
    };

    const solve = (modes) => {
      let found = null, firstSol = null;
      const search = (rest, okeyN, acc) => {
        if (found || ++nodes > 150000) return;
        if (!rest.length) {
          if (okeyN === 0) {
            const sol = acc.map(g => ({ kind: g.kind, use: [...g.use], okeyUse: g.okeyUse }));
            if (!firstSol) firstSol = sol;
            // prefer yoksa ilk çözüm yeter; varsa tutan bulunana dek aranır
            if (!prefer || prefer(sol)) found = sol;
          }
          return;
        }
        const first = rest[0];
        const others = rest.slice(1);
        for (const cand of candidatesFor(first, others, okeyN, modes)) {
          const used = new Set(cand.use);
          acc.push(cand);
          search(rest.filter(t => !used.has(t)), okeyN - cand.okeyUse, acc);
          acc.pop();
          if (found) return;
        }
      };
      search(normals, okeyTiles.length, []);
      return found || firstSol;
    };

    // Tercih sırası: mevcut tur türüyle uyumlu tek-tür çözüm önce
    const perSirali = { per: true, sirali: true, cift: false };
    const ciftOnly = { per: false, sirali: false, cift: true };
    const tryOrder = this.state.turnMode === 'cift' ? [ciftOnly, perSirali] : [perSirali, ciftOnly];
    let sol = null;
    for (const m of tryOrder) { sol = solve(m); if (sol) break; }
    if (!sol && (allowMixed || this.hasActive('ucuncuTeker')))
      sol = solve({ per: true, sirali: true, cift: true });
    if (!sol) return null;
    // okey taşlarını gruplara sırayla dağıt
    const pool = [...okeyTiles];
    return sol.map(g => [...g.use, ...pool.splice(0, g.okeyUse)]);
  },

  unstage(index) {
    const s = this.state;
    if (s.phase !== 'meld') return;
    const combo = s.staged.splice(index, 1)[0];
    if (combo) this._toWorld(combo.tiles, combo.world);
    if (s.staged.length === 0) s.turnMode = null;
    else if (!s.staged.some(c => c.type === 'cift')) s.turnMode = 'per';
    else if (s.staged.every(c => c.type === 'cift')) s.turnMode = 'cift';
  },

  /* İşleme (GDD 3.7): önceki turun açık kombinasyonuna elden taş ekle */
  /* P103 (kullanıcı raporu: "sarı 7'yi işledim ama doğru yerine koymadı") — KÖK NEDEN:
     işlenen taşlar grubun SONUNA itiliyordu (8 9 10 + 7 → "8 9 10 7"). Sıralı / Per
     işlemeden sonra gruba göre yeniden dizilir: önizleme (UI) ve onay (confirmMelds)
     bu yardımcıyı kullanır. Dönüş: { tiles (dizili), added (işlenen id kümesi), values }. */
  islemeLayout(comboIndex) {
    const s = this.state;
    const c = s.prevOpen[comboIndex];
    if (!c) return null;
    const list = s.islemeler.filter(e => e.comboIndex === comboIndex);
    if (!list.length) return { tiles: [...c.tiles], added: new Set(), values: c.values };
    const vals = new Map(c.values || []);
    for (const e of list) for (const [k, v] of (e.values || [])) vals.set(k, v);
    const added = new Set(list.flatMap(e => e.tiles.map(t => t.id)));
    const all = [...c.tiles, ...list.flatMap(e => e.tiles)];
    const tiles = (c.type === 'sirali' || c.type === 'per') ? orderComboTiles(c.type, all, vals, (t) => this.isOkeyTile(t)) : all;
    return { tiles, added, values: vals };
  },

  /* İşleme önizlemesi (kullanıcı 2026-12-03): seçili taşlar bu gruba eklense dizilim ne olur — yan etkisiz.
     Dönüş islemeLayout gibi; `ghost`: önizlenen (henüz eklenmemiş) taşların id kümesi. Eklenemiyorsa null. */
  islemePreview(comboIndex, ids) {
    if (!this.canIslemeWith(comboIndex, ids)) return null;
    const s = this.state;
    const c = s.prevOpen[comboIndex];
    const lay = this.islemeLayout(comboIndex);
    const tiles = this._tilesByIds(ids).tiles || [];
    const all = [...lay.tiles, ...tiles];
    const res = resolveCombo(all, (t) => this.isOkeyTile(t), this._freePerColors());
    const vals = new Map(lay.values || []);
    for (const [k, v] of (res.values || [])) if (!vals.has(k)) vals.set(k, v);
    const ordered = (c.type === 'sirali' || c.type === 'per') ? orderComboTiles(c.type, all, vals, (t) => this.isOkeyTile(t)) : all;
    return { tiles: ordered, added: lay.added, ghost: new Set(tiles.map((t) => t.id)), values: vals };
  },

  addIsleme(comboIndex, ids, opts) {
    const s = this.state;
    if (s.phase !== 'meld') return { ok: false, error: 'Şu an açılım aşamasında değilsin.' };
    const combo = s.prevOpen[comboIndex];
    if (!combo) return { ok: false, error: 'İşlenecek grup bulunamadı.' };
    if (combo.type === 'cift') return { ok: false, error: 'Çift genişletilemez — işleme Per/Sıralı içindir.' };
    /* Bungie Gum (Playtest 10): taşları sakızla ele geri çekilen açılım
       KAPANMIŞ sayılır — masada açık durmadığı için işlenemez. */
    if (combo.gumClosed)
      return { ok: false, error: '🍬 Bu açılımın taşları sakızla elinize döndü — grup kapandı, işleme yapılamaz.' };
    const tiles = this._tilesByIds(ids).tiles || [];   // Grup F: cakisan id guvenli
    if (!tiles.length || tiles.length !== ids.length) return { ok: false, error: 'Önce elinden taş seç.' };
    if (tiles.some(t => t.jokerTile))
      return { ok: false, error: 'Deste jokeri işlemeye eklenemez.' };
    // Not: işleme, o turun açılım türünden bağımsızdır — önceki turun açık
    // kombinasyonuna ekleme her zaman denenebilir (kullanıcı kararı, 2026-07).

    // mevcut + önceki işlemeler + yeni taşlar birlikte geçerli kalmalı
    const already = s.islemeler.filter(e => e.comboIndex === comboIndex).flatMap(e => e.tiles);
    const merged = [...combo.tiles, ...already, ...tiles];
    const limit = combo.type === 'per' ? 4 : 13; // Sıralı sınırsız (madde 23, doğal maks 13)
    if (merged.length > limit)
      return { ok: false, error: `Bu grup en fazla ${limit} taşa çıkabilir.` };
    const res = resolveCombo(merged, (t) => this.isOkeyTile(t), this._freePerColors(),
      { forceStart: opts?.forceStart });
    if (!res || res.type !== combo.type)
      return { ok: false, error: 'Eklenen taşlar grubu geçerli tutmuyor.' };

    /* Grup A — işlemede de okeyin değerini oyuncu belirler. Istaka konumu
       burada anlam taşımadığından (grup tepside duruyor) birden fazla
       geçerli diziliş varsa UI'a seçenek döndürülür. */
    if (opts?.forceStart == null && res.usedOkey && (res.altStarts?.length || 0) > 1
        && tiles.some(t => this.isOkeyTile(t))) {
      const color = merged.find(t => !this.isOkeyTile(t))?.color;
      const L = merged.length;
      const fixed = merged.filter(t => !this.isOkeyTile(t)).map(t => t.number);
      const choices = res.altStarts.map(st => {
        const win = []; for (let i = 0; i < L; i++) win.push(st + i);
        const miss = win.filter(n => !fixed.includes(n));
        return { start: st, miss, label: miss.map(n => `${COLOR_TR[color]} ${n}`).join(' + ') };
      });
      /* kullanıcı 2026-10-29 — pencere sıranın taşlarını ve okeyin oturabileceği boş yerleri gösterir */
      return { ok: false, needChoice: true, comboIndex, ids: [...ids], choices, color, fixed: [...new Set(fixed)].sort((a, b) => a - b), len: L,
        error: 'Okey hangi taşın yerine geçsin?' };
    }

    const addSum = tiles.reduce((a, t) => {
      const v = res.values.get(t.id) ?? t.number;
      return a + v + (t.bonus || 0) + this._hipnoBonus(t, v);
    }, 0);
    s.hand = s.hand.filter(t => !tiles.includes(t));
    // Grup E: işlenen taşlar da atanan değerlerine göre dizilir (okey doğru yerde)
    const orderedAdd = orderComboTiles(res.type, tiles, res.values, (t) => this.isOkeyTile(t));
    s.islemeler.push({ comboIndex, tiles: orderedAdd, addSum, usedOkey: res.usedOkey, values: res.values });
    this._revealTiles(tiles);   // P55 · Grup A — işlenen ters taş masada "?" kalmaz
    return { ok: true };
  },

  /* PLAYTEST 17 · GRUP A/1 — SEÇİLİ TAŞLAR BU KOMBİNASYONA GİRER Mİ?
     `canIsleme` yalnız "elde bir fırsat VAR MI" sorusunu yanıtlar; UI ise
     kullanıcı kararı gereği (2026-08-28) "+ İşle" düğmesini ancak ELDEKİ
     SEÇİM gerçekten işlenebiliyorken çizer — böylece bar hiçbir zaman
     sürekli pasif (gri) bir düğme taşımaz. Bu yardımcı, addIsleme'nin
     doğrulama adımlarını YAN ETKİSİZ tekrar eder. */
  canIslemeWith(comboIndex, ids) {
    const s = this.state;
    if (s.phase !== 'meld') return false;
    if (!Array.isArray(ids) || !ids.length) return false;
    const combo = s.prevOpen[comboIndex];
    if (!combo || combo.type === 'cift' || combo.gumClosed) return false;
    const tiles = this._tilesByIds(ids).tiles || [];
    if (tiles.length !== ids.length) return false;
    if (tiles.some(t => t.jokerTile)) return false;
    const already = s.islemeler.filter(e => e.comboIndex === comboIndex).flatMap(e => e.tiles);
    const merged = [...combo.tiles, ...already, ...tiles];
    const limit = combo.type === 'per' ? 4 : 13;
    if (merged.length > limit) return false;
    const res = resolveCombo(merged, (t) => this.isOkeyTile(t), this._freePerColors());
    return !!res && res.type === combo.type;
  },

  /* Elde bu kombinasyona gerçekten işlenebilecek taş var mı?
     (UI, İşle butonunu yalnız o zaman gösterir — madde 22) */
  canIsleme(comboIndex) {
    const s = this.state;
    const combo = s.prevOpen[comboIndex];
    if (!combo || combo.type === 'cift' || combo.gumClosed) return false;
    const already = s.islemeler.filter(e => e.comboIndex === comboIndex).flatMap(e => e.tiles);
    const limit = combo.type === 'per' ? 4 : 13;
    if (combo.tiles.length + already.length >= limit) return false;
    const free = this._freePerColors();
    return s.hand.some(t => !t.jokerTile &&
      resolveCombo([...combo.tiles, ...already, t], (x) => this.isOkeyTile(x), free)?.type === combo.type);
  },

  /* ============================================================
     GRUP J (Playtest 6) — SON TURDA GEREKSİZ DISCARD'I ATLA
     Son turda (artık taş çekilmeyecek turda) atılan taş yalnızca üç şeye
     yarar: işlek RİSKİ (hep aleyhte), taşa BAĞLI joker bonusları ve turun
     kapanması. Kazanç zaten kesinleşmişse ya da taşa bağlı hiçbir bonus
     sonucu değiştiremiyorsa, oyuncuyu anlamsız bir tıklamaya zorlamıyoruz.
     "Akıllı ayırım" (kullanıcı kararı): taştan BAĞIMSIZ etkiler (Ayna Kral
     birikimi, Vampir birikimi, kurtarıcı jokerler) her hâlükârda raund sonu
     değerlendirmesinde çalışır — discard(null) bunları atlamaz. Ama At1k
     Avcısı / Ayna Kırığı gibi ATILAN TAŞA bağlı bonuslar seni hedefe
     ulaştırabiliyorsa discard yine istenir, çünkü orada gerçek bir karar var.
     ============================================================ */

  /* Son turda taşa bağlı bir joker en iyi ihtimalle ne kadar puan üretebilir? */
  _maxDiscardGain() {
    const s = this.state;
    if (s.jokersDisabled) return 0;
    let best = 0;
    const cand = s.hand.filter(t => !t.jokerTile && !t.sewn && !t.bossSewn);
    if (!cand.length) return 0;
    /* P61 — şu an taşa bağlı bir atma bonusu veren kart YOK (Atık Avcısı
       2026-09-10'da, Ayna Kırığı P31'de çıktı; ölü `islekReversed` yolu P61'de
       silindi). Fonksiyon, canSkipFinalDiscard / hopelessRound için bir
       genişleme noktası olarak kalır: yeni bir kart buraya eklenir. */
    return best;
  },

  /* Son turda discard'ı atlamak güvenli mi?
     Dönüş: { skippable, reason } */
  canSkipFinalDiscard() {
    const s = this.state;
    if (s.status !== 'playing' || s.phase !== 'discard')
      return { skippable: false };
    if (s.turn < s.maxTurns) return { skippable: false }; // yalnız SON tur
    // Kazanç kesin: atmanın tek etkisi işlek riski — gereksiz
    if (s.score >= s.target)
      return { skippable: true, reason: 'won' };
    // Kayıp kesin mi? Taşa bağlı en iyi ihtimal bile yetmiyorsa evet.
    /* P29 · Grup D: Vampir bankası artık discard fazında değil, son turun
       AÇILIMINDA ödeniyor — bu noktada açılım kararı çoktan verilmiştir,
       bu yüzden tavana bir vampir terimi eklenmez. */
    const ceiling = s.score + this._maxDiscardGain();
    if (ceiling < s.target)
      return { skippable: true, reason: 'lost' };
    // Taşa bağlı bir bonus hâlâ çevirebilir → gerçek karar, discard sunulsun
    return { skippable: false, reason: 'contested' };
  },

  /* Elde açılabilecek HERHANGİ bir kombinasyon var mı?
     Geçerli bir Sıralı (L≥3) her zaman geçerli bir 3'lü Sıralı içerir; 4'lü
     Per de geçerli bir 3'lü Per içerir; Çift zaten 2 taştır — bu yüzden tüm
     ikili ve üçlüleri taramak TAM bir kontroldür. */
  anyMeldPossible() {
    const s = this.state;
    const h = s.hand.filter(t => !t.jokerTile && !t.bossSewn);
    const free = this._freePerColors();
    const okFn = (t) => this.isOkeyTile(t);
    for (let i = 0; i < h.length; i++)
      for (let j = i + 1; j < h.length; j++) {
        if (resolveCombo([h[i], h[j]], okFn, free)) return true;
        for (let k = j + 1; k < h.length; k++)
          if (resolveCombo([h[i], h[j], h[k]], okFn, free)) return true;
      }
    return false;
  },

  /* ============================================================
     GRUP C (Playtest 7) — KAYIP KESİNSE DOĞRUDAN GAME OVER
     Son turda hedefe ulaşmanın matematiksel olarak hiçbir yolu kalmadıysa
     oyuncudan "Raundu Bitir" tıklaması istemeye gerek yok. Karar ancak şu
     koşulların HEPSİ sağlanınca kesin sayılır:
       · son turdayız ve puan hedefin altında
       · elde açılabilir hiçbir şey yok (açılım / işleme / okey takası)
       · envanterde tüketilebilir yok (biri sonucu çevirebilirdi)
       · bekleyen bir karar (Tüccar teklifi, Şeytan feda) yok
       · atılacak taşa bağlı en iyi ihtimal (Atık Avcısı, Ayna Kırığı,
         Vampir bankası) bile hedefi tutturmuyor
     Kurtarıcı jokerler (Pinky, Lanetli Kaptan, The World, Misunderstood)
     BU YOLDA DA çalışır: UI yalnız discard(null) çağrısını kendisi yapar,
     raundun gerçekten kaybedilip kaybedilmediğine normal akış karar verir.
     ============================================================ */
  /* ============================================================
     PLAYTEST 9 · GRUP I — RAUND KAYBI AKIŞI
     Kural: raund sonunda hedefe ulaşılamadıysa
       · sonucu çevirebilecek HİÇBİR şey yoksa → doğrudan Game Over
       · varsa → o etki OTOMATİK devreye girer; yetiyorsa raund kazanılır,
         yetmiyorsa yine Game Over
     Ekstra tıklama/onay yok.

     `_roundRescueConsumables()` envanterde sonucu GERÇEKTEN çevirebilecek
     kalemleri süzer. Eskiden `hopelessRound` envanterde HERHANGİ bir
     tüketilebilir varsa pes ediyordu; Kumbara ya da Heybe gibi raundla
     hiç ilgisi olmayan bir kart bile oyuncuya kaybedilmiş raundu elle
     kapattırıyordu. Üç sınıf var:
       'win'  → kendi başına raundu kazandırabilir (Derin Nefes: hedefi
                kalıcı %10 indirir; anında yeniden hesaplanır)
       'turn' → raundu uzatır, yeni bir şans verir (şu an ÜYESİ YOK —
                eski Nefes İksiri P28'de kaldırıldı; sınıf duruyor ki
                ileride bir kart eklenince tablo yeniden yazılmasın)
       'tile' → taşa dokunur, yeni bir açılım DOĞURABİLİR — otomatik
                oynanamaz (hangi taş, hangi renk oyuncunun kararı), bu
                yüzden yalnız "otomatik Game Over"u engeller
     ============================================================ */
  /* P28 · Grup F: `nefesIksiri: 'turn'` satırı SİLİNDİ — o kart artık
     yok. Yerine gelen Ferman raundu uzatmaz ve hedefi indirmez, yani
     kaybedilmiş bir raundu çeviremez; kurtarıcı listesine GİRMEZ. */
  RESCUE_CONSUM: {
    altinCanak: 'win',
    boya: 'tile', cekic: 'tile', tac: 'tile', zimpara: 'tile',
    kopyaci: 'tile', gumusVernik: 'tile', simyaSisesi: 'tile',
  },

  _roundRescueConsumables(kinds) {
    const s = this.state;
    const want = kinds || ['win', 'turn', 'tile'];
    return (s.consumables || [])
      .map((key, index) => ({ key, index, kind: this.RESCUE_CONSUM[key] }))
      .filter(c => c.kind && want.includes(c.kind));
  },

  hopelessRound() {
    const s = this.state;
    if (s.status !== 'playing') return false;
    if (s.turn < s.maxTurns) return false;
    if (s.score >= s.target) return false;
    // Grup I: yalnız sonucu çevirebilecek tüketilebilirler otomatik bitişi durdurur
    if (this._roundRescueConsumables().length) return false;
    if (s.tuccarOffer || s.seytanPending) return false;
    if (s.phase === 'meld') {
      if (s.staged.length || s.islemeler.length) return false;
      if (this.anyMeldPossible()) return false;
      if (s.prevOpen.some((c, i) => this.canIsleme(i))) return false;
      if (this.okeySwapOptions().length) return false;
    } else if (s.phase !== 'discard') {
      return false;
    }
    /* P29 · Grup D: Vampir bankası artık discard fazında değil, son turun
       AÇILIMINDA ödeniyor — bu noktada açılım kararı çoktan verilmiştir,
       bu yüzden tavana bir vampir terimi eklenmez. */
    const ceiling = s.score + this._maxDiscardGain();
    return ceiling < s.target;
  },

  /* Grup I — hedefi indirerek raundu kazandırabilecek tüketilebilirleri
     otomatik kullan. Şu an tek üye: Derin Nefes (hedefler kalıcı -%10,
     tavan %40). Birden fazla kopya varsa hedefe yetene kadar kullanılır;
     hedefe yine ulaşılamıyorsa HİÇBİRİ harcanmaz (boşa gitmesin). */
  /* denetim BE-12 — raund içinde hedefi GÖRELİ ölçekle (Derin Nefes). Raundun bütün hedef
     değiştiricileri (boss, Kıyamet, Misunderstood, bahis, Katla, Orion tabanı) korunur; bahis
     tabanı / katlama tabanı / Orion tabanı da aynı oranla iner ki sonraki hesaplar kaymasın. */
  _scaleRoundTarget(k) {
    const s = this.state;
    if (!(k > 0) || k === 1) return;
    s.target = niceTarget(s.target * k);
    if (s.betBaseTarget != null) s.betBaseTarget = niceTarget(s.betBaseTarget * k);
    if (s.katla && s.katla.base) s.katla.base = niceTarget(s.katla.base * k);
    if (s.katlaOffer && s.katlaOffer.base) s.katlaOffer.base = niceTarget(s.katlaOffer.base * k);
    if (s.orionFloor) s.orionFloor = niceTarget(s.orionFloor * k);
  },

  _autoRescueTarget(events) {
    const s = this.state;
    const cands = this._roundRescueConsumables(['win']);
    if (!cands.length) return false;
    // Önce kuru hesap: elimizdeki kopyalar hedefi puanın altına indirebiliyor mu?
    let cut = s.permTargetCut || 0;
    let need = 0;
    /* denetim BE-12 — kuru hesap da mevcut hedeften GÖRELİ (useConsumable ile aynı formül);
       eskiden targetFor'dan hesaplıyor, boss/Kıyamet değiştiricilerini görmüyordu. */
    const cut0 = cut, t0 = s.target;
    const base = () => niceTarget(t0 * (1 - cut) / (1 - cut0));
    for (const _ of cands) {
      if (base() <= s.score) break;
      if (cut >= 0.4) break;         // tavan
      cut = round2(Math.min(0.4, cut + 0.10));
      need++;
    }
    if (!need || base() > s.score) return false;   // yetmiyor → harcama
    let used = 0;
    for (let i = 0; i < need; i++) {
      const idx = (s.consumables || []).indexOf('altinCanak');
      if (idx === -1) break;
      const r = this.useConsumable(idx);
      if (!r.ok) break;
      used++;
      if (r.note) events.push(r.note);
    }
    if (used) events.push(`🏆 Otomatik kurtarma: hedef ${s.target} puana indi`);
    return s.score >= s.target;
  },

  /* Grup I — son çare: raunda TUR EKLEYEBİLEN bir değnek varsa iç.
     ⚠ P28 · GRUP F: bu sınıfın şu an ÜYESİ YOK — tek üyesi olan eski
     Nefes İksiri kartı kaldırıldı (yerine Ferman geldi, o raundu
     uzatmaz). Fonksiyon `_roundRescueConsumables(['turn'])` boş dönünce
     hemen false verir, yani kurtarıcı zincir sessizce bir adım kısalır.
     BİLEREK SİLİNMEDİ: 'turn' sınıfı ileride bir kart eklenince zincirin
     yeniden yazılmasını gerektirmesin.
     Yalnız oynanacak bir şey kaldıysa anlamlı: deste boşsa yeni tur da
     kurtarmaz, kart boşa gitmesin. */
  _autoRescueTurn(events) {
    const s = this.state;
    const cands = this._roundRescueConsumables(['turn']);
    if (!cands.length) return false;
    if (!s.deck.length && !s.hand.length) return false;
    const before = s.maxTurns;
    const r = this.useConsumable(cands[0].index);
    if (!r.ok) return false;
    if (r.note) events.push(r.note);
    if (s.maxTurns <= before) return false;   // beklenmedik: tur eklenmedi
    events.push(`🧪 Otomatik kurtarma: bu raunda 1 tur daha (${s.maxTurns})`);
    return true;
  },

  /* Kesin kayıp turunu oyuncu tıklamadan kapat (bkz. hopelessRound).
     Açılım aşamasındaysak önce discard'a geçilir. */
  autoFinishHopeless() {
    if (!this.hopelessRound()) return { ok: false };
    if (this.state.phase === 'meld') this.skipToDiscard();
    return this.discard(null);
  },

  /* ============================================================
     GRUP I (Playtest 6) — OKEY'İ İŞLEMEDE GERİ ALMA
     Açık duran bir gruptaki okey, yerine geçtiği GERÇEK taş eline
     geldiğinde o taşla değiştirilebilir: gerçek taş gruptaki yerini
     alır, okey serbest kalıp ele döner ve yeniden kullanılabilir.
     (Klasik 101'deki "okeyi alma" hamlesi.)
     ============================================================ */

  /* Kombinasyondaki bir okeyin temsil ettiği taşın kimliğini çöz.
     Dönüş: { color, number } | null */
  _okeyStandsFor(combo, okey) {
    const v = combo.values?.get(okey.id);
    if (v == null) return null;
    const others = combo.tiles.filter(t => t !== okey && !this.isOkeyTile(t));
    if (!others.length) return null;
    if (combo.type === 'sirali' || combo.type === 'cift') {
      // Grup O: rengi RENK-SERBEST olmayan bir taştan oku (taşlaşmış taş ve
      // Su Taşı renksizdir; dizinin gerçek rengini onlar belirlemez)
      const ref = others.find(t => !isColorWild(t)) || others[0];
      return { color: ref.color, number: combo.type === 'cift' ? ref.number : v };
    }
    if (combo.type === 'per') {
      // Per'de renk serbest: eksik renklerden HERHANGİ biri olabilir
      const used = new Set(others.map(t => t.color));
      // okeyin dışındaki diğer okeyler de renk yeri işgal eder
      const otherOkeys = combo.tiles.filter(t => t !== okey && this.isOkeyTile(t)).length;
      const free = COLORS.filter(c => !used.has(c));
      return { number: v, colors: free.slice(0, Math.max(1, free.length - otherOkeys)) };
    }
    return null;
  },

  /* PLAYTEST 9 · GRUP C — okeyin GÖRÜNEN yüzü.
     UI, gruptaki okeyi yerine geçtiği taşın sayı+rengiyle çizer.
     Dönüş: { number, color|null }. color null ise renk belirsizdir
     (per: okey "eksik 4. renk" gibi davranır, tek bir rengi temsil etmez —
     bu yüzden per'de okey geri alma da yoktur, bkz. Grup D). */
  okeyFace(combo, tile) {
    if (!combo || !tile || tile.jokerTile || !this.isOkeyTile(tile)) return null;
    const need = this._okeyStandsFor(combo, tile);
    if (!need) return null;
    return { number: need.number, color: need.color || null };
  },

  /* Açık kombinasyonlardaki okeyler için elde eşleşen gerçek taş var mı?
     UI, "Okey'i Al" düğmesini yalnız bunlar için gösterir.
     Dönüş: [{ comboIndex, where, okeyId, tileId, label }] */
  okeySwapOptions() {
    const s = this.state;
    if (s.phase !== 'meld' || s.status !== 'playing') return [];
    const out = [];
    const scan = (combos, where) => {
      combos.forEach((combo, comboIndex) => {
        /* PLAYTEST 9 · GRUP D — PER'DE OKEY GERİ ALINAMAZ.
           Sıralı'da okey bir KONUMU (belirli renk + belirli sayı) doldurur,
           Çift'te eşin kimliğini birebir taşır — ikisinde de "hangi taşın
           yerine geçtiği" tektir. Per'de ise okey belirli bir rengi TEMSİL
           ETMEZ, yalnız "eksik bir renk" gibi davranır; 3'lü bir per'de iki
           farklı renk de onun yerini doldurabilir. Hangi taşla takas
           edileceği belirsiz olduğu için per bu özelliğin dışında bırakıldı
           (eski davranış: eksik renklerden herhangi biri kabul ediliyordu —
           oyuncu için keyfi ve kafa karıştırıcıydı). */
        if (combo.type === 'per') return;
        for (const okey of combo.tiles) {
          if (!this.isOkeyTile(okey)) continue;
          const need = this._okeyStandsFor(combo, okey);
          if (!need) continue;
          /* denetim3 #42 — renk-serbest taş (Su Taşı, Heykel Taş, Bukalemun rengi) okeyin
             yerine geçtiği taşın rengi ne olursa olsun takas edilebilir; eskiden renk birebir
             aranıyordu ve Su Taşı 11 "okey-12-13"teki okeyi geri alamıyordu. */
          const match = s.hand.find(t => !t.jokerTile && !this.isOkeyTile(t)
            && t.number === need.number
            && (need.colors ? need.colors.includes(t.color) : (t.color === need.color || isColorWild(t))));
          if (!match) continue;
          out.push({ comboIndex, where, okeyId: okey.id, tileId: match.id,
            label: `${COLOR_TR[match.color]} ${match.number}` });
        }
      });
    };
    scan(s.prevOpen, 'prevOpen');
    scan(s.opened, 'opened');
    return out;
  },

  /* Okeyi kombinasyondan çıkar, yerine eldeki gerçek taşı koy.
     Okey ele döner ve o tur yeniden kullanılabilir. */
  swapOkey(where, comboIndex, okeyId, tileId) {
    const s = this.state;
    if (s.phase !== 'meld' || s.status !== 'playing')
      return { ok: false, error: 'Okey değişimi yalnız açılım aşamasında yapılabilir.' };
    const list = where === 'opened' ? s.opened : s.prevOpen;
    const combo = list?.[comboIndex];
    if (!combo) return { ok: false, error: 'Grup bulunamadı.' };
    // Grup D: per'de okeyin temsil ettiği renk belirsiz — geri alma yok
    if (combo.type === 'per')
      return { ok: false, error: 'Per\'de okey geri alınamaz — belirli bir rengin değil, eksik bir rengin yerine geçiyor.' };
    const oi = combo.tiles.findIndex(t => t.id === okeyId && this.isOkeyTile(t));
    if (oi === -1) return { ok: false, error: 'Bu grupta alınabilir bir okey yok.' };
    const okey = combo.tiles[oi];
    const need = this._okeyStandsFor(combo, okey);
    if (!need) return { ok: false, error: 'Okeyin yerine geçtiği taş çözülemedi.' };
    const hi = s.hand.findIndex(t => t.id === tileId);
    const real = s.hand[hi];
    if (!real || real.jokerTile || this.isOkeyTile(real))
      return { ok: false, error: 'Geçerli bir gerçek taş seç.' };
    if (real.number !== need.number
        || (need.colors ? !need.colors.includes(real.color) : (real.color !== need.color && !isColorWild(real))))   // denetim3 #42
      return { ok: false, error: `Bu okey ${need.colors ? need.number : COLOR_TR[need.color] + ' ' + need.number} yerine geçiyor — eşleşen taşı seçmelisin.` };
    if (real.bossSewn)
      return { ok: false, error: '👹 İğne bu taşı dikti — bu tur kullanılamaz.' };

    // takas: gerçek taş kombinasyondaki YERİNE oturur, okey ele döner
    combo.tiles[oi] = real;
    s.hand.splice(hi, 1);
    s.hand.push(okey);
    if (combo.values) {
      combo.values.delete(okey.id);
      combo.values.set(real.id, need.number);
    }
    // kombinasyon hâlâ geçerli mi? (emniyet — bozulursa geri al)
    const chk = resolveCombo(combo.tiles, (t) => this.isOkeyTile(t), this._freePerColors());
    if (!chk || chk.type !== combo.type) {
      combo.tiles[oi] = okey;
      s.hand = s.hand.filter(t => t !== okey);
      s.hand.push(real);
      if (combo.values) { combo.values.delete(real.id); combo.values.set(okey.id, need.number); }
      return { ok: false, error: 'Bu değişim grubu bozuyor.' };
    }
    combo.values = chk.values;
    combo.usedOkey = chk.usedOkey;
    combo.tiles = orderComboTiles(combo.type, combo.tiles, chk.values, (t) => this.isOkeyTile(t));
    return { ok: true,
      note: `🃏 Okey alındı: ${COLOR_TR[real.color]} ${real.number} gruba girdi, okey eline döndü` };
  },

  undoIsleme(index) {
    const s = this.state;
    if (s.phase !== 'meld') return;
    const e = s.islemeler.splice(index, 1)[0];
    if (e) this._toWorld(e.tiles, e.world);
    if (!s.staged.length && !s.islemeler.length) s.turnMode = null;
  },

  /* P111 (kullanıcı: "Balatro'daki gibi hesaplansın") — onaydan ÖNCEKİ hesap çubuğu yalnız grubun
     kendi değerini gösterir: jokerlerin hiçbiri sayılmaz (Orion eş hesabındaki `_calcOnlyId` kalıbı,
     var olmayan bir kimlik = jokersiz). Jokerler onaydan sonra puanlama sahnesinde tek tek eklenir. */
  previewBase() {
    const s = this.state;
    if (!s.staged.length && !s.islemeler.length) return null;
    this._calcOnlyId = -1;
    this._calcBaseOnly = true;   // denetim karar 18 — yalnız grubun tablo değeri
    try {
      const r = this._calcOpeningRaw();
      return { raw: r.raw, carpan: r.carpan, parts: r.parts, final: r.final, mixed: r.mixed };
    } finally { this._calcOnlyId = null; this._calcBaseOnly = false; }
  },

  /* denetim CS-11 — ÖNİZLEME ZAR AKIŞINI TÜKETMEZ. Kelebek Etkisi hesap içinde zar atıyor; her
     render() önizlemesi seed'li akışı ilerletiyordu (önizleme ≠ onay sonucu, aynı seed ≠ aynı run).
     Üreteç durumu önizlemeden sonra geri alınır: onaydaki ilk çekiliş önizlemedekiyle aynıdır. */
  previewScore() {
    const rs = _rngS;
    try { return this._previewScoreRaw(); } finally { _rngS = rs; }
  },
  _previewScoreRaw() {
    const s = this.state;
    if (!s.staged.length && !s.islemeler.length) return null;
    const r = this._calcOpening();
    return {
      count: s.staged.length, raw: r.raw,
      carpan: r.carpan, carpanText: r.carpanText, parts: r.parts,
      final: r.final, jokerFlat: r.flat,
      triggered: r.triggered, mode: s.turnMode, mixed: r.mixed,
      islemeCount: r.islemeCount,
      /* Damga (P28 · Grup B) — hesap kutusu zaten `final`i katlanmış
         gösterir; bu alan "katlanan pay ne kadardı" sorusunun tek
         doğru kaynağıdır (testler ve ileride bir döküm satırı için). */
      damgaBonus: r.damgaBonus,
    };
  },

  /* GRUP H — Uzaylı BOSS "Sinsi Bulaşma": gizli uzaylı içeren kombinasyonlar
     onay anında ÇÖKER. Puan hesabı YAPILMADAN önce çalışır ki çöken
     grup hiçbir jokeri, sayacı ya da çarpanı tetiklemesin; taşlar
     ele geri döner (uzaylı işareti düşer, tur sonunda yenileri seçilir). */
  _bossAlienCollapse(events) {
    const s = this.state;
    if (!this.bossOn() || s.boss?.key !== 'uzayli') return 0;
    let collapsed = 0, tiles = 0;
    const isInfected = (list) => list.some(t => t.hiddenAlien);
    // önce işlemeler (açık kombinasyona eklenenler), sonra sahnelenenler
    for (let i = s.islemeler.length - 1; i >= 0; i--) {
      if (!isInfected(s.islemeler[i].tiles)) continue;
      const e = s.islemeler.splice(i, 1)[0];
      for (const t of e.tiles) delete t.hiddenAlien;
      this._toWorld(e.tiles, e.world);
      collapsed++; tiles += e.tiles.length;
    }
    for (let i = s.staged.length - 1; i >= 0; i--) {
      if (!isInfected(s.staged[i].tiles)) continue;
      const c = s.staged.splice(i, 1)[0];
      for (const t of c.tiles) delete t.hiddenAlien;
      this._toWorld(c.tiles, c.world);
      collapsed++; tiles += c.tiles.length;
    }
    if (collapsed) {
      events.push(`👽 Sinsi Bulaşma: ${collapsed} grup çöktü — gizli uzaylı vardı, ${tiles} taş eline döndü (0 puan)`);
      // tür kilidi çöken kombinasyonlara göre yeniden hesaplanır
      if (!s.staged.length && !s.islemeler.length) s.turnMode = null;
      else if (s.staged.every(c => c.type === 'cift')) s.turnMode = 'cift';
      else if (!s.staged.some(c => c.type === 'cift')) s.turnMode = 'per';
    }
    return collapsed;
  },

  confirmMelds() {
    const s = this.state;
    if (s.katlaOffer) return { ok: false, error: 'Önce Katla kararını ver.' };
    /* Kumarhane: UI bahsi raunda girerken MUTLAKA sorar; bahissiz bir yol
       (bot, eski test, kayıttan dönüş) kalırsa raund Güvenli oynanır. */
    if (this.needsBet()) this.placeBet('guvenli');
    if (s.godPick) return { ok: false, error: 'Önce Tanrının Eli ile destenden taşlarını seç.' };
    if (s.ucKagit) return { ok: false, error: 'Önce Üç Kağıtçı\'dan bir taş seç.' };
    if (s.phase !== 'meld' || (!s.staged.length && !s.islemeler.length)) return { ok: false };
    if (s.doom === s.roundSerial && s.turn <= CURSED2.kiyametLock)
      return { ok: false, error: `⏳ Kıyamet Saati: ilk ${CURSED2.kiyametLock} tur açılım yok.` };

    // Grup H: gizli uzaylı taşıyan kombinasyonlar puanlanmadan önce çöker
    const alienEv = [];
    this._bossAlienCollapse(alienEv);
    if (alienEv.length && !s.staged.length && !s.islemeler.length) {
      // her şey çöktü: tur boşa gitti, açılım aşamasında kalınır
      return { ok: true, collapsed: true, raw: 0, final: 0, count: 0,
        carpanText: '', triggered: [], bonuses: [], events: alienEv };
    }

    /* denetim karar 18 — sahnenin başlangıcı (saf grup değeri) ÇÖKEN gruplardan SONRA alınır:
       Uzaylı boss'u grupların bir kısmını ele döndürünce arayüzün onaydan önce aldığı değer
       artık geçersizdir */
    const preBase = this.previewBase();
    const r = this._calcOpening();
    this._toyApply(r);   // Oyuncak Kutusu — bekleyen kutu grubu bu açılıma eklenir
    /* GRUP F — boss koşullarının açılım anındaki etkileri. Puan EKLENMEDEN
       önce uygulanır ki "puan sıfırlanır" / "yansıma düşülür" kuralları
       kazanma kontrolünü doğru tetiklesin. */
    const bossEv = [];
    if (this.bossOn()) {
      const bk = s.boss.key;
      // KAHİN — zorunlu kehanete uymadıysan bu turun puanı SIFIR
      if (bk === 'kahin' && s.bossOracle) {
        const g = s.bossOracle;
        const c = r.ctx;
        const met = g.key === 'per' ? c.perCount > 0                    // eski havuz (kayıt uyumu)
          : g.key === 'cift2' ? c.ciftCount >= 2
          : g.key === 'combo2' ? c.count >= 2
          : g.key === 'sirali' ? c.siraliCount > 0                       // eski havuz
          : g.key === 'tiles5' ? c.tiles.length >= 5                     // eski havuz
          : g.key === 'perFull' ? c.combos.some(x => x.type === 'per' && x.tiles.length >= 4)
          : g.key === 'siraliLong' ? c.combos.some(x => x.type === 'sirali' && x.tiles.length >= 4)
          : g.key === 'tiles7' ? c.tiles.length + (c.islemeTiles || 0) >= 7   // denetim BE-21 — işlenen taşlar da "kullanılan" taştır
          : g.key === 'noOkey' ? !c.usedOkey : true;
        g.met = met;
        if (!met) {
          bossEv.push(`👹 Kahin: "${g.text}" tutmadı — bu açılımın puanı sıfırlandı`);
          r.final = 0;
          s.bossOracleMissed = true; // raund sonu +500 bonusu artık imkânsız
        } else {
          bossEv.push('👹 Kahin: kehanet tuttu');
        }
      }
      // RİTİM — sekans tutturulamadıysa bu açılım hiç puan vermez
      if (bk === 'ritim' && s.ritimFailed) {
        bossEv.push('👹 Ritim: sekans kaçtı — bu açılım puan vermiyor');
        r.final = 0;
        s.ritimFailed = false;
      }
      // AYNA KRAL — yansıma TERSİNE: önceki açılımın borcu bu açılımdan düşer
      if (bk === 'aynaKral') {
        const debt = s.bossMirrorDebt || 0;
        if (debt > 0) {
          const cut = Math.min(r.final, debt);
          r.final -= cut;
          bossEv.push(`👹 Ayna Kral: yansıma borcu -${cut} puan`);
          /* denetim CS-05 / karar 19 — borç sahnede kırmızı boss adımı olarak görünsün */
          if (cut > 0) r.triggered = [...r.triggered, { id: 'boss', name: 'Ayna Kral (BOSS)', text: `yansıma borcu -${cut} puan`, d: -cut, boss: true }];
        }
        /* Borç, açılımın YARISI kadar (GDD "biriken puan kazanımdan düşülür"
           birebir uygulanınca net kazanç sıfırlanıp raund matematiksel olarak
           kazanılamaz hâle geliyordu — %50 hem tehdidi hem oynanabilirliği
           koruyor). */
        s.bossMirrorDebt = Math.round(r.final * 0.5);
      }
    }
    s.score += r.final;
    /* MADDE D3 — run sonu özeti: en yüksek TEKLİ açılım. Boss kesintileri
       (Kahin sıfırlama, Ritim, Ayna Kral borcu) uygulandıktan SONRAKİ
       değer sayılır; oyuncunun gerçekten aldığı puan budur. */
    if (r.final > (s.statBestMeld || 0)) s.statBestMeld = r.final;
    /* P59 — oyun sonu istatistikleri */
    s.statTilesMelded = (s.statTilesMelded || 0) + r.ctx.tiles.length
      + s.islemeler.reduce((a, e) => a + e.tiles.length, 0);
    if (!s.statTypes) s.statTypes = { per: 0, sirali: 0, cift: 0 };
    for (const c of s.staged) if (s.statTypes[c.type] != null) s.statTypes[c.type]++;
    this._sideTrackMeld();   // P61 — yan bahis koşulları
    s.openedThisTurn = true;
    s.roundOpenDone = true;
    this._cursedAfterOpen();

    /* DAMGA — hak yalnız GERÇEKTEN 2 kat verdiğinde harcanır; basış
       ise her açılımdan sonra düşer, böylece puanlamayan bir açılım
       (0 puan, boss sıfırlaması) damgayı yakmaz, oyuncu tekrar basar. */
    if (r.damgaBonus > 0) {
      s.damgaUsed = true;
      /* denetim3 #50 (kullanıcı: "Damga her kullanılınca varyasyonu değişsin, damgalanması artmış gibi olsun") —
         kartın kendi damga sayacı; arayüz 1-9 arası çizimi buna göre seçer */
      const dj = this.slotRecs().find(j => j.key === 'ayna');
      if (dj) dj.stamps = (dj.stamps || 0) + 1;
    }
    s.damgaArmed = false;
    const p100Ev = [];   // P100 — aşağıdaki olaylar `events` kurulunca ona katılır
    /* P100 — BAHŞİŞ KAVANOZU: kırılan kavanoz puanlanan açılımda boşalır. */
    if (s.jarArmed && r.final > 0) {
      const jj = this.slotRecs().find(j => j.key === 'rusvet' && (j.jarCoins || 0) > 0);
      if (jj) { p100Ev.push(`🫙 Bahşiş Kavanozu kırıldı: ${jj.jarCoins} coin → +${round2(jj.jarCoins * JAR_MULT).toFixed(2)}x`); jj.jarCoins = 0; }
    }
    s.jarArmed = false;
    /* P100 — BOĞA PİYASASI: açılım bir öncekinden yüksekse birikir, düşükse yarıya iner. */
    {
      /* denetim karar 3 — ikinci Boğa kopyası da kendi birikimini tutar */
      const bjs = s.jokersDisabled ? [] : this.slotRecs().filter(j => j.key === 'tradeJokeri');
      if (bjs.length && r.final > 0) for (const bj of bjs) {
        const before = bj.bogaMult || 0;
        if (s.bogaLast != null && r.final > s.bogaLast) bj.bogaMult = Math.min(BOGA_CAP, round2(before + BOGA_STEP));
        else if (s.bogaLast != null && r.final < s.bogaLast) bj.bogaMult = round2(before / 2);
        if (bj.bogaMult !== before)
          p100Ev.push(bj.bogaMult > before ? `🐂 Boğa: piyasa yükseliyor → +${bj.bogaMult.toFixed(1)}x`
            : `🐂 Boğa: piyasa düştü → +${(bj.bogaMult || 0).toFixed(1)}x`);
      }
      if (bjs.length && r.final > 0) s.bogaLast = r.final;   // denetim karar 3 — tüm kopyalar aynı öncekiyle kıyaslar
    }
    /* P100 — HAYALET TUR: bu turda açılan deste taşları desteden kalıcı silinir (Ustura yolu). */
    if (s.ghostTurn) {
      const gone = [...r.ctx.tiles, ...s.islemeler.flatMap(e => e.tiles)]
        .filter(t => t && !t.jokerTile && !t.fakeOkey && !t.copied && !t.ghost);
      for (const t of gone) {
        s.tileMods.push({ op: 'remove', color: t.color, number: t.number });
        this._dropSpecialRecord(t);
        this._dropMagnet(t);
      }
      if (gone.length) p100Ev.push(`👻 Hayalet tur: ${this._tileNames(gone)} desteden kalıcı silindi`);
    }
    if (r.kelebekCoin) gainCoins(s, Math.round(r.kelebekCoin * this._rankK(s.jokers.find(j => j.key === 'kelebek'))));   // P90 — kemer yıldızı
    s.prevMeld = { turn: s.turn, mode: r.curMode };
    if (this.hasActive('midas'))
      s.midasCoins += Math.round(MIDAS_COIN * (r.ctx.tiles.length + r.islemeCount) * this._rankK(s.jokers.find(j => j.key === 'midas')));   // P90
    /* Vampir — P29 · Grup D. Son turda banka (bu turun emişi dahil)
       açılım puanına ödendi, bu yüzden sıfırlanır ve yeniden yazılmaz.
       Diğer turlarda emiş normal şekilde birikir. */
    if (this.hasActive('vampir')) {
      if (s.turn >= s.maxTurns) s.vampirBank = 0;
      else if (r.ctx.combos.length) s.vampirBank += this._vampirDrain(r.ctx.combos);
    }
    if (!s.jokersDisabled && s.godzillaLevel > 0 && this.slotRecs().some(j => j.key === 'godzilla'))
      s.godzillaLevel = 0;
    // Ayna Kral — yansıma biriktir
    /* P37 — yansıma BİRİKİR; aynı turdaki ikinci onay tur sayısını artırmaz */
    if (this.hasActive('aynaKral')) {
      s.aynaKralBank = (s.aynaKralBank || 0) + r.final;
      const aynaTurn = `${s.stage}-${s.roundInStage}-${s.turn}`;
      if (s.aynaKralTurnKey !== aynaTurn) {
        s.aynaKralTurnKey = aynaTurn;
        s.aynaKralMelds = (s.aynaKralMelds || 0) + 1;
      }
    }
    // Gümüş Taş — kullanılan her gümüş raund sonunda +GUMUS_TASI_COIN coin (GDD 6.5c, P42: 1 → 5)
    const usedTiles = [...r.ctx.tiles, ...s.islemeler.flatMap(e => e.tiles)];
    s.gumusPending += GUMUS_TASI_COIN * usedTiles.filter(t => t.special === 'gumus').length;
    /* Grup E — kaynak ekseninde çalışan özel taşlar açılım ONAYINDA ödenir
       (puan/çarpan ekseni _calcOpening'de, bkz. spN). */
    /* GRUP H — KUZEY YILDIZI. Kullanılan her Yıldız Taşı bir SEÇİM turu
       açar; UI pencereyi gösterir, oyuncu `yildizTake` ile birini alır. */
    const yildizN = usedTiles.filter(t => t.special === 'yildizTasi').length;
    if (yildizN) {
      s.yildizQueue = (s.yildizQueue || 0) + yildizN;
      this._yildizDeal(bossEv);
    }
    if (usedTiles.some(t => t.special === 'zamanTasi') && !s.ageSkip) {
      s.ageSkip = true;
      bossEv.push('⏳ Zaman Taşı: bu raund jokerlerinin süresi azalmayacak');
    }
    /* GRUP F (P22) — KARA DELİK TAŞI YOĞUNLAŞIR.
       Artış açılım ONAYINDA yazılır, puan hesabında değil: `_calcOpening`
       canlı önizleme için de çağrılıyor, oraya konsaydı taş fareyi
       gezdirdikçe büyürdü. `usedTiles` bu turun açılımı + bu turun
       işlemelerini kapsar ve her onayda sıfırlandığı için aynı taş iki kez
       sayılmaz. */
    /* denetim BE-17 (kullanıcı kararı 15) — Kara Delik yalnız PUAN verdiği yolda büyür:
       puanı `ctx.tiles` (yeni gruplar) üzerinden ödeniyor; işlemede puan vermediği hâlde
       büyüyordu (bedava yoğunlaşma açığı). */
    for (const t of r.ctx.tiles) {
      if (t.special !== 'karaDelikTasi') continue;
      const rec = s.specialTiles.find(x => x.sid === t.sid);
      if (!rec) continue;
      const cap = KD_TASI_MAX - KD_TASI_BASE;
      if ((rec.kdGrow || 0) >= cap) continue;
      rec.kdGrow = Math.min(cap, (rec.kdGrow || 0) + KD_TASI_STEP);
      bossEv.push(`🕳 Kara Delik Taşı yoğunlaştı — bundan sonra +${KD_TASI_BASE + rec.kdGrow} puan`);
    }
    const events = [...alienEv, ...bossEv, ...p100Ev];
    /* Grup D: Tüccar puan borcu varsa kazanılan puandan HEMEN tahsil edilir
       (`events` bu satırda kuruluyor — tahsilat mesajı tur sonucunda görünsün
       diye çağrı buraya, puan eklendikten sonraya konuldu). */
    this._settleScoreDebt(events);
    // Grup F: boss şirket görevi tur bazlı denetlenir
    s.turnComboCount = (s.turnComboCount || 0) + r.ctx.count;
    s.turnAllCift = (s.turnAllCift !== false) && r.ctx.count > 0 && r.ctx.count === r.ctx.ciftCount;
    if (this.bossOn() && s.corpTask?.boss) this._bossCorpTurn(events, r.ctx);
    // Freedom Fighters BOSS Koşulu (Grup F): eline gelen işaretli taşlar
    // açılımda KULLANILMAK ZORUNDA — kullanılanları burada işaretliyoruz
    if (this.bossOn() && s.boss.key === 'freedom')
      for (const t of usedTiles) if (t.ffMarkedTile) t.ffUsedInMeld = true;
    // Fatality — tur skoru sınırı aşarsa hedef düşer (joker VEYA boss koşulu)
    s.turnScore = (s.turnScore || 0) + r.final;
    const bossFat = this.bossOn() && s.boss.key === 'fatality';
    const fatalityOn = (!s.jokersDisabled && this.hasActive('fatality')) || bossFat;
    if (fatalityOn && s.fatalityLimit && s.turnScore > s.fatalityLimit && !s.fatalityHit) {
      s.fatalityHit = true;
      // Boss Koşulu (GDD 13.4): %15; joker olarak %10
      const cut = bossFat ? 0.85 : 0.9;
      s.target = niceTarget(s.target * cut);
      events.push(`⚔ Fatality: sınır aşıldı — hedef %${bossFat ? 15 : 10} düştü (${s.target})`);
    }
    // Kahin hedef takibi
    if (s.kahinGoal && !s.kahinGoal.done) {
      if (s.kahinGoal.key === 'perAc' && r.ctx.perCount > 0) s.kahinGoal.done = true;
      else if (s.kahinGoal.key === 'cift2' && r.ctx.ciftCount >= 2) s.kahinGoal.done = true;
      if (s.kahinGoal.done) events.push('🔮 Kahin hedefi tamamlandı — ödül raund sonunda');
    }
    // The Corporates görev takibi
    if (s.corpTask && !s.corpTask.done) {
      if (s.corpTask.key === 'kizil' && r.ctx.count > 0 && r.ctx.count === r.ctx.ciftCount) s.corpTask.done = true;
      else if (s.corpTask.key === 'derin' && r.ctx.count >= 3) s.corpTask.done = true;
      if (s.corpTask.done) events.push(`🏢 ${s.corpTask.name} görevi tamamlandı`);
    }
    /* Bungie Gum — PLAYTEST 9 · GRUP Q + PLAYTEST 10 (ZAMANLAMA DÜZELTMESİ).
       Açılan taşlar ISTAKAYA GERİ DÖNER, ama ÖNAY ANINDA DEĞİL: bu turda
       açılım tıpkı normal bir açılım gibi masada AÇIK DURUR (puanlanır,
       tepside kalır); taşlar ancak BİR SONRAKİ TUR BAŞLADIĞINDA ele döner
       (bkz. discard() içindeki geri-dönüş bloğu). Eski sürüm kopyaları
       hemen ele koyuyordu — o yüzden taşlar discard fazında elde belirip
       "seçilemiyor" gibi görünüyordu (kullanıcı raporu).
       Sakızın kopma zarı BURADA atılır ki oyuncu turun sonucunu anında
       öğrensin; kopmadıysa taşlar `bungiePending` kuyruğunda bekler.
       Kopya sade tutulur (yalnız renk + sayı): özel taş / glitch / Freedom
       işareti / gizli bonus gibi durum bayrakları TAŞINMAZ — yoksa her
       turda kendini çoğaltan bonuslar oluşurdu. Okey (Elma dahil) de
       geri döner (kullanıcı 2026-12-10): kuyrukta taşın kendisi durduğu
       için okey çoğalmaz.
       KAPANMA KURALI: taşları geri çekilen açılım artık masada AÇIK
       DURMUYOR sayılır → gelecek tur o gruba İŞLEME yapılamaz
       (`gumClosed`). Oyuncu taşları yeni bir açılımda sıfırdan kullanır. */
    if (!s.jokersDisabled && this.hasActive('bungieGum') && r.raw > 0) {
      /* P29 · Grup B: hayalet taş sakıza yapışmaz — yoksa bir
         turluk kopya, Bungie kuyruğuna girip kalıcı hâle gelirdi. */
      const used = [...r.ctx.tiles, ...s.islemeler.flatMap(e => e.tiles)]
        .filter(t => !t.jokerTile && !t.ghost);
      if (this.rng() < BUNGIE_SNAP) {
        /* P58 (kullanıcı raporu "Katla'dan sonra Bungie çalışmıyor"): kopma
           yalnız olay listesine yazılıyordu ve bildirim kartları kapalı (P37) —
           oyuncu %50'lik kopmayı hiç görmüyor, hata sanıyordu. Durum artık
           üst kutuda kalıcı yazılır (ui.js kahinChip, bungieSnap). */
        s.bungieSnap = { turn: s.turn, n: used.length };
        events.push(`🍬 Bungie Gum koptu — bu turun ${used.length} taşı geri dönmeyecek`);
      } else if (used.length) {
        /* PLAYTEST 16 · GRUP E — KUYRUKTA ARTIK TAŞIN KENDİSİ DURUR.
           Eskiden yalnız {color, number} DEĞERİ saklanıyordu ve dönüşte
           `++_tileId` ile YENİ taş üretiliyordu; masadaki asıl taş ise
           yerinde kalıyordu. Yani sakız her kullanımda desteye taş
           EKLİYORDU (2 Sarı 7 → 3 Sarı 7). Artık nesnenin kendisi
           kuyruğa girer, dönüşte masadan SİLİNİP ele geri konur. */
        s.bungiePending = (s.bungiePending || []).concat(used);
        // kaynak açılımlar kapanır: bu turun kombinasyonları + işleme yapılan
        // önceki tur kombinasyonları (bayrak combo nesnesiyle prevOpen'a taşınır)
        for (const c of s.staged) c.gumClosed = true;
        for (const e of s.islemeler) {
          const c = s.prevOpen[e.comboIndex];
          if (c) c.gumClosed = true;
        }
        events.push(`🍬 Bungie Gum: ${used.length} taş sakıza yapıştı — sonraki tur başında ıstakana dönecek`);
      }
    }
    /* HAYALET (eski Yankı) — HAYALET TAŞ (PLAYTEST 29 · GRUP B).
       Açılımın EN YÜKSEK taşının bir hayaleti üretilir (P52 · Grup E). Asıl taş masada
       kalır; hayalet ayrı bir nesnedir ve SONRAKİ TUR BAŞINDA ıstakaya
       gelir (Bungie Gum'la aynı zamanlama — onay anında ele koymak taşın
       discard fazında belirip "seçilemiyor" görünmesine yol açıyordu).
       Kuyrukta taşın KENDİSİ değil yalnız YÜZÜ (renk+sayı) durur: hayalet
       türetilmiş bir taştır, özel taş / Freedom işareti / gizli bonus gibi
       durum bayrakları TAŞINMAZ (Bungie kopyalarıyla aynı gerekçe).
       Seçimde okey, sahte okey ve joker taşları kapsam dışıdır — joker
       çoğaltılmaz. Kuyrukta tek yer vardır: aynı turda ikinci bir açılım
       hayaleti tazeler, biriktirmez. */
    // Ritim bonusu tek açılımlık — kullanıldı
    if (s.ritimBonus > 0) s.ritimBonus = 0;
    // Cellat — açılım sonrası en düşük taşı idam eder (GDD 10)
    const celJ = !s.jokersDisabled && s.deckJokers.find(j => j.key === 'cellat'
      && j.activeRound && s.hand.some(t => t.jokerTile === 'cellat'));
    if (celJ) {
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey);
      if (cand.length) {
        const low = cand.reduce((a, b) => (b.number < a.number ? b : a));
        this._takeTile(low, 'cellat');
        s.score += CELLAT_EXEC;
        s.cellatMotive += CELLAT_MOTIVE;
        events.push(`Cellat ${COLOR_TR[low.color]} ${low.number} taşını idam etti (+${CELLAT_EXEC} puan, açılımlara +${CELLAT_MOTIVE})`);
      }
    }
    /* ADEM İLE HAVVA (P121) — iki Elma aynı açılımda: cennetten kovulma (kalan turlarda çekiş yok).
       Tek Elmanın bedeli yok. */
    if (!s.appleEaten && [...r.ctx.tiles, ...s.islemeler.flatMap(e => e.tiles)].filter(t => t.apple).length >= 2) {
      s.appleEaten = true;
      events.push('🍎 İki Elmayı birlikte yediniz — cennetten kovuldunuz: bu raundun kalan turlarında taş çekemezsin');
    }
    /* Gökyüzü Ejderhası (P31 · Grup F) — ıstakadan rastgele 1 taş KALICI
       silinir: Ustura ile aynı defter (tileMods remove + özel/mıknatıs
       kaydı). Deste jokeri ve sahte okey kalıcı silinemez, aday değildir. */
    if (this.hasActive('ejderha') && s.hand.length) {
      /* denetim karar 6 — asıl okey yakılamaz (değneklerdeki kuralla aynı: okey hedef değil). */
      const cand = s.hand.filter(t => !t.jokerTile && !t.fakeOkey && !this.isOkeyTile(t));
      if (cand.length) {
        const t = cand[Math.floor(this.rng() * cand.length)];
        /* denetim JB-09 — yalnız ASIL deste taşının yüzü desteden silinir. Kopya / dönüşmüş taş
           (Hidra okeyi, Alien kopyası, dirilen/dikilen, Kara Kedi 13'ü, hayalet…) yalnız elden
           gider; eskiden aynı yüzdeki asıl taş kalıcı siliniyordu (ör. asıl okey). Özel taşın
           kaydı _dropSpecialRecord ile düşer. */
        if (IS_BASE_TILE(t) && !t.ghost) s.tileMods.push({ op: 'remove', color: t.color, number: t.number });
        this._dropSpecialRecord(t);
        this._dropMagnet(t);
        const burned = this._takeTile(t, 'ejderha');
        events.push(`Gökyüzü Ejderhası ${COLOR_TR[burned.color]} ${burned.number} taşını ıstakandan kalıcı olarak sildi`);
      }
    }

    /* P134 — Ahtapot boss'un bu raund emdiği puan (üst rozette canlı; öğretici rozetleri bununla tanıtır) */
    const ahtCut = r.triggered.filter((x) => x.ahtapot).reduce((a, x) => a - (x.d || 0), 0);
    if (ahtCut > 0) s.bossAbsorbed = (s.bossAbsorbed || 0) + ahtCut;

    const result = {
      raw: r.raw, carpan: r.carpan, carpanText: r.carpanText, parts: r.parts, pre: preBase,
      final: r.final, count: r.ctx.count, mode: s.turnMode,
      bonuses: [], triggered: r.triggered, events,
      tileIds: r.ctx.tiles.map(t => t.id),   // P122 — puanlama sahnesinde taş taş sayım (yalnız görünüm)
    };

    if (r.ctx.ciftCount >= 7) {   // P58 · Grup A: 8+ Çift de rekordur
      s.permMult += BONUS_7_CIFT;
      result.bonuses.push(`7 ÇİFT REKORU! +${BONUS_7_CIFT.toFixed(1)}x kalıcı çarpan`);
    }
    if ((r.ctx.perCount + r.ctx.siraliCount) >= 7 && s.hand.length === 0) {
      s.permMult += BONUS_TAM_EL;
      result.bonuses.push(`TAM EL! +${BONUS_TAM_EL.toFixed(1)}x kalıcı çarpan`);
      result.tamEl = true;
    }

    // işlenen taşları önceki açık kombinasyonlara görsel olarak ekle
    for (const idx of new Set(s.islemeler.map(e => e.comboIndex))) {
      const c = s.prevOpen[idx];
      const lay = c && this.islemeLayout(idx);
      if (lay) { c.tiles = lay.tiles; if (lay.values) c.values = lay.values; }   // P103: işlenen taş doğru yerine
    }
    s.islemeler = [];
    this._vipAfterMeld(s.staged, result);   // VIP Grup — Lion Chef dönüşümü, Ejder Bifteği, Döngüsel Tasarım
    s.opened = s.staged;
    s.staged = [];
    s.lastResult = result;

    /* P90 — yarışta eli bitirmek: toplam ×2, raund bu tur biter (spec §2.3-4) */
    if (this._raceOn() && this.realHandCount() === 0 && !s.playerFinished) {
      s.score *= 2; s.playerFinished = true; s.maxTurns = s.turn;
      result.bonuses.push(`ELİNİ BİTİRDİN! Raund toplamı ×2 (${s.score})`);
    }
    this._cocukAfterMeld(result);   // LANETLİ ÇOCUK — Faz 2 kilidi / Faz 3 Nihai Feda (kazanma denetiminden ÖNCE)
    if (this._raceOn()) { s.phase = 'discard'; return { ok: true, ...result }; }
    if (!result.tamEl && s.score >= s.target && this._katlaEligible()) {
      /* P58 · Kumarhane — KATLA teklifi: raund henüz bitmez; oyuncu
         katlaStay() ya da katlaDouble() ile karar verir. */
      s.katlaOffer = { base: s.target };
      s.phase = 'discard';
      result.katlaOffer = true;
    } else if (result.tamEl || s.score >= s.target) {
      this._finishWin();
      result.won = true;
    } else {
      s.phase = 'discard';
    }
    return { ok: true, ...result };
  },

  skipToDiscard() {
    const s = this.state;
    if (s.godPick) return { ok: false, error: 'Önce Tanrının Eli ile destenden taşlarını seç.' };
    if (s.ucKagit) return { ok: false, error: 'Önce Üç Kağıtçı\'dan bir taş seç.' };
    if (s.phase !== 'meld') return { ok: false };
    if (s.staged.length || s.islemeler.length)
      return { ok: false, error: 'Önce bekleyen açılımı/işlemeyi onayla veya geri al.' };
    s.phase = 'discard';
    return { ok: true };
  },

  /* PLAYTEST 10 · GRUP B (kullanıcı kararı) — TURDA 1-3 TAŞ ATILABİLİR.
     Eskiden tur sonunda YALNIZ 1 taş atılabiliyordu; bazı ellerde tek taş
     atmak eli açmaya yetmiyor ve el fiilen kilitleniyordu. Artık oyuncu
     1, 2 ya da 3 taş seçip birlikte atabilir.
     İŞLEK CEZASI YENİ FORMÜL: zar TURDA TEK KEZ atılır ve tutarsa ceza
     YALNIZ EN BÜYÜK DEĞERLİ taşın 10 katıdır — atılan diğer taşlar cezaya
     dahil edilmez. (Örn. 4 · 9 · 12 atıldıysa ceza 120'dir, 250 değil.)
     Böylece çoklu atış bir "risk çarpanı" olmaz; risk tek ve okunabilir
     kalır, karar "en yükseği atmayı göze alıyor muyum" sorusuna iner.
     Çekiş sayısı mantığına DOKUNULMADI (bkz. wantN / drawN hesabı). */
  MAX_DISCARD: 3,

  discard(id) {
    const s = this.state;
    if (s.phase !== 'discard') return { ok: false };
    /* Kumarhane: Katla teklifi açıkken taş atmak = "kasada kal" (UI teklifi
       modal olarak sorar; bu yol bot/eski çağrılar içindir). */
    if (s.katlaOffer) { this.katlaStay(); return { ok: true, roundOver: true, events: [] }; }
    // tek id (eski imza, tüm çağrı yerleri çalışmaya devam eder) ya da dizi
    const ids = Array.isArray(id) ? [...new Set(id)] : (id == null ? [] : [id]);
    if (ids.length > this.MAX_DISCARD)
      return { ok: false, error: `Bir turda en fazla ${this.MAX_DISCARD} taş atabilirsin.` };
    const picks = ids.map(x => s.hand.find(t => t.id === x)).filter(Boolean);
    /* El boşsa discard atlanabilir (elin tamamı açıldıysa) — softlock önlemi.
       Grup J: SON turda sonuç zaten kesinleşmişse de taşsız bitirilebilir
       (bkz. canSkipFinalDiscard); taşa bağlı bir joker sonucu çevirebiliyorsa
       bu kapı açılmaz ve normal discard istenir. */
    if (!picks.length && this.realHandCount() > 0 && !this.canSkipFinalDiscard().skippable)
      return { ok: false, error: 'Atılacak taşı elinden seç.' };
    if (picks.length !== ids.length)
      return { ok: false, error: 'Seçilen taşlardan biri elinde değil.' };
    // P29 · Grup B — hayalet taş atılamaz, yalnız açılımda kullanılır
    if (picks.some(t => t.ghost))
      return { ok: false, error: 'Hayalet taş atılamaz — yalnız açılımda kullanılır.' };
    if (picks.some(t => t.sewn))
      return { ok: false, error: 'Bu taş dikili — discard edilemez (Terzi\'nin İğnesi).' };
    if (picks.some(t => t.fossil)) return { ok: false, error: '🦴 Fosil atılamaz — açınca tükenir.' };
    if (picks.some(t => t.cocukLock)) return { ok: false, error: '🧸 Dokunaç bu taşı sardı — kilit bitene kadar atılamaz.' };
    // Terzi'nin İğnesi BOSS Koşulu (Grup F): dikili taş bu tur atılamaz da
    if (picks.some(t => t.bossSewn))
      return { ok: false, error: '👹 İğne bu taşı dikti — bu tur atılamaz (tur bitince serbest kalır).' };

    this._revealTiles(picks);   // P55 · Grup A — atılan taş yere açık düşer
    s.statDiscarded = (s.statDiscarded || 0) + picks.length;   // P59 — oyun sonu istatistiği
    const events = [];
    const toOteki = this._otekiOpen();   // P57 — discard öteki dünyaya düşer
    const toToy = this._toyOn();          // Oyuncak Kutusu — sıradan taşlar kutuya düşer, işlek yok
    for (const t of picks) {
      s.hand = s.hand.filter(x => x !== t);
      if (toToy && !t.jokerTile && !this.isOkeyTile(t)) {
        (s.toyBox = s.toyBox || []).push(t); t.toyFell = true;
        while (s.toyBox.length > OYUNCAK.cap) s.discardPile.push(s.toyBox.shift());
      } else if (toOteki && s.otekiHand.length < MAX_HAND) this._otekiFall(t, events);
      else s.discardPile.push(t);
    }
    if (toToy && picks.some(t => t.toyFell)) this._toyCheck(events);
    if (toOteki && picks.length) events.push(this._moonLine());   // P77 — ay ne kadar doldu
    const tile = picks[0] || null;   // tekli yollar için geriye dönük kısayol
    if (picks.length > 1)
      events.push(`🗑 ${picks.length} taş atıldı: `
        + picks.map(t => `${COLOR_TR[t.color]} ${t.number}`).join(', '));

    // graveyard: önceki turun açıkları gider, bu turunkiler işlenebilir olur (GDD 3.7)
    /* P50b (2026-09-15) — SAHTE "EL DENETİMİ" ALARMI. Masadan kalkan
       grupların taşları oyundan çıkar (hiçbir kaba taşınmaz). Açılan
       taşlar sorun değil: bir önceki tur sonunda zaten elde değildiler. Ama
       BU TUR işlenen taş, tur başındaki el fotoğrafında VARDI ve aynı tur
       grubuyla birlikte masadan kalkıyordu → _handAudit onu hiçbir
       bölgede ve defterde bulamayıp "sahipsiz kayboldu" diyordu (sim botu:
       raundların ~%40'ı). Böyle taşlar burada deftere "işleme" diye yazılır;
       tanı panelinin tur izi de "→?" yerine "→işleme" gösterir. */
    {
      const snap = new Set((s.handSnapshot || []).map(e => e.id));
      for (const c of (s.prevOpen || []))
        for (const t of (c.tiles || []))
          if (t && snap.has(t.id))
            (s.handLedger = s.handLedger || []).push({ id: t.id, by: 'işleme',
              face: t.jokerTile ? `◈${t.jname || t.jokerTile}` : `${COLOR_TR[t.color] || t.color} ${t.number}` });
    }
    s.prevOpen = s.opened;
    s.opened = [];

    /* denetim3 #31 (kullanıcı: "Orion elimdeyken ben pas geçip o açılım yaparsa da çalışsınlar") —
       EŞ Orion'un turu, tur sonu birikimlerinden (Zincir, Sisyphus, Bahşiş, art arda açılım) ÖNCE
       oynanır; eşin açılımı o birikimler için "takım açılımı" sayılır. Yarış modu (final) eskisi gibi
       aşağıda, birikimlerden sonra ve sayılmadan oynanır. */
    s.partnerOpenedTurn = false;
    if (this._partnerOn && this._partnerOn() && !this._raceOn() && !s.orionHandDone && !s.playerFinished) {
      const sc0 = s.score;
      this._orionTurn(events, 'partner', picks);
      s.partnerOpenedTurn = (s.orionLast?.opened || 0) > 0;
      /* eşin puanı eskisi gibi işlek cezasından SONRA yazılır (ceza eşin puanını silmesin) */
      s.partnerPendingGain = s.score - sc0;
      s.score = sc0;
    }
    const teamOpened = s.openedThisTurn || s.partnerOpenedTurn;

    if (!s.openedThisTurn) s.noMeldTurns++;
    /* PLAYTEST 9 · GRUP H (bug) — KAHİN'İN CEZA TARAFI.
       Kök neden: kehanet YALNIZ confirmMelds içinde denetleniyordu, yani
       "hiç açılım yapmamak" kehaneti hiç ihlal etmiyordu. Ceza (o turun
       puanı sıfır) zaten açılım yapmayan için bedelsizdi, `bossOracleMissed`
       de false kalıyordu → oyuncu kehaneti tutamayacağı turları PAS GEÇEREK
       raund sonundaki +500'ü bedavaya alıyordu. Boss "sadece bonus veren"
       bir mekaniğe dönüşmüştü.
       Artık kehanet tur SONUNDA denetlenir: açılım yapılmadıysa da ihlal
       sayılır (pas geçmek kaçış yolu değil). */
    if (this.bossOn() && s.boss.key === 'kahin' && s.bossOracle && !s.bossOracle.met) {
      if (!s.openedThisTurn) {
        events.push(`👹 Kahin: bu tur hiç açılım yapmadın — "${s.bossOracle.text}" kehaneti tutmadı`);
        s.bossOracleMissed = true;
      }
      /* Ceza pekiştirmesi: ihlal edilen turun BÜTÜN kazancı gider — açılım
         puanı confirmMelds'te sıfırlandı, tur içinde başka yollardan
         (tur başı bonusları, işleme, joker tetiklemeleri) biriken puan da
         burada geri alınır. GDD 10: "o turun TÜM puanı sıfırlanır". */
      if (s.turnScore > 0) {
        s.score = Math.max(0, s.score - s.turnScore);
        events.push(`👹 Kahin cezası: bu turda kazanılan ${s.turnScore} puan silindi`);
        s.turnScore = 0;
      }
    }
    if (s.corpTask?.key === 'yesil' && !s.corpTask.boss && !s.openedThisTurn) s.corpTask.failed = true;   // P81: boss görevi kendi pas hakkını sayar
    // Grup F / P81: boss şirket görevi tur sonunda denetlenir; kurtarılamazsa raund biter
    if (this.bossOn() && s.corpTask?.boss) {
      this._bossCorpTurn(events, null, !s.openedThisTurn);
      if (s.status === 'lost') return { ok: true, roundOver: true, events };
    }
    s.consecMeldTurns = teamOpened ? s.consecMeldTurns + 1 : 0;   // denetim3 #31
    this._sisyphusTurnEnd();   // P48 — raundlar arası kaya
    s.skipStreak = s.openedThisTurn ? 0 : s.skipStreak + 1;

    // Godzilla şarj / Ayna Kral tahsilat
    if (!s.jokersDisabled) {
      if (!s.openedThisTurn && this.slotRecs().some(j => j.key === 'godzilla')) {
        s.godzillaLevel = Math.min(3, s.godzillaLevel + 1);
        events.push(`Godzilla şarj oldu (S${s.godzillaLevel})`);
      }
      if (!s.openedThisTurn && s.aynaKralBank > 0 && this.slotRecs().some(j => j.key === 'aynaKral')) {
        const n = s.aynaKralMelds || 1;
        const am = n >= 3 ? AYNA_MULT_3 : n === 2 ? AYNA_MULT_2 : 1;
        const gain = Math.round(s.aynaKralBank * am);
        s.score += gain;
        events.push(`Ayna Kral yansıması: +${gain} puan (${n} açılım ×${am})`);
        s.aynaKralBank = 0;
        s.aynaKralMelds = 0;
        s.aynaKralTurnKey = null;
      }
    }

    /* Okey / Deste Jokeri discard cezası (GDD 2.9/7.6) — işlek yerine sabit
       -100. Bu ceza TAŞ BAŞINADIR ve işlek formülünden bağımsızdır. */
    if (!picks.length) {
      events.push('El boş — taş atmadan tur sonlandı');
    }
    for (const t of picks) {
      if (t.jokerTile) {
        s.score = Math.max(0, s.score - 100);
        const dj = s.deckJokers.find(j => j.key === t.jokerTile);
        if (dj) dj.activeRound = false; // elden çıktı — etkisi durur
        events.push(`◈ ${t.jname} atıldı: -100 puan`);
      } else if (this.isOkeyTile(t)) {
        /* HİDRA (P34) — ceza yok; doğum yeni turun başında (aşağıdaki
           HİDRA bloğu). Kıyamet Trompeti jokerleri susturduysa ceza işler. */
        if (!s.jokersDisabled && this.hasActive('hidra')) {
          s.hidraPending = (s.hidraPending || 0) + HIDRA_SPAWN;
          events.push('🐉 Hidra: okey cezasız atıldı — sonraki tur iki kafa çıkacak');
        } else {
          s.score = Math.max(0, s.score - 100);
          events.push('Okey atıldı: -100 puan');
        }
      } else if (t.stoned) {
        // Medusa — taşlaşmış taş işlekten etkilenmez (GDD 11)
        events.push(`Heykel ${COLOR_TR[t.color]} ${t.number} atıldı — işlek cezası yok`);
      } else if (t.special === 'karaDelikTasi') {
        /* Grup E / Grup F (P22) — atılması güvenlidir (işlek zarı hiç
           atılmaz). Muafiyet yeni temayla da örtüşür: kara deliğe düşen
           taş iz bırakmaz, kimse onun atıldığını göremez. */
        events.push(`🕳 Kara Delik Taşı atıldı — işlek cezası yok`);
      }
    }
    /* İŞLEK (GDD 2.7 + Playtest 10 · Grup B).
       Zar TURDA TEK KEZ atılır; ceza YALNIZ en büyük değerli aday taşın 10
       katıdır. Muaf taşlar (okey, deste jokeri, taşlaşmış, Kara Delik) aday
       listesine hiç girmez. */
    const islekCands = picks.filter(t => !t.jokerTile && !this.isOkeyTile(t)
      && !t.stoned && t.special !== 'karaDelikTasi' && !t.toyFell && !t.curseTile);
    /* LANETLİ RUN — Lanet Taşı attığın tur işlek riski +%15. Yalnız Lanet Taşı atıldıysa zar yine atılır;
       tutarsa Lanet Taşı 10 sayılır (−100 puan). */
    const curseOut = picks.some((t) => t.curseTile);
    if (curseOut && !islekCands.length) {
      const rate = Math.max(0, (this.bossOn() ? 0.30 : 0.20) + (s.islekRateBonus || 0) + CURSE.tileIslek - (s.permIslekReduce || 0));
      events.push(`Lanet Taşı attın: işlek riski +%${Math.round(CURSE.tileIslek * 100)}`);
      if (this.rngIslek() < rate) {
        const pen = CURSE.tileIslekVal * 10;
        s.score = Math.max(0, s.score - pen);
        events.push(`İŞLEK! Lanet Taşı → -${pen} puan`);
      }
    }
    for (const t of picks) delete t.toyFell;
    if (islekCands.length) {
      const top = islekCands.reduce((a, b) => (b.number > a.number ? b : a));
      let rate = this.bossOn() ? (s.openedThisTurn ? 0.20 : 0.30) : 0.20;
      rate += s.islekRateBonus;
      if (curseOut) { rate += CURSE.tileIslek; events.push(`Lanet Taşı attın: işlek riski +%${Math.round(CURSE.tileIslek * 100)}`); }
      /* P29 · Grup J — Terazi'nin işlek riski borcu KALDIRILDI; bedel
         artık cezanın KENDİSİNE bağlı (aşağıdaki iptal bloğu). */
      /* Grup F (2026-07-09): açılmadan geçme cezası — üst üste açılımsız
         geçilen her tur işlek riskini +%10 artırır (en fazla +%30).
         Turları boş geçip istiflemek artık bedava değil; Bitki/Kaioken/
         Godzilla gibi "bekle-patlat" jokerleri bu riski bilinçli üstlenir. */
      if (!s.openedThisTurn && s.skipStreak >= 1) {
        const skipPen = Math.min(0.30, 0.10 * s.skipStreak);
        rate += skipPen;
        events.push(`Açılım yapmadan geçtin: işlek riski +%${Math.round(skipPen * 100)}`);
      }
      rate = Math.max(0, rate - (s.permIslekReduce || 0)); // Kırmızı İp + Muska
      if (this.rngIslek() < rate) {
        const extra = islekCands.length > 1
          ? ` (yalnız en yüksek taş sayılır — ${islekCands.length} taş atıldı)` : '';
        /* ŞİMŞEK AVCISI (P142, kullanıcı 2026-11-27: "yem seçme olmasın, yemsiz işlek olursa tetiklensin") —
           işlek tutunca ceza (atılan en yüksek taşın 10 katı) puandan düşmez, PUANA eklenir. Taş yanmaz. */
        if (!s.jokersDisabled && this.hasActive('paratoner')) {
          const gain = top.number * PARATONER_MULT;
          s.score += gain;
          events.push(`⚡ Şimşek Avcısı: işlek ${COLOR_TR[top.color]} ${top.number} → +${gain} puan`);
        } else {
          const pen = top.number * 10;
          s.score = Math.max(0, s.score - pen);
          events.push(`İŞLEK! ${COLOR_TR[top.color]} ${top.number} → -${pen} puan${extra}`);
          /* TERAZİ (P29 · Grup J) — ceza YENDİ: bu turun feda bonusu geri
             alınır. Feda discard'tan ÖNCE yapıldığı için bonus çoktan
             yazılmıştır; burada aynı miktar geri sarılır. Bu blok yalnız
             GERÇEK ceza dalındadır — Paratoner ve Ayna Kırığı dallarında
             ceza yenmemiştir, bonus durur. */
          const tg = s.teraziTurnGain;
          if (tg) {
            if (tg.heavy) {
              s.target += tg.amount;
              events.push(`⚖ İşlek yedin — feda iptal: hedef ${tg.amount} puan geri yükseldi`);
            } else {
              s.teraziRoundMult = Math.max(0, round2((s.teraziRoundMult || 0) - tg.amount));
              events.push(`⚖ İşlek yedin — feda iptal: +${tg.amount.toFixed(1)}x geri alındı`);
            }
            s.teraziTurnGain = null;
          }
        }
      }
    }

    /* Dr. Frankenstein — MEZARLIK KAYDI.
       Atılan her normal taş mezarlığa düşer; bir sonraki tur başında en
       yükseği +3 değerle dirilir. Okey ve deste jokeri taşları mezarlığa
       girmez (onların atılması zaten -100'lük ayrı bir karar). Kayıt yalnız
       joker aktifken tutulur — boşuna state şişmesin. */
    if (this.hasActive('frankenstein'))
      for (const t of picks)
        /* Grup D: özel taş mezarlığa girmez — diriltilen taş SIRADAN
           doğduğu için özel taşın kimliği kopyalanamaz, kaybolurdu. */
        if (!t.jokerTile && !this.isOkeyTile(t) && !t.special)
          s.graveTiles.push({ color: t.color, number: t.number });

    // Çöpçü (yalnız gerçek discard sayılır) — atılan her taş sayaca girer
    if (this.hasActive('copcu')) {
      for (const _t of picks) {
        s.copcuCount++;
        if (s.copcuCount % 3 === 0) {
          /* denetim karar 3 — her Kuzgun kopyası öder (kemer yıldızı kart başına) */
          const n = this.slotRecs().filter(j => j.key === 'copcu').reduce((a, j) => a + Math.round(COPCU_COIN * this._rankK(j)), 0);
          gainCoins(s, n); events.push(`🐦‍⬛ Kuzgun: +${n} coin`);
        }
      }
    }
    /* P100 — Bahşiş Kavanozu: açılım yapılan her tur kavanoza JAR_FILL coin düşer. */
    if (!s.jokersDisabled && teamOpened) {   // denetim3 #31 — eş Orion'un açılımı da sayılır
      const jj = this.slotRecs().find(j => j.key === 'rusvet');
      if (jj) {
        jj.jarCoins = (jj.jarCoins || 0) + JAR_FILL;
        events.push(`🫙 Bahşiş Kavanozu: +${JAR_FILL} coin düştü (kavanozda ${jj.jarCoins})`);
      }
    }
    /* Katalizör — tur sonunda elde kalan her taş birikim ekler (P29 · Grup I).
       Sayım `realHandCount`tan gelir: Hayalet'in taşı bir turluk
       türetilmiş bir kopyadır ve tasarım gereği el sayısına girmez, yani
       bedava birikim üretmemeli. */
    {
      /* denetim karar 3 — her Cadı Kazanı kopyası kendi birikimini tutar */
      const n = this.realHandCount();
      for (const ktj of (s.jokersDisabled ? [] : this.slotRecs().filter(j => j.key === 'katalizor'))) if (n) {
        const before = ktj.katalizorMult || 0;
        ktj.katalizorMult = Math.min(KATALIZOR_CAP, round2(before + KATALIZOR_STEP * n));
        if (ktj.katalizorMult !== before)
          events.push(`🧪 Cadı Kazanı: ${n} taş bekledi → +${ktj.katalizorMult.toFixed(2)}x birikti`);
      }
    }
    /* Zincir — tur sonu birikimi (P29 · Grup C).
       Açılım yapıldıysa birikim bir kademe çıkar (ilk kademe doğrudan
       ZINCIR_START'tır), yapılmadıysa bir kademe geri sarar. Sıfırın
       altına inmez ve ZINCIR_CAP'i aşmaz. */
    /* denetim karar 3 — her Zincir kopyası kendi birikimini tutar */
    for (const zcJ of (s.jokersDisabled ? [] : this.slotRecs().filter(j => j.key === 'zincir'))) {
      const before = zcJ.zincirMult || 0;
      if (teamOpened) {   // denetim3 #31 — eş Orion'un açılımı da zinciri uzatır
        zcJ.zincirMult = Math.min(ZINCIR_CAP,
          before === 0 ? ZINCIR_START : round2(before + ZINCIR_STEP));
        if (zcJ.zincirMult !== before)
          events.push(`Zincir uzadı: +${zcJ.zincirMult.toFixed(1)}x`);
      } else if (before > 0) {
        zcJ.zincirMult = Math.max(0, round2(before - ZINCIR_DECAY));
        events.push(`Zincir geri sardı (açılım yok): `
          + `+${before.toFixed(1)}x → +${zcJ.zincirMult.toFixed(1)}x`);
      }
    }
    /* Yankee — elde 2+ çift bekletme birikimi (GDD 9).
       PLAYTEST 26 · GRUP I (kullanıcı kararı 2026-09-09) — ÇİFT AÇMAK
       BİRİKİMİ SİLMEZ, YARIYA İNDİRİR.
       Ölçüm (2026-09-09) birikimin raundlar boyunca TAŞINDIĞINI gösterdi:
       jokerin 4 raundluk ömrü boyunca +6.0x'e kadar çıkabiliyor. Eski
       kural bu birikimin tamamını TEK bir Çift açılımıyla siliyordu —
       oyuncu dört raundluk kazanımını bir tıkla kaybediyordu. Yarıya
       inmek gerilimi (Çift açmak yine pahalı) korur, cezayı bir GERİ
       ADIMA çevirir. */
    /* denetim JA-07 — Tek Teker'li karışık turda `turnMode` ilk sahnelenen türdür;
       bu turun açılımları (discard başında prevOpen'a geçti) Çift içeriyorsa da sıfırlanır.
       denetim karar 3 — her Balık Kavanozu kopyası kendi birikimini tutar. */
    const ykCift = s.openedThisTurn && (s.turnMode === 'cift' || (s.prevOpen || []).some(c => c && c.type === 'cift'));
    for (const ykJ of (s.jokersDisabled ? [] : this.slotRecs().filter(j => j.key === 'yankee'))) {
      if (ykCift) {
        if (ykJ.yankeeMult) {
          const before = ykJ.yankeeMult;
          ykJ.yankeeMult = round2(before * YANKEE_RESET_KEEP);
          events.push(`🐟 Balık Kavanozu: Çift açtın, birikim sıfırlandı (+${before.toFixed(1)}x)`);
        } else {
          ykJ.yankeeMult = 0;
        }
      } else {
        /* P29 · Grup K — eşik 2 çiftten 1 ÇİFTE indi.
           Hayalet taşı sayıma girmez: bir turluk türetilmiş bir
           kopyadır ve bedava birikim üretmemeli (Katalizör'le aynı kural). */
        const cnt = {};
        let pairs = 0;
        for (const t of s.hand) {
          if (t.jokerTile || t.fakeOkey || t.ghost) continue;
          const k = t.color + ':' + t.number;
          cnt[k] = (cnt[k] || 0) + 1;
        }
        for (const k in cnt) pairs += Math.floor(cnt[k] / 2);
        if (pairs >= 1) {
          const before = ykJ.yankeeMult || 0;
          ykJ.yankeeMult = Math.min(YANKEE_CAP, round2(before + YANKEE_STEP));
          if (ykJ.yankeeMult !== before)
            events.push(`🐟 Balık Kavanozu: çiftler bekliyor → +${ykJ.yankeeMult.toFixed(1)}x birikti`);
        }
      }
    }

    /* P90 — sıradaki oyuncu Orion (yarış ya da eş). Oyuncu elini bitirdiyse
       (s.orionHandDone ya da playerFinished) Orion oynamaz — el kapanmıştır. */
    /* denetim3 #31 — eş modu yukarıda (birikimlerden önce) oynandı; burada yalnız yarış */
    if (this._raceOn() && !s.orionHandDone && !s.playerFinished)
      this._orionTurn(events, 'race', picks);
    if (s.partnerPendingGain) { s.score += s.partnerPendingGain; s.partnerPendingGain = 0; }
    // puan hedefi discard bonuslarıyla aşılmış olabilir (P90: yarışta raund SONUNDA karar)
    if (s.score >= s.target && !this._raceOn()) {
      s.wonOnTurn = s.turn;
      this._finishWin();
      return { ok: true, roundOver: true, events };
    }

    let extendedTurn = false;   // Grup I — bir değnek raundu uzattı mı?
    if (s.turn >= s.maxTurns) {
      /* P29 · Grup D — ESKİ RAUND SONU ÖDEMESİ KALDIRILDI. Birikim artık
         son turun AÇILIM puanına giriyor (bkz. _calcOpening'deki Vampir
         bloğu); burada ikinci kez ödenirse çifte sayım olurdu. Son turda
         açılım yapılmadıysa banka ödenmeden söner — kartın riski budur.
         denetim JA-03 — söndürme kurtarma zincirinden SONRAYA taşındı
         (aşağıda `if (!extendedTurn)`): Hayalet tur / tur uzatan değnek
         raundu uzatırsa uzayan tur yeni son turdur ve banka ona ödenir. */
      /* P59 · Grup B (kullanıcı kararı 2026-10-02) — KATLA = YA HEP YA HİÇ.
         P58'de "tutmazsa yalnız katlama ödülü yanar, raund kazanılır"
         kuralı vardı; kullanıcı Katla'nın riskinin sıfır olduğunu fark etti
         (tutmazsan Kasada kal'ın ödülü zaten cebindeydi). Artık katlanan
         hedef tutmazsa raund KAYBEDİLİR: aşağıdaki normal kayıp zinciri
         (kurtarıcı jokerler/değnekler → yoksa Game Over) işler. */
      if (s.katla && s.score < s.target)
        events.push(`🎲 Katla tutmadı — katlanan hedef ${s.target}, puanın ${s.score}`);
      /* Grup I — otomatik kurtarma: hedefin altında kaldıysak, hedefi
         indirebilecek tüketilebilirler ("win" sınıfı) burada KENDİLİĞİNDEN
         kullanılır. Alternatifi Game Over olduğu için oyuncuya sormaya
         gerek yok; ayrıca etkisi (hedef kalıcı -%10) zaten her koşulda
         oyuncunun lehine. */
      if (s.score < s.target) this._autoRescueTarget(events);
      if (s.score >= s.target) {
        s.wonOnTurn = s.turn;
        this._finishWin();
      } else {
        const kaptanJ = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'kaptan' && !j.saveUsed);
        const worldJ = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'theWorld');
        /* Pandora · UMUT (Grup F) — kutunun dibinde kalan: eksik puanın
           YARISINI bir kez tamamlar. Yarım kurtarma olduğu için Pinky'den
           (tam kurtarma) SONRA denenir ve tek başına yetmeyebilir; yetmezse
           zincir normal şekilde devam eder. */
        const umutJ = !s.jokersDisabled && this.slotRecs().find(j => j.key === 'truva'
          && j.pandora === 'umut' && !j.umutUsed && !s.umutRunUsed && s.score >= s.target / 2);
        if (umutJ) {
          /* PLAYTEST 17 · GRUP E/20 (kullanıcı kararı 2026-08-28) —
             UMUT ARTIK EKSİĞİN TAMAMINI KAPATIR.
             Eski hâli eksik puanın YARISINI veriyordu: 400 hedefte 250
             puandaysan +75 gelip 325'te kalıyordun — raundu yine
             kaybediyor ama tek kullanımlık hakkını da yakmış oluyordun.
             Yani mekanik hiçbir işe yaramıyordu.
             Dengeyi bozmaz: (a) oyunda zaten tam kurtarma yapan üç kart
             var (Pinky Finger, The Misunderstood, Lanetli Kaptan), yani
             bu mevcut bir güç seviyesidir; (b) Pandora'nın üç varyantından
             hangisinin çıkacağı seçilemez — Umut yalnız %33 ihtimalle
             gelir; (c) hak yine RAUND BAŞINA DEĞİL, joker başına BİR
             kezdir ve yarı yolu geçmiş olmak (score >= target/2) şartı
             korunur. Jokerin diğer özellikleri (taş başına +8 puan)
             aynen durur. */
          umutJ.umutUsed = true;
          /* P30 · Grup H — hak artık RUN boyunca TEK: yeni bir Pandora'nın
             Umut'a dönüşmesi kurtarmayı yenilemez. Taş başına puan pasif
             kalır ve bu sınırdan etkilenmez. */
          s.umutRunUsed = true;
          const need = s.target - s.score;
          s.score += need;
          events.push(`🕊 Pandora (Umut): eksik puanın tamamı (+${need}) tamamlandı`);
          if (s.score >= s.target) {
            s.wonOnTurn = s.turn;
            this._finishWin();
            /* PLAYTEST 26 (bug, ölçüm sırasında bulundu) — KURTARIŞ, BOSS
               ŞARTI İHLAL EDİLMİŞSE OYUNU ÇÖKERTİYORDU. `_finishWin`
               `bossFailReason()` doluysa ERKEN DÖNER (GDD 13.4: hedefe
               ulaşmak yetmez) ve `s.coinReport`u HİÇ yazmaz; bu üç satır
               ise ona koşulsuz yazıyordu → TypeError, raund ortasında motor
               duruyordu. Kurtarış zaten geçersiz olduğu için (raund
               kaybedildi) not düşülecek bir rapor da yoktur. */
            if (s.coinReport) s.coinReport.savedBy = 'Pandora — Umut';
            return { ok: true, roundOver: true, events };
          }
        }
        if (kaptanJ) {   // P31 · Grup C: Pinky kurtarması kaldırıldı
          /* Lanetli Kaptan (Grup B) — kurtarışın BEDELİ:
             - joker artık SATILAMAZ (noSell): güçlü kurtuluşu alıp hemen
               nakde çevirmek mümkün olmasın;
             - kalan raundlarda (joker ölene kadar) hedefler +%20 —
               eskiden yalnız BİR sonraki raunda uygulanıyordu. */
          kaptanJ.saveUsed = true;
          kaptanJ.noSell = true;
          s.wonOnTurn = s.turn;
          events.push(`Lanetli Kaptan: Game Over önlendi! Bedeli: joker satılamaz ve süresi bitene kadar (${kaptanJ.usesLeft} raund) hedefler +%${Math.round((KAPTAN_CURSE - 1) * 100)}.`);
          this._finishWinSurvived();
        } else if (worldJ && this.isBossRound() && !s.worldUsed) {
          // The World — boss raundu başa sarar (GDD 11)
          s.worldUsed = true;
          s.jokers = s.jokers.filter(j => j !== worldJ);
          /* P31 · Grup A — ödül ve bedel başa sarmadan ÖNCE yazılır: yeniden
             kurulan boss raundunun hedefi de +%10'dan hesaplanır. */
          s.permMult = round2(s.permMult + WORLD_PERM_MULT);
          s.permTargetUp = round2((s.permTargetUp || 0) + WORLD_TARGET_UP);
          this._startRound(['Crimson King: zaman geri sarıldı — boss raundu yeniden başlıyor!',
            `🕰️ Crimson King: +${WORLD_PERM_MULT.toFixed(1)}x KALICI çarpan · bedeli: run boyunca hedefler +%${Math.round(WORLD_TARGET_UP * 100)}`]);
          return { ok: true, worldRestart: true, events: ['Crimson King: boss raundu yeniden başladı'] };
        } else if (!s.jokersDisabled && s.misuActive
            && s.deckJokers.some(j => j.key === 'misunderstood' && !j.awakened)) {
          // The Misunderstood — kendini feda eder, eksik puanı tamamlar (GDD 10)
          // P49 · Grup A — artık kaybolmaz, V2 "Uyanış"a döner
          this._awakenMisunderstood();
          s.score = s.target;
          s.wonOnTurn = s.turn;
          events.push('🎭 The Misunderstood kendini feda etti — eksik puan tamamlandı!');
          events.push(`🎭 The Misunderstood uyandı: ${MISU_V2_ROUNDS} raund boyunca açılımların +${MISU_V2_MULT.toFixed(1)}x alır`);
          this._finishWin();
          if (s.coinReport) s.coinReport.savedBy = 'The Misunderstood';
        } else if (this._sansliZar(events)) {
          /* P61 · 🎲 Şanslı Zar — 5-6 geldi: raund sıyrılarak kazanıldı */
          s.wonOnTurn = s.turn;
          this._finishWinSurvived();
          if (s.coinReport) s.coinReport.savedBy = 'Şanslı Zar';
        } else if (this._autoRescueTurn(events)) {
          /* Grup I — son çare: raunda +1 tur ekleyen bir değnek. Kurtarıcı
             jokerlerin hepsi tükendiyse ve envanterde öyle bir kart varsa,
             Game Over yerine bir tur daha oynanır: raund BİTMEZ, aşağıdaki
             normal çekiş/tur akışına düşülür.
             ⚠ P28: 'turn' sınıfının şu an üyesi yok (bkz. _autoRescueTurn). */
          extendedTurn = true;
        } else if (this._ghostAuto(events)) {
          /* P109 (kullanıcı: "Hayalet tur kaybettiğinde otomatik kullanılsın") — soru yok: raund
             bir tur uzar ve normal tur akışına (çekiş dahil) düşülür; elde açılım kalmamış olsa da
             çekişle yeni şans gelir (eski teklif %58 sessizce hiç çıkmıyordu). */
          extendedTurn = true;
        } else if ((s.secondChance || 0) > 0) {
          /* GRUP I (P20) — İKİNCİ ŞANS. Kurtarıcı zincirin EN SONUNDA
             durur: joker tabanlı bütün kurtarışlar tükendikten sonra
             devreye girer, yani onların yerini almaz. The World ile aynı
             kalıbı kullanır (raund baştan kurulur), ama boss raunduyla
             sınırlı değildir ve run boyunca yalnız bir kez çalışır. */
          s.secondChance = 0;
          this._startRound(['❤️‍🩹 İkinci Şans: raund baştan başlıyor!']);
          return { ok: true, worldRestart: true,
            events: ['❤️‍🩹 İkinci Şans kullanıldı — raund yeniden başladı'] };
        } else {
          s.status = 'lost';
        }
      }
      if (!extendedTurn) s.vampirBank = 0;   // denetim JA-03 — raund gerçekten bitti
      if (!extendedTurn) return { ok: true, roundOver: true, events };
    }

    /* HAYALET — TAŞIN ÖMRÜ (PLAYTEST 29 · GRUP B · P52 · GRUP E).
       Burası yeni turun başıdır. Sıra ÖNEMLİ: önce GEÇEN TURUN hayaleti
       söner, sonra bu turunki gelir — yoksa yeni hayalet aynı satırda
       silinirdi. Sönen hayalet hiçbir yere gitmez (mezarlığa da,
       atılanlara da): türetilmiş bir kopyadır, oyundan tümden çıkar.
       P52: ömür GHOST_LIFE tur. Sayaç taşın üstünde (`ghostTurns`) durur ve
       HER TUR BAŞINDA bir azalır; 0'a inen söner. Sayaç taşta tutulur ki
       aynı anda iki hayalet (önceki turdan kalan + yeni gelen) bağımsız
       yaşasın. Eski kayıtlarda `ghostTurns` yoktur — o hayaletler bir tur
       yaşayan eski kurala göre söner (`?? 1`). */
    {
      /* SAHİPLENME ZORUNLU: sönen hayalet eli terk eder; `_takeTile`
         kullanılmazsa el defteri nöbetçisi onu "sahipsiz kayıp" sayar
         (bkz. _handAudit) ve soak taraması alarm verir. */
      const gone = [];
      for (const t of s.hand) {
        if (!t.ghost) continue;
        t.ghostTurns = (t.ghostTurns ?? 1) - 1;
        if (t.ghostTurns <= 0) gone.push(t);
      }
      for (const gt of gone) this._takeTile(gt, 'Hayalet söndü');
      if (gone.length)
        events.push(`📣 Hayalet: kullanılmayan ${gone.length} taş söndü`);
    }

    /* Bungie Gum (PLAYTEST 10) — SAKIZIN TAŞLARI TAM BURADA DÖNER.
       Bu satır artık yeni turun başıdır: önceki tur onaylanan açılım masada
       açık durdu, tur bitti, şimdi sakızdaki taşlar ıstakaya geri yapışıyor.
       Çekişten ÖNCE dönerler ki drawN el sınırını onları da sayarak hesaplasın
       (yoksa taşlar sessizce MAX_HAND'e takılıp kaybolurdu). */
    /* PLAYTEST 16 · GRUP E — TAŞ KİMLİĞİ KORUNARAK DÖNÜŞ.
       Kuyruktaki nesnenin KENDİSİ ele döner: önce masadaki gruptan
       kimlik (===) ile çıkarılır, sonra ele konur. Böylece hiçbir taş
       çoğalmaz (eskisi masada kalıp ele kopyası gidiyordu) ve hiçbir taş
       kaybolmaz (ele sığmayan taş masada bırakılır, silinmez).
       Istakaya sığmayanlar kuyrukta DEĞİL masada kalır — bir sonraki tura
       taşınmaz, çünkü açılım kapanmış sayılıyor. */
    if ((s.bungiePending || []).length) {
      const room = Math.max(0, MAX_HAND - this.realHandCount());
      const back = s.bungiePending.slice(0, room);
      const stuck = s.bungiePending.slice(room);
      /* Taşı bulunduğu her masa kutusundan kimlikle sil; boşalan
         grup tamamen kalkar (zaten `gumClosed`, işlenemez). */
      const pull = new Set(back);
      const strip = (list) => {
        if (!list) return;
        for (const c of list) c.tiles = (c.tiles || []).filter(t => !pull.has(t));
        for (let i = list.length - 1; i >= 0; i--)
          if (!list[i].tiles.length) list.splice(i, 1);
      };
      strip(s.prevOpen); strip(s.opened); strip(s.staged);
      for (const bt of back) { bt.bungie = true; s.hand.push(bt); }
      s.bungiePending = [];
      if (back.length)
        events.push(`🍬 Bungie Gum: ${back.length} taş ıstakana geri yapıştı — bu tur yeniden açabilirsin`);
      if (stuck.length) events.push(`🍬 Istaka dolu: ${stuck.length} taş masada kaldı`);
    }

    // çekiş — Grup A: el üst sınırına (MAX_HAND=21) kırpılır; Kara Kedi dönüşümü
    let wantN = 5 + (s.permDraw || 0) // kalıcı çekiş yükseltmesi (madde 24 · Bol Çekiş, eski adı Derin Nefes)
      + (s.tuccarDraw || 0)  // Tüccar takası: bu raund +1 taş
      - (s.appleEaten ? 999 : 0)   // P121 — Adem ile Havva: kovulunca raundun kalanında çekiş yok
      - (this.curseRule('kuruEl') ? CURSE.kuruElDraw : 0);   // LANETLİ RUN eşik 3 — Kuru El: her tur 4 taş
    /* P71 — LADY LUCK · Tamamlama: el 21'in altındaysa eksik kadar çek
       (normal çekişten azsa normal çekiş geçerli; ıstaka sınırı aşağıda) */
    if (this._ladyActive()) wantN = Math.max(wantN, LADY_REFILL_TO - this.realHandCount());
    if (s.orionDebt) { wantN = Math.max(0, wantN - s.orionDebt); s.orionDebt = 0; }   // P90 — Orion'un attığını aldın
    const drawN = Math.max(0, Math.min(wantN, MAX_HAND - this.realHandCount()));
    /* TANRININ ELİ (P31 · Grup E) — otomatik çekiş YOK: hak `s.godPick`
       olarak bekler, oyuncu destesinden seçer (godPickTake). Tur yine
       ilerler; seçim bitene kadar açılım/atış kilitlidir. */
    const godHand = this.hasActive('tanrininEli') && drawN > 0
      && s.deck.some(t => !t.jokerTile);
    if (drawN < wantN) events.push(`Istaka sınırı: ${wantN} yerine ${drawN} taş çekildi (el en fazla ${MAX_HAND})`);
    let drawn;
    if (this.hasActive('karaKedi') && s.deck.length && !godHand) {
      // okey taşları dönüşümden muaf (fiziksel okey işareti korunur)
      const minPool = s.deck.filter(t => !t.jokerTile && !t.fakeOkey
        && !this.isOkeyTile(t) && !t.special);   /* Grup D: joker dönüşümü özel taşa dokunmaz */
      const minVal = minPool.length ? Math.min(...minPool.map(t => t.number)) : Infinity;
      drawn = s.deck.splice(0, drawN);
      for (const t of drawn) {
        if (t.jokerTile || t.fakeOkey || this.isOkeyTile(t) || t.special) continue;
        if (t.number === minVal && minVal < 13) {
          events.push(`Kara Kedi: ${COLOR_TR[t.color]} ${t.number} → 13'e dönüştü`);
          t.number = 13;
          retune(t, 'karaKedi');
        }
      }
    } else if (godHand) {
      drawn = [];
      s.godPick = { n: drawN };
      events.push(`🤲 Tanrının Eli: destenden ${drawN} taş seç`);
    } else {
      drawn = s.deck.splice(0, drawN);
    }
    // Boss: Kara Kedi — en büyük değerli taşı çekersen 1'e döner (GDD 10).
    // Kural netleştirmesi (2026-08): dönüşüm okey eşleşmesinden BAĞIMSIZDIR —
    // okey üyeliği raund başında fiziksel taşa yazılır (isOkeyReal), Kara Kedi
    // dönüşümü okey yaratamaz; okey taşları da dönüşümden muaftır.
    if (this.bossOn() && s.boss.key === 'karaKedi' && drawn.length)
      this._karaKediBite(drawn, events);
    if (this.bossOn() && drawn.length) this._bossOnDraw(drawn, events); // Grup F
    s.hand.push(...drawn);
    s.turnDrawnIds = drawn.map(t => t.id);   // P90 — Orion'un taşını alınca çekiş geri verilir
    /* HİDRA (P34) — bekleyen kafalar çekişten SONRA doğar ki çekiş hakkını
       yemesinler; ıstaka sınırı ve raund tavanı aşılmaz, sığmayan kafa yanar. */
    if (s.hidraPending) {
      const room = Math.max(0, MAX_HAND - this.realHandCount());
      const left = Math.max(0, HIDRA_ROUND_CAP - (s.hidraSpawned || 0));
      const k = Math.min(s.hidraPending, left, room);
      s.hidraPending = 0;
      for (let i = 0; i < k; i++)
        s.hand.push({ id: nextTileId(s), color: s.okey.color, number: s.okey.number,
          isOkeyReal: true, copied: true, hidra: true, origin: 'hidra' });
      s.hidraSpawned = (s.hidraSpawned || 0) + k;
      events.push(k ? `🐉 Hidra: ${k} geçici okey ıstakana geldi (raund sonunda kaybolur)`
        /* denetim JB-15 — kafa çıkmamasının nedeni ayrı yazılır (raund tavanı mı, dolu ıstaka mı) */
        : left <= 0 ? '🐉 Hidra: bu raundun okey sınırı doldu — yeni kafa çıkmadı'
        : '🐉 Hidra: ıstakan dolu — yeni kafalar sığmadı');
    }
    s.turn++;
    s.phase = 'meld';
    s.turnMode = null;
    s.openedThisTurn = false;
    this._onTurnStart(events); // deste jokeri aktivasyonu + tur başı efektleri
    s.lastResult = null;
    this._rollKumarbaz();
    this._rollHileliZar();
    // Grup D (2026-07-09): tur başı efektleri (Bungie Gum ödemesi, The
    // Cheating, Freedom Fighters…) skoru hedefin üzerine taşıyabilir —
    // hedef kontrolü bir sonraki açılıma ERTELENMEZ, hemen burada yapılır.
    if (s.score >= s.target && !this._raceOn()) {
      s.wonOnTurn = s.turn;
      this._finishWin();
      this._handAudit(events);                    // Grup A el defteri
      this._integrityWatch(events, 'tur sonu');   // Grup E nöbetçisi
      return { ok: true, roundOver: true, drawn: drawn.map(t => t.id), events };
    }
    this._handAudit(events);                      // Grup A el defteri
    this._integrityWatch(events, 'tur sonu');     // Grup E nöbetçisi
    return { ok: true, drawn: drawn.map(t => t.id), events };
  },

  /* ---------- Raund kazanma (GDD 6.1–6.2, boss dahil) ---------- */

  /* GDD 7.2 — joker süre azalması. Raund biter bitmez, store üretilmeden
     ÖNCE çalışır: süresi dolan joker store'a hiç girmeden yok olur.
     - Slot jokerleri: tetiklenip tetiklenmediğine bakılmaksızın -1.
     - Deste jokerleri: yalnız o raund ELİNE GELDİYSE -1.
     - fresh (bu raund alınanlar) ilk yaşlanmadan muaf; bayrak raund
       başında (_startRound) temizlenir. */
  _ageJokers(notes) {
    const s = this.state;
    // Sarmaşık + Avukat — en nadir jokeri koruma (GDD 9/10)
    const rarOrder = ['common', 'rare', 'epic', 'legendary', 'mythic', 'final'];
    /* P90 — Orion'un kaptığı joker raund sonunda döner; süresi işlemez */
    if (s.orionBeltId != null) {
      const st = s.jokers.find(j => j.id === s.orionBeltId);
      if (st) st.protected = true;
      s.orionBeltId = null;
    }
    /* PLAYTEST 22 · GRUP B — SARMAŞIK ARTIK DESTE JOKERLERİNİ DE SARAR.
       Eskiden aday havuzu yalnız `s.jokers`ti (Ana Slot). Oysa Zombie,
       Freedom Fighters, Ahtapot gibi DESTE jokerleri de aynı süre
       sisteminde yaşlanıyor ve "1 jokerini korur" vaadi onları kapsamıyordu.
       İki incelik:
       · Deste jokeri yalnız O RAUND ELİNE GELDİYSE (`drawnThisRound`)
         yaşlanır — gelmemiş olanı korumak Sarmaşık'ı boşa harcardı, bu
         yüzden aday listesine yalnız gerçekten yaşlanacaklar girer.
       · AVUKAT KAPSAMI DEĞİŞMEDİ (yalnız slot). Avukat davayı kaybedince
         hedefi yok ediyor ve o silme `s.jokers` üzerinde çalışıyor; deste
         jokerini hedef alsaydı "yok olmadan kaybedilen dava" doğardı. */
    const pickTarget = (exceptKey, withDeck) => [
      ...s.jokers,
      ...(withDeck ? s.deckJokers.filter(j => j.drawnThisRound && !this.isRunLong(j)) : []),
    ]
      .filter(j => j.key !== exceptKey && j.key !== 'sarmasik' && j.key !== 'avukat' && !j.protected && !j.fresh
        /* P109 — zaten YAŞLANMAYAN joker korunmaz (The World gibi run boyu, ★★★ kemer, Orion'un
           çırağı, henüz tetiklenmemiş Şeytan): savunma boşa gidiyor, kaybedilen davada da yok
           ediliyordu (aşağıdaki yaşlanma döngüsüyle aynı istisnalar). */
        && !this.isRunLong(j) && j.beltStars !== 3 && !(j.key === 'seytan' && !j.applied)
        && !(j.id === s.beltId && s.jokers.some(x => x.key === 'orion'))
        /* denetim karar 7 — final jokerleri (Lady Luck / Orion ödülü) Avukat'ın davasından muaf:
           kaybedilen davada kalıcı açılmış final ödülü yok oluyordu. */
        && !(exceptKey === 'avukat' && this._recsOf(j).some(r => r.rarity === 'final' || JOKER_DEFS[r.key]?.rarity === 'final'))
        && Number.isFinite(j.usesLeft))
      .sort((a, b) => rarOrder.indexOf(b.rarity) - rarOrder.indexOf(a.rarity))[0];
    if (this.slotRecs().some(j => j.key === 'sarmasik')) {
      const t = pickTarget('sarmasik', true);
      if (t) {
        t.protected = true;
        notes.push(`🌿 Sarmaşık ${t.name} jokerini sardı — süresi azalmadı`);
      }
    }
    const avJ = this.slotRecs().find(j => j.key === 'avukat');
    if (avJ) {
      const t = pickTarget('avukat', false);
      if (t) {
        if (this.rng() < 0.75) {
          t.protected = true;
          notes.push(`⚖ Avukat ${t.name} jokerini savundu — süresi azalmadı`);
        } else {
          /* P109 — Avukat bir Füzyon kartının İÇİNDEYSE kart silinir (alt kayıt s.jokers'ta değil;
             eskiden kart kalıyor, Avukat sonsuza dek savunuyordu) */
          const avCard = s.jokers.find(c => c === avJ || this._recsOf(c).includes(avJ)) || avJ;
          s.jokers = s.jokers.filter(j => j !== avCard && j !== t);
          notes.push(`⚖ Avukat davayı kaybetti — Avukat ve ${t.name} yok oldu`);
        }
      }
    }
    const subExpired = [];   // denetim karar 10 — ★★★ kartın içinde süresi biten Füzyon alt kayıtları
    for (const j of s.jokers) {
      /* P90 — usta olan joker HİÇ yaşlanmaz; Orion jokeri masadayken çırak da
         yaşlanmaz (Orion jokerinin kendisi normal yaşlanır). */
      if (j.beltStars === 3) {
        /* denetim karar 10 — ★★★ unvanı Füzyon'la sonradan eritilen jokere GEÇMEZ: kart
           yaşlanmaz ama içindeki alt kayıtlar kendi süreleriyle yaşlanır ve biter. */
        if ((j.fused || []).length && !j.fresh && !j.protected && !s.ageSkip) {
          for (const f of j.fused)
            if (!this.isRunLong(f) && Number.isFinite(f.usesLeft) && !(f.key === 'seytan' && !f.applied)) f.usesLeft--;
          const gone = j.fused.filter(f => f.usesLeft <= 0);
          if (gone.length) { j.fused = j.fused.filter(f => f.usesLeft > 0); subExpired.push(...gone); }
        }
        delete j.protected; continue;
      }
      if (j.id === s.beltId && s.jokers.some(x => x.key === 'orion')) { delete j.protected; continue; }
      // Şeytan'ın Teklifi henüz tetiklenmediyse (cüzdan boştu) yaşlanmaz —
      // yoksa tek kullanımını hiç çalışmadan yitiriyordu.
      if (j.key === 'seytan' && !j.applied) continue;
      if (this.isRunLong(j)) continue;   // Grup B2 — süresi "run boyunca"
      /* Trainer'da süre ∞ seçilebilir (test kolaylığı) — sonsuz süreli
         joker yaşlanmaz. Normal oyunda böyle bir joker hiç oluşmaz. */
      if (!j.fresh && !j.protected && !s.ageSkip && Number.isFinite(j.usesLeft)) {
        j.usesLeft--;
        if (this.curseRule('curuyen')) j.usesLeft -= CURSE.curuyenAge;   // LANETLİ RUN eşik 9 — Çürüyen Jokerler: 2 yaşlanır
      }
      if (j.extraAge && Number.isFinite(j.usesLeft) && !this.isRunLong(j)) j.usesLeft -= j.extraAge;   // Kukla Ustası / Ruh Aynası
      delete j.extraAge;
      delete j.protected;
    }
    if (s.ageSkip) notes.push('⏳ Zaman Taşı: hiçbir jokerin süresi azalmadı');
    /* denetim JB-01 — bu raund ana slotta çalışıp raund içinde backup'a çekilen joker de
       yaşlanır (backup'ın "süre donar" kuralı yalnız o raund hiç çalışmamış kart içindir). */
    for (const j of s.backup || []) {
      if (j.mainLeftRound !== (s.roundSerial || 0) || j.fresh || s.ageSkip) continue;
      if (this.isRunLong(j) || j.beltStars === 3 || (j.key === 'seytan' && !j.applied)) continue;
      if (Number.isFinite(j.usesLeft)) j.usesLeft--;
    }
    const deadBackup = (s.backup || []).filter(j => j.usesLeft <= 0);
    if (deadBackup.length) s.backup = s.backup.filter(j => j.usesLeft > 0);
    const expired = [...s.jokers.filter(j => j.usesLeft <= 0), ...deadBackup];
    s.lastExpired = [...expired, ...subExpired].map(j => j.name);
    s.jokers = s.jokers.filter(j => j.usesLeft > 0);
    if (!s.jokers.some(j => j.key === 'orion')) s.beltId = null;

    for (const j of s.deckJokers) {
      if (this.isRunLong(j)) { j.drawnThisRound = false; delete j.protected; continue; } // Grup B2
      // Grup B (P22): Sarmaşık deste jokerini de sarabilir → `protected` burada da okunur
      if (!j.fresh && j.drawnThisRound && !j.protected && !s.ageSkip && Number.isFinite(j.usesLeft)) j.usesLeft--;
      j.drawnThisRound = false;
      delete j.protected;
    }
    /* P49e (kullanıcı kararı 2026-09-14) — uyanmadan süresi dolan The
       Misunderstood GİTMEZ, V2 "Uyanış"a döner (feda ile aynı dönüşüm).
       Eski +2.0x kalıcı veda hediyesi kaldırıldı. */
    if (s.deckJokers.some(j => j.key === 'misunderstood' && !j.awakened && j.usesLeft <= 0)) {
      this._awakenMisunderstood();
      notes.push(`🎭 The Misunderstood süresi doldu ve uyandı: ${MISU_V2_ROUNDS} raund boyunca açılımların +${MISU_V2_MULT.toFixed(1)}x alır`);
    }
    const deadDeck = s.deckJokers.filter(j => j.usesLeft <= 0);
    if (deadDeck.length) s.lastExpired.push(...deadDeck.map(j => j.name));
    s.deckJokers = s.deckJokers.filter(j => j.usesLeft > 0);

    // Anka Kuşu — küllerinden Mythic doğar (GDD 11)
    // Füzyonla birleşmiş alt kayıtların ölüm efektleri de tetiklenir
    for (const j of [...expired.flatMap(x => this._recsOf(x)), ...subExpired]) {
      if (j.key === 'ankaKusu' && s.jokers.length < this.slotCap()) {
        /* denetim JB-07 — "1 raundluk" Mythic run boyu süren (runLong) kart olamaz: Crimson King
           çıkınca hiç yaşlanmıyordu. denetim S-6 — kart _initJoker'dan geçer (diğer edinme yolları gibi). */
        const mythics = this.jokerPool(d => d.rarity === 'mythic' && !d.runLong);
        const def = mythics[Math.floor(this.rng() * mythics.length)];
        s.jokers.push(this._initJoker({ id: ++_jokerId, key: def.key, name: def.name, desc: def.desc,
          rarity: 'mythic', usesLeft: 1, fresh: true }));
        notes.push(`Anka Kuşu küllerinden doğdu → ${def.name} (1 raund)`);
      }
    }
    /* VASİYET (P30 · Grup F) — süresi dolup kırılan jokerlerin efekti
       hayatta kalan Vasiyet'e miras kalır. Kurallar:
         · yalnız ANA SLOTTAN süresi dolanlar (backup yaşlanmaz; deste
           jokerleri efektini desteden okuduğu için slota taşınamaz)
         · Füzyonlu bir kartın her alt efekti ayrı bir miras sayılır
         · kırılan bir Vasiyet'in kendi mirası devredilmez: "birlikte gider"
         · Anka Kuşu devredilmez: efekti ölümün kendisidir, az önce çalıştı
         · depo FIFO — VASIYET_CAP dolunca en eski miras düşer
       Kayıt kopyalanır (durum alanlarıyla), `inherited` işaretlenir. */
    const heir = this.slotRecs().find(j => j.key === 'vasiyet' && !j.inherited);
    if (heir && (expired.length || subExpired.length)) {
      /* denetim karar 8 — final jokerleri (Lady Luck / Orion) mirasa geçmez (Orion mirasta ölüydü) */
      const dying = [...expired.flatMap(x => [x, ...(x.fused || [])]), ...subExpired]
        .filter(r => r.key !== 'vasiyet' && r.key !== 'ankaKusu' && r.key !== 'fuzyon'
          && JOKER_DEFS[r.key] && JOKER_DEFS[r.key].mech !== 'deck' && JOKER_DEFS[r.key].rarity !== 'final');
      for (const d of dying) {
        const rec = JSON.parse(JSON.stringify(d));
        delete rec.fused; delete rec.legacy; delete rec.protected; delete rec.fresh;
        rec.inherited = true;
        heir.legacy = [...(heir.legacy || []), rec];
        notes.push(`📜 Vasiyet: ${d.name} kırıldı — efekti mirasa geçti (${Math.min(heir.legacy.length, VASIYET_CAP)}/${VASIYET_CAP})`);
        while (heir.legacy.length > VASIYET_CAP) {
          const old = heir.legacy.shift();
          notes.push(`📜 Vasiyet: en eski miras ${old.name} düştü`);
        }
      }
    }
    // MADDE D3 — run sonu özeti: süresi dolarak kaybedilen joker sayısı
    s.statExpired = (s.statExpired || 0) + s.lastExpired.length;
    if (s.lastExpired.length)
      notes.push(`⌛ Süresi dolan joker: ${s.lastExpired.join(', ')} — oyundan çıktı`);
  },

  /* GRUP F — "hedefe ulaşsan bile kaybettiren" boss koşulları (GDD 13.4).
     Freedom Fighters ve The Corporates boss'ları hedeften BAĞIMSIZ bir
     şart koyar; şart tutmazsa raund Game Over'dır. Tek noktadan kontrol
     edilir ki hangi yoldan kazanılırsa kazanılsın atlanmasın. */
  bossFailReason() {
    const s = this.state;
    /* Trainer raund atlama (2026-08-26): atlanan raundun boss koşulu
       denetlenmez — amaç ileri bir duruma HIZLA gitmek, koşulu sınamak
       değil. Bayrak yalnız trainer modunda kurulur ve raund başında silinir. */
    if (s.trainerSkipped) return null;
    if (!this.bossOn() || !s.boss) return null;
    if (s.boss.key === 'freedom') {
      /* PLAYTEST 9 · GRUP P — İKİ KAÇAK KAPATILDI.
         (1) Eskiden yalnız `hand` + `discardPile` taranıyordu; işaretli taş
             ONAYLANMAMIŞ bir açılımda (staged) bekletilerek ya da Dedikodu
             Masası'na verilerek cezadan tamamen kaçırılabiliyordu (ikisi de
             testle doğrulandı). Artık taş NEREDE olursa olsun sayılır;
             tek geçerli mazeret ONAYLANMIŞ bir açılımda kullanılmış olmaktır
             (ffUsedInMeld yalnız confirmMelds'te set edilir).
         (2) Ters yönde adaletsizlik: işaretli taş SON turda eline geldiğinde
             (ölçüm: raundların %8.7'si) onu bir gruba sokmak çoğu zaman
             imkânsızdı ve oyuncu hatasız Game Over yiyordu. Son turda
             işaretlenen taşlar zorunluluk dışında. */
      const everywhere = [
        ...s.hand, ...s.discardPile, ...(s.gossipTable || []),
        ...(s.staged || []).flatMap(c => c.tiles || []),
        ...(s.islemeler || []).flatMap(e => e.tiles || []),
      ];
      const unused = everywhere.filter(t => t.ffMarkedTile && !t.ffUsedInMeld
        && (t.ffMarkedTurn || 1) < s.maxTurns);
      if (unused.length)
        return `👹 Freedom Fighters: eline gelen ${unused.length} işaretli taşı açılımda kullanmadın — GAME OVER`;
    }
    if (s.boss.key === 'corporates' && s.corpTask?.boss) {
      const c = s.corpTask;
      // altin raund bazlı: kazanılan tura bakılır (turn bazlı takip yok)
      if (c.failed && s.bossFail) return s.bossFail;   // P81 — anında düşen görev (nedeniyle)
      if (c.key === 'altin') c.done = !c.failed && (s.wonOnTurn ?? s.turn) <= 2;
      else if (c.key === 'kizil') c.done = !c.failed && (c.ciftTotal || 0) >= CORP_BOSS_CIFT;
      else if (c.key === 'derin') c.done = !c.failed && (c.bestTurn || 0) >= CORP_BOSS_TURN3;
      else c.done = !c.failed;   // Verdatek: pas sayısı _bossCorpTurn'de
      if (!c.done)
        return `👹 ${c.name}: "${c.text}" görevi tamamlanmadı (${this.corpProgress()}) — GAME OVER`;
    }
    return null;
  },

  /* P81 — boss şirket görevi "raund boyunca". İki kapıdan çağrılır:
     açılım onayında (ctx = o açılımın bağlamı) ve her tur sonunda (ctx yok,
     `passed` = açılımsız geçildi). Sayaçları günceller; görev KURTARILAMAZ
     olduğu an `_corpFailNow` raundu bitirir (Game Over). */
  _bossCorpTurn(events, ctx, passed) {
    const s = this.state;
    const c = s.corpTask;
    if (!c || !c.boss || c.failed) return;
    if (ctx) {
      c.comboTotal = (c.comboTotal || 0) + ctx.count;
      c.ciftTotal = (c.ciftTotal || 0) + ctx.ciftCount;
      c.bestTurn = Math.max(c.bestTurn || 0, s.turnComboCount || 0);
      if (c.key === 'kizil' && ctx.count > ctx.ciftCount)
        return this._corpFailNow(events, 'Çift olmayan bir grup açtın');
      return;
    }
    /* tur sonu */
    if (c.key === 'derin' && !passed && (s.turnComboCount || 0) < CORP_BOSS_TURN3)
      return this._corpFailNow(events, `bu turda ${s.turnComboCount || 0}/${CORP_BOSS_TURN3} grup açtın`);
    if (c.key === 'yesil' && passed) {
      c.passes = (c.passes || 0) + 1;
      if (c.passes > CORP_BOSS_PASS)
        return this._corpFailNow(events, `${c.passes}. kez pas geçtin`);
      events.push('👹 Verdatek: pas hakkını kullandın — bundan sonra her turda açılım yap');
    }
    /* Heliox: 2. tur bitti, raund geçilmedi → görev artık tutamaz */
    if (c.key === 'altin' && s.turn >= 2 && s.score < s.target)
      return this._corpFailNow(events, '2. tur bitti, raund geçilmedi');
    /* son tur bitti: sayaç görevleri tutmadıysa kurtarılamaz */
    if (s.turn >= s.maxTurns) {
      if (c.key === 'kizil' && (c.ciftTotal || 0) < CORP_BOSS_CIFT)
        return this._corpFailNow(events, `raundda ${c.ciftTotal || 0}/${CORP_BOSS_CIFT} Çift açıldı`);
      if (c.key === 'derin' && (c.bestTurn || 0) < CORP_BOSS_TURN3)
        return this._corpFailNow(events, 'raundda hiç açılım yapmadın');
    }
  },

  /* Görev kurtarılamaz oldu → anında GAME OVER (kullanıcı kararı P81: raundu
     boşuna sonuna kadar oynatma). Boss şartını hiçbir joker kurtaramaz. */
  _corpFailNow(events, why) {
    const s = this.state;
    const c = s.corpTask;
    c.failed = true;
    s.bossFail = `👹 ${c.name}: "${c.text}" görevi tutmadı (${why}) — GAME OVER`;
    s.status = 'lost';
    events.push(s.bossFail);
  },

  /* P81 — üst kutudaki canlı görev ilerlemesi */
  corpProgress() {
    const s = this.state;
    const c = s && s.corpTask;
    if (!c || !c.boss) return '';
    if (c.key === 'kizil') return `Çift ${c.ciftTotal || 0}/${CORP_BOSS_CIFT}`;
    if (c.key === 'derin') return `bu tur ${s.turnComboCount || 0}/${CORP_BOSS_TURN3}`;
    if (c.key === 'yesil') return `pas ${c.passes || 0}/${CORP_BOSS_PASS}`;
    if (c.key === 'altin') return `tur ${s.turn}/2`;
    return '';
  },

  /* P48 — SISYPHUS KAYASI tur sonunda güncellenir: açılımlı tur +1, açılımsız
     tur dibe (0). İki kapıdan çağrılır: normal tur sonu (discard) ve raundu
     AÇILIMLA kazanan tur — o tur tur sonuna hiç varmaz; sayılmasaydı her raund
     son açılımlı turunu kaybederdi. Anahtar aynı turun iki kez sayılmasını önler. */
  _sisyphusTurnEnd() {
    const s = this.state;
    const key = `${s.stage}-${s.roundInStage}-${s.turn}`;
    if (s.sisyphusTurnKey === key) return;
    s.sisyphusTurnKey = key;
    /* denetim JB-13 — kaya yalnız Sisyphus SAHİPLİYKEN (ana slot ya da backup, Füzyon/miras dahil)
       hareket eder; eskiden jokersiz de yükseliyor, sonradan alınan Sisyphus ilk açılımda +8.0x
       veriyordu. Kıyamet raundunda (jokersDisabled) kaya korunur, sıfırlanmaz. */
    if (![...s.jokers, ...(s.backup || [])].some(c => this._recsOf(c).some(r => r.key === 'sisyphus'))) {
      s.sisyphusRock = 0;
      return;
    }
    const v = s.sisyphusRock || 0;
    s.sisyphusRock = (s.openedThisTurn || s.partnerOpenedTurn) ? this._sisyphusRise(v) : Math.max(0, round2(v - SISYPHUS_SLIP));   // denetim3 #31
  },
  /* P100 — kaya kademeleri: yükselirken bulunduğu yerin bir ÜSTÜNDEKİ kademeye çıkar
     (0 → 2, 2 → 4, 4 → 8, 6 → 8, 8 → 8); yeni raundda bir ALTTAKİ kademeye iner. */
  _sisyphusRise(v) {
    return SISYPHUS_STEPS.find(x => x > v) ?? SISYPHUS_STEPS[SISYPHUS_STEPS.length - 1];
  },
  _sisyphusDrop(v) {
    return [...SISYPHUS_STEPS].reverse().find(x => x < v) ?? 0;
  },

  _finishWin() {
    const s = this.state;
    this._vipRoundEnd();   // VIP Grup — donuk kasa / kalıcı çarpan geri gelir
    // P48: raundu açılımla kazanan tur da kayayı bir basamak yükseltir
    if (s.openedThisTurn) this._sisyphusTurnEnd();
    // Boss şartı ihlal edildiyse hedefe ulaşmak yetmez (GDD 13.4)
    const fail = this.bossFailReason();
    if (fail) {
      s.status = 'lost';
      s.bossFail = fail;
      return;
    }
    s.status = 'won';
    s.ladyStarId = null;   // P71 — raund bitti: store'da eski ⭐ rozeti kalmasın
    if (s.wonOnTurn == null) s.wonOnTurn = s.turn;
    const boss = this.isBossRound();
    if (this.lanetliOn() && this.hasActive('fosil')) {   // Fosil: elde kalan en büyük taş fosilleşir
      const cands = s.hand.filter((t) => this._plainTile(t) && !t.fossil && !t.kabus);
      if (!s.fossil && cands.length) {
        const top = cands.reduce((a, c) => (c.number > a.number ? c : a));
        s.fossil = { color: top.color, number: top.number, age: 0 };
      }
    }
    /* KÂBUS (P142, kullanıcı 2026-11-27: "basitleştirelim") — açılmadan elde kalan Kâbus Taşı raund sonunda lanet +1 */
    if (this.lanetliOn() && s.hand.some((t) => t.kabus)) this._curseAdd(1);
    // Grup M — zafer ekranının istatistik özeti için kümülatif sayaçlar
    s.roundsWon = (s.roundsWon || 0) + 1;
    s.totalScore = (s.totalScore || 0) + s.score;
    if (boss) s.bossesBeaten = (s.bossesBeaten || 0) + 1;

    // P29 · Grup D — erken kazanımda da ayrı ödeme YOK (bkz. yukarısı)
    s.vampirBank = 0;

    const extraNotes = [];
    /* Kahin BOSS Koşulu (Grup F): tüm turlarda kehanete uyulduysa +500 puan.
       PLAYTEST 17 · GRUP B/10 — bu bonus COIN HESABININ DIŞINDA tutulur.
       Kök neden: `overshootBonus` raund sonu coinini "hedefin ne kadar
       üstüne çıktın" oranından hesaplar ve +500, Stage 1 boss hedefinin
       (400) tek başına %125'i ediyordu → kehanetlere uyan oyuncu HER
       SEFERİNDE en üst coin kademesine (18 coin) sıçrıyordu. Bonus artık
       puan olarak verilir ama coin kademesi bonussuz skordan ölçülür;
       böylece ödül tatmin edici kalır, boss coin musluğuna dönüşmez. */
    let kahinBonus = 0;
    if (boss && s.boss.key === 'kahin' && !s.bossOracleMissed) {
      kahinBonus = 500;
      s.score += kahinBonus;
      extraNotes.push('👹 Kahin: her turda kehanete uydun → +500 puan');
    }
    // Kahin ödülü (GDD 10)
    if (s.kahinGoal) {
      if (s.kahinGoal.key === 'turn2' && s.wonOnTurn <= 2) s.kahinGoal.done = true;
      if (s.kahinGoal.done) {
        if (s.kahinGoal.reward === 'coin') gainCoins(s, s.kahinGoal.amount);
        else s.score += s.kahinGoal.amount;
        extraNotes.push(`🔮 Kahin ödülü: +${s.kahinGoal.amount} ${s.kahinGoal.reward === 'coin' ? 'coin' : 'puan'}`);
      }
    }
    // The Corporates görev değerlendirmesi (GDD 10)
    let corpCoinHalf = false;
    /* denetim BE-05 (kullanıcı kararı 11) — BOSS görevi şirket JOKERİNİN ödül/cezasını
       vermez: boss'u geçmenin ödülü Epic kartıdır. Eskiden boss görevi de bu bloğa girip
       +1.0x kalıcı / +12 coin gibi joker ödüllerini veriyordu. */
    if (s.corpTask && s.corpTask.boss) s.corpTask = null;
    if (s.corpTask) {
      const c = s.corpTask;
      if (c.key === 'altin') c.done = s.wonOnTurn <= 2;
      if (c.key === 'yesil') c.done = !c.failed;
      if (c.done) {
        if (c.key === 'kizil') { s.permMult = round2(s.permMult + CORP_KIZIL_MULT); extraNotes.push(`🏢 Kurogane ödülü: +${CORP_KIZIL_MULT.toFixed(1)}x kalıcı çarpan`); }
        else if (c.key === 'derin') { gainCoins(s, CORP_DERIN_COIN); extraNotes.push(`🏢 Abyssal ödülü: +${CORP_DERIN_COIN} coin`); }
        else if (c.key === 'altin') {
          s.permMult = round2(s.permMult + CORP_ALTIN_MULT); gainCoins(s, CORP_ALTIN_COIN);
          extraNotes.push(`🏢 Heliox ödülü: +${CORP_ALTIN_MULT.toFixed(1)}x kalıcı çarpan, +${CORP_ALTIN_COIN} coin`);
        }
        else if (c.key === 'yesil') { s.permMult = round2(s.permMult + CORP_YESIL_MULT); extraNotes.push(`🏢 Verdatek ödülü: +${CORP_YESIL_MULT.toFixed(1)}x kalıcı çarpan`); }
      } else {
        if (c.key === 'altin') { corpCoinHalf = true; extraNotes.push('🏢 Heliox cezası: raund coini yarıya indi'); }
        else {
          const pen = c.key === 'kizil' ? 100 : 50;
          s.score = Math.max(0, s.score - pen);
          extraNotes.push(`🏢 ${c.name} cezası: -${pen} puan`);
        }
      }
      s.corpTask = null;
    }
    // Nostradamus kehaneti (GDD 12)
    if (!s.jokersDisabled && this.slotRecs().some(j => j.key === 'nostradamus' && j.prophecy)
        && s.wonOnTurn <= 2) {
      s.permMult = round2(s.permMult + NOSTRA_MULT);
      extraNotes.push(`🔮 Nostradamus kehaneti gerçekleşti: +${NOSTRA_MULT.toFixed(1)}x kalıcı çarpan!`);
    }
    /* P49 · Grup A — Uyanış kazanılan her raund sonunda büyür. Dönüştüğü
       raund (`fresh`) ve süresinin son raundu sayılmaz: +4 → +5 → +6. */
    const misuGrow = !s.jokersDisabled
      && s.deckJokers.find(j => j.key === 'misunderstood' && j.awakened && !j.fresh && j.usesLeft > 1);
    if (misuGrow) {
      misuGrow.awakenMult = round2(misuGrow.awakenMult + MISU_V2_GROW);
      extraNotes.push(`🎭 Uyanış büyüdü: açılımların artık +${misuGrow.awakenMult.toFixed(1)}x`);
    }
    /* The Misunderstood — P49d/e (kullanıcı kararı 2026-09-14): raundu kendin
       kazanınca kart GİTMEZ, V1 olarak süresi bitene kadar kalır; süresi
       dolunca V2'ye döner (bkz. _ageJokers). Kalıcı çarpan bırakmaz. */
    // GDD 7.2 — süre azalması ve süresi dolanların temizliği, store
    // üretilmeden ÖNCE (süresi biten joker store'da görünmez/satılamaz)
    this._beltRoundEnd(extraNotes);   // P90 — kemer yıldızları (yaşlanmadan önce)
    this._ageJokers(extraNotes);

    /* ① + ④ (Grup I): taban tabloya göre, sonra stage ölçeğiyle çarpılır.
       `wonOnTurn` tablo dışına taşabilir (Cep Saati tur ekler) — son
       basamak taban kabul edilir, yoksa `undefined` gelirdi. */
    const baseTable = boss ? COIN_BASE_BOSS : COIN_BASE_NORMAL;
    const rawBase = baseTable[Math.min(s.wonOnTurn, baseTable.length) - 1];
    const rawBonus = overshootBonus(s.score - kahinBonus, s.target, boss);
    /* MADDE D4 — mod coin çarpanı stage ölçeğiyle BİRLİKTE uygulanır ve
       tıpkı stage ölçeği gibi YALNIZ taban + aşıma işler; joker coinleri
       (Midas, Kristal, Gümüş, Bal Küpü, Tahvil, faiz) hariçtir. */
    const scale = stageCoinScale(s.stage) * (runModeOf(s).lanetli && boss ? 1 : runModeOf(s).coinMult);   // Lanetli Run: çarpan yalnız boss dışı raundlarda
    const base = Math.round(rawBase * scale);
    const bonus = Math.round(rawBonus * scale);
    /* MADDE C2: tavan 3 → 4. Dizi bir basamak uzadı, aşağıdaki "net = 1"
       uçurumu kalktı; 4+ tur artık merdivenin son basamağını öder. */
    const penalty = (boss ? NOMELD_PEN_BOSS : NOMELD_PEN_NORMAL)[Math.min(s.noMeldTurns, 4)];
    let borsaCoins = 0;   // P100: Boğa coin ödemez (eski Borsa temettüsü kalktı)
    const jokerCoins = s.midasCoins + s.gumusPending + borsaCoins;
    const permCoin = s.permCoin || 0; // Coin Kasası (Grup H)
    /* MADDE C2 (2026-09-09): "4+ tur açılımsız → net = 1" UÇURUMU KALKTI.
       Artık her durumda aynı merdiven işler; ceza yalnız tabandan düşer. */
    let net = Math.max(1, base + bonus - penalty);
    if (corpCoinHalf) net = Math.max(1, Math.floor(net / 2));
    /* P58 · Kumarhane — bahis ödülü: raund coini ×bahis, katlama tuttuysa ×2 daha */
    const kumar = runModeOf(s).kumarhane ? this._betPayout(extraNotes) : null;
    if (kumar) net = net * kumar.coinMult;
    if (this.lanetliOn()) net = Math.round(net * this.curseCoinMult());   // LANETLİ RUN — lanet seviyesi başına raund coin'i +%10

    s.coinReport = { base, bonus, penalty, net, jokerCoins, permCoin, bondCoin: 0, noMeldTurns: s.noMeldTurns, boss, extraNotes };   // P52: Tahvil kaldırıldı
    gainCoins(s, net + jokerCoins + permCoin);
    if (s.tefeciCoinDebt) { const pay = Math.min(s.coins, s.tefeciCoinDebt); s.coins -= pay; extraNotes.push(`⏳ Zaman Tefecisi: −${pay} coin faiz`); s.tefeciCoinDebt = 0; }
    /* KAN SÖZLEŞMESİ (zor imza) — kazandın: 2× coin + lanetli eşya */
    if (s.bloodPact && s.bloodPact.round === s.roundSerial && s.bloodPact.hard) {
      gainCoins(s, net);
      if (!Array.isArray(s.betPicks)) s.betPicks = [];
      const pk = this._rollCursedPick(this.rng() < this.cursedLegChance() ? 'legendary' : 'rare', new Set());
      if (pk) { pk.source = 'cursedPath'; s.betPicks.push(pk); }
      extraNotes.push(`🩸 Kan Sözleşmesi tuttu: +${net} coin ve lanetli eşya`);
      s.bloodPact = null;
    }
    /* MADDE E1 — faiz raund gelirinden SONRA, store üretilmeden ÖNCE
       ödenir: "store açılışında cebinde ne varsa" onun üzerinden. */
    s.coinReport.interest = this._vipInterest();
    gainCoins(s, s.coinReport.interest);
    if (kumar) s.coinReport.bet = kumar;
    this._lanetRoundEnd(extraNotes);   // LANETLİ RUN — Lanetli Raund ödülü, Sessiz Çan / Lanet Kalbi bedeli
    if (boss) this._lanetStageEnd(extraNotes);
    /* P58 · Kumarhane — raund arası store YOK; yalnız stage sonu (boss) */
    if ((runModeOf(s).stageStore || this.lanetliOn()) && !boss) s.store = null;   // Lanetli Run: store yalnız durakta ve boss sonrası
    else { s.store = this._generateStore(s.pendingLocks); s.pendingLocks = null; }

    // Boss ödülü: Epic joker + stage geçiş yükseltmesi (GDD 5.3, 13.3)
    if (boss) {
      this._grantBossEpic();
      s.upgradeOffer = this.lanetliOn() ? null : this._genUpgradeOffer();   // Lanetli Run: stage güçlendirmesi yalnız Pınar'da
    }
    this._sealRunIfFinished();   // Grup M: son boss geçildiyse run burada biter
  },

  /* GDD 13.3 — yenilen boss'a ÖZEL Epic taş ödülü.
     PLAYTEST 26 · GRUP D (kullanıcı kararı 2026-09-09): bu blok eskiden
     `_finishWin` içine gömülüydü ve SIYRILARAK geçilen boss raundu
     (_finishWinSurvived — Lanetli Kaptan, Pandora/Umut vb.) ödülü hiç
     almıyordu. GDD 5.4 böyle bir istisna tanımlamıyor: "boss raundu
     kazanıldığında o boss'a özel Epic taş kazanılır". Sıyrılmanın bedeli
     zaten coin tarafında ödeniyor (sabit 1 coin, GDD 6.2) — ödülün
     tamamını da götürmesi belgeyle çelişiyordu. Ortak yol buraya alındı,
     iki bitiş de aynı ödülü verir. */
  _grantBossEpic() {
    const s = this.state;
    if (s.boss && s.boss.final) return;   // P71 — final ödülü run SONUNDA kalıcı açılır, run içinde verilmez
    if (s.boss && s.boss.vip) return this._vipGrant(s.boss.key);   // VIP Grup — boss'un adını taşıyan ödül jokeri
    const def = JOKER_DEFS[s.boss.key];
    if (!def) return;
    const j = this._initJoker({ id: ++_jokerId, key: def.key, name: def.name, desc: def.desc,
      rarity: 'epic', usesLeft: this._usesFor(def, 'epic'), fresh: true });
    if (def.mech === 'deck') {
      // Deste jokeri slot işgal etmez — desteye karışır (GDD 10)
      s.deckJokers.push(j);
      s.coinReport.epicReward = { name: def.name, placed: 'deck' };
    } else if (s.jokers.length < this.slotCap()) {
      s.jokers.push(j);
      s.coinReport.epicReward = { name: def.name, placed: 'slot' };
    } else if (s.backup.length < MAX_BACKUP) {
      j.waitLeft = 3;
      s.backup.push(j);
      s.coinReport.epicReward = { name: def.name, placed: 'backup' };
    } else {
      gainCoins(s, RARITY.epic.sell);
      s.coinReport.epicReward = { name: def.name, placed: 'sold' };
    }
  },

  /* ============================================================
     GRUP M (Playtest 7) — RUN GERÇEKTEN BURADA BİTER
     Sorun: 'runComplete' yalnız Game.nextRound() içinde tespit ediliyordu;
     nextRound ise STORE'un "Devam" düğmesinden çağrılıyor. Yani son boss
     geçildikten sonra oyuncuya önce güçlendirme ekranı, sonra store
     açılıyor, run devam ediyormuş gibi hissettiriyordu.
     Çözüm: zafer anında (raund kazanma değerlendirmesinin sonunda) kontrol
     edilir; son stage'in 3. raundu geçildiyse store ve güçlendirme
     teklifi HİÇ üretilmez, durum doğrudan 'runComplete' olur.
     ============================================================ */
  isRunFinished() {
    const s = this.state;
    return s.roundInStage >= 3 && s.stage >= this.totalStages();
  },

  _sealRunIfFinished() {
    const s = this.state;
    if (!this.isRunFinished()) return false;
    /* status 'won' KALIR — raund sonu zafer modalı normal şekilde çizilsin.
       Bayrak, modal kapanınca UI'ın store yerine zafer ekranına gitmesini
       sağlar (bkz. completeRun). */
    s.runFinished = true;
    s.upgradeOffer = null;   // artık harcanacak bir stage kalmadı
    s.store = null;          // store'a hiç geçilmez
    return true;
  },

  /* Zafer ekranına geçiş — UI, raund sonu modalı kapanınca çağırır. */
  completeRun() {
    const s = this.state;
    if (!s.runFinished) return { ok: false };
    s.status = 'runComplete';
    return { ok: true, stats: this.runStats() };
  },

  /* Zafer ekranının istatistik özeti (Grup M) */
  runStats() {
    const s = this.state;
    return {
      stages: this.totalStages(),
      rounds: s.roundsWon || 0,
      bosses: s.bossesBeaten || 0,
      totalScore: s.totalScore || 0,
      coins: s.coins,
      permMult: s.permMult,
      jokers: [...s.jokers, ...s.backup, ...s.deckJokers]
        .map(j => ({ name: j.name, key: j.key, rarity: j.rarity })),
      consumables: [...(s.consumables || [])],
    };
  },

  _finishWinSurvived() {
    const s = this.state;
    this._vipRoundEnd();   // VIP Grup
    // Grup F: boss şartı ihlaliyse sıyrılma da geçerli değil (GDD 13.4)
    const fail = this.bossFailReason();
    if (fail) { s.status = 'lost'; s.bossFail = fail; return; }
    s.status = 'won';
    s.roundsWon = (s.roundsWon || 0) + 1;         // Grup M
    s.totalScore = (s.totalScore || 0) + s.score;
    if (this.isBossRound()) s.bossesBeaten = (s.bossesBeaten || 0) + 1;
    const extraNotes = [];
    this._beltRoundEnd(extraNotes);   // P90 — kemer yıldızları (yaşlanmadan önce)
    this._ageJokers(extraNotes); // GDD 7.2 — store'dan önce süre düşümü
    const jokerCoins = s.midasCoins;   // P29 · Grup F: kristal kalktı
    const permCoin = s.permCoin || 0;
    s.coinReport = { base: 0, bonus: 0, penalty: 0, net: 1, jokerCoins, permCoin, bondCoin: 0, noMeldTurns: s.noMeldTurns, survived: true, boss: this.isBossRound(), extraNotes };   // P52: Tahvil kaldırıldı
    gainCoins(s, 1 + jokerCoins + permCoin);
    /* MADDE E1 — faiz sıyrılarak geçilen raundda da ödenir: taban geliri
       cezalandırılan bir raund, birikimi de cezalandırmamalı. */
    s.coinReport.interest = this._vipInterest();
    gainCoins(s, s.coinReport.interest);
    this._lanetRoundEnd(extraNotes);
    if ((runModeOf(s).stageStore || this.lanetliOn()) && !this.isBossRound()) s.store = null;   // P58 · Lanetli Run da
    else { s.store = this._generateStore(s.pendingLocks); s.pendingLocks = null; }
    if (this.isBossRound()) {
      /* PLAYTEST 26 · GRUP D — sıyrılarak geçilen boss da Epic ödülünü ALIR.
         (Eskiden yalnız yükseltme çarkı açılıyordu; GDD 5.4 böyle bir
         istisna tanımlamıyor, bkz. _grantBossEpic notu.) Sıyrılmanın
         bedeli coin tarafında kalır: taban ödeme sabit 1'dir. */
      this._grantBossEpic();
      s.upgradeOffer = this.lanetliOn() ? null : this._genUpgradeOffer();   // Lanetli Run: stage güçlendirmesi yalnız Pınar'da
    }
    this._sealRunIfFinished();   // Grup M: sıyrılarak geçilse de run biter
  },

  /* ---------- Stage sonu güçlendirme ÖDÜLÜ (Grup H) ----------
     PLAYTEST 10 · KULLANICI KARARI — SEÇİM KALDIRILDI, ÇARK KARAR VERİYOR.
     Eski akış: 5 seçenek sunuluyor, oyuncu 2'sini seçiyordu (çark yalnız
     seçenekleri dağıtan bir süstü). Yeni akış: İKİ çark döner ve iki
     RASTGELE güçlendirmeyi doğrudan verir — seçim ekranı yok.
     Sayı neden yine 2: hedef eğrisi "stage başına ~2 kalıcı güç"e göre
     kalibre edildi (v4'ten beri), bunu bozmamak için ödül adedi korundu;
     değişen tek şey kararın kimde olduğu.
     İki çark AYNI güçlendirmeyi veremez (havuzdan çekilirler): aynı kalıcı
     gücü iki kez almak "tek ödül" hissi yaratırdı.
     Sonuçlar teklif ÜRETİLİRKEN belirlenir (kayıt/geri yükleme güvenli),
     etkiler `rollStageUpgrades()` çağrılınca UYGULANIR ve `applied`
     bayrağıyla ikinci kez uygulanamaz. */
  UPGRADE_PICKS: 2,
  _genUpgradeOffer(picks = this.UPGRADE_PICKS) {
    const s = this.state;
    const avail = Object.values(UPGRADE_DEFS).filter(u => {
      /* RAF TAVANI: joker rafı 4'e VE değnek/paket rafı 5'e ulaştıysa
         Vitrin artık hiçbir şey yapamaz → çarka hiç girmez. */
      if (u.key === 'raf' && this.shopShelvesFull()) return false;
      if (u.key === 'usta' && (s.carpanScale || 0) >= 1) return false;  // Grup E: tek sefer
      if (u.key === 'tilsimU' && (s.permIslekReduce || 0) >= 0.20) return false;
      if (u.key === 'zanaat' && !s.jokers.length && !s.backup.length && !s.deckJokers.length) return false;
      /* GRUP I (P20) — tavana vurmuş ya da anlamsız kalan seçenek çarka
         hiç girmez; oyuncuya "hiçbir şey yapmayan" bir ödül düşemez. */
      if (u.key === 'bileme' && (s.permComboBonus || 0) >= 1) return false;
      /* denetim3 #22 (kullanıcı: "run boyunca 1 kez çıkmalı") — eski tavan +2 turdu (GDD 22 "+2 tura ulaşınca") */
      if (u.key === 'uzunSoluk' && (s.permTurns || 0) >= 1) return false;
      if (u.key === 'sigorta' && s.sellFull) return false;
      /* GRUP E (P22) — İkinci Şans iki ek kapıdan geçer:
         · run boyunca bir kez teklif edilir (`secondChanceTaken`);
         · elde zaten Game Over'ı önleyen bir joker varsa hiç çıkmaz —
           aynı işi yapan ikinci bir ağ, ödül çarkının bir dişini boşa
           harcamaktan ibaret olurdu. */
      if (u.key === 'ikinciSans'
        && ((s.secondChance || 0) >= 1 || s.secondChanceTaken || this.hasRescueJoker())) return false;
      if (u.key === 'ustaninMuhru'
        && ![...s.jokers, ...s.backup, ...s.deckJokers].some(j => this._sealable(j))) return false;   // denetim BE-16
      return true;
    });
    const rolled = [];
    const pool = [...avail];
    while (rolled.length < picks && pool.length)
      rolled.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0].key);
    /* P63 — ETKİLİ STOP: her makaranın şeridi motorda. Kalan havuz makaralara
       AYRIK dağıtılır → iki makara asla aynı güçlendirmede duramaz. Şeridin
       SON elemanı önceden seçilen ödüldür (STOP'a basılmazsa o gelir). */
    const parts = rolled.map(k => [k]);
    pool.forEach((u, i) => parts[i % Math.max(1, parts.length)].push(u.key));
    const strips = rolled.map((k, i) => {
      const own = parts[i];
      const strip = [];
      for (let n = 0; n < PACK_REEL_LEN - 1; n++) strip.push(own[Math.floor(this.rng() * own.length)]);
      strip.push(k);
      return strip;
    });
    // `options` eski alan adı — kayıt uyumu ve dış okuyucular için korunur
    return { rolled, options: rolled, applied: false, strips, stopped: [] };
  },

  /* İki çarkın sonucunu UYGULA. UI çarklar durunca çağırır; ikinci çağrı
     bir şey yapmaz (çift uygulama koruması). */
  rollStageUpgrades() {
    const s = this.state;
    if (!s.upgradeOffer) return { ok: false, error: 'Ödül çarkı yok.' };
    if (s.upgradeOffer.applied)
      return { ok: true, keys: [...s.upgradeOffer.rolled], notes: [], already: true };
    const notes = [];
    for (const key of s.upgradeOffer.rolled) notes.push(...this._applyUpgrade(key));
    s.upgradeOffer.applied = true;
    return { ok: true, keys: [...s.upgradeOffer.rolled], notes };
  },

  /* Ödül ekranını kapat (store'a geçilirken). */
  closeUpgradeOffer() {
    if (this.state.upgradeOffer && !this.state.upgradeOffer.applied)
      this.rollStageUpgrades();   // ekran atlansa bile ödül kaybolmaz
    this.state.upgradeOffer = null;
    return { ok: true };
  },

  _applyUpgrade(key) {
    const s = this.state;
    const notes = [];
    if (key === 'carpan') {
      s.permMult = round2(s.permMult + UP_VAL.carpan);   // GRUP I (P20): 0.5 → 0.8 · P42: 0.8 → 1.5
      notes.push(`✖️ Kalıcı Çarpan: tüm açılımlara kalıcı +${UP_VAL.carpan}x`);
    } else if (key === 'altinDamar') {
      s.permRawBonus = round2((s.permRawBonus || 0) + UP_VAL.altinDamar);
      notes.push(`💎 Mihenk Taşı: her açılımın ham puanı kalıcı +%${Math.round(s.permRawBonus * 100)}`);
    } else if (key === 'bileme') {
      s.permComboBonus = UP_VAL.bileme;
      notes.push(`🔩 Çift Hançer: bir turda 2+ grup açtığında +${UP_VAL.bileme.toFixed(1)}x`);
    } else if (key === 'uzunSoluk') {
      s.permTurns = (s.permTurns || 0) + UP_VAL.uzunSoluk;
      if (s.status === 'playing') s.maxTurns = 4 + s.permTurns;
      notes.push(`⏱ Cep Saati: her raund artık ${4 + s.permTurns} tur`);
    } else if (key === 'sigorta') {
      s.sellFull = true;
      notes.push(`🛡 Sigorta: bundan sonra jokerler alış fiyatının %${Math.round(SIGORTA_RATE * 100)}'ine satılır`);
    } else if (key === 'ikinciSans') {
      s.secondChance = 1;
      s.secondChanceTaken = true;   // Grup E (P22): bir daha teklif edilmez
      notes.push('❤️‍🩹 İkinci Şans: kaybedeceğin ilk raund baştan başlayacak');
    } else if (key === 'kayipSandik') {
      /* Havuz: Legendary + Mythic değnekler. Envanter doluysa coin'e çevrilir
         ki ödül hiçbir koşulda boşa gitmesin. */
      const pool = Object.values(CONSUMABLES).filter(d =>
        (d.rarity === 'legendary' || d.rarity === 'mythic') && this._consumOfferable(d.key));
      const def = pool[Math.floor(this.rng() * pool.length)];
      gainCoins(s, UP_VAL.kayipSandik);
      if (s.consumables.length < this.consumCap()) {
        s.consumables.push(def.key);
        notes.push(`🎁 Kayıp Sandık: ${def.icon} ${def.name} ve +${UP_VAL.kayipSandik} coin`);
      } else {
        gainCoins(s, def.price);
        notes.push(`🎁 Kayıp Sandık: envanter dolu — ${def.name} yerine +${def.price} coin (toplam +${UP_VAL.kayipSandik + def.price})`);
      }
    } else if (key === 'ustaninMuhru') {
      const order = ['common', 'rare', 'epic', 'legendary', 'mythic', 'final'];
      /* denetim BE-16 — zaten yaşlanmayan joker (The World, Freedom, ★★★ kemer, ∞ süre) mühür almaz */
      const cand = [...s.jokers, ...s.backup, ...s.deckJokers].filter(j => this._sealable(j));
      const best = cand.sort((a, b) => order.indexOf(b.rarity) - order.indexOf(a.rarity))[0];
      if (best) {
        best.runLong = true;
        notes.push(`🔮 Ebedi Mühür: ${best.name} artık yaşlanmıyor — run boyu senin`);
      } else {
        gainCoins(s, 20);
        notes.push('🔮 Ebedi Mühür: mühürlenecek joker yok — +20 coin');
      }
    } else if (key === 'cekis') {
      s.permDraw = (s.permDraw || 0) + UP_VAL.cekis;
      notes.push(`🎴 Bol Çekiş: tur başına artık ${5 + s.permDraw} taş çekiyorsun`);
    } else if (key === 'zanaat') {
      let n = 0;   // GRUP I (P20): +2 → +3 · P42: +3 → +2
      for (const j of [...s.jokers, ...s.backup, ...s.deckJokers]) { j.usesLeft += UP_VAL.zanaat; n++; }
      notes.push(`🔧 Zanaatkâr: ${n} jokerin süresi +${UP_VAL.zanaat} raund uzadı`);
    } else if (key === 'raf') {
      /* Önce joker rafı 4'e, sonra değnek/paket rafı 5'e büyür. İkisi de
         tavandayken bu ödül zaten havuza girmez; yine de sessizce yutulmasın
         diye coin'e çevrilir (kayıttan gelen uç durumlar için emniyet). */
      if (this.shopJokerSlots() < SHOP_JOKER_MAX) {
        s.extraShopSlots = (s.extraShopSlots || 0) + UP_VAL.raf;
        this._addShopSlotNow();   // mevcut store'a da hemen 1 raf (his: anında etki)
        notes.push(`🏪 Vitrin: joker rafı artık ${this.shopJokerSlots()} kart (tavan ${SHOP_JOKER_MAX})`);
      } else if (this.shopExtraSlots() < SHOP_EXTRA_MAX) {
        s.extraRowSlots = (s.extraRowSlots || 0) + UP_VAL.raf;
        this._addExtraSlotNow();
        notes.push(`🏪 Vitrin: değnek/paket rafı artık ${this.shopExtraSlots()} kart (tavan ${SHOP_EXTRA_MAX})`);
      } else {
        gainCoins(s, 10);
        notes.push('🏪 Vitrin: iki raf da tavanda — +10 coin');
      }
    } else if (key === 'kasa') {
      gainCoins(s, UP_VAL.kasaNow);   // GRUP I (P20): 25 → 40
      s.permCoin = (s.permCoin || 0) + UP_VAL.kasaPer;
      notes.push(`💰 Coin Kasası: +${UP_VAL.kasaNow} coin ve her raund sonunda kalıcı +${UP_VAL.kasaPer} coin`);
    } else if (key === 'tilsimU') {
      s.permIslekReduce = round2((s.permIslekReduce || 0) + UP_VAL.tilsim);   // GRUP I: %5 → %8 · P42: %8 → %10
      notes.push(`🧵 Kırmızı İp: işlek riski kalıcı -%${Math.round(s.permIslekReduce * 100)}`);
    } else if (key === 'usta') {
      s.carpanScale = 1;
      notes.push('🀄 Usta Eli: grup sayın artık çarpan tablosunda iki kat sayılıyor');
    }
    return notes;
  },

  /* ---------- Store (GDD 6.4–6.8) ---------- */

  /* Grup B: stage'e bağlı rarity eğrisi (RARITY_CURVE) */
  /* curve verilmezse normal store eğrisi; paketler PACK_RARITY_CURVE geçer */
  _rollRarity(curve) {
    /* GRUP L (kullanıcı kararı 2026-09-06) — TRAINER'DA STAGE KISITI YOK.
       "Legendary/Mythic erken stage'de nadir çıksın" eğrisi bir DENGE
       kuralıdır ve yalnız normal oyuna aittir. Trainer bir test tezgâhı
       olduğu için orada eğrinin EN CÖMERT satırı (son stage) kullanılır:
       her rarity, ilk raundtan itibaren serbestçe çıkabilir. Eğrinin
       kendisine dokunulmaz — yalnız hangi satırın okunduğu değişir. */
    const table = curve || RARITY_CURVE;
    /* MADDE D — Hızlı Run eğriyi GERER: 4 stage → 2,4,6,8 (bkz. curveStage).
       Kullanıcı kararı 2026-09-09: "bu run 4 turluk olduğu için Legendary
       ve Mythic'ler de çıkabilsin". Düz okumada mod, Legendary'yi fiilen
       hiç göstermiyordu (C1-C4 payı %1.2-15). */
    const ch = this.trainerMode
      ? table.length
      : Math.min(curveStage(this.state, this.state?.stage || 1), table.length);
    const w = table[ch - 1];
    const r = this.rng();
    let acc = 0;
    for (const key of ['common', 'rare', 'legendary', 'mythic']) {
      acc += w[key];
      if (r < acc) return key;
    }
    return 'common';
  },

  /* Kilitli (locked) ve satılmamış ürünleri bir sonraki store'a taşımak için topla.

     KİLİT ARTIK YALNIZ JOKER SLOTLARINDA (kullanıcı kararı 2026-09-03).
     Değnek, Özel Taş ve Gizli Paket slotlarındaki kilit tamamen kaldırıldı.
     Gerekçe: kilit bir PLANLAMA aracıdır — "coinim yetmedi, şu jokeri
     sonraki store'a saklayayım" kararı anlamlıdır, çünkü joker kalıcı bir
     yatırımdır ve havuzdan bir daha çıkması şansa kalır. Tek seferlik
     değnekte, rastgele değer üreten özel taş slotunda ve zaten kumar olan
     pakette aynı karar yoktu: kilit orada yalnızca store yenilenmesini
     anlamsızlaştıran bir düğmeydi. */
  _locksFrom(store) {
    if (!store) return null;
    const items = store.items.filter(i => i.locked && !i.sold);
    return items.length ? { items } : null;
  },

  _generateStore(locks) {
    const s = this.state;
    const items = [];
    /* denetim3 #30 (kullanıcı: "joker rafı en çok 4 olabilir, 5-6'ya çıkıp taşıyor") — Kumarhane'nin
       stage sonu bonusu (+2) ve Vitrin ile birlikte de raf SHOP_JOKER_MAX'ı (4) geçmez */
    const slotCount = Math.min(SHOP_JOKER_MAX, this.shopJokerSlots()   // 2 taban, tavan 3 (Vitrin) — P51
      + (runModeOf(s).storeBonus || 0));   // P58 · Kumarhane: tek, büyük store
    let pool = this.jokerPool(d => d.rarity !== 'epic');
    // Trainer: opsiyonel store filtresi — yalnız seçilen jokerler çıkabilir
    if (this.trainerMode && s.trainerStoreFilter?.length) {
      const f = pool.filter(d => s.trainerStoreFilter.includes(d.key));
      if (f.length) pool = f;
    }
    const anarchist = this.slotRecs().some(j => j.key === 'anarsist');
    // Anarşist "Kara Pazar" (yeniden tasarım): fiyatlar HER ZAMAN oyuncu
    // lehine sapar (×0.4–×0.9). basePrice UI'da üstü çizili gösterilir.
    /* denetim karar 4 (kullanıcı kararı 2026-10-21) — Kupon normal indirimin
       ÜSTÜNE binince toplam indirim %60'ı geçmez: fiyat liste fiyatının %40'ının
       altına inmez (`list` verilmezse `base` liste fiyatıdır). rng çekiş sayısı aynı. */
    const anar = (base, list = base) => Math.max(1, Math.ceil(list * 0.4), Math.round(base * (0.4 + this.rng() * 0.5)));
    // kilitli ürünler döngüden düşmez; Anarşist varsa fiyatları yine sapar (GDD 9/15)
    for (const it of (locks?.items ?? []).slice(0, slotCount)) {
      if (anarchist) { it.basePrice = jokerPrice(it.key, it.rarity); it.price = anar(it.basePrice); }
      items.push(it);
    }
    // Çeşitlilik (madde 19): sahip olunan jokerler, bu store'da zaten
    // seçilenler ve bir önceki store'da çıkanlar havuzdan düşülür —
    // "hep aynı jokerler çıkıyor" hissini kıran katmanlı filtre.
    // Aday kalmazsa filtreler sırayla gevşetilir.
    const ownedKeys = this._ownedJokerKeys();   // denetim SY-12 — susturulan joker de "sahip olunan" sayılır
    const recentKeys = new Set(s.lastStoreKeys || []);
    const takenKeys = new Set(items.map(i => i.key));
    for (let i = items.length; i < slotCount; i++) {
      /* P123 — kilidi açılmış final jokeri rafa RASTGELE girer. Aday yoksa zar atılmaz
         (final jokeri açmamış oyuncunun seed akışı değişmez). Trainer store filtresi açıkken çıkmaz. */
      const finalsLeft = (this.trainerMode && s.trainerStoreFilter?.length) ? []
        : (s.finalPool || []).filter(k => JOKER_DEFS[k] && !ownedKeys.has(k) && !takenKeys.has(k));
      if (finalsLeft.length && this.rng() < FINAL_SHOP_CHANCE) {
        const fdef = JOKER_DEFS[finalsLeft[Math.floor(this.rng() * finalsLeft.length)]];
        takenKeys.add(fdef.key);
        let fprice = this.modePrice(jokerPrice(fdef.key, 'final')), fbase;
        if (anarchist) { fbase = fprice; fprice = anar(fprice, fbase); }
        items.push({ key: fdef.key, name: fdef.name, desc: fdef.desc, rarity: 'final', price: fprice, basePrice: fbase, discounted: false, sold: false });
        continue;
      }
      let rarity = this._rollRarity();
      const inRarity = pool.filter(d => d.rarity === rarity);
      let candidates = inRarity.filter(d => !ownedKeys.has(d.key) && !takenKeys.has(d.key) && !recentKeys.has(d.key));
      if (!candidates.length) candidates = inRarity.filter(d => !ownedKeys.has(d.key) && !takenKeys.has(d.key));
      if (!candidates.length) candidates = inRarity.filter(d => !takenKeys.has(d.key));
      if (!candidates.length) { rarity = 'common'; candidates = pool.filter(d => d.rarity === 'common' && !takenKeys.has(d.key)); }
      if (!candidates.length) candidates = pool.filter(d => d.rarity === 'common');
      if (!candidates.length) candidates = pool; // trainer filtresi daraltmışsa emniyet
      let def = candidates[Math.floor(this.rng() * candidates.length)];
      /* VIP Grup — The VIPs: dört VIP yenilince (Game.vipsUnlocked, profilden) store Mythic çıkardığında %1 */
      if (rarity === 'mythic' && this.vipsUnlocked && !this.trainerMode && !ownedKeys.has('theVips') && !takenKeys.has('theVips')
        && this.rng() < VIPS_STORE_P) def = JOKER_DEFS.theVips;
      takenKeys.add(def.key);
      const rInfo = RARITY[rarity];
      const listPrice = this.modePrice(jokerPrice(def.key, rarity));   // MADDE D4
      const discounted = this.rng() < rInfo.discount;
      /* MADDE B1 (kullanıcı kararı 2026-09-09) — İNDİRİM ARTIK GÖRÜNÜR.
         `basePrice` eskiden YALNIZ Anarşist jokeri varken atanıyordu; bu
         yüzden normal indirimde UI'daki üstü çizili eski fiyat (ui.js
         `anarOld`) hiç çizilmiyordu ve buton sadece "3 💰" yazıyordu —
         oyuncunun karşılaştıracak bir referansı yoktu. Kullanıcı raporu
         "hiç indirimle karşılaşmadım" idi; ölçüm ise indirimin store
         başına %36-53, run başına ~12.8 kez çıktığını gösterdi. Yani
         mekanik çalışıyordu, yalnız GÖRÜLMÜYORDU. */
      let price = discounted ? this.modePrice(jokerDiscPrice(def.key, rarity)) : listPrice, basePrice;
      if (discounted) basePrice = listPrice;
      if (anarchist) { basePrice = basePrice ?? price; price = anar(price, basePrice); }   // denetim karar 4
      /* GRUP D/17 (kullanıcı kararı 2026-08-28) — PANDORA STORE'DA KENDİ
         ADIYLA DURUR. Kart eskiden "Gizemli Kutu" takma adıyla satılıyordu;
         oysa temanın kendisi zaten "Pandora'nın kutusu" — ismi saklamak
         bilgi vermiyor, yalnız oyuncunun kartı tanımasını engelliyordu.
         Gizli kalan tek şey İÇİNDEKİDİR: hangi varyanta (Umut · Salgın ·
         Armağan) dönüşeceği ele geldiğinde belli olur, açıklama da bunu
         söyler. */
      const disguise = def.key === 'truva';
      items.push({
        key: def.key,
        name: def.name,
        desc: disguise ? 'Kapalı, ağır bir kutu. Eline geldiğinde açılacak — içinden üç jokerden biri çıkacak.' : def.desc,
        rarity, price, basePrice, discounted, sold: false,
      });
    }
    // GDD 6.5b — 1 tüketilebilir slot; çıkış oranları dağılım olarak kullanılır
    let consumable;
    {
      // Grup K — tüketilebilir rarity'si de stage eğrisinden gelir:
      // erken stage'de Legendary/Mythic tüketilebilir neredeyse çıkmaz
      const cRar = this._rollRarity();
      const offerable = Object.values(CONSUMABLES).filter(d => this._consumOfferable(d.key));
      let cPool = offerable.filter(d => d.rarity === cRar);
      if (!cPool.length) cPool = offerable.filter(d => d.rarity === 'common');
      if (!cPool.length) cPool = offerable;
      const cDef = cPool[Math.floor(this.rng() * cPool.length)];
      let cPrice = this.modePrice(cDef.price), cBase;   // MADDE D4
      if (anarchist) { cBase = cPrice; cPrice = anar(cPrice); }
      consumable = { key: cDef.key, name: cDef.name, icon: cDef.icon, desc: cDef.desc,
        rarity: cDef.rarity, price: cPrice, basePrice: cBase, sold: false };
    }
    /* GRUP G (kullanıcı kararı 2026-09-07) — ÖZEL TAŞ RAFTAN KALKTI.
       GDD 6.5c'nin "1 Özel Normal Taş slotu" kuralı yürürlükten kalktı:
       özel taşlar artık YALNIZ 2'li Özel Taş Paketi'nden çıkar. `specialTile`
       alanı ESKİ KAYITLAR için null olarak korunur (kayıttan yüklenen bir
       store nesnesinde alan aranıyor olabilir); üretilmez, UI'da çizilmez. */
    const specialTile = null;
    /* Gizli Paketler (Grup D) — üç tür, her biri kendi ihtimali ve fiyatıyla;
       aynı store'da en fazla PACK_MAX_SLOTS tanesi çıkar. Paketler
       KİLİTLENEMEZ (bkz. _locksFrom): her store'da baştan çekilirler. */
    const packs = [];
    const packSlots = this.shopPackSlots();   // ikinci rafın büyüyen kısmı
    const takenKinds = new Set();
    /* GRUP N (P20) — stage'e bağlı ek çıkış ihtimali ve doluluk elemesinin
       kaldırılması. `_packHasRoom` yerine `_packUseful` bakılır: paket
       ancak verecek HİÇBİR ŞEYİ kalmadıysa (ör. tüm özel taş türleri
       tavanda) elenir; envanterin dolu olması artık paketi engellemez. */
    const stageBonus = Math.min(PACK_STAGE_CAP,
      PACK_STAGE_BONUS * Math.max(0, (s.stage || 1) - 1));
    /* P67 — paketler GARANTİ: her tür bir kez (verecek şeyi kalmayan tür
       hariç); Vitrin'le açılan fazladan slot rastgele bir türün
       İKİNCİ paketidir. `chance`/`stageBonus` artık yalnız eski kayıt
       uyumu için tanımlı, üretimde kullanılmaz. */
    void stageBonus;
    const mkPack = (def) => {
      let pp = this.modePrice(def.price), ppBase;       // MADDE D4
      if (anarchist) { ppBase = pp; pp = anar(pp); }
      packs.push({ kind: def.kind, price: pp, basePrice: ppBase, sold: false });
      takenKinds.add(def.kind);
    };
    const usable = Object.values(PACK_DEFS).filter(def => this._packUseful(def.kind));
    for (const def of usable) {
      if (packs.length >= packSlots) break;
      mkPack(def);
    }
    while (packs.length < packSlots && usable.length) {
      mkPack(usable[Math.floor(this.rng() * usable.length)]);
    }
    // sonraki üretimde "az önce bunlar çıktı" filtresi için kaydet (madde 19)
    s.lastStoreKeys = items.map(i => i.key);
    const store = { items, consumable, specialTile, packs, rerollUsed: false,
      rerollCount: 0, freeReroll: false, anarchist };
    this._applyCatchUp(store);
    if ((s.freeJokerTickets || 0) > 0 && items.length) {
      const top = items.reduce((a, c) => (c.price > a.price ? c : a));
      top.free = true; top.basePrice = top.basePrice || top.price; top.price = 0;   // eski fiyat üstü çizili görünür
    }
    return store;
  },

  /* ==========================================================================
     MADDE E2 (kullanıcı kararı 2026-09-09) — CATCH-UP RAFI
     Cüzdan `CATCHUP_COIN_LIMIT`in altına düşerse store'daki EN UCUZ joker
     %60 indirime girer ve o store'un ilk reroll'ü bedava olur.

     NEDEN: ölüm sarmalı ekonomiktir — parasız kalırsan kart alamazsın,
     kart alamayınca hedefe yetişemezsin, yetişemeyince run biter. Ölçüm
     karşılama oranının S4'ten sonra 1'in altına düştüğünü gösteriyor
     (S8'de 0.30), yani bu sarmal YAPISALDIR, oyuncu hatası değildir.

     İki bilinçli sınır var, ikisi de sömürüyü kapatmak için:
     · Yalnız EN UCUZ kalem indirime girer — yani catch-up kurtarır ama
       KAZANDIRMAZ; Common'a düşmüş bir rafta Legendary hediye etmez.
     · Stage başına bir kez. Aynı store içinde (bedava reroll sonrası)
       indirim korunur, ama aynı stage'in sonraki raundlarında tekrar
       tetiklenmez. Yoksa "bilerek fakir kal" kârlı bir strateji olurdu.
     ========================================================================== */
  CATCHUP_COIN_LIMIT: 8,
  CATCHUP_RATE: 0.4,          // %60 indirim → fiyatın %40'ı
  _applyCatchUp(store) {
    const s = this.state;
    if (!s || s.coins >= this.CATCHUP_COIN_LIMIT) return;
    const at = (s.stage || 1) * 10 + (s.roundInStage || 0);
    const firstTime = s.catchUpStage !== s.stage;
    const sameStore = s.catchUpAt === at;
    if (!firstTime && !sameStore) return;
    const avail = store.items.filter(it => !it.sold);
    if (!avail.length) return;
    const cheapest = avail.reduce((a, b) => (b.price < a.price ? b : a));
    if (cheapest.basePrice == null) cheapest.basePrice = cheapest.price;
    cheapest.price = Math.max(1, Math.round(cheapest.price * this.CATCHUP_RATE));
    cheapest.catchUp = true;
    cheapest.discounted = true;     // üstü çizili eski fiyat B1 ile çizilir
    if (firstTime) store.freeReroll = true;
    s.catchUpStage = s.stage;
    s.catchUpAt = at;
  },


  /* GRUP N (P20) — "bu paketin verecek bir şeyi var mı?"
     `_packHasRoom`ten farkı: ENVANTER DOLULUĞUNA bakmaz. Yer yoksa ödül
     coin'e çevrilir; paket yalnız üretecek İÇERİK kalmadığında elenir.
     · special : tüm taş türleri kopya tavanında mı?
     · consum  : değnek havuzu boş olamaz → her zaman geçerli
     · joker   : sahip olunmayan joker kaldı mı? */
  _packUseful(kind) {
    const s = this.state;
    if (kind === 'special')
      return Object.values(SPECIAL_TILES).some(k => !k.noStore
        && s.specialTiles.filter(x => x.kind === k.key).length < k.maxCopies);
    if (kind === 'consum') return true;
    if (kind === 'joker') {
      const owned = this._ownedJokerKeys();   // denetim SY-12
      return this.jokerPool(d => d.rarity !== 'epic' && !owned.has(d.key)).length > 0;
    }
    return false;
  },

  /* Yer yoksa ödülün coin karşılığı — TESELLİ, ödül değil.
     Satış değeri alınır ama PAKET FİYATININ YARISIYLA sınırlanır. Sınır
     şart: Mythic bir değneğin satış değeri 15, tüketilebilir paketi ise 9
     coin — sınırsız bırakılsaydı envanteri bilerek dolu tutup paket
     açmak GARANTİ KÂR eden bir döngü olurdu (ölçüm: 100 coin → 106).
     Tavanla birlikte dönüşüm her zaman zarardadır, yani paket yalnız
     "ödül boşa gitmesin" diye satın alınır. */
  _packFallbackCoins(opt, cap) {
    if (!opt) return 0;
    let v = 0;
    if (opt.type === 'consum') v = Math.round((CONSUMABLES[opt.key]?.price || 8) / 2);
    else if (opt.type === 'special') v = Math.round((SPECIAL_TILES[opt.kind]?.price || 8) / 2);
    else if (opt.type === 'joker') v = jokerSell(opt.key, JOKER_DEFS[opt.key]?.rarity || 'common');
    if (cap != null) v = Math.min(v, cap);
    return Math.max(1, v);
  },

  /* GRUP G (2026-09-07): `buySpecialTile()` KALDIRILDI. Özel taşlar
     store rafında tek tek satılmıyor; tek kaynakları 2'li Özel Taş
     Paketi (bkz. PACK_DEFS.special ve `buyPack`). */

  /* Gizli Paket satın al/aç (Grup D — üç tür).
     index: s.store.packs içindeki sıra. Paketten PACK_SECOND_CHANCE ile 2,
     yoksa 1 içerik çıkar; içerikler türüne göre doğrudan sahiplenilir. */
  buyPack(index = 0) {
    const s = this.state;
    const pack = s.store?.packs?.[index];
    if (!pack || pack.sold) return { ok: false, error: 'Ürün mevcut değil.' };
    /* GRUP N (P20): doluluk artık satın almayı ENGELLEMEZ — yer yoksa
       ödül coin'e çevrilir (bkz. _grantPackOption). Yalnız paketin
       üretecek içeriği hiç kalmadıysa satış reddedilir. */
    if (!this._packUseful(pack.kind))
      return { ok: false, error: this._packFullError(pack.kind) };
    if (s.coins < pack.price) return { ok: false, error: 'Yetersiz coin.' };
    const mode = (PACK_DEFS[pack.kind] || PACK_DEFS.special).mode || 'slot';

    /* SEÇİMLİ PAKET (Grup F) — PACK_CHOICES seçenek üretilir, HİÇBİRİ
       sahiplendirilmez. Oyuncu choosePackOption ile birini alır, diğerleri
       kaybolur. Paket parası burada ödenir ki "aç, bak, vazgeç" olmasın. */
    if (mode === 'choice') {
      const avoid = new Set();
      const options = [];
      for (let i = 0; i < PACK_CHOICES; i++) {
        const o = this._rollPackOption(pack.kind, avoid);
        if (!o) break;
        avoid.add(o.key);
        options.push(o);
      }
      if (!options.length) return { ok: false, error: this._packFullError(pack.kind) };
      spendCoins(s, pack.price);
      pack.sold = true;
      pack.pending = { mode: 'choice', options };
      return { ok: true, mode: 'choice', kind: pack.kind, index, options };
    }

    /* SLOT PAKET (Grup F) — 1 ya da 2 ödül; her ödül için bir çark döner.
       Sonuç burada kesinleşir (motor rastgeleliği tek yerde kalsın), UI
       yalnız o sonucu göstermek üzere çarkı çevirir. */
    const def = PACK_DEFS[pack.kind] || PACK_DEFS.special;
    /* GRUP G: `count` verilmişse ödül sayısı SABİTTİR (özel taş paketi
       her zaman 2 verir), yoksa eski PACK_SECOND_CHANCE kurası işler. */
    const count = def.count != null ? def.count
      : ((def.second !== false && this.rng() < PACK_SECOND_CHANCE) ? 2 : 1);
    const contents = [];
    /* Aynı pakette aynı kalem iki kez çıkmasın (seçimli paketteki `avoid`
       ile aynı kural; slot paketinde eksikti — 2'li özel taş paketi
       zorunlu olunca görünür hâle geldi). */
    const avoid = new Set();
    for (let i = 0; i < count; i++) {
      if (!this._packUseful(pack.kind)) break;
      const got = this._openPackOne(pack.kind, Math.floor(pack.price / 2), avoid);
      if (!got) break;
      if (got.key != null) avoid.add(got.key);
      contents.push(got);
    }
    if (!contents.length) return { ok: false, error: this._packFullError(pack.kind) };
    spendCoins(s, pack.price);
    pack.sold = true;
    pack.contents = contents; // store kartında "açıldı" görünümü için
    const reels = contents.map(c => this._packReel(pack.kind, c));
    pack.reels = reels;          // P63 — STOP hangi sembolde durduğunu buradan doğrular
    pack.stopped = [];
    return { ok: true, mode: 'slot', kind: pack.kind, index, contents, reels };
  },

  /* ============================================================
     P63 — ETKİLİ STOP (kullanıcı kararı 2026-10-04: "kaymalı zamanlama",
     üç çarkta: açılış, store paketi, stage sonu güçlendirme).
     Makara sürekli döner; STOP'a basınca 1-3 sembol kayar ve ORTA ÇİZGİDE
     duran sembol oyuncunun olur. Basılmazsa çark eskisi gibi kendisi
     yavaşlar ve önceden seçilen ödülde (şeridin son elemanı) durur — o yol
     motora hiç uğramaz. Önceden verilen ödül geri alınıp yenisi verilir
     (`_ungrantGot`); her makara bir kez durdurulur.
     ============================================================ */
  /* kullanıcı 2026-10-29 — slot paketine PAS: çıkanı almazsın (paket parası iade edilmez) */
  passPack(index = 0) {
    const s = this.state;
    const pack = s.store?.packs?.[index];
    if (!pack || !pack.sold || !pack.contents || pack.passed) return { ok: false };
    for (const got of pack.contents) this._ungrantGot(got);
    pack.passed = true;
    return { ok: true };
  },
  _ungrantGot(got) {
    const s = this.state;
    if (!got) return;
    if (got.converted) { spendCoins(s, Math.min(got.coins || 0, s.coins)); return; }
    if (got.type === 'special') {
      const i = s.specialTiles.findIndex(x => got.sid != null ? x.sid === got.sid : (x.kind === got.kind && x.color === got.color && x.number === got.number));
      if (i >= 0) s.specialTiles.splice(i, 1);
      return;
    }
    if (got.type === 'consum') {
      const i = s.consumables.lastIndexOf(got.key);
      if (i >= 0) s.consumables.splice(i, 1);
      return;
    }
    if (got.type === 'joker' && got.jokerId != null) {
      if (s.fuzyonPending && s.fuzyonPending.id === got.jokerId) { s.fuzyonPending = null; return; }
      for (const arr of [s.jokers, s.backup, s.deckJokers]) {
        const i = arr.findIndex(j => j.id === got.jokerId);
        if (i >= 0) { arr.splice(i, 1); return; }
      }
    }
  },
  /* where: 'opening' (a = makara) · 'pack' (a = paket, b = makara) · 'upgrade' (a = makara)
     sym: şeritteki sembolün sırası. Dönüş: { ok, got | key, landed } */
  reelStop(where, a, b, c) {
    const s = this.state;
    if (where === 'opening') {
      const i = a, sym = b;
      const strip = (s.openingReels || [])[i], cur = (s.openingJokers || [])[i];
      if (!strip || !cur || !Number.isInteger(sym) || sym < 0 || sym >= strip.length) return { ok: false };
      s.openingStopped = s.openingStopped || [];
      if (s.openingStopped[i]) return { ok: false, error: 'Bu makara zaten durdu.' };
      s.openingStopped[i] = true;
      if (sym === strip.length - 1) return { ok: true, got: cur, landed: sym };
      const o = strip[sym];
      const def = JOKER_DEFS[o.key];
      if (!def) return { ok: true, got: cur, landed: strip.length - 1 };
      this._ungrantGot({ ...cur, type: 'joker' });
      const j = this._initJoker({ id: ++_jokerId, key: def.key, name: def.name, desc: def.desc,
        rarity: o.rarity, usesLeft: this._usesFor(def, o.rarity), fresh: true });
      if (def.mech === 'deck') s.deckJokers.push(j); else s.jokers.push(j);
      const got = { type: 'joker', key: def.key, name: def.name, desc: def.desc, rarity: o.rarity,
        jokerId: j.id, placed: def.mech === 'deck' ? 'deck' : 'slot' };
      s.openingJokers[i] = got;
      /* 1. raund açılış jokerleriyle zaten kurulmuştu (oyuncu henüz elini
         görmedi): yeni kadroyla BAŞTAN kurulur — raund başı etkileri ve
         deste jokerinin taşı doğru jokerden gelsin. */
      if (s.stage === 1 && s.roundInStage === 1 && s.turn <= 1 && s.status === 'playing') this._startRound();
      return { ok: true, got, landed: sym };
    }
    if (where === 'pack') {
      const pack = s.store?.packs?.[a], ci = b, sym = c;
      const strip = pack && (pack.reels || [])[ci];
      if (!strip || !pack.contents || !Number.isInteger(sym) || sym < 0 || sym >= strip.length) return { ok: false };
      pack.stopped = pack.stopped || [];
      if (pack.stopped[ci]) return { ok: false, error: 'Bu makara zaten durdu.' };
      pack.stopped[ci] = true;
      if (sym === strip.length - 1) return { ok: true, got: pack.contents[ci], landed: sym };
      const old = pack.contents[ci];
      this._ungrantGot(old);
      const got = this._grantPackOption(strip[sym], Math.floor((pack.price || 8) / 2));
      if (!got) { pack.contents[ci] = this._grantPackOption(strip[strip.length - 1], Math.floor((pack.price || 8) / 2)) || old; return { ok: true, got: pack.contents[ci], landed: strip.length - 1 }; }
      pack.contents[ci] = got;
      return { ok: true, got, landed: sym };
    }
    if (where === 'upgrade') {
      const off = s.upgradeOffer, i = a, sym = b;
      const strip = off && (off.strips || [])[i];
      if (!strip || off.applied || !Number.isInteger(sym) || sym < 0 || sym >= strip.length) return { ok: false };
      off.stopped = off.stopped || [];
      if (off.stopped[i]) return { ok: false, error: 'Bu makara zaten durdu.' };
      off.stopped[i] = true;
      off.rolled[i] = strip[sym];
      return { ok: true, key: strip[sym], landed: sym };
    }
    return { ok: false };
  },

  /* Seçimli paketten bir seçeneği al; kalanlar kaybolur (Grup F). */
  choosePackOption(packIndex = 0, optIndex = 0) {
    const s = this.state;
    const pack = s.store?.packs?.[packIndex];
    if (!pack || !pack.pending) return { ok: false, error: 'Açık bir seçim yok.' };
    const opt = pack.pending.options[optIndex];
    if (!opt) return { ok: false, error: 'Geçersiz seçim.' };
    const got = this._grantPackOption(opt, Math.floor((pack.price || 8) / 2));
    if (!got) return { ok: false, error: this._packFullError(pack.kind) };
    pack.pending = null;
    pack.contents = [got];
    return { ok: true, kind: pack.kind, got };
  },

  /* Güvenlik ağı: oyuncu seçim ekranını atlatabilecek bir yoldan store'dan
     çıkarsa (kayıt/geri yükleme, tutorial, test) bekleyen seçim boşa gitmesin
     — ilk seçenek otomatik verilir. */
  _resolvePendingPacks(notes) {
    const s = this.state;
    let n = 0;
    for (const p of (s.store?.packs || [])) {
      if (!p.pending) continue;
      const got = this._grantPackOption(p.pending.options[0]);
      p.pending = null;
      if (got) { p.contents = [got]; n++; if (notes) notes.push(`🎁 Seçilmeyen paket otomatik açıldı: ${got.name}`); }
    }
    return n;
  },

  _packFullError(kind) {
    if (kind === 'consum') return `Değnek envanterin dolu (maks ${this.consumCap()}).`;
    if (kind === 'joker') return 'Ana Slot ve Backup dolu — jokere yer yok.';
    return 'Tüm özel taşlar kopya sınırında (2/2).';
  },

  /* GRUP F — paket içeriği artık İKİ AŞAMALI:
       _rollPackOption : içeriği ÜRETİR ama sahiplendirmez (durum değişmez;
                         yalnız rng ilerler). Seçim ekranındaki 3 seçenek ve
                         slot çarkındaki sahte semboller bundan çıkar.
       _grantPackOption: üretilmiş bir tanımı gerçekten sahiplendirir.
     `_openPackOne` ikisinin kısayolu olarak kalır (slot paketleri kullanır).
     avoid: aynı ekranda aynı kalemin iki kez çıkmasını engelleyen key kümesi. */
  /* Ağırlıklı kura (GRUP G). Motorun rastgeleliği tek yerden aksın diye
     `this.rng()` kullanır; toplam ağırlık 0 ise düz kuraya düşer. */
  _weightedPick(list, weightOf) {
    if (!list.length) return null;
    let total = 0;
    for (const it of list) total += Math.max(0, weightOf(it));
    if (!(total > 0)) return list[Math.floor(this.rng() * list.length)];
    let r = this.rng() * total;
    for (const it of list) {
      r -= Math.max(0, weightOf(it));
      if (r < 0) return it;
    }
    return list[list.length - 1];
  },

  _rollPackOption(kind, avoid) {
    const s = this.state;
    const skip = avoid || new Set();
    if (kind === 'special') {
      let kinds = Object.values(SPECIAL_TILES).filter(k => !k.noStore
        && s.specialTiles.filter(x => x.kind === k.key).length < k.maxCopies);
      if (!kinds.length) return null;
      const fresh = kinds.filter(k => !skip.has(k.key));
      if (fresh.length) kinds = fresh;
      /* GRUP G: eskiden düz kura vardı (her tür eşit). Artık ÖNCE NADİRLİK
         çekilir (SPECIAL_RARITY_W ağırlıkları), SONRA o kademeden düz kura
         ile taş seçilir. Sıra önemli: doğrudan taş başına tartsaydık
         kademedeki TAŞ SAYISI da çarpan olur, tablo tutmazdı.
         ⚠ STAGE KAPISI YOK — Stage 1'de bile legendary çıkabilir, yalnız
         seyrektir. Kopya tavanına ulaşan bir kademe kurada hiç yer almaz,
         payı kalan kademelere dağılır. */
      const rars = [...new Set(kinds.map(d => d.rarity))];
      const rar = this._weightedPick(rars, (r) => SPECIAL_RARITY_W[r] || 1);
      const tier = kinds.filter(d => d.rarity === rar);
      const k = tier[Math.floor(this.rng() * tier.length)];
      const color = COLORS[Math.floor(this.rng() * 4)];
      const number = 1 + Math.floor(this.rng() * 13);
      return { type: 'special', kind: k.key, key: k.key, name: k.name, icon: k.icon, color, number };
    }
    if (kind === 'consum') {
      // Grup K: paketler kendi cömert eğrisini kullanır (store'unkini değil)
      const rar = this._rollRarity(PACK_RARITY_CURVE);
      const offerable = Object.values(CONSUMABLES).filter(d => this._consumOfferable(d.key));
      let pool = offerable.filter(d => d.rarity === rar);
      if (!pool.length) pool = offerable.filter(d => d.rarity === 'common');
      if (!pool.length) pool = offerable;
      const fresh = pool.filter(d => !skip.has(d.key));
      if (fresh.length) pool = fresh;
      const def = pool[Math.floor(this.rng() * pool.length)];
      return { type: 'consum', key: def.key, name: def.name, icon: def.icon, rarity: def.rarity, desc: def.desc };
    }
    if (kind === 'joker') {
      const rar = this._rollRarity(PACK_RARITY_CURVE);   // Grup K
      const owned = this._ownedJokerKeys();   // denetim SY-12
      /* P109 (kullanıcı: "store'da çıkan jokerlerden biri genelde slot machine'den de çıkıyor") —
         raftaki jokerler de paketin ve makara süslerinin dışında (ölçüm: ödül %4-7, makarada
         görünen sembollerden biri %47-68 raftakiyle aynıydı). Havuz boşalırsa eski kurala düşer. */
      const shelf = new Set(((s.store && s.store.items) || []).filter(i => !i.sold).map(i => i.key));
      let pool = this.jokerPool(d => d.rarity === rar && d.rarity !== 'epic' && !owned.has(d.key) && !shelf.has(d.key) && !skip.has(d.key));
      if (!pool.length) pool = this.jokerPool(d => d.rarity === rar && d.rarity !== 'epic' && !owned.has(d.key));
      if (!pool.length) pool = this.jokerPool(d => d.rarity === rar && d.rarity !== 'epic');
      if (!pool.length) pool = this.jokerPool(d => d.rarity === 'common');
      const fresh = pool.filter(d => !skip.has(d.key));
      if (fresh.length) pool = fresh;
      const def = pool[Math.floor(this.rng() * pool.length)];
      return { type: 'joker', key: def.key, name: def.name, rarity: def.rarity, desc: def.desc };
    }
    return null;
  },

  _grantPackOption(opt, cap) {
    const s = this.state;
    if (!opt) return null;
    /* GRUP N (P20) — YER YOKSA ÖDÜL KAYBOLMAZ, COİN'E ÇEVRİLİR.
       Eskiden burada `null` dönülüyordu; `buyPack` da bunu "paket boş"
       sayıp satışı iptal ediyordu. Bu, envanteri dolu oyuncunun paketi
       hiç görememesinin ikinci yarısıydı. */
    const toCoins = (why) => {
      const c = this._packFallbackCoins(opt, cap);
      gainCoins(s, c);
      return { ...opt, converted: true, coins: c, why };
    };
    if (opt.type === 'special') {
      const def = SPECIAL_TILES[opt.kind];
      if (!def) return null;
      if (s.specialTiles.filter(x => x.kind === opt.kind).length >= def.maxCopies)
        return toCoins('specialFull');
      const rec = this._addSpecialTile(opt.kind, opt.color, opt.number);
      return { ...opt, sid: rec.sid };
    }
    if (opt.type === 'consum') {
      if (s.consumables.length >= this.consumCap()) return toCoins('consumFull');
      s.consumables.push(opt.key);
      return { ...opt };
    }
    if (opt.type === 'joker') {
      // Grup F/23 — Füzyon rafa girmez, bu yüzden raf doluluğu onu engellemez
      if (opt.key !== 'fuzyon'
          && s.jokers.length >= this.slotCap() && s.backup.length >= MAX_BACKUP)
        return toCoins('jokerFull');
      const def = JOKER_DEFS[opt.key];
      const j = this._initJoker({ id: ++_jokerId, key: def.key, name: def.name, desc: def.desc,
        rarity: def.rarity, usesLeft: this._usesFor(def), fresh: true });
      if (opt.key === 'fuzyon') {
        s.fuzyonPending = j;
        return { ...opt, jokerId: j.id, dest: 'pending' };
      }
      let dest;
      if (s.jokers.length < this.slotCap()) { s.jokers.push(j); dest = 'main'; }
      else { j.waitLeft = 3; s.backup.push(j); dest = 'backup'; }
      return { ...opt, jokerId: j.id, dest };
    }
    return null;
  },

  /* Pakete göre TEK bir içerik üret + sahiplen (slot paketlerinin yolu).
     `cap` yer yoksa uygulanacak coin tavanıdır (bkz. _packFallbackCoins). */
  _openPackOne(kind, cap, avoid) {
    return this._grantPackOption(this._rollPackOption(kind, avoid), cap);
  },

  /* Slot çarkı için sahte sembol şeridi — SON eleman kazanandır.
     Sahteler sahiplendirilmez, yalnız dönüş sırasında görünürler. */
  _packReel(kind, winner) {
    const strip = [];
    for (let i = 0; i < PACK_REEL_LEN - 1; i++) {
      const o = this._rollPackOption(kind);
      strip.push(o || winner);
    }
    strip.push(winner);
    return strip;
  },

  /* ===== SATRANÇ SAATİ (P54 · Grup C) =====
     Motor zamanı ÖLÇMEZ: UI her gerçek saniyede `clockTick(1)` çağırır.
     Böylece testler/botlar zamanı açıkça verir, kayıttan dönüşte saat
     "arada geçen süre" yüzünden erimez. */
  clockOn() {
    const s = this.state;
    if (!s || s.jokersDisabled || !this.hasActive('satrancSaati')) return false;
    /* P110 — Avukat boss'u saati susturduysa saat de, bonusu da yok */
    if (this.bossOn() && s.boss && s.boss.key === 'avukat' && s.bossMutedJoker === 'satrancSaati') return false;
    return true;
  },

  clockTick(sec) {
    const s = this.state;
    if (!this.clockOn() || s.status !== 'playing' || s.phase !== 'meld' || s.clockFrozen) return s && s.clockLeft;
    /* P110 — oyuncudan karar bekleyen bir seçim açıkken saat işlemez (Tanrının Eli, Üç Kağıtçı,
       Tüccar/Şeytan/Boşluk teklifi, Kumarbaz yazı-turası…) */
    if (s.godPick || s.ucKagit || s.tuccarOffer || s.seytanPending || s.voidPending || s.kumarbazFlip) return s.clockLeft;
    s.clockLeft = Math.max(0, (s.clockLeft ?? CLOCK_SECONDS) - (sec || 1));
    return s.clockLeft;
  },

  clockMult() {
    const s = this.state;
    if (!this.clockOn()) return 0;
    const left = s.clockLeft ?? CLOCK_SECONDS;
    return Math.min(CLOCK_MULT_CAP, Math.round(left * CLOCK_PER_SEC * 100) / 100);
  },

  clockState() {
    const s = this.state;
    if (!s) return null;
    const j = this.slotRecs().find(x => x.key === 'satrancSaati');
    let reason = null;
    if (!j) reason = 'Satranç Saati slotta değil.';
    else if (s.jokersDisabled) reason = 'Jokerler bu raund susturuldu.';
    else if (s.status !== 'playing' || s.phase !== 'meld') reason = 'Saat yalnız açılım aşamasında durdurulur.';
    else if (s.clockFrozen) reason = 'Saat bu tur zaten durdu.';
    else if (s.clockPauseUsed) reason = 'Bu raund saati zaten bir kez durdurdun.';
    return { id: j ? j.id : null, left: s.clockLeft ?? CLOCK_SECONDS, frozen: !!s.clockFrozen,
      canUse: !reason, reason };
  },

  clockPause() {
    const s = this.state;
    const st = this.clockState();
    if (!st || !st.canUse) return { ok: false, error: st ? st.reason : 'Satranç Saati slotta değil.' };
    s.clockFrozen = true;
    s.clockPauseUsed = true;
    return { ok: true, note: `♟ Satranç Saati durdu: bu tur ${s.clockLeft ?? CLOCK_SECONDS} sn'de kaldı` };
  },

  /* ATEŞ TÜCCARI (P30 · Grup K) — iki adımlı pazarlık, store başına tek hak.
       1) haggleItem — %60: ürün %40 indirimli · %40: ürün kaçar
       2) stealFire  — YALNIZ pazarlığı tutmuş üründe, isteğe bağlı ve ürün
                       başına bir kez: %50 bedava (sonraki raund işlek
                       +%10) · %50 ürün kaçar (indirim de gider)
     Ateş denemesi zar atmadan ÖNCE yer kontrolü yapar: raf doluysa hak
     yanmaz. Borç alanı eski Prometheus'unkiyle aynıdır (s.promDebt). */
  haggleItem(index) {
    const s = this.state;
    if (!this.hasActive('atesTuccari')) return { ok: false, error: 'Simsar slotta değil.' };
    if (s.store.haggleUsed) return { ok: false, error: "Bu store'da pazarlık hakkını kullandın." };
    const it = s.store.items[index];
    if (!it || it.sold) return { ok: false, error: 'Ürün mevcut değil.' };
    s.store.haggleUsed = true;
    if (this.rng() < ATES_HAGGLE_WIN) {
      it.price = Math.max(1, Math.round(it.price * (1 - ATES_DISCOUNT)));
      it.haggled = true;
      return { ok: true, success: true, price: it.price, name: it.name };
    }
    it.sold = true;
    it.fled = true;
    return { ok: true, success: false, name: it.name };
  },

  stealFire(index) {
    const s = this.state;
    if (!this.hasActive('atesTuccari')) return { ok: false, error: 'Simsar slotta değil.' };
    const item = s.store.items[index];
    if (!item || item.sold) return { ok: false, error: 'Ürün mevcut değil.' };
    if (!item.haggled) return { ok: false, error: 'Ateşi çalmak için önce bu üründe pazarlık tutmalı.' };
    if (item.fireTried) return { ok: false, error: 'Bu üründe ateşi zaten denedin.' };
    const def = JOKER_DEFS[item.key];
    if (!def) return { ok: false, error: 'Ürün mevcut değil.' };
    const needsSlot = def.mech !== 'deck' && item.key !== 'fuzyon';
    if (needsSlot && s.jokers.length >= this.slotCap() && s.backup.length >= MAX_BACKUP)
      return { ok: false, error: 'Ana Slot ve Backup dolu — önce bir joker sat.' };
    item.fireTried = true;
    if (this.rng() >= ATES_STEAL_WIN) {
      item.sold = true;
      item.fled = true;
      return { ok: true, success: false, name: item.name };
    }
    const j = this._initJoker({
      id: ++_jokerId, key: item.key, name: item.name, desc: item.desc,
      rarity: item.rarity, usesLeft: this._usesFor(def, item.rarity), fresh: true,
    });
    let placed;
    if (def.mech === 'deck') { s.deckJokers.push(j); placed = 'deck'; }   // Grup G — slot işgal etmez
    else if (item.key === 'fuzyon') { s.fuzyonPending = j; placed = 'pending'; }   // Grup F/23
    else if (s.jokers.length < this.slotCap()) { s.jokers.push(j); placed = 'slot'; }
    else { j.waitLeft = j.usesLeft === 1 ? 1 : 3; s.backup.push(j); placed = 'backup'; }
    s.promDebt = round2(s.promDebt + ATES_STEAL_ISLEK);
    item.sold = true;
    return { ok: true, success: true, name: item.name, placed, jokerId: j.id, key: item.key };
  },

  /* Store kilitleme — ücretsiz planlama aracı; kilitli ürün reroll'da
     ve raund geçişinde store'dan düşmez. YALNIZ JOKER SLOTLARI kilitlenir;
     Değnek / Özel Taş / Gizli Paket için kilit yoktur (bkz. _locksFrom). */
  toggleLock(index) {
    const it = this.state.store?.items[index];
    if (!it || it.sold) return { ok: false };
    it.locked = !it.locked;
    return { ok: true, locked: it.locked };
  },

  /* GDD 6.5b — tüketilebilir satın al (envanter maks 3) */
  buyConsumable() {
    const s = this.state;
    const item = s.store?.consumable;
    if (!item || item.sold) return { ok: false, error: 'Ürün mevcut değil.' };
    if (s.consumables.length >= this.consumCap())
      return { ok: false, error: `Envanter dolu — en fazla ${this.consumCap()} değnek taşınabilir.` };
    if (s.coins < item.price) return { ok: false, error: 'Yetersiz coin.' };
    spendCoins(s, item.price);
    item.sold = true;
    s.consumables.push(item.key);
    return { ok: true, name: item.name };
  },

  /* PLAYTEST 29 · GRUP O — BİR SONRAKİ RAUNDUN DESTE BİLEŞİMİ (yüzler).
     `_startRound`'un deste kurma adımlarının aynısını, taş ÜRETMEDEN ve
     durumu değiştirmeden tekrarlar: taban deste + sahte okeylerin yüzü +
     `tileMods` (remove/add/okeyClone) + `specialTiles`. Dönen nesneler
     gerçek taş DEĞİLDİR (id'leri yoktur); yalnız "destede hangi yüzler
     var" sorusunu yanıtlar. İki yerin ayrışmaması için sıra ve kurallar
     _startRound ile birebir aynıdır (eşleşmeyen remove'un `pair`ini
     düşürme kuralı dahil). */
  _deckFaces() {
    const s = this.state;
    if (!s) return [];
    const faces = [];
    /* P42 — Trainer "deste içeriği": normal yüzlerin yerini özel taş kayıtları
       alır; yalnız o stage'in OKEY yüzü normal kalır (kayıtlardaki okey yüzü
       atlanır, okey değişince bu kural kendiliğinden yeni okeye geçer). */
    const spDeck = !!(this.trainerMode && s.trainerDeckSpecials && s.trainerDeckSpecials.length);
    const okeyFace = (f) => !!s.okey && f.color === s.okey.color && f.number === s.okey.number;
    for (const color of COLORS)
      for (let n = 1; n <= 13; n++)
        for (let copy = 0; copy < DECK_MAX_COPIES; copy++)
          if (!spDeck || okeyFace({ color, number: n })) faces.push({ color, number: n });
    // sahte okeyler: o stage'in okeyinin SIRADAN kopyaları
    if (s.okey)
      for (let copy = 0; copy < 2; copy++)
        faces.push({ color: s.okey.color, number: s.okey.number });
    const failedPairs = new Set();
    for (const m of (s.tileMods || [])) {
      if (m.op === 'remove') {
        const i = faces.findIndex(f => !f.special && f.color === m.color && f.number === m.number);
        if (i !== -1) faces.splice(i, 1);
        else if (m.pair != null) failedPairs.add(m.pair);
      } else if (m.op === 'add' && m.pair != null && failedPairs.has(m.pair)) {
        continue;
      } else if (m.op === 'add') {
        faces.push({ color: m.color, number: m.number,
          copied: m.src !== 'mod', modded: m.src === 'mod' });
      } else if (m.op === 'okeyClone' && s.okey) {
        // P36 · Grup B — kalıcı okey yüzü okey olarak işaretlenir (görünüm)
        faces.push({ color: s.okey.color, number: s.okey.number, copied: true, isOkeyReal: true });
      }
    }
    for (const sp of (s.specialTiles || [])) {
      if (spDeck && okeyFace(sp)) continue;
      faces.push({ color: sp.color, number: sp.number, special: sp.kind, sid: sp.sid });
    }
    return faces;
  },

  /* Store'da taş hedefli bir değnek kullanılmak istendiğinde sunulan
     rastgele taşlar. Her açılışta YENİDEN çekilir (aynı 10 taş ikinci bir
     değnek için tekrar sunulmaz). Kimlikler NEGATİFTİR: bunlar gerçek
     taş değildir, gerçek taş id'leriyle (pozitif) asla çakışmasınlar. */
  rollStoreTiles() {
    const s = this.state;
    if (!s) return [];
    /* P36 · Grup B — okey yüzleri (asıl okeyler + kalıcı okey kopyaları +
       sahte okeyler) SUNULMAZ: store'da düz taş gibi görünüp değneğin hedefi
       olabiliyorlardı; sahte okey de her stage okeyin yüzüne döndüğü için
       kalıcı dönüşüm ona da tutunmaz. */
    const ok = s.okey;
    /* P52 · GRUP H (kullanıcı kararı 2026-09-17) — ÖZEL TAŞLAR SEÇİM HAVUZUNA GİRMEZ.
       Altın Vernik gibi "bir taş seç" değneklerinde önümüze çıkan 10 taşın arasına
       oyuncunun kendi ÖZEL taşları da karışıyordu: çoğu değnek onlara zaten tutmaz
       (aynı türse "vernik tutmaz", farklı türse eski kayıt düşer) ve slotu boşa
       harcıyordu. Havuz artık yalnız SIRADAN deste yüzleridir. */
    const pool = this._deckFaces().filter(f => !f.special
      && (!ok || f.color !== ok.color || f.number !== ok.number));
    const opts = [];
    const used = new Set();
    while (opts.length < STORE_TILE_PICKS && used.size < pool.length) {
      const i = Math.floor(this.rng() * pool.length);
      if (used.has(i)) continue;
      used.add(i);
      opts.push({ ...pool[i], id: -(opts.length + 1), storeFace: true });
    }
    s.storeTilePick = { options: opts };
    return opts;
  },

  /* UI bu listeyi çizer; picker açık değilse boş döner. */
  storeTileOptions() {
    return (this.state && this.state.storeTilePick && this.state.storeTilePick.options) || [];
  },

  /* Grup K — tüketilebilir kullan (tek seferlik, KALICI etki).
     target: { tileId }, { tileId, color } veya { jokerId } — def.target'a göre.
     Hedefsizler her yerde (store dahil), taş hedefliler yalnız raund içinde
     kullanılabilir. Dönüşte needsTarget varsa UI seçim moduna girer. */
  useConsumable(index, target) {
    const s = this.state;
    const key = s.consumables[index];
    if (!key) return { ok: false };
    const def = CONSUMABLES[key];
    if (!def) { s.consumables.splice(index, 1); return { ok: false, error: 'Bilinmeyen değnek.' }; }
    const consume = () => s.consumables.splice(index, 1);
    // taş hedefli kullanımlar için ortak doğrulama
    const findTile = () => {
      /* STORE MODU (P29 · Grup O) — raund dışında el yoktur; oyuncuya
         deste bileşiminden rastgele 10 taş sunulur ve etki ona uygulanır.
         Hedefsiz ilk çağrı listeyi YENİDEN çeker ve UI'ı seçim moduna
         sokar; ikinci çağrı seçilen yüzü döndürür. */
      if (s.status !== 'playing') {
        if (target?.tileId == null) {
          this.rollStoreTiles();
          return { error: `${def.name} için sunulan taşlardan birini seç.`,
            needsTarget: def.target, storePick: true };
        }
        const opts = this.storeTileOptions();
        const t = opts.find(x => x.id === target.tileId);
        if (!t) {
          this.rollStoreTiles();
          return { error: 'Sunulan taşlardan birini seç.',
            needsTarget: def.target, storePick: true };
        }
        return { tile: t, store: true };
      }
      const t = s.hand.find(x => x.id === target?.tileId);
      if (!t) return { error: 'Önce elinden bir taş seç.', needsTarget: def.target };
      /* GRUP I (kullanıcı kararı 2026-09-06): ÖZEL TAŞ ARTIK HEDEF
         OLABİLİR. Değnek oyuncunun kendi kararıdır; Grup D'deki kısıt
         yalnız JOKER kaynaklı otomatik dönüşümler içindir. */
      if (t.jokerTile || t.fakeOkey || t.alien)
        return { error: 'Bu taş dönüştürülemez (deste jokeri / uzaylı taşı).' };
      /* P36 · Grup B (KÖK NEDEN) — OKEY HEDEF OLAMAZ. Değnek taşın yüzünü
         `tileMods` remove+add ile KALICI yazar; okeye (asıl, Kağıt ya da Okey
         Mührü kopyası) uygulanınca sonraki raundlarda okey değil SABİT değerli
         bir taş doğuyordu (Taç → "13") ve açılımda reddediliyordu. Okey her
         stage o stage'in okeyine döner — yüzü değneğe açık değildir. */
      if (this.isOkeyTile(t))
        return { error: 'Okey taşı dönüştürülemez — her stage o stage’in okeyine döner.' };
      /* denetim BE-13 — türetilmiş, destede karşılığı olmayan taş (Hayalet, dirilen/dikilen):
         değnek değere göre yazdığı için desteden İLGİSİZ bir gerçek taşı siliyor/değiştiriyordu.
         Kopya Mürekkebi istisna: görünen yüzün kopyasını eklemek tutarlıdır. */
      if (key !== 'kopyaci' && (t.ghost || t.revived || t.stitched))
        return { error: 'Bu taş türetilmiş bir kopya — destede karşılığı yok, kalıcı değnek tutmaz.', needsTarget: def.target };
      /* denetim BE-14 — değeri bu raund değişmiş taş (Kara Kedi, Sir.by, Tüccar, Pandora…):
         kalıcı kayıt görünen yüze yazılıyor, asıl taş sonraki raund eski hâliyle dönüyordu. */
      if (key !== 'kopyaci' && t.retuned)
        return { error: 'Bu taşın değeri bu raund değişti — kalıcı değnek asıl taşa ulaşamaz.', needsTarget: def.target };
      return { tile: t };
    };
    const rndIns = (tile) => {
      if (s.deck) s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0, tile);
    };
    switch (key) {
      case 'kanSozlesmesi': {
        if (s.status !== 'playing' || (this.isFinalStage() && this.isBossRound())) return { ok: false, error: 'Kan Sözleşmesi raund içinde imzalanır.' };
        if (!target || (target.choice !== 'easy' && target.choice !== 'hard')) return { ok: false, needsTarget: 'pact' };
        if (target.choice === 'easy') {
          s.target = niceTarget(s.target * (1 - CURSED2.kanEasy));
          this._curseAdd(1);
        } else {
          s.target = niceUp(s.target, s.target * (1 + CURSED2.kanHard));
          s.bloodPact = { round: s.roundSerial, hard: true };
        }
        consume();
        return { ok: true, note: target.choice === 'easy' ? `🩸 Kan Sözleşmesi: hedef ${s.target}, lanet +1` : `🩸 Kan Sözleşmesi: hedef ${s.target} — kazanırsan 2× coin + lanetli eşya` };
      }
      case 'ruhAynasi': {
        const j = s.jokers.find((x) => x.id === target?.jokerId);
        if (!j) return { ok: false, needsTarget: 'joker', error: 'Kopyalanacak jokeri seç.' };
        s.mirror = { id: j.id, round: s.roundSerial };
        j.extraAge = (j.extraAge || 0) + 1;
        consume();
        return { ok: true, note: `🪞 Ruh Aynası: ${j.name} bu raund ×${CURSED2.aynaK}` };
      }
      case 'kiyametSaati': {
        if (s.status !== 'playing' || s.turn > 1) return { ok: false, error: 'Kıyamet Saati raundun ilk turunda kurulur.' };
        s.doom = s.roundSerial;
        consume();
        return { ok: true, note: `⏳ Kıyamet Saati: ilk ${CURSED2.kiyametLock} tur açılım yok, son tur ×${CURSED2.kiyametK}` };
      }
      case 'boyutYirtigi': {
        if (s.status !== 'playing') return { ok: false, error: 'Boyut Yırtığı yalnız raund içinde açılır.' };
        s.target = niceTarget(s.target * (1 - CURSED2.yirtikCut));
        s.permHandBonus = (s.permHandBonus || 0) - 1;
        consume();
        return { ok: true, note: `🌀 Boyut Yırtığı: hedef ${s.target}, run boyu el 1 taş eksik` };
      }
      case 'kanKadehi': {
        if (!this.lanetliOn() || s.status !== 'playing') return { ok: false, error: 'Kan Kadehi yalnız raund içinde içilir.' };
        const tiles = s.hand.filter((t) => t.curseTile);
        if (!tiles.length) return { ok: false, error: 'Elinde Lanet Taşı yok.' };
        for (const t of tiles) this._takeTile(t, 'kan kadehi');
        const c = CURSED.kadehPer * tiles.length;
        gainCoins(s, c); this._curseAdd(1); consume();
        return { ok: true, note: `Kan Kadehi: ${tiles.length} Lanet Taşı yok oldu, +${c} coin, lanet +1` };
      }
      case 'lanetKalbi': {
        if (!this.lanetliOn() || s.status !== 'playing') return { ok: false, error: 'Lanet Kalbi yalnız raund içinde çalışır.' };
        if (s.kalpRound === s.roundSerial) return { ok: false, error: 'Lanet Kalbi bu raund zaten atıyor.' };
        s.kalpRound = s.roundSerial;
        consume();
        return { ok: true, note: 'Lanet Kalbi: bu raund Lanet Taşları okey gibi, raund sonunda lanet +1' };
      }
      case 'ebediAlev': {
        if (s.status !== 'playing' || s.roundOpenDone) return { ok: false, error: 'Ebedi Alev raundun ilk açılımından önce yakılır.' };
        if (s.alevRound === s.roundSerial) return { ok: false, error: 'Ebedi Alev bu raund zaten yanıyor.' };
        s.alevRound = s.roundSerial;
        this._curseAdd(1); consume();
        return { ok: true, note: `🔥 Ebedi Alev: bu raundun ilk açılımı ×${CURSED.alevK}, lanet +1` };
      }
      case 'sessizCan': {
        if (!this.lanetliOn() || s.status !== 'playing') return { ok: false, error: 'Sessiz Çan yalnız raund içinde çalınır.' };
        if (s.canRound === s.roundSerial) return { ok: false, error: 'Sessiz Çan bu raund zaten çaldı.' };
        const was = { kisa: this.curseRule('kisaGece'), okeysiz: this.curseRule('okeysiz') };
        s.canRound = s.roundSerial;
        if (was.kisa && s.kisaCut) { s.maxTurns += s.kisaCut; s.kisaCut = 0; }   // Kısa Gece susar: kesilen tur geri gelir
        if (was.okeysiz) this._markOkeyTiles();                               // Okeysiz susar: okey geri döner
        consume();
        return { ok: true, note: 'Sessiz Çan: bu raund lanet eşikleri susuyor, raund sonunda lanet +1' };
      }
      case 'kemikler': {
        if (s.status !== 'playing') return { ok: false, error: 'Kemikler yalnız raund içinde atılır.' };
        for (const t of s.hand) {
          if (t.jokerTile || t.fakeOkey || t.special || t.curseTile || this.isOkeyTile(t)) continue;
          const d = Math.floor(this.rng() * (2 * CURSED.kemiklerShift + 1)) - CURSED.kemiklerShift;
          if (t.tmpOrig == null) t.tmpOrig = t.number;   // raund sonunda geri döner (deste bozulmasın)
          t.number = Math.max(1, Math.min(13, t.number + d));
        }
        this._curseAdd(1); consume();
        return { ok: true, note: '🦴 Kemikler atıldı: taşların ±2 kaydı, lanet +1' };
      }
      case 'kumbara':
        gainCoins(s, KUMBARA_COIN); consume();
        return { ok: true, note: `🐖 Kumbara kırıldı: +${KUMBARA_COIN} coin` };
      case 'yildizTozu':
        s.permMult = round2(s.permMult + YILDIZ_TOZU_MULT); consume();
        return { ok: true, note: `✨ Yıldız Tozu: tüm açılımlara KALICI +${YILDIZ_TOZU_MULT.toFixed(1)}x çarpan` };
      case 'muska':
        s.permIslekReduce = round2((s.permIslekReduce || 0) + MUSKA_ISLEK_CUT); consume();
        return { ok: true, note: `🧿 Muska: işlek riski kalıcı -%${Math.round((s.permIslekReduce) * 100)}'e indi` };
      /* --- Grup D yeni tüketilebilirleri --- */
      case 'heybe':
        if (this.consumCap() >= CONSUM_SLOT_MAX)
          return { ok: false, error: `Envanter zaten en büyük hâlinde (${CONSUM_SLOT_MAX}).` };
        s.consumSlotBonus = (s.consumSlotBonus || 0) + 1;
        consume();
        return { ok: true, note: `🎒 Kese: değnek envanteri artık ${this.consumCap()} slot` };
      case 'altinOran':
        /* GRUP B (P18): tablo indeksi değil, kalıcı çarpanın kendisi artar.
           GRUP M (P20): run başına 2 kullanım sınırı KALDIRILDI. Sayaç
           yalnız istatistik olarak tutulmaya devam ediyor. */
        s.altinOranCount = (s.altinOranCount || 0) + 1;
        s.permMult = round2(s.permMult + ALTIN_ORAN_GAIN);
        consume();
        return { ok: true, note: `📐 Kıvılcım: kalıcı çarpan +${ALTIN_ORAN_GAIN.toFixed(1)}x → +${s.permMult.toFixed(1)}x` };
      /* PLAYTEST 9 · GRUP L — TACİR MEKTUBU YENİDEN TASARLANDI.
         Eski hâli "store'da +1 raf"tı: aynı işi stage sonu 'raf'
         yükseltmesi zaten BEDAVA yapıyordu ve raf sayısı hiçbir zaman
         darboğaz değildi (coin darboğazdı) — 14 coinlik bir LEGENDARY
         için görünmez bir etkiydi. Yeni hâli run'ın en sert tavanına
         dokunuyor: ANA SLOT 5 → 6. Bir joker slotu daha demek, yani
         build'in tamamını büyütüyor; bu yüzden Mythic'e ve 26 coine
         çıkarıldı, run başına yalnız 1 kez alınabilir (tavan 6). */
      case 'tacirMektubu':
        if ((s.slotBonus || 0) >= SLOT_BONUS_MAX)
          return { ok: false, error: `Ana Slot zaten en büyük hâlinde (${this.slotCap()}).` };
        s.slotBonus = (s.slotBonus || 0) + 1;
        consume();
        return { ok: true, note: `📜 Tacir Mektubu: Ana Slot kalıcı büyüdü — artık ${this.slotCap()} joker taşıyabilirsin` };
      /* FERMAN — raunda GİRMEDEN önce yazılır. Boss raundunun içinde
         kullanılamaz: koşul raund başında kurulur (hedef katsayısı, tur
         sayısı, ele atılan lanetler…), yarısı uygulanmış bir raundu
         "sıradan"a çevirmek yarım bir söz olurdu. Store raundlar arasında
         açıldığı için kartın kullanılacağı yer her zaman vardır. */
      case 'ferman':
        if ((s.fermanUsed || 0) >= FERMAN_MAX && !(s.fermanFree > 0))   // VIP Grup — Atölye'de çizilen Ferman sınıra sayılmaz
          return { ok: false, error: `Bu run'da ferman hakkın doldu (${FERMAN_MAX}/${FERMAN_MAX}).` };
        if (s.fermanPending)
          return { ok: false, error: 'Zaten yazılı bir ferman var — sıradaki boss raundunda işleyecek.' };
        if (s.status === 'playing' && this.isBossRound())
          return { ok: false, error: 'Ferman boss raundundan ÖNCE yazılır; bu raund çoktan başladı.' };
        s.fermanPending = true;
        if (s.fermanFree > 0) s.fermanFree--; else s.fermanUsed = (s.fermanUsed || 0) + 1;
        consume();
        return { ok: true, note: `🪶 Ferman yazıldı: sıradaki boss raundunun koşulu işlemeyecek (${s.fermanUsed}/${FERMAN_MAX})` };
      case 'altinCanak': {
        /* denetim BE-12 — raund içindeki hedef sıfırdan (targetFor) DEĞİL, mevcut hedef
           üzerinden GÖRELİ düşer. Eskiden boss/joker/bahis değiştiricileri siliniyordu:
           Misunderstood boss +%25 kayboluyor, Kıyamet'te hedef 500 → 1100 çıkıyordu. */
        const cut0 = s.permTargetCut || 0;
        s.permTargetCut = round2(Math.min(0.4, cut0 + 0.10));
        if (s.status === 'playing') this._scaleRoundTarget((1 - s.permTargetCut) / (1 - cut0));
        consume();
        return { ok: true, note: `🏆 Derin Nefes: tüm hedef puanlar kalıcı -%${Math.round(s.permTargetCut * 100)}` };
      }
      case 'klonSisesi': {
        const src = s.jokers.find(x => x.id === target?.jokerId);
        if (!src) return { ok: false, error: 'Kopyalanacak bir ANA SLOT jokeri seç.', needsTarget: 'joker' };
        if (s.jokers.length >= this.slotCap() && s.backup.length >= MAX_BACKUP)
          return { ok: false, error: 'Ana Slot ve Backup dolu — kopyaya yer yok.' };
        const clone = JSON.parse(JSON.stringify(src));
        clone.id = ++_jokerId;
        clone.fresh = true;
        delete clone.protected;
        let dest;
        if (s.jokers.length < this.slotCap()) { s.jokers.push(clone); dest = 'main'; }
        else { clone.waitLeft = 3; s.backup.push(clone); dest = 'backup'; }
        consume();
        return { ok: true, note: `🧬 Klon Şişesi: ${src.name} kopyalandı (${dest === 'main' ? 'Ana Slot' : 'Backup'}, ${clone.usesLeft} raund)` };
      }
      case 'gumusVernik':
      case 'simyaSisesi': {
        const r = findTile();
        if (!r.tile) return { ok: false, error: r.error, needsTarget: r.needsTarget, storePick: r.storePick };
        const spKind = VERNIK_KIND[key];
        const spDef = SPECIAL_TILES[spKind];
        /* GRUP I: hedef ZATEN özel bir taş olabilir. Aynı türse boşuna
           harcanmasın; farklı türse eski kaydı düşürüp yenisini yazarız
           (yoksa iki kayıt birden sayılır ve kopya sayacı şişer). */
        if (r.tile.special === spKind)
          return { ok: false, error: `Bu taş zaten ${spDef.name} — vernik tutmaz.` };
        if (s.specialTiles.filter(x => x.kind === spKind).length >= spDef.maxCopies)
          return { ok: false, error: `${spDef.name} destede zaten ${spDef.maxCopies}/${spDef.maxCopies} — vernik tutmaz.` };
        const oldSp = r.tile.special ? SPECIAL_TILES[r.tile.special] : null;
        const mgRec = this._magnetOf(r.tile);   // Grup H: dönüşümden ÖNCE yakala
        this._dropSpecialRecord(r.tile);
        // normal taş desteden kalkar, yerine aynı kimlikte ÖZEL taş girer
        if (!oldSp) s.tileMods.push({ op: 'remove', color: r.tile.color, number: r.tile.number });
        const newRec = this._addSpecialTile(spKind, r.tile.color, r.tile.number);
        r.tile.special = spKind;
        r.tile.sid = newRec.sid;
        /* Grup H — mıknatıs kimliği renk+sayıdan `sid`e terfi eder. Taş artık
           her raund `specialTiles`ten yeniden kuruluyor ve renk+sayı eşleşmesi
           onu bulamaz (deste taşlarında `sid` yoktur, o filtreye takılır). */
        if (mgRec) { mgRec.sid = newRec.sid; mgRec.color = r.tile.color; mgRec.number = r.tile.number; }
        consume();
        return { ok: true, note: `${spDef.icon} ${def.name}: ${COLOR_TR[r.tile.color]} ${r.tile.number} kalıcı olarak ${spDef.name} oldu` };
      }
      case 'balKupu':
        s.permCoin = (s.permCoin || 0) + BAL_KUPU_PERM;
        gainCoins(s, BAL_KUPU_INSTANT);
        consume();
        return { ok: true, note: `🍯 Bal Küpü: anında +${BAL_KUPU_INSTANT} coin, her raund sonunda kalıcı +${BAL_KUPU_PERM} coin` };
      case 'okeyMuhru':
        s.tileMods.push({ op: 'okeyClone' });
        rndIns({ id: nextTileId(s), color: s.okey.color, number: s.okey.number,
          isOkeyReal: true, copied: true, origin: 'okeyMuhru' });
        consume();
        return { ok: true, note: '🃏 Okey Mührü: desteye kalıcı bir okey kopyası eklendi' };
      case 'zamanKumu': {
        const j = [...s.jokers, ...s.backup, ...s.deckJokers].find(x => x.id === target?.jokerId);
        if (!j) return { ok: false, error: 'Önce süresini uzatacağın jokeri seç.', needsTarget: 'joker' };
        // Grup B2 — süresi zaten run boyunca olan jokere kum dökmek israf olur
        if (this.isRunLong(j))
          return { ok: false, error: `${j.name} zaten run boyunca yaşıyor — başka bir joker seç.`, needsTarget: 'joker' };
        j.usesLeft += 3; consume();
        return { ok: true, note: `⏳ Zaman Kumu: ${j.name} +3 raund (kalan ${j.usesLeft})` };
      }
      case 'zimpara': {
        const r = findTile();
        if (!r.tile) return { ok: false, error: r.error, needsTarget: r.needsTarget, storePick: r.storePick };
        s.tileMods.push({ op: 'remove', color: r.tile.color, number: r.tile.number });
        const wasSp = r.tile.special ? SPECIAL_TILES[r.tile.special] : null;
        this._dropSpecialRecord(r.tile);       // Grup I: özel kaydı da düşer
        this._dropMagnet(r.tile);              // Grup H: mıknatıs kaydı da düşer
        /* P29 · Grup O: store modunda ortada gerçek bir el taşı yok —
           defter kaydı da olmamalı (nöbetçi var olmayan bir id görürdü). */
        if (!r.store) this._takeTile(r.tile, 'zimpara');   // Grup A: elden çıkış sahiplenilir
        consume();
        return { ok: true, note: `🪒 Ustura: ${COLOR_TR[r.tile.color]} ${r.tile.number}`
          + (wasSp ? ` (${wasSp.name})` : '') + ' desteden kalıcı silindi' };
      }
      case 'cekic': {
        const r = findTile();
        if (!r.tile) return { ok: false, error: r.error, needsTarget: r.needsTarget, storePick: r.storePick };
        const old = r.tile.number;
        if (old >= 13) return { ok: false, error: 'Bu taş zaten 13 — çekiç işlemez.' };
        const nv = Math.min(13, old + 3);
        // Grup B: dönüşüm çifti atomik — remove eşleşmezse add da düşer
        const pc = nextModPair(s);
        s.tileMods.push({ op: 'remove', color: r.tile.color, number: old, pair: pc },
          { op: 'add', color: r.tile.color, number: nv, src: 'mod', pair: pc });
        r.tile.number = nv;
        r.tile.modded = true;
        this._retuneMagnet(r.tile, r.tile.color, old);   // Grup H
        tagOrigin(r.tile, 'cekic');
        consume();
        return { ok: true, note: `🔨 Değer Çekici: ${COLOR_TR[r.tile.color]} ${old} → ${nv} (kalıcı)` };
      }
      case 'tac': {
        const r = findTile();
        if (!r.tile) return { ok: false, error: r.error, needsTarget: r.needsTarget, storePick: r.storePick };
        const old = r.tile.number;
        if (old >= 13) return { ok: false, error: 'Bu taş zaten 13.' };
        const pt = nextModPair(s);
        s.tileMods.push({ op: 'remove', color: r.tile.color, number: old, pair: pt },
          { op: 'add', color: r.tile.color, number: 13, src: 'mod', pair: pt });
        r.tile.number = 13;
        r.tile.modded = true;
        this._retuneMagnet(r.tile, r.tile.color, old);   // Grup H
        tagOrigin(r.tile, 'tac');
        consume();
        return { ok: true, note: `👑 Taç Giydirme: ${COLOR_TR[r.tile.color]} ${old} → 13 (kalıcı)` };
      }
      case 'miknatis': {
        const r = findTile();
        if (!r.tile) return { ok: false, error: r.error, needsTarget: r.needsTarget, storePick: r.storePick };
        if (!Array.isArray(s.magnets)) s.magnets = [];
        if (s.magnets.length >= MAGNET_MAX)
          return { ok: false, error: `En fazla ${MAGNET_MAX} taş mıknatıslanabilir.` };
        if (this._magnetOf(r.tile))
          return { ok: false, error: 'Bu taş zaten mıknatıslı — mıknatıs boşa gitmesin.' };
        s.magnets.push(r.tile.sid != null
          ? { sid: r.tile.sid, color: r.tile.color, number: r.tile.number }
          : { color: r.tile.color, number: r.tile.number });
        r.tile.magnet = true;
        consume();
        return { ok: true, note: `🧲 Mıknatıs: ${COLOR_TR[r.tile.color]} ${r.tile.number} artık her raundun başlangıç elinde gelecek` };
      }
      case 'kopyaci': {
        const r = findTile();
        if (!r.tile) return { ok: false, error: r.error, needsTarget: r.needsTarget, storePick: r.storePick };
        /* GRUP I: özel taşın kopyası da ÖZELDİR — yoksa 8 coinlik mürekkep
           pahalı bir taşı sıradanlaştırıyordu. Kopya sınırı korunur:
           tür zaten tavandaysa mürekkep tutmaz. */
        const spK = r.tile.special || null;
        if (spK) {
          const spD = SPECIAL_TILES[spK];
          if (s.specialTiles.filter(x => x.kind === spK).length >= spD.maxCopies)
            return { ok: false,
              error: `${spD.name} destede zaten ${spD.maxCopies}/${spD.maxCopies} — kopya sığmaz.` };
        }
        s.tileMods.push({ op: 'add', color: r.tile.color, number: r.tile.number, src: 'copy' });
        const copy = { id: nextTileId(s), color: r.tile.color, number: r.tile.number,
          copied: true, origin: 'kopyaci' };
        if (spK) {
          const rec = this._addSpecialTile(spK, copy.color, copy.number);
          copy.special = spK;
          copy.sid = rec.sid;
        }
        rndIns(copy);
        consume();
        return { ok: true, note: `🖋 Kopya Mürekkebi: ${COLOR_TR[r.tile.color]} ${r.tile.number}`
          + (spK ? ` (${SPECIAL_TILES[spK].name})` : '') + ' kopyası desteye kalıcı eklendi' };
      }
      case 'boya': {
        const r = findTile();
        if (!r.tile) return { ok: false, error: r.error, needsTarget: r.needsTarget, storePick: r.storePick };
        const color = target?.color;
        if (!COLORS.includes(color)) return { ok: false, error: 'Yeni rengi seç.', needsTarget: 'tileColor' };
        if (color === r.tile.color) return { ok: false, error: 'Taş zaten bu renkte — farklı bir renk seç.', needsTarget: 'tileColor' };
        const pb = nextModPair(s);
        s.tileMods.push({ op: 'remove', color: r.tile.color, number: r.tile.number, pair: pb },
          { op: 'add', color, number: r.tile.number, src: 'mod', pair: pb });
        const oldC = r.tile.color;
        r.tile.color = color;
        r.tile.modded = true;
        this._retuneMagnet(r.tile, oldC, r.tile.number);   // Grup H
        tagOrigin(r.tile, 'boya');
        consume();
        return { ok: true, note: `🎨 Boya Kabı: ${COLOR_TR[oldC]} ${r.tile.number} → ${COLOR_TR[color]} ${r.tile.number} (kalıcı)` };
      }
    }
    return { ok: false };
  },

  /* ============================================================
     GRUP F (Playtest 7) — DEDİKODU MASASI
     Bungie Gum'ın "sabitlenen taşlar" alanı gibi kendi görsel alanı ve
     kendi kuralları olan bir alt-sistem: ıstakanın yanında 3 AÇIK taş durur
     (desteden gelir, elinde değildir). Her tur 1 kez elindeki bir taşı
     masadakiyle takas edebilirsin; verdiğin taş masada kalır, yani takas
     geri alınabilir — masa bir "yan ıstaka" gibi çalışır.
     Masa raund başında kurulur, raund sonunda taşlar desteye döner.
     ============================================================ */
  GOSSIP_SLOTS: 3,

  _setupGossipTable(notes) {
    const s = this.state;
    /* Deste bu noktada YENİ kurulmuştur (_startRound) — eski masanın taşlarını
       geri koymak desteyi bozardı (çift kayıt), o yüzden yalnız sıfırlanır. */
    s.gossipTable = [];
    s.gossipSwapUsed = false;
    if (!this.hasActive('dedikodu')) return;
    const pool = s.deck.filter(t => !t.jokerTile);
    for (let i = 0; i < this.GOSSIP_SLOTS && pool.length; i++) {
      const t = pool.splice(Math.floor(this.rng() * pool.length), 1)[0];
      s.deck = s.deck.filter(x => x !== t);
      s.gossipTable.push(t);
    }
    s.gossipSwapUsed = false;
    if (s.gossipTable.length && notes)
      notes.push(`🎩 Sihirbaz Şapkası açıldı: ${s.gossipTable
        .map(t => `${COLOR_TR[t.color]} ${t.number}`).join(', ')}`);
  },

  /* PLAYTEST 9 · GRUP G (bug) — MASA HER TUR YENİLENİR.
     Eskiden masa YALNIZ raund başında kuruluyordu; `gossipSwapUsed` her tur
     sıfırlansa da AYNI 3 taş raund boyunca duruyordu, yani 1. turda işine
     yaramayan bir masa 4 tur boyunca ölü kalıyordu — "teklif hiç değişmiyor"
     şikâyetinin kök nedeni buydu.
     Artık her tur başında masadaki taşlar desteye geri karışır ve yerlerine
     yenileri gelir. TEK İSTİSNA: oyuncunun kendi koyduğu taş (`fromPlayer`)
     yerinde kalır — "verdiğin taş masada kalır, takas geri alınabilir"
     sözü bozulmasın diye. */
  _refreshGossipTable(events) {
    const s = this.state;
    if (s.jokersDisabled || !this.hasActive('dedikodu')) return;
    if (!(s.gossipTable || []).length) return;
    const fresh = [];
    for (let i = 0; i < s.gossipTable.length; i++) {
      const cur = s.gossipTable[i];
      if (cur.fromPlayer) continue;              // oyuncunun bıraktığı taş kalır
      const pool = s.deck.filter(t => !t.jokerTile);
      if (!pool.length) continue;
      const pick = pool[Math.floor(this.rng() * pool.length)];
      s.deck = s.deck.filter(x => x !== pick);
      delete cur.slot;
      // eski taş desteye rastgele bir yerden geri karışsın (deste bütünlüğü)
      s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0, cur);
      s.gossipTable[i] = pick;
      fresh.push(pick);
    }
    if (fresh.length && events)
      events.push(`🎩 Sihirbaz Şapkası tazelendi: ${fresh
        .map(t => `${COLOR_TR[t.color]} ${t.number}`).join(', ')}`);
  },

  /* Takas mümkün mü? UI masayı yalnız o zaman etkileşimli çizer. */
  canGossipSwap() {
    const s = this.state;
    return s.status === 'playing' && s.phase === 'meld'
      && !s.gossipSwapUsed && (s.gossipTable || []).length > 0
      && this.hasActive('dedikodu');
  },

  /* Elindeki taşı masadakiyle değiştir. Gelen taş, giden taşın ıstaka
     hücresine (slot) oturur ki dizilişin bozulmasın. */
  gossipSwap(handTileId, tableTileId) {
    const s = this.state;
    if (!this.hasActive('dedikodu'))
      return { ok: false, error: 'Sihirbaz Şapkası jokerin yok.' };
    if (s.status !== 'playing' || s.phase !== 'meld')
      return { ok: false, error: 'Takas yalnız açılım aşamasında yapılabilir.' };
    if (s.gossipSwapUsed)
      return { ok: false, error: 'Bu turda masayı zaten kullandın (tur başına 1 takas).' };
    const hi = s.hand.findIndex(t => t.id === handTileId);
    const ti = (s.gossipTable || []).findIndex(t => t.id === tableTileId);
    if (hi === -1 || ti === -1) return { ok: false, error: 'Takas için bir el taşı ve bir masa taşı seç.' };
    const mine = s.hand[hi];
    if (mine.jokerTile) return { ok: false, error: 'Deste jokeri masaya konamaz.' };
    if (mine.bossSewn) return { ok: false, error: '👹 İğne bu taşı dikti — bu tur kullanılamaz.' };
    if (mine.sewn) return { ok: false, error: 'Bu taş dikili — takas edilemez.' };
    const theirs = s.gossipTable[ti];
    theirs.slot = mine.slot;         // gelen taş, gidenin hücresine otursun
    delete mine.slot;
    delete theirs.fromPlayer;        // masadan çıktı — artık serbest taş
    mine.fromPlayer = true;          // Grup G: tur yenilemesinde masada kalır
    s.hand[hi] = theirs;
    s.gossipTable[ti] = mine;
    s.gossipSwapUsed = true;
    return { ok: true, got: theirs, gave: mine,
      note: `🗨 Masa takası: ${COLOR_TR[mine.color]} ${mine.number} ⇄ ${COLOR_TR[theirs.color]} ${theirs.number}` };
  },

  /* ============================================================
     PANDORA (PLAYTEST 11 · GRUP F) — KUTUNUN AÇILIŞI
     Kutu ELE İLK GELDİĞİNDE (raund başında ya da raund içinde ana slota
     girdiğinde) açılır ve üç varyanttan birine EŞİT OLASILIKLA dönüşür.
     Seçim bir kez yapılır ve jokerin üstünde (j.pandora) kalıcı durur;
     görünen ad + açıklama da o anda değişir, böylece tooltip ve kart
     gerçek efekti gösterir. UI açılış anını ayrı bir "kutu açılıyor"
     sahnesiyle gösterir (bkz. showPandoraReveal).
     ============================================================ */
  /* P35 · Grup L — The Corporates'in şirket görevleri, koleksiyon ipucunda
     Pandora varyantlarıyla aynı biçimde listelenir (ad + etki). */
  /* P49 · Grup A — The Misunderstood V1 → V2 "Uyanış" (kullanıcı onayı 2026-09-14).
     Feda anında kart destede KALIR: hedef cezası biter, MISU_V2_ROUNDS raund
     her açılıma +MISU_V2_MULT verir ve kazanılan her raund sonunda büyür.
     Ele taş olarak gelmez (hep aktif) ve bir daha kurtarma yapmaz. `fresh`
     dönüştüğü raundun yaşlanmasını ve büyümesini atlatır (_startRound siler). */
  _awakenMisunderstood() {
    const s = this.state;
    const j = s.deckJokers.find(x => x.key === 'misunderstood' && !x.awakened);
    if (!j) return null;
    j.awakened = true;
    j.awakenMult = MISU_V2_MULT;
    j.usesLeft = MISU_V2_ROUNDS;
    j.fresh = true;
    j.name = MISU_V2_NAME;
    j.desc = MISU_V2_DESC;
    s.misuActive = false;
    return j;
  },

  corpsInfo() {
    return CORPS.map(c => ({ icon: '', key: c.key, name: c.name,
      text: c.text, rewardText: c.rewardText, penaltyText: c.penaltyText,
      desc: `Görev: ${c.text}. Başarırsan ${c.rewardText}, başaramazsan ${c.penaltyText}.` }));
  },

  PANDORA_INFO: {
    umut: { name: 'Pandora — Umut', icon: '🕊',
      desc: `Kutunun dibinde umut kaldı: açılımdaki her taş +${PANDORA_UMUT_FLAT} puan. Raundu kaybedeceksen eksik puanının tamamını tamamlar (run boyunca 1 kez).` },
    salgin: { name: 'Pandora — Salgın', icon: '🦠',
      desc: `Kutudan dertler çıktı: her tur ${PANDORA_SALGIN_TILES} taşın hastalanır. Hasta taş açılımda +${PANDORA_SALGIN_MULT.toFixed(1)}x verir; elde tutarsan her tur -${PANDORA_SALGIN_BURN} puan yakar.` },
    armagan: { name: 'Pandora — Armağan', icon: '🎁',
      desc: `Kutu boşaldı: her raund başında ${PANDORA_ARMAGAN_TILES} taşın Altın Taş'a döner ve değeri 13 olur. Altın Taş'ın girdiği grubun puanı %${Math.round(PANDORA_ARMAGAN_BONUS * 100)} artar.` },
  },

  _revealPandora(j, notes) {
    if (!j || j.revealed) return null;
    const key = PANDORA_VARIANTS[Math.floor(this.rng() * PANDORA_VARIANTS.length)];
    const info = this.PANDORA_INFO[key];
    j.revealed = true;
    j.pandora = key;
    j.name = info.name;
    j.desc = info.desc;
    if (notes) notes.push(`${info.icon} PANDORA'NIN KUTUSU AÇILDI → ${info.name}! ${info.desc}`);
    return key;
  },

  /* UI, açılış animasyonunu göstermek için "bu raund hangi kutu açıldı"
     bilgisini buradan okur (bir kez tüketilir). */
  takePandoraReveal() {
    const j = this.slotRecs().find(x => x.key === 'truva' && x.revealed && !x.revealShown);
    if (!j) return null;
    j.revealShown = true;
    return { id: j.id, variant: j.pandora, ...this.PANDORA_INFO[j.pandora] };
  },

  /* ============================================================
     DAMGA — AÇILIMDAN ÖNCE 2 KAT (PLAYTEST 28 · GRUP B)
     Kartın tek kararı zamanlamadır, o yüzden motorun UI'a söylemesi
     gereken tek şey "damga şu an basılabilir mi ve basılı mı".
     Önizleme ayrı bir yol DEĞİL: `damgaArmed` bayrağı puanlamanın
     içinde durduğu için hesap kutusu (Game.previewScore) damgayı
     zaten katlanmış gösterir — bildirim ile puanlama ayrışamaz.
     ============================================================ */
  damgaState() {
    const s = this.state;
    if (!s || s.status !== 'playing') return null;
    if (s.jokersDisabled) return null;
    /* FÜZYON — burada `slotRecs()` KULLANILMAZ. O liste erimiş alt
       kayıtları da düzleştirir ve alt kaydın KENDİ id'sini verir; UI ise
       düğmeyi bir KARTA çizer ve kartın id'siyle eşleştirir. Damga başka
       bir jokere erimişse iki id tutmaz ve düğme hiç çizilmezdi — yani
       füzyona giren Damga sessizce kullanılamaz hâle gelirdi. Bu yüzden
       ana slot KARTLARI taranır ve kartın id'si döner (Godzilla /
       Hipnotizör / Newton rozetlerindeki `j.key === … || j.fused.some(…)`
       kalıbının aynısı). */
    const card = (s.jokers || []).find(x =>
      x.key === 'ayna' || (x.fused || []).some(f => f.key === 'ayna'));
    if (!card) return null;
    return { id: card.id, used: !!s.damgaUsed, armed: !!s.damgaArmed };
  },

  /* Basılı damgayı kaldırmak da serbesttir: hak yalnız puanlanan bir
     açılımda harcanır (bkz. commitMeld), yanlış tura basmak oyuncuya
     hiçbir şeye mal olmaz. */
  toggleDamga() {
    const st = this.damgaState();
    if (!st) return { ok: false, error: 'Damga jokerin ana slotta değil.' };
    if (st.used) return { ok: false, error: 'Damga bu raundda kullanıldı.' };
    const s = this.state;
    if (s.phase !== 'meld') return { ok: false, error: 'Damga yalnız açılım aşamasında basılır.' };
    s.damgaArmed = !s.damgaArmed;
    return { ok: true, armed: s.damgaArmed };
  },

  /* ============================================================
     TERAZİ — TAŞ FEDA ET (PLAYTEST 20 · GRUP A)
     Taş atma aşamasında, tur başına bir kez, elden bir taş feda edilir.
     Feda edilen taş oyundan TAMAMEN çıkar: atılan yığınına girmez, yani
     o taş için işlek zarı da atılmaz. Normal atış yine yapılır — feda
     ek bir maliyettir.
       AĞIR (>= TERAZI_HEAVY_MIN) → HEDEF, taşın değerinin 15 katı kadar
                                    düşer (anında).
       HAFİF (<  TERAZI_HEAVY_MIN) → +0.8x, raundun kalan turlarına.
     İKİSİNİN DE ORTAK BEDELİ (P29 · Grup J): o turda işlek cezası yersen
     bonus geri alınır (bkz. discard içindeki işlek ceza dalı).
     ============================================================ */
  canTeraziSacrifice() {
    const s = this.state;
    return !!(this.hasActive('terazi') && s.phase === 'discard' && !s.teraziUsed
      && s.status === 'playing');
  },

  /* Bir taş feda edilirse ne olacağını UI'ın ÖNCEDEN yazabilmesi için.
     Motor ile önizleme aynı fonksiyondan beslenir; Terzi'nin İğnesi'nde
     olduğu gibi "bildirim başka, puanlama başka" ayrışması olamaz. */
  teraziPreview(tileId) {
    const s = this.state;
    if (!s) return null;
    const t = (s.hand || []).find(x => x.id === tileId);
    if (!t) return null;
    /* denetim3 #37 — tek kural: hedef, taşın değerinin TERAZI_CUT katı düşer (ağır/hafif ayrımı kalktı).
       Hedef 1'in altına inmez; indirim o yüzden kırpılır ve ÖNİZLEME de kırpılmış sayıyı yazar. */
    return { heavy: true, tile: t, cut: Math.min(Math.max(0, s.target - 1), t.number * TERAZI_CUT) };
  },

  /* ===== ÜÇ KAĞITÇI (P54 · Grup A) =====
     Seçenekler desteden ÇIKARILMAZ: yalnız iki gerçek taşın kimliği ve okeyin
     yeri tutulur. Seçim anına kadar taşlar destede kalır (seçim açılım ve
     atışı kilitlediği için arada başka çekiş olmaz), yani hiçbir "araf" kabı
     açılmaz ve taş bütünlüğü nöbetçisi etkilenmez. Okey kopyası yalnız
     seçilirse doğar: `ghost` (el sınırına girmez, atılamaz) ve
     `ghostTurns: 1` → tur sonunda söner. */
  _ucKagitOn() {
    const s = this.state;
    return !s.jokersDisabled
      && s.deckJokers.some(j => j.key === 'ucKagitci' && j.activeRound)
      && s.hand.some(t => t.jokerTile === 'ucKagitci');
  },

  _ucKagitDeal(events) {
    const s = this.state;
    s.ucKagit = null;
    if (!this._ucKagitOn() || s.status !== 'playing') return;
    if (this.realHandCount() >= MAX_HAND) {
      events.push(`🃏 Üç Kağıtçı: ıstaka dolu (${MAX_HAND}) — bu tur masa kurulmadı`);
      return;
    }
    const pool = s.deck.filter(t => !t.jokerTile);
    if (pool.length < 2) return;
    const ids = [];
    for (let k = 0; k < 2; k++) ids.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0].id);
    s.ucKagit = { ids, okeyAt: Math.floor(this.rng() * 3), peek: null };
    events.push('🃏 Üç Kağıtçı: 3 taş kapalı geldi — birini seç (biri okey)');
  },

  /* Seçenek i'nin yüzü: okey kopyası mı, yoksa destedeki hangi taş. */
  _ucKagitFace(i) {
    const s = this.state, u = s.ucKagit;
    if (i === u.okeyAt) return { okey: true, color: s.okey.color, number: s.okey.number };
    const id = u.ids[i < u.okeyAt ? i : i - 1];
    const t = s.deck.find(x => x.id === id);
    return t ? { okey: false, id, color: t.color, number: t.number } : null;
  },

  ucKagitPeek(i) {
    const s = this.state, u = s.ucKagit;
    if (!u) return { ok: false, error: 'Açık bir Üç Kağıtçı masası yok.' };
    if (u.peek != null) return { ok: false, error: 'Bu tur zaten bir taşa baktın.' };
    if (!(i >= 0 && i < 3)) return { ok: false, error: 'Geçersiz seçenek.' };
    if (s.coins < UC_PEEK_COST) return { ok: false, error: `Bakmak için ${UC_PEEK_COST} coin gerekir.` };
    spendCoins(s, UC_PEEK_COST);
    u.peek = i;
    return { ok: true, face: this._ucKagitFace(i) };
  },

  ucKagitTake(i) {
    const s = this.state, u = s.ucKagit;
    if (!u) return { ok: false, error: 'Açık bir Üç Kağıtçı masası yok.' };
    if (!(i >= 0 && i < 3)) return { ok: false, error: 'Geçersiz seçenek.' };
    const face = this._ucKagitFace(i);
    s.ucKagit = null;
    const events = [];
    if (face && face.okey) {
      /* denetim3 #23 (kullanıcı kararı 2026-10-23: "raund sonuna kadar kalsın") — okey artık hayalet
         değil: normal okey görünümünde, raund boyunca elde kalır (pas geçince kaybolmaz). Destede
         karşılığı olmadığı (copied) için raund sonunda el yeniden kurulunca kendiliğinden gider. */
      const t = { id: nextTileId(s), color: s.okey.color, number: s.okey.number,
        isOkeyReal: true, copied: true, origin: 'ucKagit' };
      s.hand.push(t);
      events.push('🃏 Üç Kağıtçı: OKEY buldun! Raund sonuna kadar elinde');
      return { ok: true, okey: true, took: t.id, events };
    }
    const k = face ? s.deck.findIndex(x => x.id === face.id) : -1;
    if (k < 0) return { ok: true, okey: false, took: null, events: ['🃏 Üç Kağıtçı: taş destede kalmamış'] };
    const t = s.deck.splice(k, 1)[0];
    s.hand.push(t);
    events.push(`🃏 Üç Kağıtçı: ${COLOR_TR[t.color]} ${t.number} çıktı — okey değildi`);
    return { ok: true, okey: false, took: t.id, events };
  },

  /* ===== ÖTEKİ DÜNYA (P54 · Grup B) =====
     İkinci el `s.otekiHand` bir BÖLGEDİR (tileZones): el denetimi ve bütünlük
     nöbetçisi oradaki taşları görür. Hayalet taşlar dünya değiştirmez
     (bir turluk, oyuncuyla kalır). */
  /* ===== ÖTEKİ DÜNYA · AY TAKVİMİ (P59) — bkz. AY_WELL_SIZE üstündeki blok ===== */
  _otekiOpen() {
    const s = this.state;
    return !!s && this.hasActive('otekiDunya') && Array.isArray(s.otekiHand);
  },
  isMoonTile(t) { return isMoonTile(t); },
  moonFullNow() { return moonFullNow(); },

  /* Geri alınan kombinasyonun taşları ele döner (P57'deki dünya ayrımı kalktı) */
  _toWorld(tiles) {
    for (const t of tiles || []) this.state.hand.push(t);
  },

  _freeSlotIn(list) {
    const used = new Set((list || []).map(t => t.slot));
    let i = 0;
    while (used.has(i)) i++;
    return i;
  },

  /* Kuyuya taş koy; doluysa EN ESKİ taş yere düşer (Ay Taşı niteliği raund içidir) */
  _wellPush(t, events) {
    const s = this.state;
    t.slot = this._freeSlotIn(s.otekiHand);
    s.otekiHand.push(t);
    while (s.otekiHand.length > AY.wellSize) {
      const old = s.otekiHand.shift();
      delete old.moonTemp; delete old.faceDown; delete old.fog; delete old.moonDark;
      s.discardPile.push(old);
      if (events) events.push(`🌙 Ay Kuyusu taştı: ${COLOR_TR[old.color] || old.color} ${old.number} yere düştü`);
    }
  },

  /* Discard kuyuya düşer; asıl deste taşıysa KALICI Ay Taşı olur (Gümüş Vernik
     ile aynı defter: tileMods remove + specialTiles kaydı), değilse raund içi. */
  _otekiFall(t, events) {
    const s = this.state;
    const face = `${COLOR_TR[t.color] || t.color} ${t.number}`;
    const def = SPECIAL_TILES.ayTasi;
    const room = s.specialTiles.filter(x => x.kind === 'ayTasi').length < def.maxCopies;
    if (t.special !== 'ayTasi' && IS_BASE_TILE(t) && !t.ghost && !t.isOkeyReal && room) {
      const mgRec = this._magnetOf(t);
      s.tileMods.push({ op: 'remove', color: t.color, number: t.number });
      const rec = this._addSpecialTile('ayTasi', t.color, t.number);
      t.special = 'ayTasi';
      t.sid = rec.sid;
      if (mgRec) { mgRec.sid = rec.sid; mgRec.color = t.color; mgRec.number = t.number; }
      events.push(`🌙 ${face} Ay Kuyusu'na düştü ve kalıcı Ay Taşı oldu`);
    } else {
      if (t.special !== 'ayTasi') t.moonTemp = true;
      events.push(`🌙 ${face} Ay Kuyusu'na düştü`);
    }
    this._wellPush(t, events);
  },

  /* P77 · Tur başı: desteden AY.drop taş TEK TEK kuyuya düşer (raund içi Ay
     Taşı). Kuyu dolduğu AN (ya da bir önceki turdan dolu kaldıysa tur başında)
     🌕 DOLUNAY: kuyu ıstakaya akar ve bu tur elindeki bütün Ay Taşları okey
     olur. Turda en çok bir Dolunay; ondan sonra düşen taşlar kuyuda birikir.
     Taşlar tek tek düştüğü için dolu kuyu taşmaz — attığın kalıcı Ay Taşı yere
     itilmez. */
  _otekiTurnStart(events) {
    const s = this.state;
    /* P59 kalıntısı: eski kayıtta Karanlık evresinde kapanmış yüzler açılır */
    for (const t of [...(s.hand || []), ...(s.otekiHand || [])]) {
      if (t.moonDark) { delete t.faceDown; delete t.fog; delete t.moonDark; }
    }
    if (!this._otekiOpen()) return;
    this._dolunay(events);
    for (let k = 0; k < AY.drop; k++) {
      const i = s.deck.findIndex(t => !t.jokerTile);
      if (i < 0) break;
      const t = s.deck.splice(i, 1)[0];
      if (t.special !== 'ayTasi') t.moonTemp = true;
      this._wellPush(t, events);
      this._dolunay(events);
    }
    events.push(this._moonLine());
  },

  /* 🌕 Kuyu doluysa (ve bu tur henüz Dolunay olmadıysa) ıstakaya boşalt */
  _dolunay(events) {
    const s = this.state;
    if (s.otekiHand.length < AY.wellSize || s.moonFullTurn === s.turn) return;
    let n = 0;
    while (s.otekiHand.length && s.hand.length < MAX_HAND) {
      const t = s.otekiHand.shift();
      t.slot = this._freeSlotIn(s.hand);
      s.hand.push(t);
      n++;
    }
    s.moonFullTurn = s.turn;
    s.dolunayCount = (s.dolunayCount || 0) + 1;
    events.push(`🌕 DOLUNAY! Ay Kuyusu'ndaki ${n} Ay Taşı ıstakana aktı — bu tur elindeki bütün Ay Taşları okey`);
  },

  /* Kuyunun durumu tek satır: "🌓 Ay Kuyusu 2/4" ya da dolduysa Dolunay haberi */
  _moonLine() {
    const s = this.state;
    const n = (s.otekiHand || []).length;
    return n >= AY.wellSize
      ? `🌕 Ay doldu (${n}/${AY.wellSize}) — sonraki tur DOLUNAY`
      : `${moonFillIcon(n, AY.wellSize)} Ay Kuyusu ${n}/${AY.wellSize}`;
  },


  /* P77 — Ay Kuyusu durumu (UI paneli, joker rozeti, ipucu). Takas KALKTI. */
  otekiState() {
    const s = this.state;
    if (!s) return null;
    const j = this.slotRecs().find(x => x.key === 'otekiDunya');
    const count = (s.otekiHand || []).length, max = AY.wellSize;
    const dolunay = moonFullNow();
    return {
      id: j ? j.id : null, count, max, full: count >= max, dolunay,
      moon: dolunay || count >= max ? '🌕' : moonFillIcon(count, max),
      left: Math.max(0, max - count), tileMult: AY.tileMult,
    };
  },

  /* P100 — HAYALET TUR (kullanıcı kararı 2026-10-14). Son tur bitti, hedef tutmadı,
     kurtarıcı jokerler denendi: Hayalet slottaysa ve bu raund kullanılmadıysa teklif açılır. */
  _ghostAuto(events) {
    const s = this.state;
    if (s.jokersDisabled || !this.hasActive('yanki') || s.ghostTurnUsed) return false;
    if (this.bossOn() && s.boss && s.boss.key === 'avukat' && s.bossMutedJoker === 'yanki') return false;   // Avukat boss susturdu
    s.ghostTurnUsed = true;
    s.ghostTurn = true;
    s.ghostJustStarted = true;   // ui kısa duyuru gösterir
    s.maxTurns += 1;
    events.push('👻 Hayalet: raund kaçıyordu — bir hayalet tur oynuyorsun (bu tur açtığın taşlar desteden kalıcı silinir)');
    return true;
  },

  /* P100 — BAHŞİŞ KAVANOZU · BİRİKTİR-KIR. Damga kalıbı: kart sol tıkla "kırılır"
     (bayrak), puanlanan açılımda kavanoz boşalır; basış her açılımdan sonra düşer. */
  jarState() {
    const s = this.state;
    if (!s || s.status !== 'playing' || s.jokersDisabled) return null;
    /* denetim JB-08 — kavanoz Vasiyet mirasında (legacy) da olabilir: dolum slotRecs ile mirası
       buluyordu ama kırma düğmesi yalnız kart/Füzyon'a bakıyordu → mirastaki kavanoz kırılamıyordu. */
    const card = (s.jokers || []).find(x => this._recsOf(x).some(r => r.key === 'rusvet'));
    if (!card) return null;
    const rec = this._recsOf(card).find(r => r.key === 'rusvet');
    return { id: card.id, coins: rec.jarCoins || 0, armed: !!s.jarArmed,
      canUse: s.phase === 'meld' && (rec.jarCoins || 0) > 0 };
  },
  toggleJar() {
    const st = this.jarState();
    if (!st) return { ok: false, error: 'Bahşiş Kavanozu ana slotta değil.' };
    const s = this.state;
    if (s.phase !== 'meld') return { ok: false, error: 'Kavanoz yalnız açılım aşamasında kırılır.' };
    if (!st.coins && !s.jarArmed) return { ok: false, error: 'Kavanoz boş.' };
    s.jarArmed = !s.jarArmed;
    return { ok: true, armed: s.jarArmed };
  },

  teraziSacrifice(tileId) {
    const s = this.state;
    if (!this.hasActive('terazi')) return { ok: false, error: 'Terazi slotta değil.' };
    if (s.phase !== 'discard') return { ok: false, error: 'Feda yalnız taş atma aşamasında yapılır.' };
    if (s.teraziUsed) return { ok: false, error: 'Bu turda feda hakkını kullandın.' };
    const t = s.hand.find(x => x.id === tileId);
    if (!t) return { ok: false, error: 'Taş elinde değil.' };
    if (t.jokerTile) return { ok: false, error: 'Deste jokeri feda edilemez.' };
    if (t.sewn || t.bossSewn) return { ok: false, error: 'Dikili taş feda edilemez.' };
    if (this.isOkeyTile(t)) return { ok: false, error: 'Okey taşı feda edilemez.' };
    const pv = this.teraziPreview(tileId);
    // Grup C (P25): feda da bir elden çıkıştır — deftere yazılmazsa
    // nöbetçi bunu "sahipsiz kayıp" sanıp alarm veriyordu.
    this._takeTile(t, 'terazi-feda');
    s.teraziUsed = true;
    /* P29 · Grup J — kazanılan bonus bu turluk kaydedilir; o turda işlek
       cezası yenirse discard içindeki iptal bloğu buradan geri sarar. */
    /* denetim3 #37 (kullanıcı: tek etki) — her taş hedefi değerinin 10 katı düşürür; hafif kol
       (+0.8x) ve işlek iptali kalktı. */
    s.target = Math.max(1, s.target - pv.cut);
    s.teraziTurnGain = null;
    return { ok: true, heavy: true, cut: pv.cut,
      note: `⚖ Terazi: ${COLOR_TR[t.color]} ${t.number} feda edildi → `
        + `hedef ${pv.cut} puan düştü (yeni hedef ${s.target})` };
  },

  /* ============================================================
     PLAYTEST 20 · GRUP J — SERBEST ISTAKA (YALNIZ TRAINER)
     Klasik ıstaka 2×15 sabit hücreli bir ızgaradır: taşın `slot` alanı
     hücre numarasıdır ve boş hücreler ekranda görünür. Serbest düzende
     taşlar yan yana sıkışık durur; oyuncu bir taşı sürükleyip iki taşın
     ARASINA bırakır ve sıra kayar (ray üzerinde kaydırma hissi).
     Motor tarafı tek bir işten ibarettir: iki satırın id listesini alıp
     `slot` numaralarını yeniden yazmak. Sıra numaraları klasik düzenle
     AYNI uzayda kalır (üst satır 0..RACK_COLS-1, alt satır RACK_COLS..), böylece iki
     düzen arasında geçiş yapılsa bile ıstaka bozulmaz.
     DENEYSELDİR: ana oyun modunda hiç çağrılmaz (ui.js yalnız trainer'da
     serbest düzeni çizer), bu yüzden klasik düzenin davranışı birebir
     korunur.
     ============================================================ */
  setRackOrder(row1Ids, row2Ids) {
    const s = this.state;
    if (!s || !Array.isArray(s.hand)) return { ok: false };
    const byId = new Map(s.hand.map(t => [t.id, t]));
    const seen = new Set();
    const take = (ids, base) => {
      let n = 0;
      for (const id of (ids || [])) {
        const t = byId.get(id);
        if (!t || seen.has(id)) continue;
        seen.add(id);
        t.slot = base + n;
        n++;
      }
      return n;
    };
    const n1 = take(row1Ids, 0);
    take(row2Ids, RACK_COLS);   // P53 · Grup B: gömülü 15 yerine tek kaynak
    /* Listelerde geçmeyen taş kalırsa (beklenmedik durum) sıraları
       bozulmasın diye üst satırın sonuna eklenir — taş kaybolmaz. */
    let tail = n1;
    for (const t of s.hand) if (!seen.has(t.id)) t.slot = tail++;
    return { ok: true };
  },

  /* Anahtar bazlı joker kurulumu — satın alma / ödül anında */
  _initJoker(j) {
    if (j.key === 'terzi' && !j.color) this.setTerziColor(j, COLORS[Math.floor(this.rng() * 4)]);
    if (j.key === 'ahtapot') j.arms = 8;
    if (j.key === 'freedom') {
      j.marked = [];
      for (let i = 0; i < 5; i++)
        j.marked.push({ color: COLORS[Math.floor(this.rng() * 4)], number: 1 + Math.floor(this.rng() * 13) });
      j.desc += ' İşaretliler: ' + j.marked.map(m => `${COLOR_TR[m.color]} ${m.number}`).join(', ') + '.';
    }
    return j;
  },

  /* Terzi (GDD 9) — renk seçimi; UI satın alma anında pop-up ile çağırır */
  setTerziColor(jokerOrId, color) {
    const s = this.state;
    const j = typeof jokerOrId === 'object' ? jokerOrId
      : [...s.jokers, ...s.backup].find(x => x.id === jokerOrId);
    if (!j || j.key !== 'terzi' || !COLORS.includes(color)) return { ok: false };
    j.color = color;
    /* denetim JA-05 — açıklama P29 · Grup L kuralına uyduruldu (her grupta renksiz) */
    j.desc = `Seçilen renk: ${COLOR_TR[color]}. Bu renkteki taşlar renksiz sayılır: her grupta, her yerde kullanılabilir.`;
    return { ok: true, color };
  },

  /* dest: 'main' | 'backup' | undefined (otomatik: önce Ana, sonra Backup).
     Kullanıcı isteği (2026-07): Ana Slot boş olsa bile joker doğrudan
     Backup'a atanabilir — satın alma anında hedef seçtirilir. */
  /* Tacir Fişi bileti yalnız bedava joker gerçekten satın alınınca harcanır */
  buyJoker(index, dest) {
    const item = this.state.store?.items[index];
    const r = this._buyJoker(index, dest);
    if (r.ok && item && item.free) { item.free = false; this.state.freeJokerTickets = Math.max(0, (this.state.freeJokerTickets || 0) - 1); }
    return r;
  },
  _buyJoker(index, dest) {
    const s = this.state;
    const item = s.store?.items[index];
    if (!item || item.sold) return { ok: false, error: 'Ürün mevcut değil.' };
    if (s.coins < item.price) return { ok: false, error: 'Yetersiz coin.' };
    const def = JOKER_DEFS[item.key];
    const j = this._initJoker({
      id: ++_jokerId, key: item.key, name: item.name, desc: item.desc,
      rarity: item.rarity, usesLeft: this._usesFor(def, item.rarity), fresh: true,
    });
    // Grup G: store'dan alınan deste jokeri slot işgal etmez — desteye karışır
    if (def.mech === 'deck') {
      spendCoins(s, item.price);
      item.sold = true;
      s.deckJokers.push(j);
      return { ok: true, placed: 'deck', jokerId: j.id, key: item.key };
    }
    /* PLAYTEST 17 · GRUP F/23 — FÜZYON SLOT İSTEMEZ (kullanıcı kararı
       2026-08-28). Füzyon bir "pasif slot jokeri" değil, TEK SEFERLİK BİR
       EYLEMDİR: alındığı anda iki jokeri birleştirir ve tükenir. Onu bir
       rafa koymak iki soruna yol açıyordu:
         (a) ana slot doluyken Backup'a düşüyor, oradaki tek bekleme
             yerini işgal ediyordu;
         (b) ana slot VE backup doluyken — yani birleştirmeye en çok
             ihtiyaç duyulan anda — satın alınamıyordu bile
             ("Ana Slot ve Backup dolu").
       Artık Füzyon hiçbir rafa girmez; `fuzyonPending` olarak bekler ve
       birleştirme ekranı doğrudan açılır. Kullanılınca yok olur. */
    if (item.key === 'fuzyon') {
      spendCoins(s, item.price);
      item.sold = true;
      s.fuzyonPending = j;
      return { ok: true, placed: 'pending', jokerId: j.id, key: item.key };
    }
    const toBackup = () => {
      // GDD 7.4 — backup'ta süre donar; bekleme sınırı: 1 raundluklar 1, diğerleri 3
      j.waitLeft = j.usesLeft === 1 ? 1 : 3;
      s.backup.push(j);
    };
    if (dest === 'main') {
      if (s.jokers.length >= this.slotCap()) return { ok: false, error: 'Ana Slot dolu.' };
      s.jokers.push(j);
    } else if (dest === 'backup') {
      if (s.backup.length >= MAX_BACKUP) return { ok: false, error: 'Backup dolu.' };
      toBackup();
    } else if (s.jokers.length < this.slotCap()) {
      s.jokers.push(j);
    } else if (s.backup.length < MAX_BACKUP) {
      toBackup();
    } else {
      return { ok: false, error: 'Ana Slot ve Backup dolu — önce bir joker sat.' };
    }
    spendCoins(s, item.price);
    item.sold = true;
    return { ok: true, placed: s.jokers.includes(j) ? 'slot' : 'backup', jokerId: j.id, key: item.key };
  },

  /* ==========================================================================
     PLAYTEST 26 · MADDE C (kullanıcı kararı 2026-09-09) — RAFTAN TAKASLA AL
     "Ana slotum doluyken store'daki kartı kendi kartımla değiştirmek"
     akışı hiç yoktu. Doluluk satın almayı yalnızca ENGELLİYORDU: ui.js
     satın alma düğmesini `s.jokers.length >= 5 && s.backup.length >= 2`
     ile kapatıyordu, yani oyuncu teklifi görüyor ama tıklayamıyordu bile.

     FİYAT KARARI — eski kart SATILMIŞ GİBİ işlem görür:
       net = ürünün fiyatı − eski kartın satış değeri
     Gerekçe: rafta yer varken oyuncu bunu zaten iki adımda yapabiliyor
     (tooltip'ten "Sat" → sonra "Satın Al"). Takas yeni bir ekonomi değil,
     o iki adımın tek düğmeye inmiş hâlidir; başka bir fiyat koymak aynı
     sonucu iki farklı fiyattan satmak olurdu. Bu yüzden satış yolu tek
     kalır: `sellJoker` çağrılır — Sigorta (`sellFull`), satış
     kilidi (`noSell`) ve coin sayaçları kendiliğinden doğru işler.
     MADDE E7'nin takası ise bilerek DAHA PAHALIDIR (sat+al yolundan
     yukarıda); orada satın alınan şey karttır değil, ERİŞİMDİR.

     Yeni kart, verilen kartın TAM YERİNE oturur (ana slotta o indekse,
     backup'ta o indekse) — sıralama oyuncunun kurduğu düzendir, takas
     onu karıştırmaz.
     ========================================================================== */

  /* Bu ürün takasla alınabilir mi? Deste jokeri ve Füzyon slot işgal
     etmez, dolayısıyla takas edecekleri bir yer de yoktur. */
  _swapBuyable(item) {
    if (!item || item.sold) return false;
    if (item.key === 'fuzyon') return false;
    return JOKER_DEFS[item.key]?.mech !== 'deck';
  },

  /* UI: "Takas Yap" ekranının listesi. Her satır kendi net fiyatını ve
     yapılamıyorsa NEDENİNİ taşır — düğmeyi gizlemek yerine kilitli
     göstermek projenin her yerindeki desendir. */
  swapBuyOptions(index) {
    const s = this.state;
    const item = s.store?.items[index];
    if (!this._swapBuyable(item)) return [];
    const price = item.price;
    const rows = [];
    const add = (j, where, slotIdx) => {
      const refund = s.sellFull ? insuredSell(j.key, j.rarity) : jokerSell(j.key, j.rarity);
      const net = Math.max(0, price - refund);
      let error = null;
      if (this._noSellCard(j)) error = `${j.name} takas edilemez — kilitli.`;   // denetim JB-03
      else if (s.coins + refund < price) error = `Yetersiz coin (${net} gerekli).`;
      rows.push({ jokerId: j.id, key: j.key, name: j.name, rarity: j.rarity,
        where, slotIdx, refund, net, ok: !error, error });
    };
    s.jokers.forEach((j, i) => add(j, 'main', i));
    s.backup.forEach((j, i) => add(j, 'backup', i));
    return rows;
  },

  /* Takasla satın al: `jokerId` verilir, `index`teki ürün onun yerine geçer. */
  swapBuyJoker(index, jokerId) {
    const s = this.state;
    const item = s.store?.items[index];
    if (!item || item.sold) return { ok: false, error: 'Ürün mevcut değil.' };
    if (!this._swapBuyable(item))
      return { ok: false, error: 'Bu kart slot işgal etmez — takasa gerek yok.' };
    let where = 'main', idx = s.jokers.findIndex(x => x.id === jokerId);
    if (idx === -1) { where = 'backup'; idx = s.backup.findIndex(x => x.id === jokerId); }
    if (idx === -1) return { ok: false, error: 'Takas edilecek joker bulunamadı.' };
    const list = where === 'main' ? s.jokers : s.backup;
    const old = list[idx];
    const lock = this.canSellJoker(old.id);
    if (!lock.ok && lock.error) return lock;
    const refund = s.sellFull ? insuredSell(old.key, old.rarity) : jokerSell(old.key, old.rarity);
    if (s.coins + refund < item.price)
      return { ok: false, error: `Yetersiz coin (${Math.max(0, item.price - refund)} gerekli).` };

    /* Sıra önemli: önce iade, sonra ödeme. Aksi hâlde "eski kartı satınca
       yetecek" durumdaki oyuncu yetersiz coin hatası alırdı. */
    gainCoins(s, refund);
    spendCoins(s, item.price);
    const def = JOKER_DEFS[item.key];
    const j = this._initJoker({
      id: ++_jokerId, key: item.key, name: item.name, desc: item.desc,
      rarity: item.rarity, usesLeft: this._usesFor(def, item.rarity), fresh: true,
    });
    // GDD 7.4 — backup'a giren kart donar; bekleme sınırı satın almadakiyle aynı
    if (where === 'backup') j.waitLeft = j.usesLeft === 1 ? 1 : 3;
    list[idx] = j;
    item.sold = true;
    return { ok: true, placed: where === 'main' ? 'slot' : 'backup',
      gave: old.name, gaveKey: old.key, refund, paid: item.price,
      net: item.price - refund, jokerId: j.id, key: item.key };
  },

  /* Füzyon (GDD 9) — iki jokeri birleştir: 'melt' erir, kalan süresi ve
     TÜM EFEKTLERİ 'keep'e eklenir (keep.fused alt kayıtları, slotRecs()
     üzerinden aranır); Füzyon da tükenir. */
  /* Birleştirmeye aday jokerler: ana slot + BACKUP.
     PLAYTEST 10 · GRUP A (bug) — Füzyon backup slotuna düştüğünde
     kullanılamıyordu: hem `fuseJokers` Füzyon'u YALNIZ `s.jokers` içinde
     arıyordu, hem de UI "Birleştir" eylemini yalnız ana slot kartlarına
     koyuyordu. Backup bir bekleme rafıdır, jokeri işlevsiz kılmaz —
     Füzyon oradan da çalışmalı ve backup'taki jokerler de erime/kalma
     adayı olabilmelidir. */
  fusableJokers() {
    const s = this.state;
    /* denetim JB-05 / karar 9 — run boyu süren (runLong: Crimson King) kart Füzyon'a giremez:
       taşıyıcı olunca kart hiç yaşlanmıyor, eşi ölümsüz oluyordu; tetiklenince eşi de siliniyordu.
       denetim JB-06 / karar 8 — final jokerleri (Lady Luck / Orion) Füzyon'a giremez (Orion
       eritilince kemer/eş tamamen duruyordu). */
    return [...s.jokers, ...s.backup].filter(j => !this._recsOf(j).some(r =>
      JOKER_DEFS[r.key]?.runLong || r.rarity === 'final' || JOKER_DEFS[r.key]?.rarity === 'final'));
  },

  /* Grup F/23 — Füzyon önce BEKLEYEN eylem olarak aranır; eski kayıtlarda
     hâlâ raflarda duruyor olabilir, o yüzden raflar da taranır. */
  findFuzyon() {
    const s = this.state;
    return s.fuzyonPending || this.fusableJokers().find(j => j.key === 'fuzyon') || null;
  },

  /* UI: bekleyen bir Füzyon var mı (birleştirme ekranı yeniden açılabilsin) */
  hasPendingFuzyon() {
    return !!this.state.fuzyonPending;
  },

  /* ============================================================
     PLAYTEST 19 · GRUP E — FÜZYON ARTIK RAFA DA KONABİLİR.
     P17/F23'te Füzyon "tek seferlik eylem" yapılmıştı: ele geçtiği anda
     birleştirme ekranı açılıyor, oyuncu "Şimdi değil" derse `fuzyonPending`
     olarak bekliyordu — ama HER İKİ rafa da hiç giremiyordu. Kullanıcı
     kararı (P19): Füzyon ele girdiğinde üç seçenek sunulur — "Ana Slota
     Ekle", "Backup Slota Ekle", "Kullan (Birleştir)". Bu fonksiyon ilk iki
     seçeneği karşılar; üçüncüsü doğrudan fuseJokers'a gider.
     Raflardaki Füzyon zaten `fusableJokers()` üzerinden bulunur
     (findFuzyon), yani rafa konan Füzyon sonradan da kullanılabilir. */
  placeFuzyon(dest) {
    const s = this.state;
    const j = s.fuzyonPending;
    if (!j) return { ok: false, error: 'Bekleyen bir Füzyon yok.' };
    if (dest === 'main') {
      if (s.jokers.length >= this.slotCap()) return { ok: false, error: 'Ana Slot dolu.' };
      s.jokers.push(j);
    } else if (dest === 'backup') {
      if (s.backup.length >= MAX_BACKUP) return { ok: false, error: 'Backup dolu.' };
      // GDD 7.4 — backup'ta süre donar; bekleme sınırı diğer jokerlerle aynı
      j.waitLeft = j.usesLeft === 1 ? 1 : 3;
      s.backup.push(j);
    } else {
      return { ok: false, error: 'Geçersiz hedef.' };
    }
    s.fuzyonPending = null;
    return { ok: true, placed: dest, jokerId: j.id };
  },

  /* UI: bekleyen Füzyon için hangi raflık hedefler açık? */
  fuzyonDests() {
    const s = this.state;
    return {
      main: s.jokers.length < this.slotCap(),
      backup: s.backup.length < MAX_BACKUP,
      /* "Kullan" ancak Füzyon dışında en az 2 birleştirilebilir joker varsa
         anlamlıdır (biri kalır, biri erir) — backup'takiler de sayılır. */
      fuse: this.fusableJokers().filter(j => j.key !== 'fuzyon').length >= 2,
    };
  },

  fuseJokers(fuzyonId, keepId, meltId) {
    const s = this.state;
    const pool = this.fusableJokers();
    // Grup F/23 — Füzyon raflarda DEĞİL, bekleyen eylem olarak da gelebilir
    const pend = s.fuzyonPending;
    const fz = (pend && pend.id === fuzyonId) ? pend
      : pool.find(j => j.id === fuzyonId && j.key === 'fuzyon');
    let keep = pool.find(j => j.id === keepId);
    let melt = pool.find(j => j.id === meltId);
    if (!fz || !keep || !melt || keep === melt || keep === fz || melt === fz)
      return { ok: false, error: 'Birleştirme için Füzyon dışında iki farklı joker seç.' };
    /* P91 (kullanıcı kararı 2026-10-12) — SEÇİM SIRASIZ: oyuncu iki jokere
       tıklar, "kalacak/eriyecek" ayrımı yok; ikisi de FÜZYON KARTININ altında
       durur (UI: j.fused dolu kart = Füzyon kartı). Motor yine bir kaydı
       taşıyıcı seçer: zaten Füzyonlu bir kart varsa yeni joker ONUN altına
       eklenir (iç içe Füzyon yok); yoksa ana slottaki kart taşıyıcı olur. */
    if ((melt.fused || []).length && !(keep.fused || []).length) [keep, melt] = [melt, keep];
    else if (!(keep.fused || []).length && s.backup.includes(keep) && !s.backup.includes(melt))
      [keep, melt] = [melt, keep];
    const wasFused = (keep.fused || []).length > 0;
    /* PLAYTEST 8 — GRUP C: süre artık TOPLANMIYOR, MAKSİMUMU alınıyor.
       Eski `+=` iki jokerin ömrünü üst üste bindiriyordu: iki taze Rare'i
       (5+5) birleştirmek 10 raundluk, run'ın yarısını kapsayan bir joker
       üretiyordu — Füzyon'un vaadi "iki efekti tek slotta topla"yken
       fiilen bir de sınırsız ömür makinesiydi. Artık birleşmiş joker,
       kaynaklarından hangisi daha uzun yaşayacaksa o kadar yaşar; efekt
       birleşimi (keep.fused) aynen korunur. */
    const before = keep.usesLeft;
    keep.usesLeft = Math.max(keep.usesLeft, melt.usesLeft);
    const subs = melt.fused || [];
    delete melt.fused;
    keep.fused = [...(keep.fused || []), melt, ...subs];
    // eriyen joker ve Füzyon HER İKİ raftan da düşer (backup dahil)
    s.jokers = s.jokers.filter(j => j !== melt && j !== fz);
    s.backup = s.backup.filter(j => j !== melt && j !== fz);
    if (s.fuzyonPending === fz) s.fuzyonPending = null;   // Grup F/23
    /* Birleşmiş joker backup'ta kaldıysa efekti yine çalışmaz (backup bir
       bekleme rafıdır). Yer varsa ana slota alınır ki birleştirmenin
       sonucu anında hissedilsin; yoksa backup'ta bekler. */
    if (s.backup.includes(keep) && s.jokers.length < this.slotCap()) {
      s.backup = s.backup.filter(j => j !== keep);
      delete keep.waitLeft;
      s.jokers.push(keep);
      this.activateJokerNow(keep, []);
    }
    return { ok: true, keepId: keep.id, note: wasFused
      ? `⚗ Füzyon: ${melt.name} Füzyon kartına eklendi (süre: ${keep.usesLeft} raund)`
      : `⚗ Füzyon: ${keep.name} + ${melt.name} birleşti — ikisi de Füzyon kartında çalışıyor (süre: ${keep.usesLeft} raund)` };
  },

  /* Ritim Jokeri (GDD 10) — açılım onayı öncesi mini oyun */
  needsRitim() {
    const s = this.state;
    if (!s.staged.length || s.ritimDone) return false;
    // Ritim BOSS Koşulu (Grup F): joker olmasa da her açılımdan önce sekans
    if (this.bossOn() && s.boss?.key === 'ritim') return true;
    return !s.jokersDisabled && this.hasActive('ritim');
  },

  /* Boss varyantında ritim ZORLUĞU tura göre artar (joker varyantı usesLeft'e
     bakar); GDD: "her raund zorluk seviyesi otomatik artar" */
  ritimIsBoss() {
    return this.bossOn() && this.state.boss?.key === 'ritim';
  },

  ritimLevel() {
    if (this.ritimIsBoss()) return Math.max(1, Math.min(3, this.state.turn));
    const j = this.slotRecs().find(x => x.key === 'ritim');
    return j ? Math.max(1, Math.min(3, 4 - this._lifeOf(j))) : 1;   // denetim JB-14 — Füzyonda kartın ömrü
  },

  setRitimResult(success) {
    const s = this.state;
    s.ritimDone = true;
    /* Boss varyantı (GDD 13.4): tutturursan NORMAL puan alırsın (ekstra bonus
       YOK); kaçırırsan o açılım HİÇ puan vermez ve joker de silinmez. */
    if (this.ritimIsBoss()) {
      s.ritimBonus = 0;
      s.ritimFailed = !success;
      return { ok: true, success, boss: true };
    }
    if (success) {
      const bonus = RITIM_BONUS[this.ritimLevel() - 1];
      s.ritimBonus = bonus;
      return { ok: true, success: true, bonus };
    }
    s.jokers = s.jokers.filter(j => j.key !== 'ritim'); // kombo kaçtı — joker gider (GDD)
    /* denetim BE-04 — Füzyon'a eritilmiş ya da Vasiyet mirasındaki Ritim de gider
       (eskiden yalnız ana slot kaydı siliniyordu: füzyondaki Ritim cezasız kalıyordu). */
    for (const j of [...s.jokers, ...s.backup]) {
      if (j.fused) j.fused = j.fused.filter(f => f.key !== 'ritim');
      if (j.legacy) j.legacy = j.legacy.filter(f => f.key !== 'ritim');
      for (const f of (j.fused || [])) if (f.legacy) f.legacy = f.legacy.filter(x => x.key !== 'ritim');
    }
    s.ritimBonus = 0;
    return { ok: true, success: false };
  },

  /* Tüccar teklifi kabulü (GDD 10) — offerKey havuzdaki teklifin anahtarı */
  acceptTuccar(offerKey) {
    const s = this.state;
    if (!s.tuccarOffer) return { ok: false, error: 'Aktif bir Tüccar teklifi yok.' };
    // Boss varyantı (Grup F): bedeli öde — reddedersen ceza uygulanır
    if (s.tuccarOffer.boss) {
      const shownB = s.tuccarOffer.options.find(o => o.key === offerKey) || s.tuccarOffer.options[0];
      const defB = TUCCAR_BOSS_OFFERS.find(o => o.key === shownB.key);
      if (!defB) return { ok: false, error: 'Böyle bir teklif yok.' };
      if (!defB.canPay(s)) return { ok: false, error: 'Bu bedeli ödeyemezsin — cezayı seçmen gerek.' };
      const noteB = defB.pay(s, this);
      s.tuccarOffer = null;
      return { ok: true, note: '👹 ' + noteB };
    }
    const shown = s.tuccarOffer.options.find(o => o.key === offerKey)
      || (offerKey == null ? s.tuccarOffer.options[0] : null);
    if (!shown) return { ok: false, error: 'Böyle bir teklif yok.' };
    const def = TUCCAR_OFFERS.find(o => o.key === shown.key);
    if (!def || !def.can(s)) return { ok: false, error: 'Bu teklifi artık karşılayamıyorsun.' };
    const note = def.apply(s, this);
    s.tuccarOffer = null;
    // Grup B/11 — aynı teklif TÜRÜ bu raundta bir daha çıkmaz
    (s.tuccarTaken = s.tuccarTaken || []).push(def.key);
    const tucJ = this.slotRecs().find(j => j.key === 'tuccar');
    if (tucJ) tucJ.refuseStreak = 0; // kabul → sayaç sıfırlanır
    return { ok: true, note: '🐪 ' + note };
  },

  /* Tüccar teklifini reddet — üst üste 2 reddediş Tüccar'ı gönderir (GDD 10) */
  refuseTuccar(offerKey) {
    const s = this.state;
    if (!s.tuccarOffer) return { ok: false, error: 'Aktif bir Tüccar teklifi yok.' };
    /* Boss varyantı (GDD 13.4): "Reddetme hakkı yoktur" — reddetmek Tüccar'ı
       göndermez, teklifin CEZASINI yersin. */
    if (s.tuccarOffer.boss) {
      const shown = s.tuccarOffer.options.find(o => o.key === offerKey) || s.tuccarOffer.options[0];
      const def = TUCCAR_BOSS_OFFERS.find(o => o.key === shown.key);
      s.tuccarOffer = null;
      const note = def ? def.penalty(s, this) : 'Bedel ödenmedi';
      return { ok: true, penalty: true, note: '👹 ' + note };
    }
    s.tuccarOffer = null;
    const tucJ = this.slotRecs().find(j => j.key === 'tuccar');
    if (!tucJ) return { ok: true, note: '🐪 Teklif reddedildi.' };
    tucJ.refuseStreak = (tucJ.refuseStreak || 0) + 1;
    if (tucJ.refuseStreak >= TUCCAR_MAX_REFUSE) {
      // fused alt kayıt da olabilir — hem ana listeden hem füzyondan temizle
      s.jokers = s.jokers.filter(j => j !== tucJ);
      s.backup = s.backup.filter(j => j !== tucJ);
      for (const j of [...s.jokers, ...s.backup])
        if (j.fused) j.fused = j.fused.filter(f => f !== tucJ);
      return { ok: true, gone: true,
        note: `🐪 Tüccar ${TUCCAR_MAX_REFUSE} kez üst üste reddedildi — kervanını topladı ve gitti.` };
    }
    return { ok: true, left: TUCCAR_MAX_REFUSE - tucJ.refuseStreak,
      /* denetim JB-10 — kalan hakka göre (eskiden her retten sonra "bir kez daha" diyordu) */
      note: TUCCAR_MAX_REFUSE - tucJ.refuseStreak <= 1
        ? `🐪 Teklif reddedildi. Bir kez daha reddedersen Tüccar gidecek.`
        : `🐪 Teklif reddedildi. Üst üste ${TUCCAR_MAX_REFUSE - tucJ.refuseStreak} kez daha reddedersen Tüccar gidecek.` };
  },

  /* P112 (kullanıcı: "ana slottan backup'a tutup koyma ekleyelim") — sürükle-bırakla ana slottan
     backup'a. Backup'a giren kart satın almadaki gibi donar ve bekleme sayacı alır (dolunca kendiliğinden
     ana slota döner). Backup doluysa `swapId` (bırakılan yerdeki backup kartı) ile YER DEĞİŞTİRİR:
     o kart ana slota geçer ve raund içindeyse hemen kurulur (moveToMain ile aynı). */
  moveToBackup(jokerId, swapId) {
    const s = this.state;
    const idx = s.jokers.findIndex(j => j.id === jokerId);
    if (idx === -1) return { ok: false };
    const j = s.jokers[idx];
    /* denetim JB-02 — kurtardıktan sonra kilitlenen Lanetli Kaptan (ya da onu taşıyan Füzyon
       kartı) backup'a alınamaz: backup'ta lanet (hedef +%20) işlemiyordu, bedel kaçıyordu. */
    if (this._noSellCard(j))
      return { ok: false, error: `${j.name} kilitli — backup'a alınamaz.` };
    if (s.backup.length >= MAX_BACKUP) {
      const bi = swapId != null ? s.backup.findIndex(b => b.id === swapId) : -1;
      if (bi === -1) return { ok: false, error: 'Backup dolu.' };
      const b = s.backup[bi];
      delete b.waitLeft;
      this._enterMain(b);   // denetim JB-01
      this._leaveMain(j);
      j.waitLeft = j.usesLeft === 1 ? 1 : 3;
      s.jokers[idx] = b;
      s.backup[bi] = j;
      const notes = [];
      this.activateJokerNow(b, notes);
      return { ok: true, swapped: true, name: j.name, inName: b.name, notes };
    }
    s.jokers.splice(idx, 1);
    this._leaveMain(j);   // denetim JB-01
    j.waitLeft = j.usesLeft === 1 ? 1 : 3;
    s.backup.push(j);
    return { ok: true, name: j.name };
  },

  /* denetim JB-01 (beta LG-03) — BACKUP GİDİŞ-DÖNÜŞÜYLE ÖLÜMSÜZLÜK.
     moveToMain her girişte `fresh = true` yazıyordu; raund içinde ana → backup → ana
     sürüklenen joker o raund hiç yaşlanmıyordu (her raund tekrarlanınca hiç bitmiyordu).
     Artık raund İÇİNDE ana slottan çıkan joker işaretlenir: aynı raund geri dönerse `fresh`
     verilmez (önceki değeri korunur), backup'ta kalırsa da raund sonunda yaşlanır
     (bkz. _ageJokers) — o raund ana slotta çalıştı. Raund DIŞINDA (store/harita) taşıma
     eskisi gibidir: `fresh` raund başında zaten temizlenir. */
  _leaveMain(j) {
    const s = this.state;
    if (s.status === 'playing') j.mainLeftRound = s.roundSerial || 0;
  },
  _enterMain(j) {
    const s = this.state;
    const sameRound = s.status === 'playing' && j.mainLeftRound === (s.roundSerial || 0);
    if (!sameRound) j.fresh = true;
  },
  /* denetim JB-02/JB-03 — satış kilidi Füzyon alt kaydında da olabilir (Kaptan eritildiyse) */
  _noSellCard(j) {
    /* VIP Grup — VIP jokeri satılamaz, takasla verilemez, yedeğe inmez (kendi yerini getirir) */
    return !!j && (j.rarity === 'vip' || this._recsOf(j).some(r => r && r.noSell));
  },

  moveToMain(jokerId) {
    const s = this.state;
    const idx = s.backup.findIndex(j => j.id === jokerId);
    if (idx === -1) return { ok: false };
    if (s.jokers.length >= this.slotCap()) return { ok: false, error: 'Ana Slot dolu.' };
    const j = s.backup.splice(idx, 1)[0];
    delete j.waitLeft;
    this._enterMain(j);   // denetim JB-01 — aynı raund geri dönen joker `fresh` almaz
    s.jokers.push(j);
    const notes = [];
    this.activateJokerNow(j, notes);   // Grup G (bug) — bkz. aşağıdaki not
    return { ok: true, name: j.name, notes };
  },

  /* ============================================================
     PLAYTEST 10 · GRUP G (bug) — BACKUP'TAN ANA SLOTA GEÇEN JOKER
     RAUND İÇİNDE AKTİFLEŞMİYORDU
     Kök neden: bazı jokerlerin efekti tek başına `slotRecs()` taramasıyla
     çalışmaz; RAUND BAŞINDA bir KURULUM adımı ister (Dedikodu Masası'nın
     3 taşlık masası, Hipnotizör'ün trans sayısı, Bukalemun'un rengi,
     Trade Jokeri'nin fazı, Pandora'nın açılışı). `moveToMain` jokeri
     listeye ekliyordu ama bu kurulum yalnız `_startRound` içinde
     yapıldığından, raund ortasında gelen joker "sessiz" kalıyordu —
     Dedikodu Masası'nda masa hiç kurulmadığı için özellik hiç
     görünmüyordu (kullanıcı raporu). Sorun jokere özel DEĞİL, geçiş
     mekanizmasının geneliydi.
     Çözüm: kurulum adımları tek bir yerde toplandı; hem raund başı hem de
     raund içi aktivasyon buradan geçer.
     ============================================================ */
  activateJokerNow(j, notes) {
    if (!j || this.state.status !== 'playing') return;
    const s = this.state;
    if (j.key === 'dedikodu' && !(s.gossipTable || []).length)
      this._setupGossipTable(notes);
    if (j.key === 'hipnotizor' && !s.hipnoNumber) {
      s.hipnoNumber = 1 + Math.floor(this.rng() * 13);
      notes.push(`🌀 Toplu Hipnoz: ${s.hipnoNumber}'ler transta — açılımda çift değer!`);
    }
    if (j.key === 'terzi' && !j.color)
      this.setTerziColor(j, COLORS[Math.floor(this.rng() * 4)]);
    /* denetim JA-04 — eski Borsa piyasası kurulumu (P20 · Grup D) SİLİNDİ: P100'de
       kart Boğa oldu, raund içi kurulum ihtiyacı yok; blok yanlış not yazıp
       seed'li rng'den 2 çekiş harcıyordu. */
    if (j.key === 'truva' && !j.revealed) this._revealPandora(j, notes);
    /* P57 (kullanıcı raporu: "raund içinde hiçbir şirkete dönüşmedi") —
       raund ortasında ana slota geçen Corporates görevini ANINDA alır;
       Öteki Dünya ikinci elini anında kurar. Önceden ikisi de yalnız raund
       başında kuruluyordu ve kart o raund sessiz kalıyordu. */
    if (j.key === 'corporates' && !s.corpTask && !s.jokersDisabled) this._assignCorp(j, notes);
    if (j.key === 'otekiDunya' && !s.jokersDisabled && !(s.otekiHand || []).length)
      this._setupOteki(notes);
  },

  /* The Corporates — şirket seçimi (raund başı ve raund içi aynı yol) */
  _assignCorp(j, notes) {
    const s = this.state;
    const pool = CORPS.filter(c => c.key !== j.lastCorp);
    const c = pool[Math.floor(this.rng() * pool.length)];
    j.lastCorp = c.key;
    s.corpTask = { ...c, done: false, failed: false };
    notes.push(`🏢 ${c.name}: "${c.text}" → ödül: ${c.rewardText} / ceza: ${c.penaltyText}`);
    return c;
  },

  /* Öteki Dünya — ikinci elin kurulumu (raund başı ve raund içi aynı yol) */
  _setupOteki(notes) {
    const s = this.state;
    if (!Array.isArray(s.otekiHand)) s.otekiHand = [];
    notes.push(`🌙 Öteki Dünya: Ay Kuyusu açıldı — her tur ${AY.drop} taş düşer, attığın taş Ay Taşı olur; kuyu dolunca Dolunay`);
  },

  /* Satış kilidi (Grup B) — Lanetli Kaptan bir kez kurtardıysa artık
     satılamaz; yalnız süresi dolunca ya da run bitince gider. */
  canSellJoker(jokerId) {
    const s = this.state;
    const j = [...s.jokers, ...s.backup, ...s.deckJokers].find(x => x.id === jokerId);
    if (!j) return { ok: false };
    if (j.key === 'fisilti') return { ok: false, error: 'Fısıltı satılamaz.' };
    if (j.rarity === 'vip') return { ok: false, error: 'VIP jokeri satılamaz.' };
    /* denetim JB-03 — Füzyon içindeki Kaptan kurtarınca kilit alt kayıtta duruyordu; kart satılabiliyordu */
    if (this._noSellCard(j))
      return { ok: false, error: `${j.name} satılamaz — Game Over'dan kurtardıktan sonra kilitlendi.` };
    return { ok: true };
  },

  sellJoker(jokerId) {
    const s = this.state;
    const lock = this.canSellJoker(jokerId);
    if (!lock.ok && lock.error) return lock;
    let idx = s.jokers.findIndex(j => j.id === jokerId);
    let j;
    if (idx !== -1) j = s.jokers.splice(idx, 1)[0];
    else if ((idx = s.backup.findIndex(x => x.id === jokerId)) !== -1) {
      j = s.backup.splice(idx, 1)[0];
    } else if ((idx = s.deckJokers.findIndex(x => x.id === jokerId)) !== -1) {
      j = s.deckJokers.splice(idx, 1)[0]; // deste jokeri de satılabilir (GDD 6.8)
    } else {
      return { ok: false };
    }
    /* GRUP I (P20) — SİGORTA POLİÇESİ: satış değeri alış fiyatına eşitlenir. */
    const gain = s.sellFull ? insuredSell(j.key, j.rarity) : jokerSell(j.key, j.rarity);
    gainCoins(s, gain);
    return { ok: true, gain, name: j.name, full: !!s.sellFull };
  },

  /* ==========================================================================
     MADDE E7 (kullanıcı kararı 2026-09-09) — TAKAS (bir üst nadirliğe yükselt)
     Elindeki jokeri ver + farkı öde → bir üst nadirlikten RASTGELE bir kart
     al. Yeni kart TAM SÜREYLE gelir ve verilen kartın yerine geçer.

     NEDEN: joker her raund yaşlandığı için "süresi bitmek üzere olan kart"
     ölü sermayedir; satış yalnız %50 iade verdiğinden oyuncunun elinde
     kalan tek seçenek zarardı. Takas onu köprüye çevirir.

     FİYAT = hedef nadirliğin liste fiyatı − verilen kartın SATIŞ değeri.
       Common→Rare       10 − 2 =  8
       Rare→Legendary    14 − 5 =  9
       Legendary→Mythic  20 − 7 = 13
     Yani takas, "sat + yenisini al" yolundan hep biraz pahalıdır (o yol
     rastgele değil SEÇEREK alır); takasın sattığı şey nakit değil ERİŞİM.

     İki kapı bilinçli:
     · Epic (boss ödülü) takas edilemez — store ekonomisinin parçası değil.
     · JOKER_PRICE_OVERRIDE kartları (The World, Pinky) HEDEF havuzunda
       yoktur: liste fiyatı 20 üzerinden hesaplanan bir takasla 30 coinlik
       kart çıkarmak fiyat istisnasını delerdi.
     ========================================================================== */

  /* GRUP C (P22) — DEĞNEK SATIŞI.
     Değnek envanteri eskiden tek yönlüydü: alınır, kullanılır, başka çıkışı
     yoktu. Envanter 2-4 slotluk dar bir yer olduğu için "işime yaramayan
     değnek" bir slotu run boyunca ölü tutuyordu. Artık satılabilir.
     ⚠ Sigorta (`sellFull`) DEĞNEKLERE İŞLEMEZ — joker satışını
     alış fiyatına eşitleyen o yükseltme, Anarşist indirimiyle birleşince
     değnekte koşulsuz kâr eden bir al-sat döngüsü doğururdu. */
  consumSellPrice(key) {
    const def = CONSUMABLES[key];
    if (!def) return 0;
    return Math.max(1, Math.floor((def.price || 5) * CONSUM_SELL_RATE));
  },

  sellConsumable(index) {
    const s = this.state;
    const key = (s.consumables || [])[index];
    if (key == null) return { ok: false, error: 'Değnek bulunamadı.' };
    const def = CONSUMABLES[key];
    if (!def) { s.consumables.splice(index, 1); return { ok: false, error: 'Bilinmeyen değnek.' }; }
    const gain = this.consumSellPrice(key);
    s.consumables.splice(index, 1);
    gainCoins(s, gain);
    return { ok: true, gain, key, name: def.name };
  },

  /* GRUP E (kullanıcı kararı 2026-09-06) — TRAINER'DA REROLL SINIRSIZDIR.
     Trainer bir test tezgâhıdır: hak da coin de tüketilmez, store
     istendiği kadar çevrilir. Normal oyunda kural aynen durur
     (3 coin · raund başına 1 hak). Tek kapı burasıdır; UI de aynı
     bayrağı (`Game.rerollFree()`) okur, iki yerde ayrı kural yazılmaz. */
  rerollFree() { return !!this.trainerMode; },

  rerollStore() {
    const s = this.state;
    if (!s.store) return { ok: false, error: 'Store yok.' };
    if (this.rerollFree()) {
      s.store = this._generateStore(this._locksFrom(s.store));
      s.store.rerollUsed = false;      // hak tükenmez
      return { ok: true, free: true };
    }
    /* MADDE E2 — catch-up rafı açıldıysa o store'un İLK reroll'ü bedava. */
    if (s.store.freeReroll) {
      s.store.freeReroll = false;
      const keep = this._locksFrom(s.store);
      const cnt = s.store.rerollCount || 0;
      s.store = this._generateStore(keep);
      s.store.rerollCount = cnt;      // bedava reroll merdiveni ilerletmez
      return { ok: true, free: true };
    }
    /* P52 · Grup B — HAK SINIRI. Bedava catch-up rerollünden SONRA bakılır:
       o kol `rerollCount`u ilerletmez, yani hakkı yemez. */
    if (this.rerollLeft() <= 0) return { ok: false, error: 'Yenileme hakkı kullanıldı.' };
    const cost = this.rerollCost();
    if (s.coins < cost) return { ok: false, error: `Yetersiz coin (${cost} gerekli).` };
    spendCoins(s, cost);
    const keep = this._locksFrom(s.store);
    const cnt = (s.store.rerollCount || 0) + 1;
    s.store = this._generateStore(keep);
    s.store.rerollCount = cnt;
    s.store.rerollUsed = true;        // eski kayıt/UI uyumu için korunuyor
    return { ok: true, cost };
  },

  /* ==========================================================================
     MADDE E6 (kullanıcı kararı 2026-09-09) — ARTAN MALİYETLİ REROLL
     Eski kural: raund başına TEK reroll, sabit 3 coin. Playtest 17'de fiyat
     bilerek sabit bırakılmıştı ("sorun reroll değil gelirdi"); o teşhis
     doğruydu ama HAK SINIRI ayrı bir sorundu — kötü bir raf gelince
     oyuncunun yapabileceği hiçbir şey kalmıyordu.
     Yeni kural: hak sınırı yok, fiyat aynı store içinde tırmanır. Her yeni
     store 3 coinden başlar. Fakire zarar vermez (ilk reroll hâlâ 3), parası
     olana derinlemesine arama kaldıracı verir — onaylanan E1 (faiz) ile
     birlikte biriktirmenin ikinci kullanım yoludur.
     ========================================================================== */
  /* UI'ın kart fiyatını motorla AYNI yerden okuması için (MADDE E10 fiyat
     istisnası yüzünden fiyat artık yalnız rarity'den türetilemiyor). */
  jokerPriceOf(key, rarity) { return this.modePrice(jokerPrice(key, rarity)); },
  jokerSellOf(key, rarity) { return jokerSell(key, rarity); },

  /* ==========================================================================
     MADDE D4 — MOD FİYAT ÇARPANI (Hızlı Run'da %10 zam, kullanıcı kararı:
     "şimdilik %10, sonra test üzerinden değiştireceğim").
     YUKARI yuvarlanır: %10 zam 5 coinlik Common'ı 5.5 yapar ve aşağı
     yuvarlansa hiç zam olmazdı — en ucuz kalemde zammın kaybolması,
     zammın asıl hissedilmesi gereken erken oyunu ıskalardı.
     SATIŞ FİYATI ÇARPILMAZ: satış zaten alışın yarısıdır ve onu da
     büyütmek "pahalı al, pahalı sat" ile zammı kendiliğinden iptal ederdi.
     REROLL ÇARPILMAZ: o bir hizmet değil mal değildir ve merdiveni
     (3-5-8-12) ayrıca kalibre edilmiştir.
     ========================================================================== */
  modePrice(n) {
    /* LANETLİ RUN eşik 3 — Kan Pazarı: store fiyatları +%30 */
    const m = runModeOf(this.state).priceMult * (this.curseRule('kanPazari') ? 1 + CURSE.kanPazari : 1);
    return m === 1 ? n : Math.max(1, Math.ceil(n * m));
  },

  /* P52 · GRUP B — REROLL: STORE BAŞINA 2 HAK, DÜZ 3 COIN (kullanıcı kararı
     2026-09-17). P51'de merdiven tavansız tırmanıyordu (4, 6, 8, 10…): sınırı
     FİYAT koyuyordu, yani cüzdanı şişen oyuncu yine "istediğim çıkana kadar
     çevir" diyebiliyor, fakiri ise ikinci reroll bile zorluyordu. Kullanıcı
     kararı sınırı fiyattan HAKKA taşıdı: herkes store başına en çok 2 kez,
     her biri 3 coin. Böylece reroll küçük ve öngörülebilir bir karar olur,
     cüzdan büyüklüğü rafı satın alamaz.
     Catch-up bedava rerollü (MADDE E2) hakkı TÜKETMEZ — o ayrı bir teselli. */
  REROLL_COST: 3,
  REROLL_MAX: 2,
  rerollCost() {
    const s = this.state;
    if (this.rerollFree()) return 0;
    if (s?.store?.freeReroll) return 0;
    return this.REROLL_COST;
  },
  /* Kalan hak. Trainer'da sınırsız (Infinity) — UI de bu tek kaynağı okur. */
  rerollLeft() {
    const s = this.state;
    if (this.rerollFree()) return Infinity;
    return Math.max(0, this.REROLL_MAX - (s?.store?.rerollCount || 0));
  },

  /* GRUP G (kullanıcı isteği 2026-09-06) — JOKER SIRALAMA.
     Oyuncu raund içindeyken ana slottaki / backup'taki jokerleri
     sürükleyip yeniden dizebilir. Bu bir DÜZEN aracıdır: hiçbir kartın
     gücünü, süresini veya tetiklenmesini değiştirmez.
     Tek yan etkisi şudur ve bilinçlidir: aynı anahtardan İKİ joker varsa
     "ilk bulunan" artık oyuncunun kendi dizdiği sıradadır. */
  reorderJoker(where, fromIdx, toIdx) {
    const s = this.state;
    const list = where === 'backup' ? s.backup : s.jokers;
    if (!Array.isArray(list) || !list.length) return { ok: false };
    if (!Number.isInteger(fromIdx) || fromIdx < 0 || fromIdx >= list.length)
      return { ok: false, error: 'Geçersiz joker.' };
    const to = Math.max(0, Math.min(list.length - 1, toIdx));
    if (to === fromIdx) return { ok: false, same: true };
    const [j] = list.splice(fromIdx, 1);
    list.splice(to, 0, j);
    return { ok: true, key: j.key, from: fromIdx, to };
  },

  /* TANRININ ELİ (P31 · Grup E) — bekleyen seçimli çekişi tamamlar.
     `ids` destedeki taşların kimlikleridir; en fazla `godPick.n` taş.
     Deste jokerleri seçilemez (eline gelişleri tur başı etkinleşmesine
     bağlı). Oyuncu hakkından az seçerse kalan hak yanar. Kara Kedi (joker
     ve boss) ve boss'un çekiş etkileri seçilen taşlara da uygulanır. */
  godPickTake(ids) {
    const s = this.state;
    if (!s.godPick) return { ok: false, error: 'Bekleyen bir Tanrının Eli seçimi yok.' };
    const want = [...new Set(ids || [])];
    if (want.length > s.godPick.n)
      return { ok: false, error: `En fazla ${s.godPick.n} taş seçebilirsin.` };
    const room = Math.max(0, MAX_HAND - this.realHandCount());
    const picked = [];
    for (const id of want.slice(0, room)) {
      const i = s.deck.findIndex(t => t.id === id && !t.jokerTile);
      if (i < 0) return { ok: false, error: 'Seçilen taş destede yok.' };
      picked.push(s.deck.splice(i, 1)[0]);
    }
    const events = [];
    if (this.hasActive('karaKedi')) {
      const minPool = s.deck.filter(t => !t.jokerTile && !t.fakeOkey && !this.isOkeyTile(t) && !t.special);
      const minVal = minPool.length ? Math.min(...minPool.map(t => t.number)) : Infinity;
      for (const t of picked) {
        if (t.jokerTile || t.fakeOkey || this.isOkeyTile(t) || t.special) continue;
        if (t.number === minVal && minVal < 13) {
          events.push(`Kara Kedi: ${COLOR_TR[t.color]} ${t.number} → 13'e dönüştü`);
          t.number = 13; retune(t, 'karaKedi');
        }
      }
    }
    if (this.bossOn() && s.boss.key === 'karaKedi' && picked.length) this._karaKediBite(picked, events);
    if (this.bossOn() && picked.length) this._bossOnDraw(picked, events);
    s.hand.push(...picked);
    const n = s.godPick.n;
    s.godPick = null;
    events.push(`🤲 Tanrının Eli: ${picked.length}/${n} taş seçip çektin`);
    this._handAudit(events);
    return { ok: true, drawn: picked.map(t => t.id), events };
  },

  /* GRUP H — KUZEY YILDIZI: sıradaki seçim turunu kurar.
     Deste tükendiyse ya da el tavandaysa tur harcanmaz gibi görünmesin
     diye sebep AÇIKÇA yazılır (taş sessizce kaybolmaz). */
  _yildizDeal(events) {
    const s = this.state;
    s.yildizPick = null;
    if (!(s.yildizQueue > 0)) return null;
    if (this.realHandCount() >= MAX_HAND) {
      s.yildizQueue = 0;
      if (events) events.push(`⭐ Yıldız Taşı: ıstaka dolu (${MAX_HAND}) — bu tur taş alınamadı`);
      return null;
    }
    const pool = (s.deck || []).filter(t => !t.jokerTile);
    if (!pool.length) {
      s.yildizQueue = 0;
      if (events) events.push('⭐ Yıldız Taşı: destede taş kalmadı');
      return null;
    }
    const opts = [];
    for (let i = 0; i < YILDIZ_SHOW && pool.length; i++) {
      const t = pool.splice(Math.floor(this.rng() * pool.length), 1)[0];
      s.deck = s.deck.filter(x => x !== t);
      opts.push(t);
    }
    s.yildizQueue--;
    s.yildizPick = { options: opts };
    if (events) events.push(`⭐ Kuzey Yıldızı: ${opts.length} taş açıldı — birini seç`);
    return s.yildizPick;
  },

  /* Seçilen taşı ELE alır, kalanları desteye rastgele karıştırır. */
  yildizTake(tileId) {
    const s = this.state;
    if (!s.yildizPick) return { ok: false, error: 'Açık bir Kuzey Yıldızı seçimi yok.' };
    const opts = s.yildizPick.options;
    const pick = opts.find(t => t.id === tileId);
    if (!pick) return { ok: false, error: 'Bu taş seçeneklerde yok.' };
    const rest = opts.filter(t => t !== pick);
    const events = [];
    if (this.realHandCount() >= MAX_HAND) {
      for (const t of opts) s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0, t);
      s.yildizPick = null;
      s.yildizQueue = 0;
      return { ok: false, error: `Istaka dolu (${MAX_HAND}) — taş alınamadı.` };
    }
    pick.star = true;                 // ıstakada rozetle işaretlenir
    s.hand.push(pick);
    for (const t of rest) s.deck.splice(Math.floor(this.rng() * (s.deck.length + 1)), 0, t);
    s.yildizPick = null;
    events.push(`⭐ Kuzey Yıldızı: ${COLOR_TR[pick.color]} ${pick.number} eline geldi`);
    const next = this._yildizDeal(events);
    return { ok: true, took: pick.id, events, more: !!next };
  },

  /* Elden geçerli kombinasyon grupları çıkar (greedy, kalan serbest).
     priority: tür sırası — basılan sıralama butonunun türü önce gelir.
     Okeyler gruplamaya SOKULMAZ (her yere uyarlar); ayrıca döner. */
  _extractGroups(tiles, priority) {
    let rest = tiles.filter(t => !this.isOkeyTile(t));
    const okeys = tiles.filter(t => this.isOkeyTile(t));
    const groups = [];
    const takers = {
      sirali: () => {
        for (const color of COLORS) {
          const seen = new Set();
          const same = rest
            .filter(t => t.color === color && !seen.has(t.number) && seen.add(t.number))
            .sort((a, b) => a.number - b.number);
          let run = [];
          const flush = () => {
            if (run.length >= 3) {
              groups.push([...run]);
              for (const t of run) rest = rest.filter(x => x !== t);
            }
            run = [];
          };
          for (const t of same) {
            if (run.length && t.number !== run[run.length - 1].number + 1) flush();
            run.push(t);
          }
          flush();
        }
      },
      per: () => {
        const free = this._freePerColors();
        const byNum = groupBy(rest, t => t.number);
        // Gruplar SAYI SIRASIYLA çıkmalı (regresyon düzeltmesi 2026-07-08:
        // Map ekleme sırası = el sırasıydı, per grupları karışık diziliyordu)
        const nums = [...byNum.keys()].sort((a, b) => a - b);
        for (const num of nums) {
          const arr = byNum.get(num);
          while (true) {
            const pick = [];
            for (const t of arr) {
              if (!rest.includes(t) || pick.includes(t)) continue;
              if (free !== true && pick.some(p => p.color === t.color && t.color !== free)) continue;
              pick.push(t);
              if (pick.length === 4) break;
            }
            if (pick.length < 3) break;
            pick.sort((a, b) => colorIdx(a.color) - colorIdx(b.color));
            groups.push(pick);
            for (const t of pick) rest = rest.filter(x => x !== t);
          }
        }
      },
      cift: () => {
        const byKey = groupBy(rest, t => t.color + ':' + t.number);
        const entries = [...byKey.values()]
          .sort((a, b) => a[0].number - b[0].number || colorIdx(a[0].color) - colorIdx(b[0].color));
        for (const arr of entries) {
          const avail = [...arr];
          while (avail.length >= 2) {
            const pair = avail.splice(0, 2);
            groups.push(pair);
            for (const t of pair) rest = rest.filter(x => x !== t);
          }
        }
      },
    };
    for (const kind of priority) takers[kind]();
    return { groups, okeys, rest };
  },

  /* Sıralama v3 (2026-07-09, kullanıcı kararı): kombinasyon gruplaması
     TAMAMEN KALDIRILDI — butonlar artık fiziksel Okey ıstakası gibi HAM
     diziliş araçlarıdır:
       'rank' → sayıya göre (1,1,1,2,2,3…; aynı sayılar yan yana)
       'suit' → renge göre grupla, renk içinde sayıya göre
     Deste jokeri taşları (sayısı/rengi yok) en sona dizilir. Sıralama
     ıstakayı soldan itibaren KOMPAKT doldurur (t.slot 0..n-1). */
  applySort(kind) {
    const s = this.state;
    /* P55 · Grup A (kullanıcı kararı 2026-09-30) — TERS TAŞLAR GERÇEK
       DEĞERLERİYLE SIRALANIR. P54'te sona konuyordu (dizilim yüzü ele vermesin
       diye); kullanıcı bunu adaletsiz buldu: oyuncunun tahmin için hiçbir
       dayanağı kalmıyordu. Görünüm kapalı kalır, SIRA doğrudur — oyuncu
       taşın komşularından ne olabileceğini okuyabilir. */
    const specials = s.hand.filter(t => t.jokerTile);
    const normal = s.hand.filter(t => !t.jokerTile);
    if (kind === 'suit')
      normal.sort((a, b) => colorIdx(a.color) - colorIdx(b.color) || a.number - b.number);
    else // 'rank'
      normal.sort((a, b) => a.number - b.number || colorIdx(a.color) - colorIdx(b.color));
    s.hand = [...normal, ...specials];
    s.hand.forEach((t, i) => { t.slot = i; }); // serbest yerleşim sıfırlanır
  },

  /* Istaka içinde elle taşıma (drag & drop) — SERBEST YERLEŞİM (2026-07-09):
     taş, ıstakanın istenen HÜCRESİNE bırakılır ve orada kalır (t.slot).
     Hücre doluysa iki taş yer değiştirir. Boşluklar korunur — taşlar
     artık sola sabitlenmez. */
  moveTile(tileId, toSlot) {
    const s = this.state;
    const t = s.hand.find(x => x.id === tileId);
    if (!t || !Number.isInteger(toSlot) || toSlot < 0) return;
    const other = s.hand.find(x => x !== t && x.slot === toSlot);
    if (other) other.slot = t.slot; // takas
    t.slot = toSlot;
  },

  /* ---------- Kayıt / devam (pause → ana menü akışı) ----------
     Map içeren alanlar (staged/opened/prevOpen combos.values) özel
     işaretle serileştirilir. */
  serialize() {
    if (this.state) { this.state.rngState = _rngS; this.state.saveVer = SAVE_VERSION; }   // P114 rng yeri · P142 kayıt sürümü
    return JSON.stringify(this.state, (k, v) => (v instanceof Map ? { __map: [...v] } : v));
  },

  restore(json) {
    const st = JSON.parse(json, (k, v) => (v && v.__map ? new Map(v.__map) : v));
    /* P142 (kullanıcı 2026-11-28: "işlevsiz her şeyden arındır") — kayıt SÜRÜMLÜ. Sürümü tutmayan kayıt
       göç ettirilmez, reddedilir (arayüz yeni run başlatır). Eski göç kodu ve yalnız onun için tutulan
       alanlar bu sayede silindi. */
    if (st.saveVer !== SAVE_VERSION) throw new Error(`kayıt sürümü uyumsuz (${st.saveVer} ≠ ${SAVE_VERSION})`);
    if (st.rngState != null) _rngS = st.rngState >>> 0;   // P114 — seed akışı kaldığı yerden
    /* denetim SY-04 — Bungie Gum kuyruğundaki taş, masadaki (opened/prevOpen/staged/işleme) taşla
       AYNI nesnedir; JSON kaydı bu paylaşımı iki ayrı nesneye böler. Kuyruk, masadaki aynı kimlikli
       nesneye yeniden bağlanır (masada yoksa olduğu gibi kalır). */
    if (Array.isArray(st.bungiePending) && st.bungiePending.length) {
      const table = new Map();
      for (const list of [st.opened, st.prevOpen, st.staged, st.islemeler])
        for (const c of (list || [])) for (const t of ((c && c.tiles) || [])) if (t && t.id != null) table.set(t.id, t);
      st.bungiePending = st.bungiePending.map(t => (t && table.get(t.id)) || t);
    }
    this.state = st;
    /* id sayaçları kayıttaki en büyük id'nin üstüne taşınır — taşın bulunabileceği HER bölge taranır
       (eksik bölge, sonradan üretilen taşa mevcut bir taşın id'sini verir). */
    let maxT = 0, maxJ = 0;
    const scanT = (t) => { if (t && typeof t.id === 'number' && t.id > maxT) maxT = t.id; };
    const zones = {
      deck: st.deck, hand: st.hand, discard: st.discardPile,
      gossip: st.gossipTable, pending: st.bungiePending,
      yildiz: st.yildizPick && st.yildizPick.options,
      oteki: st.otekiHand,                     // P54 · Grup B
    };
    for (const arr of Object.values(zones)) (arr || []).forEach(scanT);
    for (const c of [...(st.opened || []), ...(st.prevOpen || []), ...(st.staged || [])])
      (c.tiles || []).forEach(scanT);
    for (const e of (st.islemeler || [])) (e.tiles || []).forEach(scanT);
    for (const j of [...(st.jokers || []), ...(st.backup || []), ...(st.deckJokers || []),
      ...(st.fuzyonPending ? [st.fuzyonPending] : [])])   // Grup F/23
      if (typeof j.id === 'number' && j.id > maxJ) maxJ = j.id;
    if (maxT > _tileId) _tileId = maxT;
    if (maxJ > _jokerId) _jokerId = maxJ;
    return true;
  },
};

/* ==========================================================================
   VIP GRUP — BOSS RAUNDLARI (docs/VIP_GRUP_INCELEME.md: E1c, D1, C1, A1)
   Dört VIP oyunun en zor boss'udur. Raund kuralları burada toplanır; oyunun
   kendi akışına yalnız birkaç kancayla bağlanır (_startRound kurulumu,
   _bossTurnStart, stageCombo kapıları, _recSkipIds susturma, _calcOpening
   puan değiştiricisi, _finishWin dönüşü). VIP raundu Ferman / Rüşvet /
   Kural Dışı / Ziyafet ile susturulamaz.
   ========================================================================== */
const VIP_CFG = {
  /* Baron — Hiperenflasyon */
  baron: { hedef: { base: 1.25, diger: 1.15 }, enflasyon: { base: 1.20, diger: 1.10 }, likidite: 5 },
  /* Game Master — Şartname */
  gameMaster: { hedef: { base: 1.30, diger: 1.05 }, kalici: 0.5 },
  /* Lion Chef — Cehennem Mutfağı: hedef ×(a + b × (stage − 1)) */
  lionChef: { hedef: { diger: [1.05, 0.06], lanetli: [1.00, 0.02] }, pisOran: 0.15, pisKes: 0.5, joker: { diger: 0.75, lanetli: 0.5 } },
  /* Master Artist — Yarım Kalan Başyapıt */
  /* susan joker: gerçek motorda ölçülünce yarısı Kozmik'i %5'e düşürdü → üçte bir (%9, stage'lere dengeli) */
  masterArtist: { hedef: { diger: [1.05, 0.05], lanetli: [1.00, 0] }, ilk: 6, tur: 3, mute: { diger: 1 / 3, lanetli: 1 / 3 } },
};
const VIP_KRIZ = {
  durgunluk: { tr: 'Durgunluk', en: 'Recession', desc: 'bu tur açılımların puanı ×0.5' },
  likidite: { tr: 'Likidite Krizi', en: 'Liquidity Crisis', desc: '5 taşın bu tur kilitli: açılamaz, atılamaz' },
  cokus: { tr: 'Piyasa Çöküşü', en: 'Market Crash', desc: 'biriken raund skorunun yarısı silindi' },
  vergi: { tr: 'Vergi Baskını', en: 'Tax Raid', desc: 'bu tur jokerlerin açılıma kattığı puanın yarısı kesilir' },
};
const VIP_KISIT = {
  renk: { tr: 'Malzeme Kısıtı', en: 'Material Restriction' },
  minimal: { tr: 'Minimalizm', en: 'Minimalism', desc: 'bu tur en çok 1 grup açabilirsin' },
  tur2: { tr: 'İşlev Kısıtı', en: 'Limited Functionality' },
  ariza: { tr: 'Sistem Arızası', en: 'System Failure' },
};
const VIP_TYPE_TR = { per: 'Per', sirali: 'Sıralı', cift: 'Çift' };
const VIP_RANK = { common: 1, rare: 2, epic: 2.5, legendary: 3, mythic: 4, final: 4, vip: 5 };

Object.assign(Game, {
  /* bu raund oynanan VIP boss'unun anahtarı (koşul açıksa) */
  _vipKey() {
    const s = this.state;
    return s && s.boss && s.boss.vip && this.bossOn() ? s.boss.key : null;
  },
  _vipMode() {
    const s = this.state;
    return this.lanetliOn() ? 'lanetli' : (runModeOf(s).key === 'base' ? 'base' : 'diger');
  },
  _vipShuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  },
  /* normal taş: kural ve dönüşüm etkilerine açık olan sıradan taş */
  _vipPlain(t) {
    return !!t && !t.jokerTile && !t.fakeOkey && !t.special && !this.isOkeyTile(t) && t.number > 0
      && !t.vipBlank && !t.curseTile && !t.ghost;
  },

  _vipRoundClear() {
    const s = this.state;
    if (!s.vipRound) return;   // alan yalnız VIP raundunda yazılır (altın kayıtlar değişmesin)
    for (const t of [...(s.hand || []), ...(s.deck || [])]) this._vipTileReset(t);
    delete s.vipRound;
  },
  _vipTileReset(t) {
    if (!t) return;
    if (t.vipBlank) { t.number = t.vipBlank.number; t.color = t.vipBlank.color; delete t.vipBlank; }
    if (t.vipLock) { delete t.vipLock; delete t.bossSewn; }
    delete t.vipCook; delete t.vipBurnt;
  },

  _vipRoundSetup() {
    const s = this.state;
    const key = s.boss.key, cfg = VIP_CFG[key], mode = this._vipMode();
    const v = s.vipRound = { key, serial: s.roundSerial, mute: [], list: [], cur: null };
    let k = 1;
    if (key === 'baron' || key === 'gameMaster') k = mode === 'base' ? cfg.hedef.base : cfg.hedef.diger;
    else { const [a, b] = cfg.hedef[mode === 'lanetli' ? 'lanetli' : 'diger']; k = a + b * (s.stage - 1); }
    if (k !== 1) s.target = niceUp(s.target, s.target * k);
    const n = s.roundStartNotes;
    if (key === 'baron') {
      v.list = this._vipShuffle(Object.keys(VIP_KRIZ));
      v.escrow = s.coins; s.coins = 0;
      n.push(`BARON — Hiperenflasyon: hedef ×${k.toFixed(2)} ve 2. turdan itibaren her tur ×${(mode === 'base' ? cfg.enflasyon.base : cfg.enflasyon.diger).toFixed(2)} büyür. Kasan (${v.escrow} coin) raund boyunca donduruldu: coin harcanamaz ve kazanılamaz.`);
    } else if (key === 'gameMaster') {
      v.list = this._vipShuffle(Object.keys(VIP_KISIT));
      v.perm0 = s.permMult || 0;
      s.permMult = round2(v.perm0 * (1 - cfg.kalici));
      n.push(`GAME MASTER — Şartname: hedef ×${k.toFixed(2)}, kalıcı çarpanının yarısı raund boyunca kapalı. Her tur yeni bir kısıt gelir.`);
    } else if (key === 'lionChef') {
      n.push(`LION CHEF — Cehennem Mutfağı: hedef ×${k.toFixed(2)}. Her tur taşlarının bir kısmı pişmeye başlar; bir tur sonra yanar, bir tur daha elde kalırsa silinir.`);
    } else if (key === 'masterArtist') {
      n.push(`MASTER ARTIST — Yarım Kalan Başyapıt: hedef ×${k.toFixed(2)}. Taşların boş tuvale döner ve her tur jokerlerinin bir kısmı susar. Her tur bir boş tuvali geri getirebilirsin (taşa tıkla).`);
    }
  },

  _vipTurnStart(events) {
    const s = this.state, v = s.vipRound;
    if (!v || v.serial !== s.roundSerial) return;
    const key = v.key, cfg = VIP_CFG[key], mode = this._vipMode();
    const plain = () => s.hand.filter((t) => this._vipPlain(t));
    const pick = (arr) => arr.splice(Math.floor(this.rng() * arr.length), 1)[0];
    v.mute = [];
    v.cur = null; v.color = null; v.bans = [];
    for (const t of s.hand) if (t.vipLock) { delete t.vipLock; delete t.bossSewn; }

    if (key === 'baron') {
      if (s.turn > 1) {
        const inf = mode === 'base' ? cfg.enflasyon.base : cfg.enflasyon.diger;
        s.target = niceUp(s.target, s.target * inf);
        events.push(`Hiperenflasyon: hedef ×${inf.toFixed(2)} → ${s.target}`);
      }
      const i = (s.turn - 1) % v.list.length;
      if (i === 0 && s.turn > 1) v.list = this._vipShuffle(v.list);   // 4'ten fazla tur: krizler yeniden karılır
      if (s.turn === 1 && v.list[0] === 'cokus') { const j = 1 + Math.floor(this.rng() * (v.list.length - 1)); [v.list[0], v.list[j]] = [v.list[j], v.list[0]]; }
      const kr = v.cur = v.list[i];
      if (kr === 'cokus') s.score = Math.floor(s.score * 0.5);
      if (kr === 'likidite') {
        const c = plain();
        for (let k = 0; k < cfg.likidite && c.length; k++) { const t = pick(c); t.bossSewn = true; t.vipLock = true; }
      }
      events.push(`KRİZ — ${VIP_KRIZ[kr].tr}: ${VIP_KRIZ[kr].desc}`);
    }

    if (key === 'gameMaster') {
      const i = (s.turn - 1) % v.list.length;
      if (i === 0 && s.turn > 1) v.list = this._vipShuffle(v.list);
      const k = v.cur = v.list[i];
      if (k === 'renk') {
        v.color = COLORS[Math.floor(this.rng() * 4)];
        events.push(`KISIT — Malzeme Kısıtı: bu tur ${COLOR_TR[v.color]} taşlar açılamaz (atılabilir; okey muaf)`);
      } else if (k === 'tur2') {
        const t = ['per', 'sirali', 'cift'];
        t.splice(Math.floor(this.rng() * 3), 1);
        v.bans = t;
        events.push(`KISIT — İşlev Kısıtı: bu tur ${t.map((x) => VIP_TYPE_TR[x]).join(' ve ')} açılamaz`);
      } else if (k === 'minimal') {
        events.push('KISIT — Minimalizm: bu tur en çok 1 grup açabilirsin');
      } else if (k === 'ariza') {
        let best = null;
        for (const j of s.jokers) if (!best || (VIP_RANK[j.rarity] || 1) > (VIP_RANK[best.rarity] || 1)) best = j;
        if (best) v.mute = [best.id];
        events.push(`KISIT — Sistem Arızası: ${best ? best.name + ' bu tur susuyor ve ' : ''}bu tur açılımların puanı ×0.5`);
      }
    }

    if (key === 'lionChef') {
      const gone = s.hand.filter((t) => t.vipBurnt != null && t.vipBurnt < s.turn);
      if (gone.length) {
        for (const t of gone) this._takeTile(t, 'Cehennem Mutfağı');   // denetim: sahipli çıkış
        events.push(`Yanık taş çöpe gitti: ${gone.map((t) => COLOR_TR[t.color] + ' ' + t.number).join(', ')}`);
      }
      const burnt = [];
      for (const t of s.hand) if (t.vipCook != null && t.vipBurnt == null && t.vipCook < s.turn) { t.vipBurnt = s.turn; burnt.push(t); }
      if (burnt.length) events.push(`Yandı (açılamaz, bir tur daha elde kalırsa silinir): ${burnt.map((t) => COLOR_TR[t.color] + ' ' + t.number).join(', ')}`);
      const raw = plain().filter((t) => t.vipCook == null);
      const n = Math.round(raw.length * cfg.pisOran);
      const cooked = [];
      for (let k = 0; k < n && raw.length; k++) { const t = pick(raw); t.vipCook = s.turn; cooked.push(t); }
      if (cooked.length) events.push(`Pişiyor (yarı puan, bu taşla açılımda jokerler zayıf): ${cooked.map((t) => COLOR_TR[t.color] + ' ' + t.number).join(', ')}`);
    }

    if (key === 'masterArtist') {
      const n = s.turn === 1 ? cfg.ilk : cfg.tur;
      const c = plain();
      const blanks = [];
      for (let k = 0; k < n && c.length; k++) {
        const t = pick(c);
        t.vipBlank = { number: t.number, color: t.color };
        t.number = 0;
        blanks.push(t);
      }
      if (blanks.length) events.push(`${blanks.length} taşın boş tuvale döndü — sayısı ve rengi silindi, açılamaz`);
      const js = s.jokers.slice();
      const m = Math.min(js.length, Math.ceil(js.length * cfg.mute[mode === 'lanetli' ? 'lanetli' : 'diger']));
      for (let k = 0; k < m; k++) v.mute.push(pick(js).id);
      if (v.mute.length) events.push(`Çizimi silinen jokerler bu tur susuyor: ${s.jokers.filter((j) => v.mute.includes(j.id)).map((j) => j.name).join(', ')}`);
    }
  },

  /* stageCombo kapısı — taşlar denetlenmeden önce */
  _vipStageGate(tiles) {
    const key = this._vipKey();
    if (!key) return null;
    const s = this.state, v = s.vipRound;
    if (!v) return null;
    if (tiles.some((t) => t.vipBlank)) return { ok: false, error: 'Boş tuval açılamaz — önce geri getir (taşa tıkla, tur başına 1).' };
    if (tiles.some((t) => t.vipBurnt != null)) return { ok: false, error: 'Yanık taş açılamaz — at ya da bir tur sonra silinir.' };
    if (key === 'gameMaster') {
      if (v.cur === 'renk' && tiles.some((t) => t.color === v.color && !this.isOkeyTile(t) && !t.jokerTile))
        return { ok: false, error: `Malzeme Kısıtı: bu tur ${COLOR_TR[v.color]} taş açılamaz.` };
      if (v.cur === 'minimal' && (s.staged.length >= 1 || s.openedThisTurn))
        return { ok: false, error: 'Minimalizm: bu tur en çok 1 grup açabilirsin.' };
    }
    return null;
  },
  _vipTypeGate(type) {
    if (this._vipKey() !== 'gameMaster') return null;
    const v = this.state.vipRound;
    if (v && v.cur === 'tur2' && (v.bans || []).includes(type))
      return { ok: false, error: `İşlev Kısıtı: bu tur ${VIP_TYPE_TR[type]} açılamaz.` };
    return null;
  },

  /* Master Artist: tur başına 1 boş tuval geri getirilir */
  vipRestoreBlank(tileId) {
    const s = this.state, v = s.vipRound;
    if (this._vipKey() !== 'masterArtist' || !v) return { ok: false, error: 'Geri getirilecek boş tuval yok.' };
    if (s.status !== 'playing') return { ok: false, error: 'Raund oynanmıyor.' };
    if (v.restored === s.turn) return { ok: false, error: 'Bu tur zaten bir tuvali geri getirdin.' };
    const t = s.hand.find((x) => x.id === tileId && x.vipBlank);
    if (!t) return { ok: false, error: 'Bu taş boş tuval değil.' };
    t.number = t.vipBlank.number; t.color = t.vipBlank.color; delete t.vipBlank;
    v.restored = s.turn;
    return { ok: true, tile: t };
  },
  vipCanRestore() {
    const s = this.state, v = s && s.vipRound;
    return !!(v && this._vipKey() === 'masterArtist' && s.status === 'playing' && v.restored !== s.turn && s.hand.some((t) => t.vipBlank));
  },

  /* üst şerit: bu turun krizi / kısıtı */
  vipStatus() {
    const s = this.state, v = s && s.vipRound;
    const key = this._vipKey();
    if (!v || !key) return null;
    if (key === 'baron' && v.cur) return { name: VIP_KRIZ[v.cur].tr, text: VIP_KRIZ[v.cur].desc, frozen: v.escrow };
    if (key === 'gameMaster' && v.cur) {
      const text = v.cur === 'renk' ? `bu tur ${COLOR_TR[v.color]} taşlar açılamaz`
        : v.cur === 'tur2' ? `bu tur ${(v.bans || []).map((x) => VIP_TYPE_TR[x]).join(' ve ')} açılamaz`
        : v.cur === 'minimal' ? VIP_KISIT.minimal.desc
        : 'en nadir jokerin susuyor, açılımların puanı ×0.5';
      return { name: VIP_KISIT[v.cur].tr, text };
    }
    if (key === 'lionChef') return { name: 'Cehennem Mutfağı', text: `pişen ${s.hand.filter((t) => t.vipCook != null && t.vipBurnt == null).length} · yanık ${s.hand.filter((t) => t.vipBurnt != null).length}` };
    if (key === 'masterArtist') return { name: 'Yarım Kalan Başyapıt', text: `boş tuval ${s.hand.filter((t) => t.vipBlank).length} · susan joker ${(v.mute || []).length}` };
    return null;
  },

  /* puan değiştiricisi gerekiyor mu (gerekmiyorsa ikinci hesap hiç yapılmaz) */
  _vipScore(full, wo) {
    const s = this.state;
    let out = full;
    if (!out) return out;
    const key = this._vipKey(), v = s.vipRound;
    const katki = Math.max(0, (full.final || 0) - ((wo && wo.final) || 0));
    const set = (fin, line) => {
      const res = Object.assign({}, out, { final: Math.max(0, Math.round(fin)) });
      if (line) res.triggered = [...(out.triggered || []), { id: 'vip', name: line.name, text: line.text }];
      out = res;
    };
    if (key && v) {
      if (key === 'baron' && v.cur === 'vergi' && katki > 0) set(out.final - katki * 0.5, { name: 'Vergi Baskını', text: `jokerlerin katkısının yarısı kesildi: −${Math.round(katki * 0.5)} puan` });
      if (key === 'baron' && v.cur === 'durgunluk') set(out.final * 0.5, { name: 'Durgunluk', text: 'açılım puanı ×0.5' });
      if (key === 'gameMaster' && v.cur === 'ariza') set(out.final * 0.5, { name: 'Sistem Arızası', text: 'açılım puanı ×0.5' });
      if (key === 'lionChef') {
        const tiles = (s.staged || []).flatMap((g) => g.tiles || []);
        const tot = tiles.reduce((a, t) => a + (t.number || 0), 0);
        const pis = tiles.filter((t) => t.vipCook != null).reduce((a, t) => a + (t.number || 0), 0);
        if (tot && pis) {
          const cut = VIP_CFG.lionChef.joker[this._vipMode() === 'lanetli' ? 'lanetli' : 'diger'];
          if (katki > 0) set(out.final - katki * cut, { name: 'Cehennem Mutfağı', text: `pişen taşlı açılım: jokerlerin katkısı −%${Math.round(cut * 100)}` });
          set(out.final * (1 - VIP_CFG.lionChef.pisKes * pis / tot), { name: 'Cehennem Mutfağı', text: 'pişen taşlar yarı puan' });
        }
      }
    }
    return this._vipRewardScore(out, full, wo);
  },

  /* raund kazanıldı: donuk kasa ve kalıcı çarpan geri gelir, taş izleri silinir */
  _vipRoundEnd() {
    const s = this.state, v = s.vipRound;
    if (!v) return;
    if (v.escrow != null) { s.coins += v.escrow; v.escrow = null; }
    if (v.perm0 != null) {
      /* raund içinde kalıcı çarpana eklenen (ör. Tüccar teklifi) korunur */
      s.permMult = round2(s.permMult + v.perm0 * VIP_CFG.gameMaster.kalici);
      v.perm0 = null;
    }
    for (const t of s.hand || []) this._vipTileReset(t);
    v.mute = [];
  },
});

/* ==========================================================================
   VIP GRUP — ÖDÜL JOKERLERİ (docs/VIP_GRUP_INCELEME.md: E2d, D2, C2, A2, EŞİTLEME)
   VIP boss'u yenilince boss'un adını taşıyan joker gelir: süresiz, satılamaz,
   kendi yerini getirir (slot işgal etmez). Otomatik güçler + karta tıklanan
   elle güçler. The VIPs kartının formları aynı güçleri güçlendirilmiş
   olarak açar (_vipPow 'form').
   ========================================================================== */
RARITY.vip = { tr: 'VIP', price: 0, sell: 0, discount: 0, discPrice: 0, uses: 99 };
Object.assign(JOKER_DEFS, {
  baron: { key: 'baron', name: 'Baron', rarity: 'vip', uses: 99, runLong: true, vip: true,
    desc: 'Alınca +25 coin. Faiz: raund sonunda kasanın %50\'si (tavansız). Her açılıma coin başına +0.25x; son puan ×(1 + coin/25). Store\'da her şey %75 indirimli. Karta tıkla: Yatırım (raundda 1) ve Rüşvet.' },
  gameMaster: { key: 'gameMaster', name: 'Game Master', rarity: 'vip', uses: 99, runLong: true, vip: true,
    desc: 'Bütün açılımların son puanı ×8. Her raund başında 3 Proje\'den birini seçersin (normal boss raundunda Kural Dışı hep seçenek). Karta tıkla: Eskiz (turda 2 taşı değiştir) ve Yeni Proje.' },
  lionChef: { key: 'lionChef', name: 'Lion Chef', rarity: 'vip', uses: 99, runLong: true, vip: true,
    desc: 'Açılımda kullanılan her normal taş %50 ihtimalle kalıcı özel taşa dönüşür. Açılımdaki her özel taş son puanı ×4 yapar (çarpımsal). Karta tıkla: Gizli Tarifler (turda 1).' },
  masterArtist: { key: 'masterArtist', name: 'Master Artist', rarity: 'vip', uses: 99, runLong: true, vip: true,
    desc: 'Alınca 8 tuval, her tur +3. 4 ek çizim slotu. Sergi: açılımın son puanı × sahip olduğun joker sayısı. Karta tıkla: Atölye (tuvalle taş, özel taş, joker, değnek çiz).' },
});
const VIP_INVEST = [
  { c: 10, k: 1.5 }, { c: 25, k: 2 }, { c: 50, k: 3 }, { c: 100, k: 5 }, { c: 250, k: 10 }, { c: 500, k: 20 },
];
const VIP_PROJ = {
  universal: { tr: 'Evrensel Tasarım', desc: 'Taş renkleri grup kurarken önemsiz.' },
  modular: { tr: 'Modüler Yapı', desc: 'Per ve Sıralı 2 taşla açılabilir.' },
  open: { tr: 'Açık Mimari', desc: 'Per, Sıralı ve Çift aynı turda açılabilir; temel grup çarpanları ×3.' },
  rapid: { tr: 'Hızlı Prototip', desc: 'Eskiz hakkı turda 6 taş.' },
  circular: { tr: 'Döngüsel Tasarım', desc: 'Açılan normal taşlar sonraki tur ele geri döner.' },
  limitless: { tr: 'Sınırsız Tasarım', desc: 'En az 2 taştan oluşan her grup geçerli.' },
  mass: { tr: 'Seri Üretim', desc: 'Her açılım 3 kez puanlanır (puan ×3).' },
  kuralDisi: { tr: 'Kural Dışı', desc: 'Bu raund boss\'un koşulu geçersiz (hedef artışı dahil).' },
};
const VIP_RECIPE = {
  altin: { tr: 'Altın Çorba', need: 'herhangi 3 normal taş', desc: '+30 coin' },
  iksir: { tr: 'Hayat İksiri', need: '1 geçerli Per', desc: 'süreli jokerlerin ömrü +2 raund' },
  biftek: { tr: 'Ejder Bifteği', need: '1 geçerli Sıralı', desc: 'bu raunddaki sonraki açılım ×5' },
  tatli: { tr: 'İlahi Tatlı', need: '3 geçerli Çift', desc: 'ele 3 geçici okey' },
  filozof: { tr: 'Filozof Yemeği', need: '3 farklı özel taş (kalıcı tüketilir)', desc: '1 kalıcı Gurme Taş (üç taşın etkisi sayılır)' },
  ziyafet: { tr: 'Ziyafet', need: '1 geçerli Per + 1 geçerli Sıralı', desc: 'bu raund boss\'un koşulu susar' },
};
const VIP_ART_COST = {
  tile: 1, okey: 3,
  special: { common: 2, rare: 3, legendary: 4, epic: 5 },
  joker: { common: 3, rare: 4, legendary: 5, epic: 7, mythic: 8, final: 10 },
  wand: { common: 2, rare: 3, legendary: 5, mythic: 8 },
};
const VIP_CONV_W = [['common', 0.25], ['rare', 0.35], ['legendary', 0.25], ['epic', 0.15]];
const VIP_KEYS = ['baron', 'gameMaster', 'lionChef', 'masterArtist'];

Object.assign(Game, {
  /* 'full' = VIP jokeri elde · 'form' = The VIPs'in bu raundki formu · null */
  _vipPow(key) {
    const s = this.state;
    if (!s || !Array.isArray(s.jokers)) return null;
    if (s.jokers.some((j) => j.key === key) && this.hasActive(key)) return 'full';
    if (s.vips && s.vips.form === key && s.jokers.some((j) => j.key === 'theVips') && this.hasActive('theVips')) return 'form';
    return null;
  },
  _vipAny() {
    const s = this.state;
    return !!(s && Array.isArray(s.jokers) && s.jokers.some((j) => j.rarity === 'vip' || j.key === 'theVips'));
  },
  _vipExtraSlots() {
    const s = this.state;
    if (!s || !Array.isArray(s.jokers)) return 0;
    let n = s.jokers.filter((j) => j.rarity === 'vip').length;
    if (n && this._vipPow('masterArtist')) n += Math.min(4, s.jokers.filter((j) => j.painted).length);
    return n;
  },
  /* normal stage boss'u mu (final değil, VIP değil) — susturucuların kapısı */
  _vipVoidable() {
    const s = this.state;
    return !!(this.isBossRound() && s.boss && !s.boss.final && !s.boss.vip);
  },
  /* raund başladıktan sonra boss koşulunu kapatır (Rüşvet, Kural Dışı, Ziyafet) */
  _vipVoidBossNow(by) {
    const s = this.state;
    if (!this._vipVoidable()) return false;
    if (s.bossVoided) return true;
    const key = s.boss.key;
    s.bossVoided = true;
    if (key === 'godzilla') { s.maxTurns += 1; s.target = niceTarget(s.target / 0.9); }
    if (key === 'misunderstood') s.target = niceTarget(s.target / 1.25);
    s.bossFreedomMarks = [];
    for (const t of s.hand) { delete t.ffMarkedTile; delete t.bossSewn; delete t.hiddenAlien; }
    s.bossMutedJoker = null; s.bossFail = null; s.bossOracle = null; s.bossBan = null;
    if (s.corpTask) s.corpTask = null;
    (s.roundStartNotes = s.roundStartNotes || []).push(`${by}: boss'un koşulu bu raund işlemiyor (hedef ve ödül aynı).`);
    return true;
  },

  _vipGrant(key) {
    const s = this.state;
    const def = JOKER_DEFS[key];
    const j = this._initJoker({ id: ++_jokerId, key, name: def.name, desc: def.desc, rarity: 'vip', usesLeft: 99, runLong: true, fresh: true });
    s.jokers.push(j);
    if (s.coinReport) s.coinReport.epicReward = { name: def.name, placed: 'slot', vip: true };
    s.vipBeaten = key;   // arayüz: koleksiyona yazılır (The VIPs kilidi)
    if (key === 'baron') gainCoins(s, 25);
    if (key === 'masterArtist') s.canvas = (s.canvas || 0) + 8;
  },

  _vipInterest() {
    const s = this.state;
    const p = this._vipAny() ? this._vipPow('baron') : null;
    if (!p) return interestFor(s.coins);
    return Math.floor(Math.max(0, s.coins) * (p === 'form' ? 1 : 0.5));
  },
  _vipPrice(n) {
    if (!(n > 0) || !this._vipAny() || !this._vipPow('baron')) return n;
    return Math.max(1, Math.round(n * 0.25));
  },
  _vipDiscountStore(st) {
    if (!st || !this._vipAny() || !this._vipPow('baron')) return st;
    const cut = (it) => { if (it && it.price > 0 && !it.vipCut) { it.price = this._vipPrice(it.price); it.vipCut = true; } };
    for (const it of [...(st.items || []), ...(st.packs || [])]) cut(it);
    for (const k of ['consumable', 'specialTile']) { const v = st[k]; for (const it of (Array.isArray(v) ? v : [v])) cut(it); }
    return st;
  },

  /* raund başı (el dağıtıldıktan sonra, 1. turdan önce) */
  _vipRoundRewards() {
    const s = this.state;
    if (s.steakArmed) delete s.steakArmed;
    if (s.vipUsed) delete s.vipUsed;
    if (s.gm) delete s.gm;
    this._vipsRound();   // The VIPs: bu raundun formu
    if (!this._vipAny()) return;
    s.vipUsed = { serial: s.roundSerial, invest: 0, bribe: false };
    const gmP = this._vipPow('gameMaster');
    if (gmP) {
      const form = gmP === 'form';
      s.gm = { serial: s.roundSerial, offers: this._gmOffers(form), pick: [], need: form ? 2 : 1, newUsed: false, opened: false, circ: null };
    }
    /* Gurme Taş her raund başlangıç elinde garanti */
    for (const rec of (s.specialTiles || []).filter((r) => r.hybrid)) {
      if (s.hand.some((t) => t.sid === rec.sid) || s.hand.length >= MAX_HAND) continue;
      const i = s.deck.findIndex((t) => t.sid === rec.sid);
      if (i >= 0) s.hand.push(s.deck.splice(i, 1)[0]);
    }
  },
  _gmOffers(form) {
    const pool = Object.keys(VIP_PROJ).filter((k) => k !== 'kuralDisi');
    const out = [];
    const n = form ? 6 : 3;
    for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    if (this._vipVoidable()) out.push('kuralDisi');   // normal boss raundunda hep seçenek (eşitleme)
    return out;
  },
  _gmProj(k) {
    const s = this.state;
    return !!(s && s.gm && s.gm.serial === s.roundSerial && s.gm.pick.includes(k));
  },
  gmNeedsPick() {
    const s = this.state;
    return !!(s && s.gm && s.gm.serial === s.roundSerial && s.status === 'playing' && s.gm.pick.length < s.gm.need);
  },
  gmPick(key) {
    const s = this.state, g = s.gm;
    if (!g || g.serial !== s.roundSerial) return { ok: false, error: 'Bu raund Proje seçimi yok.' };
    if (!g.offers.includes(key) || g.pick.includes(key)) return { ok: false, error: 'Bu Proje seçilemez.' };
    if (g.pick.length >= g.need) return { ok: false, error: 'Proje zaten seçildi.' };
    g.pick.push(key);
    if (key === 'kuralDisi') this._vipVoidBossNow('Kural Dışı');
    return { ok: true, pick: g.pick.slice() };
  },
  gmNewProject() {
    const s = this.state, g = s.gm;
    if (!g || g.serial !== s.roundSerial) return { ok: false, error: 'Game Master yok.' };
    if (g.newUsed) return { ok: false, error: 'Yeni Proje bu raund kullanıldı.' };
    if (g.opened) return { ok: false, error: 'Yeni Proje yalnız ilk açılımdan önce.' };
    if (g.pick.includes('kuralDisi')) return { ok: false, error: 'Kural Dışı seçildi; boss koşulu çoktan kapandı.' };
    g.offers = this._gmOffers(g.need === 2); g.pick = []; g.newUsed = true;
    return { ok: true };
  },
  /* Evrensel / Modüler / Sınırsız Tasarım: normal kuralların tutmadığı grubu kabul eder */
  _gmAltCombo(tiles) {
    const s = this.state;
    if (!s.gm || s.gm.serial !== s.roundSerial || !tiles.length) return null;
    const ok = (t) => !t.vipBlank && t.vipBurnt == null && !t.jokerTile && !t.curseTile;
    if (!tiles.every(ok)) return null;
    const val = (type) => ({ type, values: new Map(tiles.map((t) => [t.id, t.number])), usedOkey: false, vipAlt: true });
    const nums = tiles.map((t) => t.number);
    const sameNum = nums.every((n) => n === nums[0]);
    const sorted = [...nums].sort((a, b) => a - b);
    const consec = sorted.every((n, i) => i === 0 || n === sorted[i - 1] + 1);
    const sameColor = tiles.every((t) => t.color === tiles[0].color);
    if (this._gmProj('universal') && tiles.length >= 3) {
      if (sameNum && tiles.length <= 4) return val('per');
      if (consec) return val('sirali');
    }
    if (this._gmProj('modular') && tiles.length === 2) {
      if (sameNum && !sameColor) return val('per');
      if (sameColor && consec) return val('sirali');
    }
    if (this._gmProj('limitless') && tiles.length >= 2) return val(sameColor ? 'sirali' : 'per');
    return null;
  },
  _carpanBoostSet() { _carpanBoost = this._vipAny() && this._gmProj('open') ? 3 : 1; },

  /* tur başı ödül güçleri: tuval geliri, Döngüsel Tasarım */
  _vipTurnRewards(events) {
    const s = this.state;
    if (!this._vipAny()) return;
    const ar = this._vipPow('masterArtist');
    if (ar) s.canvas = (s.canvas || 0) + (ar === 'form' ? 5 : 3);
    const g = s.gm;
    if (g && g.serial === s.roundSerial && g.circ && g.circ.length && this._gmProj('circular')) {
      const back = [];
      for (const f of g.circ) {
        if (s.hand.length >= MAX_HAND) break;
        const t = { id: nextTileId(s), color: f.color, number: f.number, copied: true, origin: 'dongusel' };
        s.hand.push(t); back.push(t);
      }
      g.circ = null;
      if (back.length) events.push(`Döngüsel Tasarım: ${back.length} taş ele geri döndü`);
    }
  },

  _vipRewardScoreOn() {
    const s = this.state;
    return this._vipAny() || !!(s && s.steakArmed);
  },
  _vipRewardScore(out) {
    const s = this.state;
    if (!out || !out.final || (!this._vipAny() && !s.steakArmed)) return out;
    let o = out;
    const mul = (k, name, extra) => {
      if (!(k > 0) || k === 1) return;
      o = Object.assign({}, o, extra || {}, { final: Math.max(0, Math.round(o.final * k)) });
      o.triggered = [...(o.triggered || []), { id: 'vip', name, text: `${name} ×${k >= 100 ? Math.round(k) : round2(k)}` }];
    };
    const bp = this._vipPow('baron');
    if (bp) {
      const C = Math.max(0, s.coins);
      const ek = bp === 'form' ? 0.5 : 0.25, nihai = bp === 'form' ? 10 : 25;
      const c0 = o.carpan || 1, c1 = round2(c0 + ek * C);
      mul((c1 / c0) * (1 + Math.floor(C / nihai)), 'Baron', { carpan: c1, carpanText: `${c1.toFixed(1)}x` });
    }
    const gp = this._vipPow('gameMaster');
    if (gp) mul((gp === 'form' ? 10 : 8) * (this._gmProj('mass') ? 3 : 1), 'Game Master');
    const cp = this._vipPow('lionChef');
    if (cp) {
      let n = 0;
      for (const t of (s.staged || []).flatMap((g) => g.tiles || [])) {
        if (!t.special) continue;
        const rec = (s.specialTiles || []).find((r) => r.sid === t.sid);
        n += rec && rec.hybrid ? rec.hybrid.length : 1;
      }
      if (n) mul(Math.pow(cp === 'form' ? 5 : 4, n), 'Lion Chef');
    }
    if (s.steakArmed) mul(s.steakArmed, 'Ejder Bifteği');
    const ap = this._vipPow('masterArtist');
    if (ap) mul(Math.max(1, s.jokers.length) * (ap === 'form' ? 2 : 1), 'Master Artist');
    return o;
  },

  /* açılım onaylandı (puan yazıldıktan sonra) */
  _vipAfterMeld(groups, result) {
    const s = this.state;
    if (!this._vipAny() && !s.steakArmed) return;
    if (s.steakArmed) delete s.steakArmed;
    const tiles = (groups || []).flatMap((g) => g.tiles || []);
    if (s.gm && s.gm.serial === s.roundSerial) {
      s.gm.opened = true;
      if (this._gmProj('circular')) s.gm.circ = tiles.filter((t) => this._vipPlain(t)).map((t) => ({ color: t.color, number: t.number }));
    }
    const cp = this._vipPow('lionChef');
    if (cp) {
      const p = cp === 'form' ? 1 : 0.5;
      const byR = {};
      for (const d of Object.values(SPECIAL_TILES)) if (!d.noStore && d.key !== 'ayTasi') (byR[d.rarity] = byR[d.rarity] || []).push(d);
      let n = 0;
      for (const t of tiles) {
        if (!this._vipPlain(t) || !IS_BASE_TILE(t) || t.vipCook != null) continue;
        if (this.rng() >= p) continue;
        let x = this.rng(), rar = 'common';
        for (const [k, w] of VIP_CONV_W) { if (x < w) { rar = k; break; } x -= w; }
        const list = (byR[rar] || []).filter((d) => !d.maxCopies || s.specialTiles.filter((r) => r.kind === d.key).length < d.maxCopies);
        if (!list.length) continue;
        const d = list[Math.floor(this.rng() * list.length)];
        const rec = this._addSpecialTile(d.key, t.color, t.number);
        rec.chef = true;
        s.tileMods.push({ op: 'remove', color: t.color, number: t.number, src: 'chef' });
        n++;
      }
      if (n && result && Array.isArray(result.bonuses)) result.bonuses.push(`Lion Chef: ${n} taş kalıcı özel taşa dönüştü`);
    }
  },

  /* ---------------- ELLE GÜÇLER ---------------- */
  _vipUsedNow() {
    const s = this.state;
    if (!s.vipUsed || s.vipUsed.serial !== s.roundSerial) s.vipUsed = { serial: s.roundSerial, invest: 0, bribe: false };
    return s.vipUsed;
  },
  /* BARON — Yatırım: bir jokere yatırım ya da bir seviye yükseltme (aradaki farkı ödersin) */
  vipInvestInfo() {
    const s = this.state, p = this._vipPow('baron');
    if (!p) return null;
    const cap = p === 'form' ? 2 : 1;
    const used = s.vipUsed && s.vipUsed.serial === s.roundSerial ? s.vipUsed.invest : 0;
    const list = s.jokers.filter((j) => j.rarity !== 'vip' && j.key !== 'theVips').map((j) => {
      const lv = j.vipInvest || 0;
      const next = VIP_INVEST[lv] || null;
      return { id: j.id, name: j.name, key: j.key, level: lv, k: lv ? VIP_INVEST[lv - 1].k : 1,
        next: next ? { k: next.k, cost: next.c - (lv ? VIP_INVEST[lv - 1].c : 0) } : null };
    });
    return { coins: s.coins, left: Math.max(0, cap - used), cap, list, levels: VIP_INVEST };
  },
  baronInvest(jokerId) {
    const s = this.state, p = this._vipPow('baron');
    if (!p) return { ok: false, error: 'Baron yok.' };
    const cap = p === 'form' ? 2 : 1;
    const u = this._vipUsedNow();
    if (u.invest >= cap) return { ok: false, error: 'Bu raundun yatırım hakkını kullandın.' };
    const j = s.jokers.find((x) => x.id === jokerId);
    if (!j || j.rarity === 'vip' || j.key === 'theVips') return { ok: false, error: 'Bu jokere yatırım yapılamaz.' };
    const lv = j.vipInvest || 0;
    if (lv >= VIP_INVEST.length) return { ok: false, error: 'En üst seviyede.' };
    const cost = VIP_INVEST[lv].c - (lv ? VIP_INVEST[lv - 1].c : 0);
    if (s.coins < cost) return { ok: false, error: `Yetersiz coin (${cost} gerekir).` };
    spendCoins(s, cost);
    j.vipInvest = lv + 1;
    u.invest++;
    return { ok: true, level: j.vipInvest, k: VIP_INVEST[lv].k, cost };
  },
  /* BARON — Rüşvet: normal stage boss raundunun başında, ilk hamleden önce; kasanın yarısı (form: bedava) */
  baronBribeInfo() {
    const s = this.state, p = this._vipPow('baron');
    if (!p) return null;
    const fresh = s.status === 'playing' && s.turn === 1 && !s.openedThisTurn && !(s.staged || []).length
      && !(s.opened || []).length && s.phase === 'meld';
    const cost = p === 'form' ? 0 : Math.floor(Math.max(0, s.coins) / 2);
    let why = null;
    if (!this.isBossRound() || s.status !== 'playing') why = 'Yalnız boss raundunun başında.';
    else if (!this._vipVoidable()) why = 'Run\'ın son boss\'u ve VIP raundları rüşvetle susmaz.';
    else if (s.bossVoided) why = 'Boss koşulu zaten kapalı.';
    else if (!fresh || (s.vipUsed && s.vipUsed.serial === s.roundSerial && s.vipUsed.bribe)) why = 'Rüşvet ilk hamleden önce verilir.';
    return { cost, ok: !why, why };
  },
  baronBribe() {
    const s = this.state, info = this.baronBribeInfo();
    if (!info) return { ok: false, error: 'Baron yok.' };
    if (!info.ok) return { ok: false, error: info.why };
    spendCoins(s, info.cost);
    this._vipUsedNow().bribe = true;
    this._vipVoidBossNow('Rüşvet');
    return { ok: true, cost: info.cost };
  },

  /* GAME MASTER — Eskiz: turda en çok 2 (Hızlı Prototip 6, form 4) normal taşın sayısını / rengini değiştir */
  gmSketchLeft() {
    const s = this.state, p = this._vipPow('gameMaster');
    if (!p || s.status !== 'playing') return 0;
    const cap = this._gmProj('rapid') ? 6 : p === 'form' ? 4 : 2;
    const used = s.gmSketch && s.gmSketch.serial === s.roundSerial && s.gmSketch.turn === s.turn ? s.gmSketch.n : 0;
    return Math.max(0, cap - used);
  },
  gmSketch(tileId, number, color) {
    const s = this.state;
    if (this.gmSketchLeft() <= 0) return { ok: false, error: 'Bu tur Eskiz hakkın bitti.' };
    const t = s.hand.find((x) => x.id === tileId);
    if (!t || !this._vipPlain(t) || t.vipBurnt != null) return { ok: false, error: 'Yalnız normal taş değiştirilebilir (okey, sahte okey, özel taş olmaz).' };
    const n = Math.floor(Number(number));
    if (!(n >= 1 && n <= 13) || !COLORS.includes(color)) return { ok: false, error: 'Geçersiz sayı / renk.' };
    if (n === t.number && color === t.color) return { ok: false, error: 'Taş zaten böyle.' };
    t.number = n; t.color = color; t.vipSketch = true; t.origin = 'eskiz';
    if (!s.gmSketch || s.gmSketch.serial !== s.roundSerial || s.gmSketch.turn !== s.turn) s.gmSketch = { serial: s.roundSerial, turn: s.turn, n: 0 };
    s.gmSketch.n++;
    return { ok: true, tile: t };
  },

  /* LION CHEF — Gizli Tarifler: seçili taşlarla turda 1 tarif (form 2) */
  chefRecipesLeft() {
    const s = this.state, p = this._vipPow('lionChef');
    if (!p || s.status !== 'playing') return 0;
    const used = s.chefTurn && s.chefTurn.serial === s.roundSerial && s.chefTurn.turn === s.turn ? s.chefTurn.n : 0;
    return Math.max(0, (p === 'form' ? 2 : 1) - used);
  },
  chefCook(recipe, ids) {
    const s = this.state, p = this._vipPow('lionChef');
    if (!p) return { ok: false, error: 'Lion Chef yok.' };
    if (!VIP_RECIPE[recipe]) return { ok: false, error: 'Tarif yok.' };
    if (this.chefRecipesLeft() <= 0) return { ok: false, error: 'Bu tur tarif hakkın bitti.' };
    const sel = this._tilesByIds(ids || []);
    const tiles = sel.tiles || [];
    if (!tiles.length || tiles.length !== (ids || []).length) return { ok: false, error: 'Önce ıstakadan malzeme taşlarını seç.' };
    if (tiles.some((t) => t.jokerTile || t.vipBlank || t.vipBurnt != null || t.bossSewn))
      return { ok: false, error: 'Bu taşlar malzeme olamaz.' };
    const x2 = p === 'form' ? 2 : 1;
    const okFn = (t) => this.isOkeyTile(t);
    const free = this._freePerColors();
    const typeOf = (g) => { const r = resolveCombo(g, okFn, free, this._posOpts()); return r ? r.type : null; };
    const groups = () => this._partitionCombos(tiles, true) || [];
    let note = '';
    if (recipe === 'altin') {
      if (tiles.length !== 3 || !tiles.every((t) => this._vipPlain(t))) return { ok: false, error: 'Altın Çorba: tam 3 normal taş seç.' };
      if (s.vipRound && s.vipRound.escrow != null) return { ok: false, error: 'Kasa donukken coin kazanılmaz.' };
    } else if (recipe === 'iksir') {
      if (typeOf(tiles) !== 'per') return { ok: false, error: 'Hayat İksiri: 1 geçerli Per seç.' };
    } else if (recipe === 'biftek') {
      if (typeOf(tiles) !== 'sirali') return { ok: false, error: 'Ejder Bifteği: 1 geçerli Sıralı seç.' };
    } else if (recipe === 'tatli') {
      const gs = groups();
      if (tiles.length !== 6 || gs.length !== 3 || !gs.every((g) => typeOf(g) === 'cift')) return { ok: false, error: 'İlahi Tatlı: 3 geçerli Çift (6 taş) seç.' };
    } else if (recipe === 'ziyafet') {
      const gs = groups();
      const ts = gs.map(typeOf);
      if (gs.length !== 2 || !ts.includes('per') || !ts.includes('sirali')) return { ok: false, error: 'Ziyafet: 1 geçerli Per + 1 geçerli Sıralı seç.' };
      if (!this._vipVoidable() || s.status !== 'playing') return { ok: false, error: 'Ziyafet yalnız normal stage boss raundunda (son boss ve VIP raundları hariç).' };
      if (s.bossVoided) return { ok: false, error: 'Boss koşulu zaten kapalı.' };
    } else if (recipe === 'filozof') {
      const kinds = new Set(tiles.map((t) => t.special).filter(Boolean));
      if (tiles.length !== 3 || kinds.size !== 3) return { ok: false, error: 'Filozof Yemeği: 3 farklı özel taş seç.' };
    }
    /* malzemeler ıstakadan çıkar (bu raund); Filozof'ta kalıcı */
    for (const t of tiles) this._takeTile(t, 'Gizli Tarif');
    if (recipe === 'altin') { gainCoins(s, 30 * x2); note = `+${30 * x2} coin`; }
    if (recipe === 'iksir') {
      let n = 0;
      for (const j of [...s.jokers, ...s.backup]) if (!this.isRunLong(j)) { j.usesLeft = (j.usesLeft || 0) + 2 * x2; n++; }
      note = `${n} jokerin ömrü +${2 * x2} raund`;
    }
    if (recipe === 'biftek') { s.steakArmed = 5 * x2; note = `sonraki açılım ×${5 * x2}`; }
    if (recipe === 'tatli') {
      let n = 0;
      for (let i = 0; i < 3 * x2 && s.hand.length < MAX_HAND; i++) {
        s.hand.push({ id: nextTileId(s), color: s.okey.color, number: s.okey.number, isOkeyReal: true, copied: true, origin: 'ilahiTatli', vipTemp: true });
        n++;
      }
      note = `ele ${n} geçici okey`;
    }
    if (recipe === 'ziyafet') { this._vipVoidBossNow('Ziyafet'); note = 'boss koşulu bu raund sustu'; }
    if (recipe === 'filozof') {
      const kinds = [];
      for (const t of tiles) {
        const i = s.specialTiles.findIndex((r) => r.sid === t.sid);
        if (i >= 0) { const r = s.specialTiles.splice(i, 1)[0]; kinds.push(...(r.hybrid || [r.kind])); }
        else kinds.push(t.special);
      }
      const base = tiles[0];
      const rec = this._addSpecialTile(base.special, base.color, base.number);
      rec.hybrid = kinds; rec.chef = true;
      note = `Gurme Taş (${kinds.length} etki) — her raund elinde`;
    }
    if (!s.chefTurn || s.chefTurn.serial !== s.roundSerial || s.chefTurn.turn !== s.turn) s.chefTurn = { serial: s.roundSerial, turn: s.turn, n: 0 };
    s.chefTurn.n++;
    return { ok: true, recipe, note };
  },

  /* MASTER ARTIST — Atölye: tuval harcayıp çiz */
  artCost(spec) {
    const p = this._vipPow('masterArtist');
    if (!p || !spec) return null;
    let c = null;
    if (spec.type === 'tile') c = VIP_ART_COST.tile;
    else if (spec.type === 'okey') c = VIP_ART_COST.okey;
    else if (spec.type === 'special') { const d = SPECIAL_TILES[spec.kind]; c = d ? VIP_ART_COST.special[d.rarity] : null; }
    else if (spec.type === 'joker') { const d = JOKER_DEFS[spec.key]; c = d ? VIP_ART_COST.joker[d.rarity] : null; }
    else if (spec.type === 'wand') { const d = CONSUMABLES[spec.key]; c = d ? VIP_ART_COST.wand[d.rarity] : null; }
    if (c == null) return null;
    return p === 'form' ? Math.max(1, Math.ceil(c / 2)) : c;
  },
  /* çizilebilir içerik (arayüz ayrıca koleksiyonda keşfedilmemişleri eler) */
  artCatalog() {
    if (!this._vipPow('masterArtist')) return null;
    const jokers = Object.values(JOKER_DEFS)
      .filter((d) => !d.trainerOnly && !d.mech && !d.vip && !d.vipsCard && d.rarity !== 'vip'
        && (!d.casino || this.kumarhaneOn()) && (!d.cursed || this.lanetliOn()))
      .map((d) => ({ key: d.key, name: d.name, rarity: d.rarity, cost: this.artCost({ type: 'joker', key: d.key }) }))
      .filter((x) => x.cost != null);
    const specials = Object.values(SPECIAL_TILES).filter((d) => !d.noStore && d.key !== 'ayTasi')
      .map((d) => ({ key: d.key, name: d.name, rarity: d.rarity, cost: this.artCost({ type: 'special', kind: d.key }) })).filter((x) => x.cost != null);
    const wands = Object.values(CONSUMABLES).filter((d) => !d.trainerOnly && (!d.cursed || this.lanetliOn()) && (!d.casino || this.kumarhaneOn()))
      .map((d) => ({ key: d.key, name: d.name, rarity: d.rarity, cost: this.artCost({ type: 'wand', key: d.key }) })).filter((x) => x.cost != null);
    return { canvas: this.state.canvas || 0, tile: this.artCost({ type: 'tile' }), okey: this.artCost({ type: 'okey' }), jokers, specials, wands };
  },
  artDraw(spec) {
    const s = this.state;
    const cost = this.artCost(spec);
    if (cost == null) return { ok: false, error: 'Bu çizilemez.' };
    if ((s.canvas || 0) < cost) return { ok: false, error: `Yetersiz tuval (${cost} gerekir).` };
    const inRound = s.status === 'playing';
    if (spec.type === 'tile' || spec.type === 'okey') {
      if (!inRound) return { ok: false, error: 'Taş yalnız raund içinde çizilir (bu raund için geçici).' };
      if (s.hand.length >= MAX_HAND) return { ok: false, error: 'Elin dolu.' };
      let t;
      if (spec.type === 'okey') t = { id: nextTileId(s), color: s.okey.color, number: s.okey.number, isOkeyReal: true, copied: true, origin: 'atolye', vipTemp: true };
      else {
        const n = Math.floor(Number(spec.number));
        if (!(n >= 1 && n <= 13) || !COLORS.includes(spec.color)) return { ok: false, error: 'Sayı ve renk seç.' };
        t = { id: nextTileId(s), color: spec.color, number: n, copied: true, origin: 'atolye', vipTemp: true };
      }
      s.hand.push(t);
    } else if (spec.type === 'special') {
      const d = SPECIAL_TILES[spec.kind];
      const n = Math.floor(Number(spec.number));
      if (!(n >= 1 && n <= 13) || !COLORS.includes(spec.color)) return { ok: false, error: 'Sayı ve renk seç.' };
      if (d.maxCopies && s.specialTiles.filter((r) => r.kind === d.key).length >= d.maxCopies) return { ok: false, error: 'Bu özel taştan en fazla kopyaya ulaştın.' };
      const rec = this._addSpecialTile(d.key, spec.color, n);
      if (inRound && s.hand.length < MAX_HAND)
        s.hand.push({ id: nextTileId(s), color: spec.color, number: n, special: d.key, sid: rec.sid, origin: 'atolye' });
    } else if (spec.type === 'joker') {
      const d = JOKER_DEFS[spec.key];
      if (!d || d.vip || d.vipsCard || d.mech || d.rarity === 'vip') return { ok: false, error: 'Bu joker çizilemez.' };
      if (d.casino && !this.kumarhaneOn()) return { ok: false, error: 'Bu joker yalnız Kumarhane\'de.' };
      if (d.cursed && !this.lanetliOn()) return { ok: false, error: 'Bu joker yalnız Lanetli Boyut\'ta.' };
      if (s.jokers.filter((j) => j.painted).length >= 4) return { ok: false, error: 'Çizim slotların dolu (4).' };
      const rar = d.rarity;
      const j = this._initJoker({ id: ++_jokerId, key: d.key, name: d.name, desc: d.desc, rarity: rar, usesLeft: this._usesFor(d, rar), fresh: true });
      j.painted = true;
      s.jokers.push(j);
    } else if (spec.type === 'wand') {
      if (!CONSUMABLES[spec.key]) return { ok: false, error: 'Bu çizilemez.' };
      if (s.consumables.length >= this.consumCap()) return { ok: false, error: 'Değnek çantan dolu.' };
      s.consumables.push(spec.key);
      if (spec.key === 'ferman') s.fermanFree = (s.fermanFree || 0) + 1;   // çizilen Ferman run sınırına sayılmaz
    } else return { ok: false, error: 'Bu çizilemez.' };
    s.canvas -= cost;
    return { ok: true, cost, canvas: s.canvas };
  },
});
{
  /* Baron: store fiyatları ve yenileme %75 indirimli */
  const gen0 = Game._generateStore;
  Game._generateStore = function (...a) { return this._vipDiscountStore(gen0.apply(this, a)); };
  const rr0 = Game.rerollCost;
  Game.rerollCost = function (...a) { return this._vipPrice(rr0.apply(this, a)); };
}

/* ==========================================================================
   VIP GRUP — THE VIPs (Secret Mythic; docs/VIP_GRUP_INCELEME.md V1–V4)
   Dört farklı VIP boss'u yenilince store havuzuna açılır (profil; arayüz
   Game.vipsUnlocked yazar); store Mythic çıkardığında %1. Ömür 6 raund;
   her raund dört VIP jokerinden birinin güçlendirilmiş formu: ilk 4 raund
   dördünün karışık sırası, 5-6. raund yeni bir sıranın ilk ikisi, arka
   arkaya aynı form gelmez.
   ========================================================================== */
const VIPS_STORE_P = 0.01;
JOKER_DEFS.theVips = { key: 'theVips', name: 'The VIPs', rarity: 'mythic', uses: 6, vipsCard: true,
  desc: 'Her raund dört VIP\'den birinin güçlendirilmiş formu çalışır (Baron, Game Master, Lion Chef, Master Artist); karta tıklayınca o formun elle gücü. 6 raund.' };
Game.vipsUnlocked = false;
Object.assign(Game, {
  _vipsRound() {
    const s = this.state;
    const has = s.jokers.some((j) => j.key === 'theVips');
    if (!has) { if (s.vips) delete s.vips; return; }
    const v = s.vips || (s.vips = { order: [], n: 0, form: null });
    const prev = v.form;
    if (v.serial === s.roundSerial) return;
    v.serial = s.roundSerial;
    if (v.n >= v.order.length) {
      let p;
      do { p = this._vipShuffle(VIP_KEYS); } while (prev && p[0] === prev);
      v.order.push(...p);
    }
    v.form = v.order[v.n++];
    /* önceki form Master Artist idiyse çizim slotları kapanır, içindeki jokerler gider (Master Artist jokeri yoksa) */
    if (prev === 'masterArtist' && v.form !== 'masterArtist' && !s.jokers.some((j) => j.key === 'masterArtist'))
      s.jokers = s.jokers.filter((j) => !j.painted);
    if (v.form === 'baron') gainCoins(s, s.coins * 2);            // form başında coin ×3
    if (v.form === 'masterArtist') s.canvas = (s.canvas || 0) + 20;
    (s.roundStartNotes = s.roundStartNotes || []).push(`The VIPs — bu raundun formu: ${JOKER_DEFS[v.form].name}`);
  },
  vipsForm() { const s = this.state; return s && s.vips ? s.vips.form : null; },
});
/* Tarayıcı: i18n katmanı tanım tablolarını global.* üzerinden okur.
   Top-level const'lar window'a otomatik YAZILMAZ (script-scope binding) —
   bu yüzden JOKER_DEFS vb. burada açıkça window'a verilir. Bu eksikti ve
   EN modda joker/tüketilebilir/boss isim-açıklamalarının Türkçe kalma
   bug'ının kök nedeniydi (Grup J, 2026-08). */
if (typeof window !== 'undefined') {
  Object.assign(window, {
    Game, SAVE_VERSION, JOKER_DEFS, CONSUMABLES, SPECIAL_TILES, BOSSES, VIP_BOSSES, bossDef, isVipKey, VIP_PROJ, VIP_RECIPE, RARITY,
    UPGRADE_DEFS, MAX_CONSUMABLES, TOTAL_STAGES, PACK_DEFS,
    PACK_CHOICES, CONSUM_SLOT_MAX, TUCCAR_MAX_REFUSE, SPECIAL_RARITY_W, FERMAN_MAX,
    MAGNET_MAX,
    /* PLAYTEST 26/30 — kart rozetleri motorun sabitlerinden okunur */
    VASIYET_CAP, IPOTEK_TURNS, CLOCK_SECONDS, CLOCK_STEP, CLOCK_MULT_STEP, CLOCK_MULT_CAP, CLOCK_PER_SEC, YANKEE_STEP, YANKEE_RESET_KEEP, YANKEE_CAP,
    /* P29 sabitleri — testler ve denge araçları buradan okur */
    ZINCIR_START, ZINCIR_STEP, ZINCIR_DECAY, ZINCIR_CAP, VAMPIR_MULT,
    PARATONER_MULT, KATALIZOR_STEP, KATALIZOR_CAP, BUNGIE_SNAP, STORE_TILE_PICKS,
    SISYPHUS_SLIP, JAR_FILL, JAR_MULT, BOGA_STEP, BOGA_CAP, PER_TILE_SIZE_MULT, BRUSH_TILE_MULT, DOMINO_STEP, EMPTY_GLASS_LIMIT, EMPTY_GLASS_MULT,   // P100
    TERAZI_HEAVY_MIN, TERAZI_LIGHT_MULT, TERAZI_HEAVY_TARGET, TERAZI_CUT,
  });
}

/* P59 — oyun sonu ekranı sayaçları: store işlemleri BAŞARILI döndüğünde sayılır. */
for (const [fn, key] of [['buyJoker', 'statBought'], ['buyConsumable', 'statBought'],
                         ['buyPack', 'statBought'], ['rerollStore', 'statRerolls']]) {
  const orig = Game[fn];
  if (typeof orig !== 'function') continue;
  Game[fn] = function (...args) {
    const r = orig.apply(this, args);
    if (r && r.ok && this.state) this.state[key] = (this.state[key] || 0) + 1;
    return r;
  };
}

/* P60 — RUN KAYDI (arkadaş testi için). Oyun tarayıcıda çalıştığı için
   oyuncunun nerede/neden kaybettiğini göremiyoruz; oyun sonu panelindeki
   "Raporu kopyala" düğmesi bu kaydı düz metne çevirir, oyuncu mesajla
   gönderir. Kayıt YALNIZ raporlama içindir, hiçbir kural okumaz.
     raund başı ve sonu: son kayıttan beri eklenen/çıkan jokerler
     raund sonu (_finishWin / _finishWinSurvived / discard'daki kayıp):
       hedef, puan, kazandı mı, tur, boss, bahis, Katla, boss şartı ihlali
   Aynı raunda ikinci kez yazılırsa (İkinci Şans, sıyrılma) kayıt güncellenir. */
const RUNLOG_MAX = 60;
function runLogOf(s) {
  if (!s.runLog || !Array.isArray(s.runLog.rounds))
    s.runLog = { mode: s.runMode || 'base', start: Date.now(), rounds: [], keys: [] };
  return s.runLog;
}
function runLogKeys(s) {
  return [...(s.jokers || []), ...(s.deckJokers || []), ...(s.backup || [])].map(j => j.key).sort();
}
/* son kayıttan beri eklenen / çıkan joker anahtarları (kopyalar sayılır) */
function runLogDiff(L, s) {
  const now = runLogKeys(s), left = L.keys.slice(), add = [];
  for (const k of now) { const i = left.indexOf(k); if (i >= 0) left.splice(i, 1); else add.push(k); }
  L.keys = now;
  return { add, rem: left };
}
/* yeni state (newRun) runLog taşımaz → ilk _startRound taze kayıt açar */
Game._logRoundStart = function () {
  const s = this.state; if (!s) return;
  const L = runLogOf(s);
  const { add, rem } = runLogDiff(L, s);
  const last = L.rounds[L.rounds.length - 1];
  if (last && last.st === s.stage && last.r === s.roundInStage && last.won == null) {
    last.add.push(...add); last.rem.push(...rem);   // aynı raund yeniden kuruldu
    return;
  }
  L.rounds.push({ st: s.stage, r: s.roundInStage, add, rem, won: null });
  if (L.rounds.length > RUNLOG_MAX) L.rounds.splice(0, L.rounds.length - RUNLOG_MAX);
};
Game._logRoundEnd = function () {
  const s = this.state; if (!s || (s.status !== 'won' && s.status !== 'lost')) return;
  const L = runLogOf(s);
  let e = L.rounds[L.rounds.length - 1];
  if (!e || e.st !== s.stage || e.r !== s.roundInStage) {
    e = { st: s.stage, r: s.roundInStage, add: [], rem: [], won: null }; L.rounds.push(e);
  }
  const d = runLogDiff(L, s);
  e.add.push(...d.add); e.rem.push(...d.rem);
  e.won = s.status === 'won';
  e.sc = s.score; e.tgt = s.target; e.turn = s.turn;
  if (s.boss && this.isBossRound && this.isBossRound()) e.boss = s.boss.key;
  if (s.bet) { e.bet = s.bet; e.base = s.betBaseTarget; }
  if (s.katla) e.katla = s.katla.base;
  if (s.bossFail) e.fail = s.bossFail;
  /* P61 — Kumarhane kararları da rapora girer */
  if (s.ruletColor) e.rulet = s.ruletColor;
  if (s.sideBet) e.side = { key: s.sideBet.key, odds: s.sideBet.odds, stake: s.sideBet.stake,
    hit: s.sideBet.resolved ? !!s.sideBet.hit : null, paid: s.sideBet.paid || 0 };
};
/* Blackjack raund kapandıktan SONRA oynanır → son kayda işlenir */
Game._logBj = function (h) {
  const s = this.state; if (!s || !s.runLog) return;
  const e = s.runLog.rounds[s.runLog.rounds.length - 1];
  if (e) e.bj = { result: h.result, net: h.net, doubled: h.doubled };
};
{
  const orig = Game._startRound;
  Game._startRound = function (...args) {
    const r = orig.apply(this, args);
    this._logRoundStart();
    return r;
  };
}
for (const fn of ['_finishWin', '_finishWinSurvived', 'discard']) {
  const orig = Game[fn];
  Game[fn] = function (...args) {
    const before = this.state && this.state.status;
    const r = orig.apply(this, args);
    const st = this.state && this.state.status;
    if (fn !== 'discard' || (before === 'playing' && st === 'lost')) this._logRoundEnd();
    return r;
  };
}
Game.runLog = function () { return this.state ? runLogOf(this.state) : null; };

/* P61 — Kumarhane akış kancaları: yan bahis teklifi raund kurulunca
   (el dağıtıldıktan sonra), ilk hamlede düşer; raund sonu yan bahis
   çözülür ve Yüksek mi Alçak mı teklifi kurulur. */
{
  const origStart = Game._startRound;
  Game._startRound = function (...args) {
    const r = origStart.apply(this, args);
    const s = this.state;
    if (s && this.kumarhaneOn() && s.status === 'playing') s.sideOffer = this._rollSideOffer();
    return r;
  };
  for (const fn of ['confirmMelds', 'discard', 'skipToDiscard']) {
    const orig = Game[fn];
    Game[fn] = function (...args) {
      if (this.state && this.state.sideOffer) this.state.sideOffer = null;   // teklif ilk hamlede düşer
      return orig.apply(this, args);
    };
  }
  const origWin = Game._finishWin;
  Game._finishWin = function (...args) {
    const r = origWin.apply(this, args);
    const s = this.state;
    if (s && s.status === 'won' && this.kumarhaneOn()) {
      const notes = (s.coinReport && s.coinReport.extraNotes) || [];
      this._sideBetResolve(notes, false);
      this._bjOffer();
      if (this._logRoundEnd) this._logRoundEnd();   // yan bahis sonucu rapora girsin
    }
    return r;
  };
  const origSurv = Game._finishWinSurvived;
  Game._finishWinSurvived = function (...args) {
    const r = origSurv.apply(this, args);
    const s = this.state;
    if (s && this.kumarhaneOn()) {
      this._sideBetResolve((s.coinReport && s.coinReport.extraNotes) || [], true);
      s.bj = null;
      if (this._logRoundEnd) this._logRoundEnd();
    }
    return r;
  };
}

/* Node smoke-test desteği */
if (typeof module !== 'undefined') {
  module.exports = {
    Game, SAVE_VERSION, detectCombo, isCift, isPer, isSirali, getCarpan, computeScore,
    sortPer, sortCift, sortSirali, createDeck, resolveCombo,
    COLORS, COLOR_TR, JOKER_DEFS, RARITY, BOSSES, VIP_BOSSES, bossDef, isVipKey, VIP_CFG, FINAL_BOSSES, FINAL_TARGET, ORION_FLOOR, ORION_TURN_MULT, BELT_K, BOSS_TIER,
    LADY_REFILL_TO, LADY_STAR_MULT, LADY_USES, STAR_SCORE_KEYS, overshootBonus, stageCoinScale,
    COIN_BASE_NORMAL, COIN_BASE_BOSS, NOMELD_PEN_NORMAL, NOMELD_PEN_BOSS,
    CIFT_EXTRA_STEP, BETS, BET_KEYS, KATLA, RUN_MODES,
    SIDE_BETS, SIDE_KEYS, SIDE_STAKE, BJ, bjValue, CURSE, LMAP, ALTAR, LEVENT, CURSED, CURSED2, COCUK, OYUNCAK, FIS_USTASI_MULT, RULET_HIT, RULET_MISS, RULET_PER, KRUPIYE_MULT, KRUPIYE_SAFE_PERM, MARTINGALE_CAP, MARTINGALE_PERM, HILELI_ZAR_BASE, HILELI_ZAR_GROW, SANSLI_ZAR_MIN, UC_PEEK_COST, AY_WELL_SIZE, AY, moonFillIcon, isMoonTile,
    CONSUMABLES, MAX_CONSUMABLES, SPECIAL_TILES, SPECIAL_MAX_COPIES, TOTAL_STAGES, handSizeFor, MAX_HAND,
    RACK_COLS,
    CARPAN_TABLE, STAGE_TARGETS, UPGRADE_DEFS, PACK_DEFS, PACK_MAX_SLOTS, TUCCAR_MAX_REFUSE,
    BORSA_SHARE_MULT, BORSA_SHARE_CAP, BORSA_DIVIDEND, BORSA_BURN,
    RARITY_CURVE, PACK_RARITY_CURVE, ALIEN_HIDDEN_PER_TURN, PACK_SECOND_CHANCE,
    IS_BASE_TILE, TILE_ORIGIN_TR, DECK_MAX_COPIES, IGNE_MULT, IGNE_SEW,
    /* P29 · Grup L — Bukalemun'un seçtiği renk ve "renk serbest" kapısı
       dışa verilir: muafiyet artık `_freePerColors` yerine taş düzeyinde
       okunuyor, testler de aynı kapıdan bakmalı. */
    bukalemunColor, isColorWild,
    BAL_KUPU_INSTANT, BAL_KUPU_PERM, PACK_CHOICES, PACK_REEL_LEN, CONSUM_SLOT_MAX,
    SHOP_JOKER_BASE, SHOP_JOKER_MAX, SHOP_EXTRA_BASE, SHOP_EXTRA_MAX, UP_VAL,
    CONSUM_SELL_RATE, CONSUM_SLOT_MAX, KD_TASI_BASE, KD_TASI_STEP, KD_TASI_MAX,
    YILDIZ_SHOW, SPECIAL_RARITY_W, SHOP_EXTRA_FIXED, FERMAN_MAX, MAGNET_MAX,
    /* PLAYTEST 26 — Yankee birikimi · PLAYTEST 30 — Legendary denge sabitleri */
    VASIYET_CAP, IPOTEK_TURNS, CLOCK_SECONDS, CLOCK_PER_SEC, normSeed, seedHash, SEED_LEN, MIDAS_COIN, TEKER_MULT, KAIOKEN_MULT_2, KAIOKEN_MULT_3,
    niceTarget, niceUp, WORLD_PERM_MULT, WORLD_TARGET_UP, KIYAMET_KEEP, EJDERHA_TILE_MULT, VOID_SCORE, VOID_MULT,
    SEYTAN_SCORE, SEYTAN_MULT, PINKY_MAX, APPLE_COUNT, APPLE_SOLO_MULT, APPLE_PAIR_MULT, KAGIT_TILES,
    MEDUSA_MULT, MEDUSA_FLAT, NOSTRA_MULT, TEKER_FLAT, ATES_HAGGLE_WIN, ATES_DISCOUNT,
    ATES_STEAL_WIN, ATES_STEAL_ISLEK, SISYPHUS_STEPS, FRANK_REVIVE_FLAT, FRANK_STITCH_MULT,
    PANDORA_UMUT_FLAT, PANDORA_SALGIN_MULT, PANDORA_SALGIN_BURN, PANDORA_ARMAGAN_BONUS,
    YANKEE_STEP, YANKEE_RESET_KEEP, YANKEE_CAP,
    /* P29 sabitleri — testler ve denge araçları buradan okur */
    ZINCIR_START, ZINCIR_STEP, ZINCIR_DECAY, ZINCIR_CAP, VAMPIR_MULT,
    PARATONER_MULT, KATALIZOR_STEP, KATALIZOR_CAP, BUNGIE_SNAP, STORE_TILE_PICKS,
    SISYPHUS_SLIP, JAR_FILL, JAR_MULT, BOGA_STEP, BOGA_CAP, PER_TILE_SIZE_MULT, BRUSH_TILE_MULT, DOMINO_STEP, EMPTY_GLASS_LIMIT, EMPTY_GLASS_MULT,   // P100
    TERAZI_HEAVY_MIN, TERAZI_LIGHT_MULT, TERAZI_HEAVY_TARGET, TERAZI_CUT,
    /* PLAYTEST 25 — ekonomi revizyonu (E1/E2/E4-a/E6/E9) */
    START_COINS, INTEREST_PER, INTEREST_CAP, 
    /* PLAYTEST 26 — MADDE C: takas ekranı backup tavanını okur */
    MAX_BACKUP, MAX_SLOTS,
  };
}
