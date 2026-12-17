# Pruva — Game Design, Technical & Art Direction Document

## 1. High Concept & Player Fantasy
**Pruva**, oyuncunun güneşli ama yoğun bir sahil limanının **Liman Kaptanı (Harbor Master)** rolünü üstlendiği, Three.js üzerinde 3D izometrik/RTS bakış açılı bir liman işletme ve lojistik strateji oyunudur.

- **Oyuncu Fantezisi:** Kaptanlık kulesinden limanı yöneten tek yetkili sensin. Açık denizden gelen telsiz çağrılarını dinler, öncelik sırası kurar, römorkörü denize çıkarır, gemileri doğru rıhtımlara yanaştırır, 3 denizcinle halat bağlar, vinç–kepçe–kamyon zinciriyle yükü boşaltır ve talep eden gemilere yakıt ikmali vererek küçük bir iskeleyi gelişen bir ticaret limanına dönüştürürsün.
- **Çekirdek 30 Saniyelik Döngü:**
  1. **Çağrı Al & Öncelik Ver:** Telsize düşen gemi çağrısını (bekleme sabrı, yük ödülü, gemi sınıfı, yakıt talebi) değerlendir ve kabul et / önceliklendir.
  2. **Römorkör Görevlendir:** Mouse ile römorkörü seç → bekleyen gemiye tıkla → hedef rıhtımı seç (veya direkt gemi→rıhtım ata). Römorkör gemiyi karşılayıp rıhtıma çeker.
  3. **Halat Bağla (3 Denizci):** Gemi rıhtıma yanaşınca müsait denizcileri gönderip halat babalarına bağla. Fazla denizci göndermek bağlama süresini hızlandırır.
  4. **Yük Boşalt (Vinç • Kepçe • Kamyon):** Kargo tipine ve rıhtıma göre Vinç, Kepçe ve Kamyon birimlerini atayarak yükü rıhtıma indir ve antrepoya taşı.
  5. **Yakıt İkmali (Opsiyonel/Açılabilir):** Yakıt talep eden gemilere yakıt istasyonu/barjı göndererek ekstra kazanç sağla.
  6. **Kalkış & Büyüme:** İşlemler bitince halatlar çözülür, gemi ayrılır, para ve itibar kazanılır; kazançla yeni rıhtım, römorkör, denizci, vinç ve yakıt tesisleri açılır.

---

## 2. Experience Contract (Technical Game Designer)
- **Kamera & Kontrol Yüzeyi:**
  - Yukarıdan açılı 3D RTS perspektif kamera (`PerspectiveCamera`, ~42° eğim, `MapControls` tarzı zemin paralel kaydırma).
  - Sol tık: Birim/gemi/rıhtım seçimi ve bağlamsal atama; Sağ tık (veya hedefe tık): Seçili birime emir verme; `ESC`: seçimi iptal.
  - Kamera: Sağ sürükleme / Orta sürükleme veya `WASD` / Ok tuşları ile pan, fare tekerleği ile zoom, `Q`/`E` ile kamera döndürme, `F` ile tam ekran, `Space` duraklatma.
- **Stratejik Kısıtlar & Kaybetme / Kaçırma Durumu:**
  - Başlangıç kapasitesi: **3 Rıhtım (Berth 1–3)**, **1 Römorkör**, **3 Denizci**, **1 Rıhtım Vinci**, **1 Kepçe**, **1 Kamyon** (Yakıt İkmali başlangıçta kilitli — ilk yükseltmelerden biri olarak açılır; veya temel ikmal yükseltmesi ile açılır).
  - Liman dışında bekleyen gemilerin **Sabır Sayacı (Patience Timer)** vardır. Rıhtım, römorkör veya denizci yetersizliği nedeniyle gemi zamanında içeri alınamazsa gemi limana girmeden ayrılır (`Kaçırılan Gemi`) — liman o gemiden para kazanamaz ve itibar düşer.
  - **Öncelik Stratejisi:** Yüksek ödüllü konteyner/tanker gemileri ile kısa sabırlı kosterler arasında seçim yapmak, hangi gemiye kaç denizci gönderileceğine karar vermek ve vinç–kepçe–kamyon darboğazını yönetmek temel beceri katmanıdır.
- **Görsel Geri Bildirim & Simülasyon Ayrımı:**
  - Oyun durumu (`src/game/GameState.js` + `src/game/PortSimulation.js`) 60 Hz sabit zaman adımıyla ilerler. Gemi sınıfı, yük ve çağrı aralıkları rastlantısal değişkenlik içerir. 3B sahne, animasyonlar ve arayüz oyun durumunu yansıtır.
  - Test & Otomasyon kancaları: `window.render_game_to_text()` ve `window.advanceTime(ms)`.

---

## 3. Gemi Sınıfları, Kargo & Ekonomi Dengesi
| Gemi Sınıfı | İstenen Denizci | Yük Profili | Yük Miktarı | Yakıt Talebi | Sabır Süresi | Ödül (₺) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Koster (Coaster)** | 1 | Sandık / Genel Kargo (Vinç + Kamyon) | 3–4 birim | %30 | 44–54 sn | 276–298 |
| **Dökme Yük (Bulk)** | 2 | Dökme Cevher (Kepçe + Kamyon) | 4–6 birim | %45 | 48–60 sn | 448–492 |
| **Konteyner (Feeder)** | 2 | Konteyner (Vinç + Kamyon) | 5–6 birim | %45 | 40–50 sn | 590–612 |
| **İkmal Tankeri (Tanker)** | 2 | Varil / Sıvı (Vinç + Kamyon) | 3–4 birim | %90 | 45–55 sn | 456–478 |
| **Korvet** | 2 | Yalnızca ikmal | 0 | %100 | 90–110 sn | 120 + 380 |

### Yükseltme & Genişleme Ağacı (Port Upgrades)
1. **Yakıt İkmal İskelesi & Barjı (`Fuel Service` — 350 ₺):** Tamamlanan ikmal, gemi sınıfına göre 110–190 ₺ ek gelir sağlar.
2. **Ek Denizci (`+1 Denizci` — 280 ₺, maks 5):** Halat bağlama darboğazını çözer, paralel gemi bağlamayı hızlandırır.
3. **2. Römorkör (`Second Tugboat` — 620 ₺):** İki gemiyi eşzamanlı çekme kapasitesi.
4. **Vinç & Ekipman Hızı (`Heavy Hydraulics` — 420 ₺ / 2. Kamyon 320 ₺ / 2. Vinç 540 ₺):** Yük indirme ve antrepo taşıma hızını artırır.
5. **Doğu Rıhtımı (`Berth 4` — 780 ₺) & Doğu Parmak İskelesi (`Berth 5` — 1.050 ₺):** 4. ve 5. gemi yerlerini açar.

---

## 4. Çevre Planı & Blender MCP Üretim Sözleşmesi (3D Environment Designer)
- **Mekân Fikri:** Korunaklı bir koyda yer alan güneşli Ege/Akdeniz çalışma limanı. Kuzeybatıda mendirek ve deniz feneri açık deniz dalgalarını keser; merkezde 3 ana rıhtım cebi (Berth 1, 2, 3) ve genişletilebilir Berth 4 & 5 hücreleri yer alır.
- **Ölçek & Koordinatlar (`+Y` Yukarı, `1 birim = 1 metre`):**
  - Deniz yüzeyi: `y = 0.0`
  - Ana rıhtım platformu: `y = 1.6`, `x ∈ [-38, +52]`, `z ∈ [-28, -2]`
  - Rıhtım Cepheleri (Berthler):
    - Berth 1: `(-22, 0, 2.5)` (aktif)
    - Berth 2: `(0, 0, 2.5)` (aktif)
    - Berth 3: `(22, 0, 2.5)` (aktif)
    - Berth 4: `(42, 0, 2.5)` (kilitli doğu uzantısı — bariyer & iskele direkleri ile görünür)
    - Berth 5: `(-36, 0, 18)` (kilitli batı parmak iskelesi)
  - Açık Deniz Bekleme Hattı: `z ∈ [+38, +52]`, şamandıra kanalı üzerinden giriş.
- **Blender MCP (Port 9876) Varlık Listesi (`public/assets/models/`):**
  - `harbor_base.glb` (rıhtım duvarları, ahşap usturmaçalar, babalar, kilitli genişleme iskeleleri, mendirek & deniz feneri, kaptanlık kulesi, antrepo, yakıt tankları)
  - `tugboat.glb` (kırmızı-krem stylized römorkör)
  - `ship_coaster.glb`, `ship_bulk.glb`, `ship_container.glb`, `ship_tanker.glb`, `ship_naval.glb`
  - `crane.glb` (döner kabinli ve hareketli bomlu sarı liman vinci)
  - `excavator.glb` (kepçe/yükleyici)
  - `truck.glb` (liman içi kamyon)
  - `sailor.glb` (sarı muşamba/lacivert bereli stylized denizci)
  - `fuel_barge.glb` (yakıt ikmal teknesi)
  - `buoy.glb` (kanal şamandırası)

---

## 5. Görsel Hedef & Art Bible (Art Director)
- **Tarz:** **Stylized PBR** (Sea of Thieves / Dave the Diver / Dredge benzeri 1.3x hacimli pahlı formlar, sade ama fiziksel doğrulukta PBR pürüzlülük farkları, gereksiz gürültüden arınmış büyük değer grupları).
- **Işık & Atmosfer (Semi-Realistic):**
  - Geç öğleden sonra sıcak güneş (`#FFE4B5`, yoğunluk `2.8`, PCF yumuşak gölge haritası `2048×2048`).
  - Gökyüzü dolgu ışığı (`HemisphereLight`: gök `#74BAE6`, deniz yansıması `#1B4965`, yoğunluk `0.95`) + prosedürel PMREM gökyüzü ortamı (`scene.environment`).
  - ACES Filmic Tone Mapping (`exposure = 1.05`) + ufukta ince kıyı sisi (`FogExp2`, `#98C4DA`).
- **Renk Paleti & Rolleri:**
  - **Baskın (%60):** Derin Ege Mavisi (`#0D3B5C`), Sığ Turkuaz (`#1E7E8C`), Güneşte Ağarmış Rıhtım Betonu (`#C7BEAA`), Mendirek Taşı (`#858279`).
  - **İkincil (%30):** Denizci Laciverti (`#263F54`), Yıpranmış Ahşap (`#7A5436`), Kiremit Çatı (`#B45538`).
  - **Vurgu (%10):** Römorkör Kırmızısı (`#C84333`), İş Makinesi Hardal Sarısı (`#E2A02B`), Fener Beyaz/Kızılı (`#EDE7D9` / `#D94E3B`).
  - **Oynanış Sinyali (yalnızca UI & seçim/durum için):** Seçim Turkuaz-Altın (`#3CE6FF`), Geçerli Hedef Zümrüt (`#34D399`), Uyarı Amber (`#F59E0B`), Acil Kırmızı (`#EF4444`).
- **Deniz Shader'ı (`WaterShader`):**
  - Özel GLSL `ShaderMaterial`: 4 katmanlı sinüs dalgası + analitik normal hesabı + derinlik/rıhtım mesafesine bağlı renk harmanlama + kıyı ve iskele çevresinde animasyonlu köpük (`foam`) + pruva yönüne bağlı köpük ve kıç izi + Fresnel gökyüzü yansıması ve güneş parıltısı.

---

## 6. Arayüz & Ses Tasarımı (Game UI Un-slopped)
- **Tek Fikir:** *"Liman Kaptanının Pirinç Pusulası ve Seyir Kartları"* — ekranın ortası (%85+) tamamen temiz; koyu yuvarlatılmış dikdörtgen kutu yığınları yok; "Etiket: değer" satırları yok.
- **HUD Düzeni:**
  - **Sol Üst:** Pirinç çerçeveli Hazine (`₺`) ve İtibar yıldız/çentikleri + Vardiya Saati pirinç kadranı.
  - **Sol Kenar:** Telsiz Çağrı Fişleri (kâğıt dokulu fişler: gemi siluet ikonu, renk+simge sabır çubuğu, kargo/yakıt piktogramı, kazanç rakamı).
  - **Alt Orta:** Kompakt Filo & Ekip Şeridi — her birim tipi için şekli ayrı rozetler + dolu/boş noktacıklar (`Pips`), yalnızca seçili birimin etiketi ve üstünde tek satır bağlamsal ipucu.
  - **Sağ Üst:** Liman Geliştirme Plan Rulosu (açılır tek nesne menü) ve Ses / Hız (`1x / 2x`) pirinç kolu.
  - **Dünya İçi Geri Bildirim:** Seçili birimde turkuaz halka, uygun hedeflerde ok ve rıhtımlarda aşamaya göre değişen eylem ya da ilerleme bilgisi.
- **Ses Tasarımı:** Web Audio API ile sentezlenen deniz ambiyansı, martı sesleri, gemi düdüğü, telsiz çıtırtısı, halat gıcırtısı, yük indirme, yakıt pompası ve ödeme sesleri.

## 7. Oynanabilir Sürümü Açma

- Proje dizininde `npm install` ve ardından `npm run dev` çalıştır. Vite’ın gösterdiği yerel adresi WebGL destekleyen bir tarayıcıda aç.
- Römorkörü seç, telsiz fişinden veya sahnedeki modelden gemiyi seç ve boş rıhtıma tıkla. Bir çağrıyı doğrudan kabul edip boş rıhtımı seçersen oyun müsait bir römorkör kullanır.
- Gemi yanaşınca gerekli sayıda denizciyi sırayla seçip rıhtıma gönder. Yüke uygun vinç veya kepçeyi ve antrepo taşımaları için kamyonu aynı rıhtıma ata. Son yük teslim edilince çıkış sırası açılır. Römorkör gemiye ulaştığında ödeme yazılır. Yakıt barjı açılmışsa yakıt talebini de karşılayabilirsin.
- `Space` ile duraklat, `Esc` ile seçimi temizle, `F` ile tam ekrana geç. Sağ/orta fare sürükleme ve `WASD`/ok tuşları kamerayı kaydırır. Tekerlek yakınlaştırır, `Q`/`E` döndürür.


## 8. Ege limanı ve sefer temposu

Kaptanın bakışı açık denizdeki çağrıdan rıhtımdaki işe, oradan ekip şeridine geçer. Öğleden sonra ışığında kırmızı fener, krem boyalı kaptan kulesi ve sarı vinç yön bulmayı kolaylaştırır. Kiremit çatılı mahalle ve serviler servis yolunun gerisinde kalır. Model üretimini `scripts/blender` üstlenir. `Pruva-Liman.blend` aynı modelleri birlikte incelemek içindir. Deniz yüzeyini oyunda Three.js çizer.

- Dünya birimi metredir. Geniş ekranda 92 m yüksekteki başlangıç kamerası, 22 m aralıklı üç rıhtımı ve açıkta bekleme hattını birlikte gösterir. Doğu uzantısı ve parmak iskele satın alındıkça açılır.
- Gemi boyu yanaşma süresini belirler. Römorkör açıkta bekleyen geminin bordasına yaklaşır ve gemi son metreleri bordasına paralel konumda tamamlar. Yük indikçe tekne hafifçe yükselir.
- Kamyon teslimatları ve varsa ikmal tamamlanınca çıkış için boş römorkör seçip gemiye veya rıhtıma tıkla. Üç saniye sonra müsait römorkör otomatik atanır. Meşgulse çıkış bekler. Eşlik başlayınca ödeme alınır. Gemi rıhtımdan açılana kadar yeni yanaşma engellenir. Römorkör açık deniz sınırından geri döner.
- İlk gün üç rıhtımla çağrılar yaklaşık 24–28 saniye aralıkla gelir. İşler paralel yürür. Römorkörün dönüşünü beklerken başka geminin yükünü yönetebilirsin.

### Kaptanın seyir fişleri

| Oyuncunun sorusu | Ne zaman | Gösterim |
| --- | --- | --- |
| Hangi gemiyi alayım? | Çağrıda | Krem telsiz fişinde kazanç, yük, yakıt, kalan saniye ve süre çubuğu |
| Kim çalışmalı? | Görev beklerken | Ekip portresinde turkuaz ok ve sıradaki emri açıklayan tek satır |
| Nereye tıklayayım? | Seçimden sonra | Geçerli rıhtımlarda turkuaz işaret ve gönderme eylemi |
| İş ne aşamada? | Gemi bağlıyken | Sarı işaret, gereken denizci sayısı, bağlama veya ikmal yüzdesi ve teslim edilen yük |
| Ne satın alabilirim? | Liman planı açıkken | Güncel fiyat ve kullanılabilir satın alma düğmesi |

Portreler Blender modellerinden açılışta üretilir. Seçim emri sesle onaylanır. Geçersiz emirde açıklama geçici olarak ipucunun yerini alır. Esc ile seçimden çıkılır.

## Liman trafiği ve ikmal vardiyası

Koyun gerisinde tepeler, sahil yolu ve kiremit çatılı evler yer alır. Türkiye, İtalya ve Fransa bayraklı gemiler dört bekleme noktasından çağrı yapar. Telsizde ülke kodu, temel ücret ve varsa ikmal primi ayrı gösterilir.

### Manevra sırası

- Turkuaz noktalar yanaşma yolunu, altın noktalar ayrılış yolunu gösterir. Römorkör yanaşmada ve kalkışta gemiyle aynı anda döner. Rıhtımdan ayrılan gemi orta kanalı kullanır.
- Simülasyon gemilerin, iki römorkörün ve yakıt barjının yönünü ve gövde boyutlarını hesaba katar. Hareket başlamadan önce planlanan konumlar saniyede 30 örnekle, toplam bir metre güvenlik payıyla karşılaştırılır.
- Çakışma varsa yeni manevra bekler. Sistem yarım simülasyon saniyesi sonra yolu tekrar kontrol eder. Önceden yola çıkan tekne geçişini tamamlar.
- Batı mendireği uzun gemilere dönüş alanı bırakır. Doğu parmak iskelesinin kendi yaklaşma noktası ve kara bağlantısı vardır.

### Korvet ziyareti

**Yakıt İkmal İskelesi** 350 ₺ karşılığında barjı ve beşinci rıhtımın ikmal bölümünü açar. İlk özel çağrı 150–210 saniye sonra, devamındaki çağrılar 480–720 saniye arayla gelir. Açıkta yer yoksa veya önceki ziyaret sürüyorsa sistem bekler.

Kurgusal TCG Yelkovan çağrısını kabul et. Beşinci rıhtımı seç, halatlar için iki denizci gönder ve barjı görevlendir. Yük elleçleme gerekmez. İkmal tamamlanınca römorkörün çıkışa başlamasıyla 120 ₺ hizmet bedeli ve 380 ₺ ikmal primi ödenir.

Ticari gemi ikmal için yük tesliminden sonra dokuz saniye bekler. Süre bitmeden barj atanırsa ikmal tamamlanana kadar kalır. Korvet yakıt almadan ayrılamaz. Çift pompanın her seviyesi 290 ₺ tutar ve temel aktarım hızına %50 ekler. Beşinci rıhtımın ticari kullanımını 1.050 ₺ karşılığında açabilirsin. Korvet çağrısı beklerken rıhtım ona ayrılır, mevcut ticari gemi işini tamamlar.

## Beta işletmesi

Dışarıdan gelen tırlar antrepoya ikişer birim bırakır. Dört boşta birim biriktiğinde otomatik çağrı boş bir konteyner gemisi getirir. Rıhtıma önce kamyon, ardından vinç ata. Dört birim yüklenip çıkış refakati başlayınca 740 ₺ ödenir. İhracat panelinden otomatik çağrıyı kapatıp elle gemi çağırabilirsin.

Liman planında denizci şefi 340 ₺, kamyon şefi 440 ₺ ve vinç şefi 480 ₺ tutar. Satın aldığın şef uygun boş birimleri görevlendirir. Doğu terminali beş aşamada toplam on rıhtıma ulaşır. Dört römorkör aynı filoda çalışabilir. Römorkör halatı bıraktığında yeni emir alır ve güvenli geçiş oluştuğunda sonraki gemiye yönelir. İkmal ziyaretlerinde dört kurgusal gemi adı ve farklı gövde ölçekleri kullanılır.
