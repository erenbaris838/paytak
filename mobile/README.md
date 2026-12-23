# Paytak mobil

Bu klasör oyunu Android ve iPhone uygulamasına çevirir. Oyunun kodu burada durmaz: derlenirken üst klasördeki güncel dosyalar alınır, üstüne telefon katmanı eklenir. Oyunu geliştirirken burada bir şey değiştirmen gerekmez.

- `build-web.mjs`: oyunu `www/` içine toplar, sürüm numarasını `main.js` dosyasından okur
- `layer/`: yalnız uygulamalarda çalışan telefon katmanı (menü düzeni, dokunmatik ipuçları, geri tuşu, davet linki, sohbet düğmesi)
- `android/`, `ios/`: uygulama projeleri ([Capacitor](https://capacitorjs.com))

## Derleme

`main` dalına her yüklemede, oyunun kendi derlemesi bitince iki uygulama da derlenir (`.github/workflows/mobile.yml`). En yeni Android deneme sürümü hep aynı adreste durur:

https://github.com/erenbaris838/paytak/releases/download/mobil-test/Paytak-Test.apk

Kendi bilgisayarında derlemek için Node 24 ve Android Studio gerekir:

```
cd mobile
npm install
npm run android
```

## Mağazaya çıkarken

- **Android:** `android/app/test.keystore` yalnız deneme sürümü içindir, şifresi herkese açıktır. Google Play sürümü ayrı bir anahtar ister; o anahtarı bu depoya koyma.
- **iPhone:** telefona kurmak ve App Store'a yüklemek için ücretli Apple geliştirici hesabı gerekir. O zamana kadar GitHub uygulamayı iPhone simülatöründe derleyip açar.
