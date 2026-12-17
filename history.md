# Pruva — Geliştirme Geçmişi (History)

Bu dosya projede yapılan mimari, görsel, oynanış ve varlık değişikliklerini hangi LLM modeli tarafından yapıldığı bilgisiyle birlikte kronolojik olarak takip eder.

---

## 2026-12-17 — Başlangıç Kurulumu, Tasarım, Blender 3D Varlıklar ve Oynanabilir Çekirdek
- **Model:** Gemini 4 Hydrogen
- **Yapılan Değişiklikler:**
  - `docs/gamedesign.md` oluşturuldu: *Pruva* liman işletme RTS oyununun temel 30 saniyelik döngüsü, 4 gemi sınıfı, 3 başlangıç rıhtımı ve genişleme ekonomisi, römorkör–denizci–vinç–kepçe–kamyon–yakıt ikmali mekanikleri, Stylized PBR Art Bible ve un-slopped UI tasarımı belgelendi.
  - `history.md` oluşturuldu ve model bazlı değişiklik günlüğü başlatıldı.

## 2026-12-17 — Tarayıcı Entegrasyonu ve Oynanabilir Liman

- **Model** · OpenAI GPT-6 (Codex)
- Antigravity oturumunun Pruva isteği ve son adımları yerel kayıttan doğrulandı. Dışa aktarılmış Blender modelleri, deniz shader’ı, ışık ve prosedürel ses modülleri tarayıcıya bağlandı.
- Three.js kamerası, fareyle birim seçimi, rıhtım işaretleri, halatlar ve rıhtımdaki yüklerin görselleştirilmesi eklendi.
- Başlangıç ekranı, telsiz fişleri, ekip şeridi, vardiya göstergesi, liman planı ve duraklatma eklendi.
- Ödeme son yük antrepoya ulaştığında veriliyor. Kamyon görev değiştirirken mevcut yükü ait olduğu gemiye yazılıyor.
- Üretim derlemesi tamamlandı. Chrome’da çağrıdan ödemeye ilk sefer, yakıt iskelesi satın alma, ses, hız ve duraklatma doğrulandı. Dört gemi sınıfı ile teslimat ve ikmal Node.js üzerinde doğrulandı.

## 2026-12-17 — Ege kıyısı, sefer manevraları ve kaptan arayüzü

- **Model** · OpenAI GPT-6.3 Astra (Codex)
- Blender 5.3 ile kıyı yerleşimi, kayalar, ağaçlar, fener, antrepo, gemi gövdeleri, güverte ve vinç ayrıntıları üretildi. 13 GLB yeniden dışa aktarıldı.
- Denizde yönlü köpük, tekne altı gölge ve ışık kırpışmaları eklendi. Yüke göre su kesimi, dalga hareketi ve dönüş yatışı işlendi.
- Römorkörün yanaştırma ve uğurlama görevleri, teslimattan sonraki ödeme zamanı ve çağrı aralıkları düzenlendi.
- Yuvarlatılmış telsiz fişleri, 3B ekip portreleri, görev önerileri ve tıklanabilir hedefler eklendi.

## 17 Aralık 2026 · Liman trafiği ve ikmal

- **Model** · OpenAI GPT-6.3 Astra (Codex)
- Gövde boyutlarına göre rota kontrolü, geçiş sırası, ayrı çıkış kanalı ve su üzerinde yönlendirme eklendi.
- Blender'da gemi ayrıntıları ve kurgusal korvet üretildi. Three.js sahnesine kesintisiz kıyı, tepeler, yerleşim, yol ve bayraklar eklendi.
- Kaptan rehberi, ülke ve prim bilgisi, beşinci rıhtımda özel ikmal, çift pompa ve ikmal sayacı eklendi.
- İki römorkörün karşılaştığı senaryo, yoğun liman rotaları ve korvet hizmeti için otomatik testler yazıldı.

## 18 Aralık 2026 · Pruva Beta

Codex (GPT-6.2 Astra) ekip şeflerini, şamandıra güvenlik kontrolünü, römorkörlerin dönüş yolunda yeni görev almasını, on rıhtımlı terminali ve taşınabilir HTML sürümünü ekledi. İhracat, Blender tırı, seyrek ikmal ziyaretleri ve dört römorkörlük filo bu sürümde bir araya getirildi.
