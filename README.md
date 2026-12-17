# Pruva Beta

Three.js ile hazırlanmış, Türkçe bir 3B liman işletme oyunu. Telsiz çağrılarını yanıtla, römorkörleri görevlendir, yük ve yakıt işlerini yönet. İhracattan kazandığın parayla ekibini ve rıhtımlarını büyüt.

## Oyna

[Sürümler](https://github.com/ahmetmetinarslan/pruva/releases) sayfasından Pruva-Beta.zip paketini indir ve çıkar. Pruva-Beta.html dosyasını WebGL 2 destekli bir tarayıcıda aç. Kayıtlar kullanılan tarayıcıda tutulur.

## Geliştir

Node.js 22.12+ ile proje dizininde aşağıdaki komutları çalıştır.

```sh
npm ci
npm run dev
```

Testler için `node --test`, üretim derlemesi için `npm run build` kullan. Derlemenin ardından Python 3 ile `python scripts/package_beta.py` komutu taşınabilir HTML ve ZIP dosyalarını release klasöründe oluşturur.

[Oyun tasarımı](docs/gamedesign.md) · [Blender model betikleri](scripts/blender) · [MIT lisansı](LICENSE)
