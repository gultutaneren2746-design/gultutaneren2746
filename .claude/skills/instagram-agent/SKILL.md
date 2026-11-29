---
name: instagram-agent
description: Instagram Reels ajanı – konu seçer, araştırır, senaryo yazar, 3D videoyu üretir, açıklama/hashtag paketini hazırlar ve kullanıcının onayıyla Metricool üzerinden Instagram'a planlar. "Instagram'a video hazırla", "reels üret ve paylaş", "yarın için reels planla", "/instagram-agent" dendiğinde kullan.
---

# Instagram Reels Ajanı

Bu repo (Shorts Factory) merak uyandıran Türkçe 3D bilgi videoları üretir. Bu skill, bir videoyu
**konudan Instagram planlamasına** kadar uçtan uca götürür. Ayrıntılı araç belgesi: `README.md`.

## Altın kurallar
- **Onaysız paylaşma.** Metricool'a gönderilecek her gönderi için önce kullanıcıya videoyu, açıklamayı,
  tarih/saati gösterip açık "evet" al. Onay bir gönderi içindir; sonrakine taşınmaz.
- **Doğruluk.** Sayılar/iddialar `sources` ile desteklenmeli. Doğrulanamayan iddiayı yumuşat
  ("biri", "yaklaşık"). Kaynakları kullanıcıya göster.
- **Yapay zekâ beyanı.** Seslendirme ve görseller yapay olarak üretildiği için `instagramData.isAiGenerated: true`
  varsayılan kalır; kullanıcı aksini isterse değiştir.
- Kimlik bilgisi (API anahtarı, şifre) asla sohbete yazdırılmaz.

## Akış

### 1. Konu
- Kullanıcı konu verdiyse onu kullan. Vermediyse `content/queue.txt` içinden `content/done.txt`'de
  olmayan ilk konuyu öner.
- Kanca odaklı düşün: şaşırtıcı sayı, kıyas, "en"ler, çelişki.

### 2. Araştırma + senaryo
- `ANTHROPIC_API_KEY` varsa: `python -m factory new "<konu>"` → `content/scripts/<id>.json` (+ `<id>.research.md`).
- Yoksa: web araması yap, senaryoyu `content/scripts/<id>.json` olarak elle yaz
  (şema ve kurallar: `factory/scriptgen.py` → `SYSTEM` ve `VISUAL_DOC`).
- Kontrol listesi: 130-160 kelime, 7-10 sahne, ilk cümle kanca, son sahne soru + takip çağrısı,
  vurgulu kelimeler `*yıldızlı*`, her sahneye uygun 3D şablon (17 şablon: README tablosu), `post.caption`,
  konuya özel 3-5 `post.hashtags`, `sources`.

### 2b. Kanca (/ig-reel ile puanlama)
- Senaryoda `hook_options`: farklı formüllerden (`.claude/skills/ig-reel/hooks.json`) en az 3 kanca;
  her biri `{formula, tr, en, on_screen}`. `en` aslına sadık İngilizce karşılıktır; ig-reel'in
  `hookscore.py`'si İngilizce kurallarla çalıştığı için puanlama onun üzerinden yapılır.
- `python -m factory hook content/scripts/<id>.json [--en "mevcut ilk cümlenin İngilizcesi"]` → sıralama.
- ig-reel kuralı: en iyi kanca **50 altındaysa kanca yok**; zayıf ölçüte göre (STAKES/ADDRESS/FRONTLOAD…)
  yeni kancalar yaz, tekrar puanla. Puan için gerçeği bükme: kanca da yalnızca kaynaklı bilgi içerir.
- `--apply` ile kazananı 1. sahnenin başına ve ekran kartına (`title`, ≤6 kelime) yerleştir.
  Kancadan sonraki cümle kancayı tekrar etmemeli; "neden önemli" (stake) cümlesi olmalı.
- `factory new` bu döngüyü otomatik yapar (50 altındaysa bir kez yeniden yazdırır).
- Üretimde gerçek ses süresi ölçülür (`timeline.hookSeconds`); 3 sn'yi aşarsa uyarı verir → kısalt.

### 3. Önizleme ve üretim
- Hızlı kontrol: `python -m factory stills content/scripts/<id>.json` → `output/<id>/stills/` karelerine bak
  (yazı çakışması, boş kadraj, kırpılan etiket). Sorun varsa senaryodaki `visual`/`overlay.y` değerlerini düzelt.
- Üret: `python -m factory build content/scripts/<id>.json` (≈5-6 dk). Uzun sürdüğü için arka planda çalıştır.
- Sonuç: `output/<id>/<id>.mp4`, `.srt`, `kapak.jpg`, `paylasim.txt`. Videoyu kullanıcıya gönder.

### 4. Instagram paketi
- `python -m factory ig content/scripts/<id>.json` → `output/<id>/instagram.json` ve `instagram.txt`.
  - Reels şart kontrolü (H.264, AAC, 9:16, ≤180 sn) `checks` alanında; sorun varsa düzeltmeden ilerleme.
  - Açıklama ≤2200 karakter, en fazla 5 hashtag; kapak karesi `videoCoverMilliseconds`.
  - `/ig-caption`'ın `caption.py` denetimi otomatik çalışır (`caption_lint`): "…daha fazla" kesiminde
    görünen ilk ~125 karakter, somut kanca, hashtag yeri, tek çağrı. WARN/FAIL varsa açıklamayı düzelt.
- Açıklamayı kullanıcıya göster, istediği düzeltmeleri yap.

### 5. Planlama (Metricool)
1. `getBrandSettings` → Instagram bağlı markanın `blogId`'si ve saat dilimi. Birden çok marka varsa sor.
2. Saat verilmediyse `getBestTimeToPostByNetwork` (socialNetwork: "instagram", en fazla 1 haftalık aralık)
   ile en iyi saati bul ve öner.
3. **Video URL'si:** Metricool yerel dosya kabul etmez; herkese açık URL gerekir. Kullanıcıdan videonun
   Google Drive / Dropbox / https bağlantısını iste (Drive için Metricool hesabında Drive bağlı olmalı).
   URL'yi uydurma.
4. Kullanıcıya özet göster: video, açıklama, tarih-saat, marka. **Açık onay al.**
5. `instagram.json` içindeki `info`'yu al, `media: ["<URL>"]`, `publicationDate: {dateTime, timezone}` ekle ve
   - ekip onayı istenirse `createScheduledPostForReview` (reviewers + approvalSystem),
   - değilse `createScheduledPost`
   ile gönder. Dönen `plannerUrl`'yi kullanıcıya ver.
6. Başarılıysa konuyu `content/done.txt`'ye ekle.

### Toplu / sürekli üretim
- "Bu hafta için 3 reels" gibi isteklerde 1-4. adımları her konu için tekrarla, 5. adımda hepsini tek bir
  özet tablo halinde onaya sun (her biri için tarih-saat), onaylananları planla.
- Günlük otomatik üretim GitHub Actions ile yapılır (`.github/workflows/daily-shorts.yml`); paylaşım yine onaylıdır.

## Sorun giderme
- Ses yapay: `GOOGLE_TTS_API_KEY` tanımla (Chirp 3 HD); `python -m factory voices` ile ses seç.
- Metricool "VIDEO_THUMBNAIL_NOT_APPLICABLE": `videoCoverMilliseconds`'ı kaldırıp tekrar dene.
- Plan reddedilirse hatayı olduğu gibi kullanıcıya aktar, metni değiştirerek tekrar deneme.
