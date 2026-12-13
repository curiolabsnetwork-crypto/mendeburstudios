/* Mendebur KPI panosu - ortak sablon. Standart: C:\Dev\_ortak\olcum\README.md
 * Sayfa yalniz olcumPano JSON'unu okur (ozet sayilar; oyuncu adi / cihaz listesi yok). */
/* PANO-YETKI (13 Ara 2026): detay pano artık mendeburgames.com/dashboard/pano/<oyun>/ altında ve girişli.
 * Giriş yoksa /dashboard/'a gider (Google ya da e-posta bağlantısı), sonra buraya döner. Veri olcumPano'dan Bearer token ile. */
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth, onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const fbAuth = getAuth(initializeApp({
  apiKey: ["AIzaSyBqtoU6Drecy", "hCvjYoWOtOcCyadNMDu5dY"].join(""),
  authDomain: "mindsharp-af404.firebaseapp.com", projectId: "mindsharp-af404", appId: "1:520056575924:web:4aff3dbee97a38650cc4e1",
}));
const kullanici = new Promise((ok) => { const kapat = onAuthStateChanged(fbAuth, (u) => { kapat(); ok(u); }); });
(function () {
  "use strict";
  var API = "https://europe-west1-mindsharp-af404.cloudfunctions.net/olcumPano";
  var OYUN = document.body.getAttribute("data-oyun");
  var ESKI = document.body.getAttribute("data-eski");
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); };
  var sayi = function (x) { return x == null ? "–" : Number(x).toLocaleString("tr-TR"); };
  /* Kural: her yuzde pay/payda ile; payda < 30 gri */
  var yz = function (a, b) {
    if (!b) return '<span class="gri">–</span>';
    var t = "%" + Math.round(100 * a / b) + ' <span class="gri">(' + a + "/" + b + ")</span>";
    return b < 30 ? '<span class="gri">' + t + "</span>" : t;
  };
  function istGun(ms) { return new Date(ms + 3 * 3600000).toISOString().slice(0, 10); }
  function gunEkle(g, n) { return new Date(Date.parse(g + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10); }
  function tr(g) { var p = g.split("-"); return p[2] + "." + p[1]; }
  var BUGUN = istGun(Date.now()), GUN = BUGUN;
  var m = location.hash.match(/(\d{4}-\d{2}-\d{2})/); if (m) GUN = m[1];

  function kart(ad, deger, alt, sinif) {
    return '<div class="kart ' + (sinif || "") + '"><span>' + esc(ad) + "</span><b>" + deger + "</b>" + (alt ? "<i>" + alt + "</i>" : "") + "</div>";
  }
  function kiyas(a, b) {
    if (b == null || !b) return "";
    var f = Math.round(100 * (a - b) / b);
    return f === 0 ? " · dün " + b : ' · <span class="' + (f > 0 ? "up" : "down") + '">' + (f > 0 ? "▲ +" : "▼ ") + f + "%</span> (dün " + b + ")";
  }
  function tablo(basliklar, satirlar) {
    return '<div class="tablo"><table><tr>' + basliklar.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") +
      "</tr>" + satirlar.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
  }

  function ciz(v) {
    var o = v.ozet, d = v.dun, k = v.kohort, h = "";
    document.title = v.ad + " · Pano";
    $("ad").textContent = v.ad;
    $("gun").textContent = (GUN === BUGUN ? "Bugün · " : "") + tr(GUN) + "." + GUN.slice(0, 4);
    var gm = (o && o.guncelMs) || (k && k.guncelMs);
    $("guncel").textContent = gm ? "güncellendi " + new Date(gm).toLocaleTimeString("tr-TR", {hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul"}) : "";
    if (!o && !k) {
      var BOSDURUM = {neriman: "Ölçüm hazır; oyunun bir sonraki iOS / Android sürümüyle oyunculara ulaşacak.", sobe: "Ölçüm hazır; bir sonraki mağaza sürümüyle oyunculara ulaşacak.", fungi: "Ölçüm hazır; bir sonraki mağaza sürümüyle oyunculara ulaşacak.", mindsharp: "MindSharp kendi ölçüm sistemini kullanıyor; sayılar kendi panosunda."};
      $("icerik").innerHTML = '<div class="bos">' + esc(BOSDURUM[OYUN] || "Ölçüm bu oyunda çalışıyor ama henüz oyuncu gelmedi. İlk oyuncu oynadıktan sonra en geç bir saat içinde sayılar burada görünür.") +
        (ESKI ? ' Şimdilik eski rapor: <a href="' + esc(ESKI) + '">' + esc(ESKI) + "</a>" : "") + "</div>";
      return;
    }
    /* kuzey yildizi */
    if (k) {
      h += "<h2>Kuzey yıldızı</h2><div class=kartlar>" +
        kart("Haftalık geri dönen", sayi(k.kuzey), "son 7 günde 2+ farklı günde anlamlı aksiyon", "kuzey") +
        kart("Haftalık aktif", sayi(k.haftalikAktif), "geri dönen oranı " + yz(k.kuzey, k.haftalikAktif)) +
        kart("İlk 2 günde 2 gün", yz(k.ilk2.pay, k.ilk2.payda), "son 30 günün yenileri") +
        kart("Toplam cihaz", sayi(k.toplamCihaz), "ölçüm başladığından beri") + "</div>";
    }
    if (o) {
      h += "<h2>Genel</h2><div class=kartlar>" +
        kart("Açan", sayi(o.acan), kiyas(o.acan, d && d.acan).replace(/^ · /, "")) +
        kart("Oynayan", sayi(o.oynayan), yz(o.oynayan, o.acan) + " açanların" + kiyas(o.oynayan, d && d.oynayan)) +
        kart("İlk kez gelen", sayi(o.yeni), "oyuna başlayan " + yz(o.yeniOynayan, o.yeni)) +
        kart("Eğitimi bitiren (yeni)", yz(o.yeniFtue, o.yeni), "") +
        kart("Medyan aktif süre", o.aktifDkMed == null ? "–" : o.aktifDkMed + " dk", o.aktifOlculen + " cihaz ölçüldü") +
        kart("Oturum / oynayan", o.oynayan ? (o.oturum / o.oynayan).toFixed(1) : "–", o.oturum + " oturum") + "</div>";
      if (o.kartlar && o.kartlar.length) {
        h += "<h2>Oyuna özel</h2><div class=kartlar>" + o.kartlar.map(function (x) { return kart(x.ad, esc(x.deger), esc(x.alt)); }).join("") + "</div>";
      }
    }
    if (k && k.kohort && k.kohort.length) {
      var hc = function (a, g) { return a == null ? '<span class="gri">…</span>' : yz(a, g); };
      h += "<h2>Kurulum kohortu</h2>" + tablo(["Kurulum", "Gelen", "D1", "D3", "D7", "D14", "D30"],
        k.kohort.map(function (r) { return [tr(r.gun), r.gelen, hc(r.d1, r.gelen), hc(r.d3, r.gelen), hc(r.d7, r.gelen), hc(r.d14, r.gelen), hc(r.d30, r.gelen)]; })) +
        '<p class="not">Kurulum gününe göre kaç cihaz geldi, kaçı 1/3/7/14/30 gün sonra yeniden açtı. “…” = henüz o güne ulaşmadı. Payda 30\'un altındaysa gri.</p>';
    }
    if (o && o.bolumler && o.bolumler.length) {
      h += "<h2>İlerleme (" + tr(GUN) + ")</h2>" + tablo(["Bölüm", "Başlayan", "Bitiren", "Bitirme", "İlk denemede", "Çıkan", "Medyan süre"],
        o.bolumler.map(function (b) { return [esc(b.no), b.bas, b.bit, yz(b.bit, b.bas), b.ilk, b.cikti, b.sureMed == null ? "–" : Math.round(b.sureMed) + " sn"]; }));
    }
    if (k && k.biraktigi && k.biraktigi.length) {
      h += "<h2>Bıraktığı yer</h2>" + tablo(["Son başladığı bölüm", "Kişi", "Oran", "Ort. oynadığı gün"],
        k.biraktigi.map(function (b) { return [esc(b.yer), b.kisi, yz(b.kisi, k.birakToplam), b.ortGun]; })) +
        '<p class="not">3 günden uzun süredir açmayan cihazlar.</p>';
    }
    if (o && o.ozel && o.ozel.length) {
      h += "<h2>Oyuna özel olaylar</h2>" + tablo(["Olay", "Kez", "Kişi"], o.ozel.map(function (x) { return [esc(x.ad), sayi(x.kez), sayi(x.kisi)]; }));
    }
    if (o) {
      h += "<h2>Bildirim, paylaşım, çapraz tanıtım, hata</h2>" + tablo(["Olay", "Kez", "Kişi"], o.ortak.map(function (x) { return [esc(x.ad), sayi(x.kez), sayi(x.kisi)]; }));
      if (o.tik && o.tik.length) h += "<h2>Bütün dokunuşlar</h2>" + tablo(["Ekran / düğme", "Dokunuş", "Kişi"], o.tik.map(function (x) { return [esc(x.k), sayi(x.kez), sayi(x.kisi)]; }));
    }
    if (k && k.gunler) {
      var gl = Object.keys(k.gunler).sort().slice(-30);
      if (gl.length) {
        var mx = Math.max.apply(null, gl.map(function (g) { return k.gunler[g].oynayan || 0; }).concat([1]));
        h += "<h2>Son 30 gün · oynayan</h2><div class=cubuk>" + gl.map(function (g) {
          var x = k.gunler[g]; return '<div title="' + tr(g) + ": " + (x.oynayan || 0) + ' oynayan" style="height:' + Math.max(1, 100 * (x.oynayan || 0) / mx) + '%"></div>';
        }).join("") + "</div>" + tablo(["Gün", "Açan", "Oynayan", "Yeni", "Anlamlı aksiyon", "Medyan dk"],
          gl.slice().reverse().map(function (g) { var x = k.gunler[g]; return [tr(g), x.acan, x.oynayan, x.yeni, x.anlamli, x.aktifDkMed == null ? "–" : x.aktifDkMed]; }));
      }
    }
    if (o) {
      h += "<h2>Platform ve sürüm</h2>" + tablo(["Platform / sürüm", "Cihaz"],
        Object.entries(o.plat).map(function (e) { return [esc(e[0]), e[1]]; }).concat(Object.entries(o.surum).map(function (e) { return ["sürüm " + esc(e[0]), e[1]]; })));
    }
    h += '<h2>Tanımlar</h2><p class="not">Sayılar cihaz bazında; bir telefon bir kişi. Gün: cihazın yerel günü. Oynayan: bölüm/tur başlatan. Anlamlı aksiyon oyuna göre değişir (sipariş, tur, deneyim...). Aktif süre: son dokunuştan 20 sn içindeki görünür süre. Aynı olayın 800 ms içindeki kopyaları sayılmaz. Test cihazları dışarıda. Veri saat başını 5 geçe güncellenir.</p>' +
      '<p class="not"><a href="/dashboard/">← Tüm oyunlar</a></p>';
    $("icerik").innerHTML = h;
  }

  function yukle() {
    $("icerik").innerHTML = '<p class="not">Yükleniyor…</p>';
    kullanici.then(function (u) {
      if (!u) { location.replace("/dashboard/?geri=" + encodeURIComponent(location.pathname)); return Promise.reject("giris"); }
      return u.getIdToken();
    }).then(function (t) { return fetch(API + "?oyun=" + encodeURIComponent(OYUN) + "&gun=" + GUN, {headers: {Authorization: "Bearer " + t}}); })
      .then(function (r) { if (r.status === 403) throw "yetki"; return r.json(); })
      .then(ciz).catch(function (e) { if (e === "giris") return; $("icerik").innerHTML = e === "yetki" ? '<div class="bos">Bu hesap panoya tanımlı değil. <a href="/dashboard/">Dashboard</a>\'dan çıkış yapıp yetkili hesapla gir.</div>' : '<div class="bos">Veri çekilemedi. Biraz sonra yenile.</div>'; });
  }
  $("geri").onclick = function () { GUN = gunEkle(GUN, -1); location.hash = GUN; yukle(); };
  $("ileri").onclick = function () { if (GUN < BUGUN) { GUN = gunEkle(GUN, 1); location.hash = GUN; yukle(); } };
  $("yenile").onclick = yukle;
  yukle();
})();
