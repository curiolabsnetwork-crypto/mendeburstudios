/* Mendebur Dashboard (mendeburgames.com/dashboard) - pano + kontrol tek sayfada. PANO-YETKI, 13 Ara 2026.
 * Önceki adı: Mendebur Kontrol paneli (mendeburstudios.com/control) - UZAK-1, 8 Ara 2026
 * Veri yalniz kontrolOku/kontrolYaz fonksiyonlarindan gelir; yazma yetkisi sunucuda denetlenir.
 * Giris: Firebase Auth e-posta baglantisi. Yerel deneme: localhost'ta ?demo=1 (sahte veri, sunucuya gitmez). */
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth, onAuthStateChanged, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink, signOut,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult}
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

/* kontrolOku/kontrolYaz aynı kökten (Netlify proxy, _redirects) çağrılır; ölçüm fonksiyonları doğrudan, token ile. */
const FN = "/dashboard/fn/";
const OLCUM = "https://europe-west1-mindsharp-af404.cloudfunctions.net/";
const GIZLI = new Set(["skydodge", "fungi"]);   // yapılmıyor (Dündar, 13 Ara 2026)
const DEMO = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("demo");
const app = initializeApp({
  apiKey: ["AIzaSyBqtoU6Drecy", "hCvjYoWOtOcCyadNMDu5dY"].join(""),
  authDomain: "mindsharp-af404.firebaseapp.com", projectId: "mindsharp-af404", appId: "1:520056575924:web:4aff3dbee97a38650cc4e1",
});
const auth = getAuth(app);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const kopya = (x) => JSON.parse(JSON.stringify(x ?? null));
const GRUP_AD = {zorluk: "Zorluk", sure: "Süre", limit: "Limit", ekonomi: "Ekonomi", akis: "Akış"};
const TETIK_AD = {acilis: "Açılış", menu: "Menüye dönüş", oyun_sonu: "Oyun sonu (galibiyet)", bolum_bitti: "Bölüm bitti", gun_bitti: "Gün bitti", tur_bitti: "Tur bitti"};
const MODUL_AD = {popup: "Popup", puan: "Puan isteme", pushIzin: "Push izni sorma", pushKampanya: "Push kampanyaları"};

let V = null;            // kontrolOku cevabi
let ROTA = location.hash.slice(1) || "genel";
let TASLAK = {};         // belge adi -> duzenlenen kopya

/* ------------------------------------------------------------ bildirim, pencere */
function bildir(m, sn = 3) { const b = $("bildirim"); b.textContent = m; b.classList.remove("gizli"); clearTimeout(bildir.t); bildir.t = setTimeout(() => b.classList.add("gizli"), sn * 1000); }
function pencereAc(html) { $("pencereIc").innerHTML = html; $("pencere").classList.remove("gizli"); window.scrollTo(0, 0); }
function pencereKapat() { $("pencere").classList.add("gizli"); $("pencereIc").innerHTML = ""; }
$("pencere").addEventListener("click", (e) => { if (e.target.id === "pencere") pencereKapat(); });

/* ------------------------------------------------------------ sunucu */
async function cagir(uc, govde) {
  if (DEMO) return demoCagir(uc, govde);
  const u = auth.currentUser; if (!u) throw new Error("Giriş gerekli");
  const t = await u.getIdToken();
  const r = await fetch(FN + uc, {method: "POST", headers: {"Content-Type": "application/json", Authorization: "Bearer " + t}, body: JSON.stringify(govde || {})});
  let j = {}; try { j = await r.json(); } catch (e) { /* bos */ }
  if (!r.ok) { const err = new Error((j.hatalar || [j.hata || r.status]).join("\n")); err.durum = r.status; err.cevap = j; throw err; }
  return j;
}
async function yukle() {
  V = await cagir("kontrolOku", {islem: "hepsi"});
  $("kullaniciAd").textContent = V.email; $("kullaniciRol").textContent = V.rol === "yonetici" ? "yönetici" : "izleyici";
  TASLAK = {};
  menuCiz(); goster(ROTA); ozetYukle();
}
const yazabilir = () => V && V.rol === "yonetici";

/* ------------------------------------------------------------ giris */
const GERI = (() => { const g = new URLSearchParams(location.search).get("geri") || ""; return /^\/dashboard\/pano\/[a-z]+\/$/.test(g) ? g : ""; })();
async function googleGiris() {
  const p = new GoogleAuthProvider(); p.setCustomParameters({prompt: "select_account"});
  girisDurum("");
  try { await signInWithPopup(auth, p); }
  catch (err) {
    if (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment") { await signInWithRedirect(auth, p); return; }
    if (err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request") return;
    girisDurum(err.code === "auth/operation-not-allowed" ? "Google girişi henüz açılmadı. E-posta bağlantısıyla gir." : "Google ile giriş olmadı. Tekrar dene ya da e-posta bağlantısını kullan.");
  }
}
$("googleDugme").addEventListener("click", googleGiris);
async function girisAkisi() {
  if (DEMO) { $("uygulama").classList.remove("gizli"); await yukle(); return; }
  getRedirectResult(auth).catch(() => {});
  if (isSignInWithEmailLink(auth, location.href)) {
    const e = localStorage.getItem("mk_eposta");
    if (e) {
      try { await signInWithEmailLink(auth, e, location.href); localStorage.removeItem("mk_eposta"); history.replaceState(null, "", location.pathname); }
      catch (err) { history.replaceState(null, "", location.pathname); girisDurum("Bağlantı geçersiz ya da süresi dolmuş. Yeni bir bağlantı iste."); }
    } else {
      // bağlantı başka cihazda/tarayıcıda açıldı: adresi sayfada iste (prompt yok)
      linkBekliyor = location.href;
      $("girisDugme").querySelector("span").textContent = "Girişi onayla";
      girisDurum("Bağlantıyı onaylamak için aynı e-posta adresini yaz.", true);
    }
  }
  onAuthStateChanged(auth, async (u) => {
    if (!u) { $("uygulama").classList.add("gizli"); $("giris").classList.remove("gizli"); return; }
    if (GERI) { location.replace(GERI); return; }
    $("giris").classList.add("gizli"); $("uygulama").classList.remove("gizli");
    $("icerik").innerHTML = "<p class='soluk'>Yükleniyor…</p>";
    try { await yukle(); } catch (e) {
      if (e.durum === 403) $("icerik").innerHTML = `<h2>Yetki yok</h2><p>${esc(u.email)} bu panele tanımlı değil. Başka hesapla girmek için Çıkış'a bas.</p>`;
      else $("icerik").innerHTML = `<h2>Yüklenemedi</h2><div class="hata">${esc(e.message)}</div>`;
    }
  });
}
let linkBekliyor = null;
function girisDurum(m, bilgi) { const d = $("girisDurum"); d.textContent = m || ""; d.style.color = bilgi ? "rgba(242,232,213,.75)" : ""; }
const GIRIS_HATA = {"auth/invalid-email": "Bu e-posta adresi geçerli görünmüyor.", "auth/too-many-requests": "Çok sık denendi. Birkaç dakika sonra tekrar dene.",
  "auth/network-request-failed": "İnternet bağlantısı yok gibi görünüyor.", "auth/quota-exceeded": "Bugünlük gönderim sınırı doldu. Yarın tekrar dene."};
async function baglantiGonder(e) {
  const b = $("girisDugme"); b.disabled = true; b.classList.add("yukleniyor"); girisDurum("");
  try {
    await sendSignInLinkToEmail(auth, e, {url: location.origin + "/dashboard/" + (GERI ? "?geri=" + encodeURIComponent(GERI) : ""), handleCodeInApp: true});
    localStorage.setItem("mk_eposta", e);
    $("girisGidenAdres").textContent = e;
    $("girisForm").classList.add("gizli"); $("girisGonderildi").classList.remove("gizli");
    const t = $("girisTekrar"); t.disabled = true; let k = 30; t.textContent = `Yeniden gönder (${k})`;
    const iv = setInterval(() => { k--; if (k <= 0) { clearInterval(iv); t.disabled = false; t.textContent = "Yeniden gönder"; } else t.textContent = `Yeniden gönder (${k})`; }, 1000);
  } catch (err) { girisDurum(GIRIS_HATA[err.code] || "Gönderilemedi. Biraz sonra tekrar dene."); }
  finally { b.disabled = false; b.classList.remove("yukleniyor"); }
}
$("girisForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const e = $("girisEposta").value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { girisDurum("Geçerli bir e-posta adresi yaz."); $("girisEposta").focus(); return; }
  if (linkBekliyor) {
    try { await signInWithEmailLink(auth, e, linkBekliyor); linkBekliyor = null; history.replaceState(null, "", location.pathname); }
    catch (err) { linkBekliyor = null; history.replaceState(null, "", location.pathname); $("girisDugme").querySelector("span").textContent = "Giriş bağlantısı gönder";
      girisDurum("Bağlantı geçersiz ya da süresi dolmuş. Yeni bir bağlantı iste."); }
    return;
  }
  baglantiGonder(e);
});
$("girisTekrar").addEventListener("click", () => { const e = localStorage.getItem("mk_eposta"); if (e) baglantiGonder(e); });
$("girisDegistir").addEventListener("click", () => { $("girisGonderildi").classList.add("gizli"); $("girisForm").classList.remove("gizli"); girisDurum(""); $("girisEposta").focus(); });
$("cikis").addEventListener("click", () => signOut(auth));
$("yenile").addEventListener("click", () => yukle().then(() => ozetYukle(true)).then(() => bildir("Yenilendi")).catch((e) => bildir(e.message)));

/* ------------------------------------------------------------ menu */
function oyunlar() { return Object.entries(V.sema.oyunlar).filter(([k]) => !GIZLI.has(k)); }
/* her oyunun ikonu (img/<kod>.png), detay panosu ve özet sayıları.
   Detay pano: ortak ölçüm panosu /dashboard/pano/<adres>/ (girişli); MindSharp ve Çay Saati kendi raporlarını kullanır. */
const PANO = {sobe: "sobe", alpi: "alpi", vrtigo: "vrtigo", atu: "atu", duzenek: "duzenek", suru: "suru", muhtar: "muhtar", nelazim: "nelazim", tabela: "tabela"};
const RAPOR = {mindsharp: "https://mindsharp.co/guncelskorlar/bugun/", neriman: "https://mindsharp.co/guncelskorlar/caysaati/"};
/* mağaza durumu, App Store ve Google Play ayrı (13 Ara 2026 kontrolü: App Store lookup + Play mağaza sayfası; testler proje hafızası platform-durumu).
   Kademe: yayin > inceleme > test (TestFlight / kapalı test / iç test) > yok. Durum değişince yalnız burayı güncelle. */
const MAGAZA = {
  mindsharp: {ios: ["yayin", "Yayında"], play: ["yayin", "Yayında"]},
  neriman:   {ios: ["yayin", "Yayında"], play: ["yayin", "Yayında"]},
  sobe:      {ios: ["yayin", "Yayında"], play: ["test", "Kapalı test"]},
  tabela:    {ios: ["yayin", "Yayında"], play: ["test", "Kapalı test"]},
  alpi:      {ios: ["yayin", "Yayında", "13 Ara 2026'da App Store'da yayına girdi (com.mendebur.coban)"], play: ["test", "Kapalı test", "Üretim başvurusu en erken 24 Ara 2026"]},
  vrtigo:    {ios: ["yayin", "Yayında"], play: ["test", "Kapalı test"]},
  nelazim:   {ios: ["yayin", "Yayında"], play: ["yok", "—"]},
  duzenek:   {ios: ["test", "TestFlight"], play: ["yok", "—"]},
  atu:       {ios: ["test", "TestFlight", "Yalnız iç test; mağaza planı yok"], play: ["test", "İç test"]},
  suru:      {ios: ["web", "Yalnız web"], play: ["web", "Yalnız web"]},
  muhtar:    {ios: ["web", "Yalnız web"], play: ["web", "Yalnız web"]},
};
const KADEME = {yayin: 0, inceleme: 1, test: 2, yok: 3, web: 4};
/* MAGAZA-OTO (15 Ara 2026): "Yayında" artık mağazanın kendisinden gelir (dashboardOzet.magaza, saatte bir App Store + Play kontrolü).
   Mağaza yayında diyorsa elle yazılan test/inceleme kademesi ezilir; kontrol yapılamazsa elle yazılan kalır. */
function magazaOf(k) {
  const m = MAGAZA[k] || {ios: ["yok", "—"], play: ["yok", "—"]}, o = OZET && OZET.magaza;
  const tek = (el, oto) => {
    if (!oto) return el;                                   // kontrol yapılamadı
    if (oto[k]) return ["yayin", "Yayında", "Mağazadan otomatik kontrol" + (oto[k].surum ? " · sürüm " + oto[k].surum : "")];
    return el[0] === "yayin" ? ["yok", "—", "Mağazada bulunamadı (otomatik kontrol)"] : el;
  };
  return {ios: tek(m.ios, o && o.ios), play: tek(m.play, o && o.play)};
}
const magazaSira = (k) => { const m = magazaOf(k); return Math.min(KADEME[m.ios[0]], KADEME[m.play[0]]); };
const rozet = (x) => `<span class="magaza ${x[0]}"${x[2] ? ` title="${esc(x[2])}"` : ""}>${esc(x[1])}</span>`;
const NOT = {neriman: "açan = oynayan", sobe: "yalnız 1.1+ sürüm cihazları"};
let OZET = null, OZET_HATA = "";
function ikon(k, cls) { return `<img class="${cls || "o-ikon"}" src="img/${k}.png" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls || "o-ikon"} yedek',textContent:'${k[0].toUpperCase()}'}))">`; }
function panoUrl(k) { return RAPOR[k] || (PANO[k] ? `/dashboard/pano/${PANO[k]}/` : null); }
function panoDugme(k, buyuk) {
  const u = panoUrl(k), cls = buyuk ? "pano-dugme buyuk" : "pano-dugme";
  if (!u) return `<span class="${cls} pasif">📊 Pano yok</span>`;
  const dis = u.startsWith("http");
  return `<a class="${cls}" href="${u}"${dis ? ' target="_blank" rel="noopener"' : ""} title="Detay pano">📊 ${buyuk ? "Detay pano" : "Pano"}${dis ? " ↗" : ""}</a>`;
}
async function ozetYukle(taze) {
  if (DEMO) return;
  try {
    const t = await auth.currentUser.getIdToken();
    const r = await fetch(`${OLCUM}dashboardOzet${taze ? "?taze=1" : ""}`, {headers: {Authorization: "Bearer " + t}});
    if (!r.ok) throw new Error("durum " + r.status);
    OZET = await r.json(); OZET_HATA = "";
  } catch (e) { OZET_HATA = "Günlük sayılar şu an çekilemedi."; }
  if (V) { menuCiz(); if (ROTA === "genel") genelCiz(); }
}
/* tablo ve sol menü aynı sırayı kullanır: mağaza kademesi, MindSharp başta, sonra bugün açan / oynayan */
function siraliKodlar() {
  return oyunlar().map(([k]) => k).sort((a, b) => {
    const ma = magazaSira(a), mb = magazaSira(b);
    if (ma !== mb) return ma - mb;
    if (a === "mindsharp") return -1; if (b === "mindsharp") return 1;
    const x = (OZET && OZET.oyunlar[a]) || {}, y = (OZET && OZET.oyunlar[b]) || {};
    return (y.acan || 0) - (x.acan || 0) || (y.oynayan || 0) - (x.oynayan || 0);
  });
}
function menuCiz() {
  const a = (r, t) => `<a href="#${r}" data-r="${r}" class="${ROTA === r ? "secili" : ""}">${esc(t)}</a>`;
  $("menu").innerHTML = a("genel", "🏠 Tüm oyunlar") + a("ortak", "Ortak kurallar") +
    `<div class="baslik">Oyunlar ve uygulamalar</div>` + siraliKodlar().map((k) => [k, V.sema.oyunlar[k]]).map(([k, o]) => a("oyun/" + k, o.ad).replace(">" + esc(o.ad) + "<", `>${ikon(k, "m-ikon")}<span>${esc(o.ad)}</span><`)).join("") +
    `<div class="baslik">Kampanyalar</div>` + a("filmler", "🎬 Tanıtım filmleri") + a("push", "Push kampanyaları") + a("mesajlar", "MindSharp mesajları") +
    `<div class="baslik">Kayıt</div>` + a("gecmis", "Geçmiş");
}
window.addEventListener("hashchange", () => { if (V) goster(location.hash.slice(1) || "genel"); });
function goster(r) {
  ROTA = r || "genel";
  document.querySelectorAll("#menu a").forEach((x) => x.classList.toggle("secili", x.dataset.r === ROTA));
  const [ana, alt] = ROTA.split("/");
  if (ana === "genel") genelCiz();
  else if (ana === "ortak") belgeCiz("ortak");
  else if (ana === "oyun" && V.sema.oyunlar[alt]) belgeCiz(alt);
  else if (ana === "push") pushCiz();
  else if (ana === "filmler") filmlerCiz();
  else if (ana === "mesajlar") mesajlarCiz();
  else if (ana === "gecmis") gecmisCiz();
  else genelCiz();
}

/* ------------------------------------------------------------ genel */
function tarih(ms) { return ms ? new Date(ms).toLocaleString("tr-TR", {dateStyle: "short", timeStyle: "short"}) : "—"; }
const sayiTr = (x) => Number(x || 0).toLocaleString("tr-TR");
function ozetTablo() {
  const gun = OZET ? OZET.gun : new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
  let ms = 0; if (OZET) Object.values(OZET.oyunlar).forEach((v) => { if (v && v.guncelMs > ms) ms = v.guncelMs; });
  const L = siraliKodlar();
  let h = `<div class="ozet-bas"><span>Bugün · ${gun.split("-").reverse().join(".")}${ms ? " · son güncelleme " + new Date(ms).toLocaleTimeString("tr-TR", {hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul"}) : ""}</span>${OZET_HATA ? `<span class="hata-kisa">${esc(OZET_HATA)}</span>` : ""}</div>`;
  h += `<div class="ozet-kutu"><table class="ozet"><thead><tr><th class="sol">Oyun</th><th class="sol">App Store</th><th class="sol">Google Play</th>
    <th>Bugün açan<small>oyunu açan cihaz</small></th><th>Bugün oynayan<small>en az bir bölüm / tur</small></th>
    <th>İlk kez oynayan<small>bugün ilk kez gelen</small></th><th>Eski oyuncu<small>daha önce de gelmiş</small></th><th class="sol">Detay</th></tr></thead><tbody>`;
  L.forEach((k) => {
    const t = V.sema.oyunlar[k], m = magazaOf(k), v = OZET ? OZET.oyunlar[k] : undefined;
    const hucre = (x) => v === undefined ? `<td class="sayi soluk">…</td>` : v === null ? `<td class="sayi soluk">–</td>` : `<td class="sayi">${sayiTr(x)}</td>`;
    h += `<tr><td class="sol"><a class="oyun-ad" href="#oyun/${k}">${ikon(k, "t-ikon")}<span><b>${esc(t.ad)}</b>${NOT[k] ? `<small>${NOT[k]}</small>` : ""}</span></a></td>
      <td class="sol">${rozet(m.ios)}</td><td class="sol">${rozet(m.play)}</td>
      ${hucre(v && v.acan)}${hucre(v && v.oynayan)}${hucre(v && v.yeni)}${hucre(v && v.eski)}
      <td class="sol dugmeler">${panoDugme(k)}<a class="ayar-dugme" href="#oyun/${k}">⚙️ Kontrol</a></td></tr>`;
  });
  return h + `</tbody></table></div><p class="soluk kucuk">Sayılar bugünün (İstanbul saatiyle) cihaz sayısıdır; test cihazları sayılmaz, saatte bir güncellenir. “0” = ölçüm çalışıyor, bugün oyuncu yok. Mağaza rozetlerinin bir kısmında üstüne gelince not görünür.</p>`;
}
function genelCiz() {
  const o = V.belgeler.ortak || {}, kap = o.kapali || {};
  const aktifPush = V.pushKampanyalar.filter((k) => k.durum === "aktif").length;
  let h = `<div class="sayfa-bas"><h2>Tüm oyunlar</h2></div>` + ozetTablo();
  h += `<div class="bolum"><h3 style="margin-top:0">Acil kapatma (tüm oyunlar)</h3><div class="kutu-satir">` +
    V.sema.moduller.map((m) => `<label><input type="checkbox" data-kapat="${m}" ${kap[m] ? "checked" : ""} ${yazabilir() ? "" : "disabled"}> ${MODUL_AD[m]} kapalı</label>`).join("") +
    `</div><div class="eylemler"><button class="ana" id="kapatKaydet" ${yazabilir() ? "" : "disabled"}>Kaydet</button><span class="soluk">Aktif push kampanyası: ${aktifPush}</span></div></div>`;
  h += `<p class="soluk kucuk">Uzak ayar değişiklikleri oyunlara en geç 5 dakikada ulaşır; oyuncu yeni değeri bir sonraki bölüm/turda görür.</p>`;
  $("icerik").innerHTML = h;
  const kb = $("kapatKaydet");
  if (kb) kb.onclick = async () => {
    const t = belgeTaslak("ortak"); t.kapali = {};
    document.querySelectorAll("[data-kapat]").forEach((c) => { if (c.checked) t.kapali[c.dataset.kapat] = true; });
    await belgeKaydet("ortak");
  };
}

/* ------------------------------------------------------------ belge (ortak / oyun) */
function belgeTaslak(oyun) {
  if (!TASLAK[oyun]) {
    const b = kopya(V.belgeler[oyun] || {});
    TASLAK[oyun] = {param: b.param || {}, push: b.push || {}, puan: b.puan || {}, popup: b.popup || {}, reklam: b.reklam || {}, kapali: b.kapali || {},
      kampanyalar: b.kampanyalar || [], not: b.not || "", _surum: b.surum || 0};
  }
  return TASLAK[oyun];
}
function ortakDeger(bolum, ad) {
  const o = (V.belgeler.ortak || {})[bolum] || {};
  if (ad in o) return o[ad];
  const t = V.sema.ortak[bolum].find((x) => x.ad === ad); return t ? t.vars : "";
}
function alanHtml(t, deger, kalitim, yol) {
  const bos = deger === undefined;
  const ph = kalitim !== undefined ? `devralınan: ${Array.isArray(kalitim) ? kalitim.join(",") : kalitim}` : "";
  let inp;
  if (t.tur === "mantik") {
    inp = `<select data-yol="${yol}" ${yazabilir() ? "" : "disabled"}><option value="">${esc(ph || "varsayılan")}</option>
      <option value="true" ${deger === true ? "selected" : ""}>açık</option><option value="false" ${deger === false ? "selected" : ""}>kapalı</option></select>`;
  } else if (t.ad === "izinAni") {
    inp = `<select data-yol="${yol}" ${yazabilir() ? "" : "disabled"}><option value="">${esc(ph || "varsayılan")}</option>` +
      V.sema.izinAnlari.map((a) => `<option ${deger === a ? "selected" : ""}>${a}</option>`).join("") + `</select>`;
  } else {
    const v = bos ? "" : (Array.isArray(deger) ? deger.join(",") : deger);
    inp = `<input data-yol="${yol}" data-tur="${t.tur}" value="${esc(v)}" placeholder="${esc(ph || String(t.vars))}" ${yazabilir() ? "" : "disabled"}>`;
  }
  const sinir = t.min !== null && t.min !== undefined ? `${t.min}–${t.max}` : "";
  return `<label class="param ${bos ? "" : "degisik"}"><span class="ust-satir"><span>${esc(t.etiket)}</span><span class="bilgi">${esc(sinir)}</span></span>${inp}
    <span class="bilgi">kod: ${esc(t.ad)} · varsayılan ${esc(Array.isArray(t.vars) ? t.vars.join(",") : t.vars)}${t.not ? " · " + esc(t.not) : ""}</span></label>`;
}
function belgeCiz(oyun) {
  const ortakMi = oyun === "ortak", tanim = ortakMi ? null : V.sema.oyunlar[oyun], t = belgeTaslak(oyun);
  let h = `${ortakMi ? "<h2>Ortak kurallar</h2>" : `<div class="sayfa-bas oyun-bas">${ikon(oyun, "o-ikon buyuk")}<h2>${esc(tanim.ad)}</h2>${panoDugme(oyun, true)}${oyun === "mindsharp" ? `<a class="ayar-dugme" href="#mesajlar">💬 MindSharp mesajları</a>` : ""}</div>`}<p class="soluk">${ortakMi
    ? "Tüm oyunlara geçerli varsayılanlar ve stüdyo geneli duyurular. Oyun sayfasında doldurulan alan bunu ezer."
    : `Kod <b>${oyun}</b> · ${tanim.motor}${tanim.cocuk ? " · çocuk oyunu: mağaza yönlendiren popup bu oyuna gitmez" : ""}. Boş alan = koddaki/ortak değer.`}</p>`;
  if (!ortakMi) {
    h += `<div class="bolum"><h3 style="margin-top:0">Oyun parametreleri</h3>`;
    if (!tanim.param.length) h += `<p class="soluk">Bu oyun için henüz parametre tanımlı değil. ${esc(tanim.not || "Oyun kodunda parametre adları belirlenince eklenir.")}</p>`;
    const gruplar = [...new Set(tanim.param.map((p) => p.grup))];
    for (const g of gruplar) h += `<h4 class="soluk" style="margin:10px 0 2px">${esc(GRUP_AD[g] || g)}</h4><div class="izgara">` +
      tanim.param.filter((p) => p.grup === g).map((p) => alanHtml(p, t.param[p.ad], undefined, "param." + p.ad)).join("") + `</div>`;
    h += `</div>`;
  }
  for (const [b, bas] of [["push", "Push izni"], ["puan", "Puan isteme"], ["popup", "Popup sınırları"], ["reklam", "Tanıtım filmleri (aynı film hiç tekrar etmez)"]]) {
    h += `<div class="bolum"><h3 style="margin-top:0">${bas}</h3><div class="izgara">` +
      (V.sema.ortak[b] || []).filter((p) => p.tur !== "filmler").map((p) => alanHtml(p, t[b][p.ad], ortakMi ? undefined : ortakDeger(b, p.ad), b + "." + p.ad)).join("") + `</div>` +
      (b === "reklam" ? `<p style="margin:8px 0 0"><a class="ayar-dugme" href="#filmler">🎬 Filmleri gör ve tek tek aç/kapat</a></p>` : "") + `</div>`;
  }
  if (!ortakMi) {
    h += `<div class="bolum"><h3 style="margin-top:0">Bu oyunda acil kapatma</h3><div class="kutu-satir">` +
      V.sema.moduller.map((m) => `<label><input type="checkbox" data-yol="kapali.${m}" ${t.kapali[m] ? "checked" : ""} ${yazabilir() ? "" : "disabled"}> ${MODUL_AD[m]}</label>`).join("") + `</div></div>`;
  }
  h += `<div class="bolum"><h3 style="margin-top:0">Popup / duyuru kampanyaları</h3>${kampanyaTablo(t.kampanyalar, oyun)}
    <div class="eylemler"><button id="kampYeni" ${yazabilir() ? "" : "disabled"}>Yeni kampanya</button></div></div>`;
  h += `<div class="eylemler"><button class="ana" id="belgeKaydet" ${yazabilir() ? "" : "disabled"}>Kaydet</button>
    <button id="belgeOnizle">${ortakMi ? "" : "Oyunun gördüğü JSON"}</button><span class="soluk">Belge sürümü ${t._surum || "yok"}</span></div>
    <div id="belgeHata"></div><div id="belgeOnizleme"></div>`;
  $("icerik").innerHTML = h;
  if (ortakMi) $("belgeOnizle").classList.add("gizli");
  document.querySelectorAll("[data-yol]").forEach((el) => el.addEventListener("change", () => alanOku(oyun, el)));
  $("kampYeni").onclick = () => kampanyaDuzenle(oyun, -1);
  document.querySelectorAll("[data-kamp]").forEach((b) => b.onclick = () => kampanyaDuzenle(oyun, Number(b.dataset.kamp)));
  document.querySelectorAll("[data-kampsil]").forEach((b) => b.onclick = () => {
    if (!confirm("Kampanya silinsin mi? (Kaydet'e basınca uygulanır; geçmişten geri alınabilir)")) return;
    t.kampanyalar.splice(Number(b.dataset.kampsil), 1); belgeCiz(oyun);
  });
  $("belgeKaydet").onclick = () => belgeKaydet(oyun);
  $("belgeOnizle").onclick = async () => {
    try {
      const j = await cagir("kontrolOku", {islem: "onizle", oyun});
      $("belgeOnizleme").innerHTML = `<h3>Kaydedilmiş hali (oyunun indirdiği JSON)</h3><pre>${esc(JSON.stringify(j, null, 2))}</pre>`;
    } catch (e) { bildir(e.message); }
  };
}
function alanOku(oyun, el) {
  const t = belgeTaslak(oyun), [b, ad] = el.dataset.yol.split(".");
  if (b === "kapali") { if (el.checked) t.kapali[ad] = true; else delete t.kapali[ad]; return; }
  const v = el.value.trim();
  if (v === "") delete t[b][ad];
  else if (v === "true" || v === "false") t[b][ad] = v === "true";
  else if (el.dataset.tur === "liste") t[b][ad] = v.split(",").map((x) => Number(x.trim())).filter((x) => x === x);
  else if (el.dataset.tur === "sayi" || el.dataset.tur === "tam") t[b][ad] = Number(v.replace(",", "."));
  else t[b][ad] = v;
  el.closest(".param") && el.closest(".param").classList.toggle("degisik", v !== "");
}
function kampanyaTablo(liste, oyun) {
  if (!liste.length) return `<p class="soluk">Kampanya yok.</p>`;
  return `<table><tr><th>Kimlik</th><th>Tetik</th><th>Başlık</th><th>Hedef</th><th>Tarih</th><th>Durum</th><th></th></tr>` + liste.map((k, i) =>
    `<tr><td>${esc(k.kimlik)}</td><td>${esc(TETIK_AD[k.tetik] || k.tetik)}</td><td>${esc(((k.icerik || {}).tr || {}).baslik)}</td>
    <td>${esc([((k.hedef || {}).oyunlar || []).join(", "), ((k.hedef || {}).plat || []).join("/"), (k.hedef || {}).test ? "yalnız test" : ""].filter(Boolean).join(" · ") || (oyun === "ortak" ? "—" : "bu oyun"))}</td>
    <td>${esc(k.tarih ? `${k.tarih.baslangic || "…"} → ${k.tarih.bitis || "…"}${k.tarih.yillik ? " (her yıl)" : ""}` : "her zaman")}</td>
    <td>${k.kapali ? '<span class="rozet kirmizi">kapalı</span>' : '<span class="rozet yesil">açık</span>'}</td>
    <td><button class="ince" data-kamp="${i}">Düzenle</button> <button class="ince tehlike" data-kampsil="${i}" ${yazabilir() ? "" : "disabled"}>Sil</button></td></tr>`).join("") + `</table>`;
}
async function belgeKaydet(oyun) {
  const t = belgeTaslak(oyun);
  const veri = {param: t.param, push: t.push, puan: t.puan, popup: t.popup, reklam: t.reklam || {}, kapali: t.kapali, kampanyalar: t.kampanyalar};
  if (oyun === "ortak") delete veri.param;
  if (t.not) veri.not = t.not;
  const h = $("belgeHata"); if (h) h.innerHTML = "";
  try {
    const r = await cagir("kontrolYaz", {islem: "kaydet", belge: "uzak_" + oyun, veri, beklenenSurum: t._surum || 0});
    bildir(`Kaydedildi (sürüm ${r.surum}). Oyunlara 5 dakika içinde ulaşır.`, 5);
    await yukle();
  } catch (e) {
    const m = e.durum === 409 ? "Bu belge sen düzenlerken başka biri tarafından değiştirildi. Yenile'ye basıp tekrar dene." : e.message;
    if (h) h.innerHTML = `<div class="hata">${esc(m)}</div>`; else bildir(m, 6);
  }
}

/* ------------------------------------------------------------ popup kampanya duzenleyici */
function kampanyaDuzenle(oyun, i) {
  const t = belgeTaslak(oyun), ortakMi = oyun === "ortak";
  const k = i >= 0 ? kopya(t.kampanyalar[i]) : {kimlik: "", tetik: "oyun_sonu", oncelik: 50, eylem: "kapat", siklik: {omurBoyu: 2, arayDk: 1440},
    hedef: ortakMi ? {oyunlar: []} : {}, icerik: {tr: {ikon: "✨", baslik: "", govde: "", evet: "Tamam", hayir: "Şimdi değil"}, en: {}}};
  const tr = (k.icerik || {}).tr || {}, en = (k.icerik || {}).en || {}, h = k.hedef || {}, tar = k.tarih || {};
  const eylemTur = k.eylem.split(":")[0], eylemDeger = k.eylem.includes(":") ? k.eylem.slice(k.eylem.indexOf(":") + 1) : "";
  const dilAlan = (d, x) => `<label>İkon (emoji)<input data-ic="${d}.ikon" value="${esc(x.ikon)}" maxlength="8"></label>
    <label>Başlık (≤60)<input data-ic="${d}.baslik" value="${esc(x.baslik)}" maxlength="60"></label>
    <label>Metin (≤240)<textarea data-ic="${d}.govde" maxlength="240" style="font-family:inherit;min-height:70px">${esc(x.govde)}</textarea></label>
    <div class="iki"><label>Evet düğmesi<input data-ic="${d}.evet" value="${esc(x.evet)}" maxlength="28"></label>
    <label>Hayır düğmesi<input data-ic="${d}.hayir" value="${esc(x.hayir)}" maxlength="28"></label></div>
    <label>Görsel (https://… ya da assets/…, isteğe bağlı)<input data-ic="${d}.gorsel" value="${esc(x.gorsel)}"></label>`;
  const oyunKutu = ortakMi ? `<label>Hedef oyunlar</label><div class="kutu-satir">` + oyunlar().map(([kk, o]) =>
    `<label><input type="checkbox" data-hoyun="${kk}" ${(h.oyunlar || []).includes(kk) ? "checked" : ""}> ${esc(o.ad)}</label>`).join("") + `</div>` : "";
  pencereAc(`<h2>${i >= 0 ? "Kampanyayı düzenle" : "Yeni popup kampanyası"}</h2>
    <p class="soluk">Kurallar kodda sabit: ilk oturumda, oyun sürerken ve kayıptan sonra popup çıkmaz; oturumda en çok 1. "Şimdi değil" her zaman görünür.</p>
    <div class="iki"><div>
      <div class="iki"><label>Kimlik<input id="kKimlik" value="${esc(k.kimlik)}" placeholder="muhtar-tanit" ${i >= 0 ? "readonly" : ""}></label>
      <label>Öncelik (küçük önce)<input id="kOncelik" type="number" min="0" max="100" value="${esc(k.oncelik ?? 50)}"></label></div>
      <div class="iki"><label>Ne zaman<select id="kTetik">${V.sema.tetikler.map((x) => `<option value="${x}" ${k.tetik === x ? "selected" : ""}>${TETIK_AD[x] || x}</option>`).join("")}</select></label>
      <label>Evet'e basınca<select id="kEylemTur">${[["kapat", "yalnız kapat"], ["ekran", "oyunda ekran aç"], ["oyun", "başka oyunumuzu tanıt"], ["link", "bağlantı aç"]].map(([v, a]) => `<option value="${v}" ${eylemTur === v ? "selected" : ""}>${a}</option>`).join("")}</select></label></div>
      <label id="kEylemDegerL">Değer<input id="kEylemDeger" value="${esc(eylemDeger)}" placeholder="ekran adı / oyun kodu / https://…"></label>
      <div class="iki"><label>Ömür boyu en çok<input id="kOmur" type="number" min="1" max="10" value="${esc((k.siklik || {}).omurBoyu ?? 2)}"></label>
      <label>İki gösterim arası (dk)<input id="kAra" type="number" min="0" value="${esc((k.siklik || {}).arayDk ?? 1440)}"></label></div>
      <div class="uc"><label>Başlangıç<input id="kBas" value="${esc(tar.baslangic)}" placeholder="2026-12-20 ya da 12-20"></label>
      <label>Bitiş<input id="kBit" value="${esc(tar.bitis)}" placeholder="2026-12-31"></label>
      <label>Her yıl<select id="kYillik"><option value="">hayır</option><option value="1" ${tar.yillik ? "selected" : ""}>evet (AA-GG)</option></select></label></div>
      ${oyunKutu}
      <label>Platform</label><div class="kutu-satir">${["ios", "android", "web"].map((p) => `<label><input type="checkbox" data-hplat="${p}" ${(h.plat || []).includes(p) ? "checked" : ""}> ${p}</label>`).join("")}<span class="soluk">(hiçbiri = hepsi)</span></div>
      <div class="uc"><label>Dil<select id="kDil"><option value="">hepsi</option><option value="tr" ${(h.dil || []).join() === "tr" ? "selected" : ""}>yalnız tr</option><option value="en" ${(h.dil || []).join() === "en" ? "selected" : ""}>yalnız en</option></select></label>
      <label>En düşük sürüm<input id="kMin" value="${esc(h.minSurum)}" placeholder="1.2.0"></label><label>En yüksek sürüm<input id="kMax" value="${esc(h.maxSurum)}"></label></div>
      <div class="kutu-satir"><label><input type="checkbox" id="kTest" ${h.test ? "checked" : ""}> Yalnız test cihazlarına</label><label><input type="checkbox" id="kKapali" ${k.kapali ? "checked" : ""}> Kapalı</label></div>
      <label>Koşul (JSON, isteğe bağlı). Gerçekler: ${esc(V.sema.gercekler.join(", "))}<textarea id="kKosul" placeholder='{"toplamOyun":{"min":3},"sonSonuc":{"disinda":["kaybetti"]}}'>${esc(k.kosul ? JSON.stringify(k.kosul) : "")}</textarea></label>
      <label>A/B varyantları (JSON, isteğe bağlı)<textarea id="kVaryant" placeholder='[{"ad":"A","pay":1},{"ad":"B","pay":1,"icerik":{"tr":{"baslik":"…"}}}]'>${esc(k.varyant ? JSON.stringify(k.varyant) : "")}</textarea></label>
      <label>Not (oyunlara gitmez)<input id="kNot" value="${esc(k.not)}" maxlength="200"></label>
    </div><div>
      <div class="sekme"><button class="secili" data-dil="tr">Türkçe</button><button data-dil="en">English</button></div>
      <div id="dil-tr">${dilAlan("tr", tr)}</div><div id="dil-en" class="gizli">${dilAlan("en", en)}<p class="soluk">Boş bırakılan İngilizce alan Türkçesini kullanır.</p></div>
      <div id="kOnizleme"></div>
    </div></div>
    <div id="kHata"></div>
    <div class="eylemler"><button class="ana" id="kTamam" ${yazabilir() ? "" : "disabled"}>Listeye ekle</button><button id="kVazgec">Vazgeç</button>
    <span class="soluk">Listeye ekledikten sonra sayfadaki Kaydet'e bas.</span></div>`);
  const onizle = () => {
    const d = document.querySelector(".sekme .secili").dataset.dil;
    const g = (a) => (document.querySelector(`[data-ic="${d}.${a}"]`).value || (d === "en" ? document.querySelector(`[data-ic="tr.${a}"]`).value : ""));
    const gr = g("gorsel");
    $("kOnizleme").innerHTML = `<div class="onizleme">${gr && /^https:/.test(gr) ? `<img src="${esc(gr)}" alt="">` : `<div class="ik">${esc(g("ikon") || "✨")}</div>`}
      <div class="b">${esc(g("baslik"))}</div><div class="g">${esc(g("govde"))}</div><div class="e">${esc(g("evet") || "Tamam")}</div>${g("hayir") ? `<div class="h">${esc(g("hayir"))}</div>` : ""}</div>`;
  };
  document.querySelectorAll(".sekme button").forEach((b) => b.onclick = () => {
    document.querySelectorAll(".sekme button").forEach((x) => x.classList.toggle("secili", x === b));
    $("dil-tr").classList.toggle("gizli", b.dataset.dil !== "tr"); $("dil-en").classList.toggle("gizli", b.dataset.dil !== "en"); onizle();
  });
  document.querySelectorAll("[data-ic]").forEach((x) => x.addEventListener("input", onizle));
  const eylemGoster = () => $("kEylemDegerL").classList.toggle("gizli", $("kEylemTur").value === "kapat");
  $("kEylemTur").onchange = eylemGoster; eylemGoster(); onizle();
  $("kVazgec").onclick = pencereKapat;
  $("kTamam").onclick = () => {
    try {
      const yeni = {kimlik: $("kKimlik").value.trim(), tur: "kart", tetik: $("kTetik").value, oncelik: Number($("kOncelik").value || 50),
        siklik: {omurBoyu: Number($("kOmur").value || 2), arayDk: Number($("kAra").value || 0)}, icerik: {tr: {}, en: {}}, hedef: {}};
      const et = $("kEylemTur").value; yeni.eylem = et === "kapat" ? "kapat" : et + ":" + $("kEylemDeger").value.trim();
      document.querySelectorAll("[data-ic]").forEach((x) => { const [d, a] = x.dataset.ic.split("."); if (x.value.trim()) yeni.icerik[d][a] = x.value.trim(); });
      if (!Object.keys(yeni.icerik.en).length) delete yeni.icerik.en;
      if ($("kBas").value.trim() || $("kBit").value.trim() || $("kYillik").value) {
        yeni.tarih = {yillik: !!$("kYillik").value}; if ($("kBas").value.trim()) yeni.tarih.baslangic = $("kBas").value.trim(); if ($("kBit").value.trim()) yeni.tarih.bitis = $("kBit").value.trim();
      }
      if (ortakMi) yeni.hedef.oyunlar = [...document.querySelectorAll("[data-hoyun]:checked")].map((x) => x.dataset.hoyun);
      const pl = [...document.querySelectorAll("[data-hplat]:checked")].map((x) => x.dataset.hplat); if (pl.length) yeni.hedef.plat = pl;
      if ($("kDil").value) yeni.hedef.dil = [$("kDil").value];
      if ($("kMin").value.trim()) yeni.hedef.minSurum = $("kMin").value.trim(); if ($("kMax").value.trim()) yeni.hedef.maxSurum = $("kMax").value.trim();
      if ($("kTest").checked) yeni.hedef.test = true;
      if ($("kKapali").checked) yeni.kapali = true;
      if ($("kKosul").value.trim()) yeni.kosul = JSON.parse($("kKosul").value);
      if ($("kVaryant").value.trim()) yeni.varyant = JSON.parse($("kVaryant").value);
      if ($("kNot").value.trim()) yeni.not = $("kNot").value.trim();
      const hatalar = [];
      if (!/^[a-z0-9-]{3,40}$/.test(yeni.kimlik)) hatalar.push("Kimlik: 3–40 küçük harf, rakam, tire");
      if (i < 0 && t.kampanyalar.some((x) => x.kimlik === yeni.kimlik)) hatalar.push("Bu kimlik zaten var");
      if (!yeni.icerik.tr.baslik || !yeni.icerik.tr.govde || !yeni.icerik.tr.evet) hatalar.push("Türkçe başlık, metin ve evet düğmesi zorunlu");
      if (ortakMi && !yeni.hedef.oyunlar.length) hatalar.push("En az bir hedef oyun seç");
      if (hatalar.length) { $("kHata").innerHTML = `<div class="hata">${esc(hatalar.join("\n"))}</div>`; return; }
      if (i >= 0) t.kampanyalar[i] = yeni; else t.kampanyalar.push(yeni);
      pencereKapat(); belgeCiz(oyun); bildir("Listeye eklendi. Kaydet'e basmayı unutma.", 4);
    } catch (e) { $("kHata").innerHTML = `<div class="hata">JSON hatası: ${esc(e.message)}</div>`; }
  };
}

/* ------------------------------------------------------------ push kampanyalari */
function pushOyunlari() { return oyunlar().filter(([, o]) => !o.cocuk); }
function pushCiz() {
  const l = V.pushKampanyalar.slice().sort((a, b) => (b.guncelMs || 0) - (a.guncelMs || 0));
  const kap = (V.belgeler.ortak || {}).kapali || {};
  let h = `<h2>Push kampanyaları</h2><p class="soluk">CRM kuralları aynen geçerli: yerel 23:00–11:00 yok, o gün oynayana yok, oyun başına günde 1 ve 7 günde 3, stüdyo geneli günde 1, %10 kontrol grubu. MindSharp (kendi motoru) ve çocuk oyunları seçilemez. "Tanıtım" türü yalnız "Diğer oyunlarımızdan haberler" rızası veren cihazlara gider.</p>`;
  if (kap.pushKampanya) h += `<div class="hata">Push kampanyaları Genel bakış'ta acil kapatıldı; aktif kampanyalar gönderilmiyor.</div>`;
  h += `<div class="eylemler"><button class="ana" id="pYeni" ${yazabilir() ? "" : "disabled"}>Yeni push kampanyası</button></div>`;
  h += l.length ? `<div class="bolum"><table><tr><th>Kampanya</th><th>Oyunlar</th><th>Tarih / saat</th><th>Durum</th><th>Giden / kontrol</th><th></th></tr>` + l.map((k) => {
    const s = k.sayac || {}, r = {aktif: "yesil", taslak: "sari", durdu: "kirmizi", bitti: ""}[k.durum];
    return `<tr><td><b>${esc(k.ad)}</b><br><span class="soluk">${esc(k.kimlik)} · ${k.tur === "tanitim" ? "tanıtım" : "özellik"}</span></td><td>${esc(k.oyunlar.join(", "))}</td>
      <td>${esc(k.baslangic)} → ${esc(k.bitis)}<br><span class="soluk">yerel ${esc(k.yerelSaat)}</span></td><td><span class="rozet ${r}">${esc(k.durum)}</span>${k.testMs ? "" : '<br><span class="soluk">test edilmedi</span>'}</td>
      <td>${s.gitti || 0} / ${s.kontrol || 0}${s.olu ? `<br><span class="soluk">ölü token ${s.olu}</span>` : ""}</td>
      <td><button class="ince" data-pk="${esc(k.kimlik)}">Aç</button></td></tr>`;
  }).join("") + `</table></div>` : `<p class="soluk">Henüz push kampanyası yok.</p>`;
  $("icerik").innerHTML = h;
  $("pYeni").onclick = () => pushDuzenle(null);
  document.querySelectorAll("[data-pk]").forEach((b) => b.onclick = () => pushDuzenle(V.pushKampanyalar.find((x) => x.kimlik === b.dataset.pk)));
}
function pushDuzenle(k) {
  const yeni = !k, bugun = new Date().toISOString().slice(0, 10);
  k = k ? kopya(k) : {kimlik: "", ad: "", oyunlar: [], tur: "ozellik", segment: {}, metin: {tr: {}, en: {}}, yerelSaat: "19:30", baslangic: bugun, bitis: bugun, gunlukTavan: 2000, durum: "taslak"};
  const sg = k.segment || {}, m = k.metin || {};
  pencereAc(`<h2>${yeni ? "Yeni push kampanyası" : esc(k.ad)}</h2>
    <div class="iki"><div>
      <div class="iki"><label>Kimlik<input id="pKimlik" value="${esc(k.kimlik)}" placeholder="kuzu-yeni-bolumler" ${yeni ? "" : "readonly"}></label><label>Ad<input id="pAd" value="${esc(k.ad)}"></label></div>
      <label>Oyunlar</label><div class="kutu-satir">${pushOyunlari().map(([kk, o]) => `<label><input type="checkbox" data-po="${kk}" ${k.oyunlar.includes(kk) ? "checked" : ""}> ${esc(o.ad)}</label>`).join("")}</div>
      <div class="iki"><label>Tür<select id="pTur"><option value="ozellik">Oyunun kendi özelliği</option><option value="tanitim" ${k.tur === "tanitim" ? "selected" : ""}>Diğer oyunumuzun tanıtımı (rıza gerekir)</option></select></label>
      <label>Yerel gönderim saati<input id="pSaat" value="${esc(k.yerelSaat)}" placeholder="19:30"></label></div>
      <div class="iki"><label>Başlangıç<input id="pBas" type="date" value="${esc(k.baslangic)}"></label><label>Bitiş<input id="pBit" type="date" value="${esc(k.bitis)}"></label></div>
      <h4 class="soluk" style="margin:10px 0 0">Segment</h4>
      <div class="iki"><label>Son gelişten beri gün (en az)<input id="pSgMin" type="number" value="${esc((sg.sonGelisGun || {}).min)}"></label><label>(en çok)<input id="pSgMax" type="number" value="${esc((sg.sonGelisGun || {}).max)}"></label></div>
      <div class="iki"><label>İlerleme / bölüm (en az)<input id="pIlMin" type="number" value="${esc((sg.ilerleme || {}).min)}"></label><label>(en çok)<input id="pIlMax" type="number" value="${esc((sg.ilerleme || {}).max)}"></label></div>
      <div class="iki"><label>Dil<select id="pDil"><option value="">hepsi</option><option value="tr" ${(sg.dil || []).join() === "tr" ? "selected" : ""}>tr</option><option value="en" ${(sg.dil || []).join() === "en" ? "selected" : ""}>en</option></select></label>
      <label>Platform<select id="pPlat"><option value="">hepsi</option><option value="ios" ${(sg.plat || []).join() === "ios" ? "selected" : ""}>ios</option><option value="android" ${(sg.plat || []).join() === "android" ? "selected" : ""}>android</option></select></label></div>
      <div class="iki"><label>Günlük tavan<input id="pTavan" type="number" value="${esc(k.gunlukTavan)}"></label><label>Açılınca ekran (isteğe bağlı)<input id="pEkran" value="${esc(k.ekran)}" placeholder="harita"></label></div>
    </div><div>
      <label>Başlık TR (≤40)<input id="pTrB" maxlength="40" value="${esc((m.tr || {}).baslik)}"></label>
      <label>Metin TR (≤120)<textarea id="pTrG" maxlength="120" style="font-family:inherit">${esc((m.tr || {}).govde)}</textarea></label>
      <label>Başlık EN<input id="pEnB" maxlength="40" value="${esc((m.en || {}).baslik)}"></label>
      <label>Metin EN<textarea id="pEnG" maxlength="120" style="font-family:inherit">${esc((m.en || {}).govde)}</textarea></label>
      ${k.sayac ? `<p class="soluk">Giden ${k.sayac.gitti || 0} · kontrol ${k.sayac.kontrol || 0} · ölü ${k.sayac.olu || 0} · hata ${k.sayac.hata || 0} · son ${tarih(k.sayac.sonMs)}</p>` : ""}
      <p class="soluk">Durum: <b>${esc(k.durum)}</b>${k.testMs ? ` · test ${tarih(k.testMs)}` : " · henüz test edilmedi"}</p>
    </div></div>
    <div id="pHata"></div><div id="pBilgi" class="soluk"></div>
    <div class="eylemler">
      <button class="ana" id="pKaydet" ${yazabilir() ? "" : "disabled"}>Taslak olarak kaydet</button>
      <button id="pTahmin">Kaç kişiye gider?</button>
      <button id="pTest" ${yazabilir() && !yeni ? "" : "disabled"}>Test cihazlarına gönder</button>
      <button id="pAktif" ${yazabilir() && !yeni && k.durum !== "aktif" ? "" : "disabled"}>Etkinleştir</button>
      <button class="tehlike" id="pDur" ${yazabilir() && k.durum === "aktif" ? "" : "disabled"}>Durdur</button>
      <button id="pKapat">Kapat</button></div>`);
  const oku = () => {
    const sayi = (id) => ($(id).value === "" ? undefined : Number($(id).value));
    const r = {kimlik: $("pKimlik").value.trim(), ad: $("pAd").value.trim(), oyunlar: [...document.querySelectorAll("[data-po]:checked")].map((x) => x.dataset.po),
      tur: $("pTur").value, yerelSaat: $("pSaat").value.trim(), baslangic: $("pBas").value, bitis: $("pBit").value,
      gunlukTavan: Number($("pTavan").value || 2000), segment: {}, metin: {tr: {baslik: $("pTrB").value.trim(), govde: $("pTrG").value.trim()}}, durum: k.durum === "aktif" ? "aktif" : (k.durum || "taslak")};
    if ($("pEnB").value.trim()) r.metin.en = {baslik: $("pEnB").value.trim(), govde: $("pEnG").value.trim()};
    if ($("pEkran").value.trim()) r.ekran = $("pEkran").value.trim();
    const a = (mn, mx) => { const o = {}; if (sayi(mn) !== undefined) o.min = sayi(mn); if (sayi(mx) !== undefined) o.max = sayi(mx); return Object.keys(o).length ? o : undefined; };
    const sgg = a("pSgMin", "pSgMax"), il = a("pIlMin", "pIlMax");
    if (sgg) r.segment.sonGelisGun = sgg; if (il) r.segment.ilerleme = il;
    if ($("pDil").value) r.segment.dil = [$("pDil").value]; if ($("pPlat").value) r.segment.plat = [$("pPlat").value];
    return r;
  };
  const hata = (e) => { $("pHata").innerHTML = `<div class="hata">${esc(e.message || e)}</div>`; };
  $("pKapat").onclick = pencereKapat;
  $("pKaydet").onclick = async () => { try { await cagir("kontrolYaz", {islem: "pushKaydet", veri: oku(), yeni}); bildir("Kaydedildi"); pencereKapat(); await yukle(); } catch (e) { hata(e); } };
  $("pTahmin").onclick = async () => { try { const r = await cagir("kontrolYaz", {islem: "pushTahmin", veri: oku()}); $("pBilgi").textContent = `Şu an kurallara uyan alıcı: ${r.aday} (saat penceresi hariç tutuldu; kontrol grubu dahil).`; } catch (e) { hata(e); } };
  $("pTest").onclick = async () => { try { const r = await cagir("kontrolYaz", {islem: "pushTest", kimlik: k.kimlik}); $("pBilgi").textContent = `Test: ${r.cihaz} test cihazı, ${r.gitti} gönderildi, ${r.hata} hata.`; await yukle(); } catch (e) { hata(e); } };
  $("pAktif").onclick = async () => {
    if (!confirm(`"${k.ad}" etkinleştirilsin mi? Kurallara uyan oyunculara ${k.baslangic} – ${k.bitis} arasında, yerel ${k.yerelSaat}'ten sonra gönderilir. Gönderilen bildirim geri alınamaz.`)) return;
    try { await cagir("kontrolYaz", {islem: "pushDurum", kimlik: k.kimlik, durum: "aktif"}); bildir("Etkinleştirildi"); pencereKapat(); await yukle(); } catch (e) { hata(e); }
  };
  $("pDur").onclick = async () => { try { await cagir("kontrolYaz", {islem: "pushDurum", kimlik: k.kimlik, durum: "durdu"}); bildir("Durduruldu"); pencereKapat(); await yukle(); } catch (e) { hata(e); } };
}

/* ------------------------------------------------------------ MindSharp mesajlari */
function mesajlarCiz() {
  const m = V.mesajlar;
  let h = `<h2>MindSharp mesajları</h2><p class="soluk">MindSharp'ın kendi katalog motoru (config/mesajlar). Kayıt biçimi MindSharp kodundaki V518 kataloğudur; eylemler: versus_ac, solo_ac, whatsapp_davet, magaza_ac, pin_ac, koleksiyon_ac, macera_ac, kapat.</p>`;
  if (m && m.kayitlar) h += `<div class="bolum"><table><tr><th>Kimlik</th><th>Tetik</th><th>Başlık</th><th>Eylem</th><th>Durum</th></tr>` + m.kayitlar.map((k) =>
    `<tr><td>${esc(k.kimlik)}</td><td>${esc(k.tetik)}</td><td>${esc((((k.icerik || {}).tr) || {}).baslik)}</td><td>${esc(k.eylem)}</td><td>${k.kapali ? '<span class="rozet kirmizi">kapalı</span>' : '<span class="rozet yesil">açık</span>'}</td></tr>`).join("") + `</table></div>`;
  h += `<div class="bolum"><h3 style="margin-top:0">Ham JSON</h3><textarea id="mJson" style="min-height:380px" ${yazabilir() ? "" : "readonly"}>${esc(JSON.stringify(m || {surum: 0, kayitlar: []}, null, 2))}</textarea>
    <div class="eylemler"><button class="ana" id="mKaydet" ${yazabilir() ? "" : "disabled"}>Kaydet</button><span class="soluk">Sürüm ${m ? m.surum || 0 : "yok"}</span></div><div id="mHata"></div></div>`;
  $("icerik").innerHTML = h;
  $("mKaydet").onclick = async () => {
    try {
      const veri = JSON.parse($("mJson").value);
      const beklenen = (V.mesajlar && V.mesajlar.surum) || 0;
      ["sema", "guncelMs", "yazan"].forEach((x) => delete veri[x]); delete veri.surum;
      const r = await cagir("kontrolYaz", {islem: "kaydet", belge: "mesajlar", veri, beklenenSurum: beklenen});
      bildir(`Kaydedildi (sürüm ${r.surum})`); await yukle();
    } catch (e) { $("mHata").innerHTML = `<div class="hata">${esc(e.message)}</div>`; }
  };
}

/* ------------------------------------------------------------ gecmis */
function gecmisCiz() {
  let h = `<h2>Geçmiş</h2><p class="soluk">Son 60 değişiklik. "Önceki hale dön" o kayıttan önceki sürümü yeni bir kayıt olarak yazar.</p><div class="bolum"><table><tr><th>Zaman</th><th>Belge</th><th>Kim</th><th>İşlem</th><th>Değişen</th><th></th></tr>` +
    V.gecmis.map((g) => `<tr><td>${tarih(g.ms)}</td><td>${esc(g.belge)}</td><td>${esc(g.kim)}</td><td>${esc(g.islem)}</td><td style="max-width:320px">${esc(g.ozet)}</td>
    <td>${/^(uzak_|mesajlar)/.test(g.belge) ? `<button class="ince" data-geri="${esc(g.id)}" ${yazabilir() ? "" : "disabled"}>Önceki hale dön</button>` : ""}</td></tr>`).join("") + `</table></div>`;
  $("icerik").innerHTML = h;
  document.querySelectorAll("[data-geri]").forEach((b) => b.onclick = async () => {
    if (!confirm("Bu değişiklikten önceki hale dönülsün mü?")) return;
    try { const r = await cagir("kontrolYaz", {islem: "geriAl", id: b.dataset.geri}); bildir(`Geri alındı (sürüm ${r.surum})`); await yukle(); } catch (e) { bildir(e.message, 6); }
  });
}

/* ------------------------------------------------------------ tanitim filmleri (MRM katalogu) */
const KATALOG_URL = "https://mindsharp.co/capraz/katalog.json";
let KATALOG = null;
const FILM_GOSTEREN = () => oyunlar().filter(([k]) => k !== "mindsharp");   // MindSharp'a reklam alanı konmaz
function kapaliListe(belge) { const t = belgeTaslak(belge); t.reklam = t.reklam || {}; return (t.reklam.kapaliFilmler = t.reklam.kapaliFilmler || []); }
async function filmlerCiz() {
  $("icerik").innerHTML = "<p class='soluk'>Filmler yükleniyor…</p>";
  try { if (!KATALOG) KATALOG = await (await fetch(KATALOG_URL, {cache: "no-cache"})).json(); }
  catch (e) { $("icerik").innerHTML = `<h2>Tanıtım filmleri</h2><div class="hata">Katalog okunamadı: ${esc(e.message)}</div>`; return; }
  const yaz = yazabilir(), ortakKapali = kapaliListe("ortak"), gosterenler = FILM_GOSTEREN();
  const kap = Number(((TASLAK.ortak || {}).reklam || {}).kisiBasiEnFazla ?? ortakDeger("reklam", "kisiBasiEnFazla"));
  const diziler = (KATALOG.oyunlar || []).filter((o) => (o.dizi || []).length);
  const toplam = diziler.reduce((s, o) => s + o.dizi.length, 0);
  let h = `<div class="sayfa-bas"><h2>🎬 Tanıtım filmleri</h2></div>
    <p class="soluk">Kural: aynı film bir kişiye <b>hiçbir zaman iki kez</b> gösterilmez; bütün filmler bitince o kişiye reklam çıkmaz. Burada her filmi izleyebilir, her yerde ya da oyun oyun kapatabilirsin. Değişiklik oyunlara 5 dakikada ulaşır.</p>
    <div class="bolum film-ust"><div><b>${toplam}</b> film · <b>${diziler.length}</b> dizi yayında</div>
      <label class="film-sinir">Kişi başı en çok (ömür boyu, tüm oyunlar)<input id="fKisi" type="number" min="0" max="100" value="${kap}" ${yaz ? "" : "disabled"}></label>
      <span class="soluk" style="font-size:13px">0 = yalnız film sayısı sınırlar. Oyuna özel sınır o oyunun sayfasında.</span>
      <button class="ana" id="fKaydet" ${yaz ? "" : "disabled"}>Kaydet</button></div>`;
  if (!diziler.length) h += `<p class="soluk">Katalogda yayında film yok.</p>`;
  for (const o of diziler) {
    h += `<div class="bolum"><div class="dizi-bas">${ikon(o.id, "o-ikon")}<div><b>${esc(o.ad)}</b><small>${esc(o.diziAdi || "Dizi")} · ${o.dizi.length} film</small></div></div><div class="filmler">`;
    for (const b of o.dizi) {
      const her = ortakKapali.includes(b.kreatif);
      h += `<div class="film ${her ? "kapali" : ""}" data-film="${esc(b.kreatif)}">
        <video src="${esc((KATALOG.videoTaban || "") + b.video)}#t=1.5" preload="metadata" controls playsinline muted></video>
        <div class="film-ic"><div class="film-ad"><b>${b.bolum}. bölüm</b><code>${esc(b.kreatif)}</code></div>
        <label class="anahtar"><input type="checkbox" data-her="${esc(b.kreatif)}" ${her ? "" : "checked"} ${yaz ? "" : "disabled"}><span></span>${her ? "Hiçbir yerde gösterilmiyor" : "Gösteriliyor"}</label>
        <div class="film-oyunlar" title="Dokun: bu oyunda göster / gösterme">` +
        gosterenler.filter(([k]) => k !== o.id).map(([k, t]) => {
          const kapali = kapaliListe(k).includes(b.kreatif);
          return `<button class="film-oyun ${kapali ? "yok" : ""}" data-fo="${k}" data-fk="${esc(b.kreatif)}" title="${esc(t.ad)}: ${kapali ? "gösterilmiyor" : "gösteriliyor"}" ${yaz && !her ? "" : "disabled"}>${ikon(k, "fo-ikon")}</button>`;
        }).join("") + `</div></div></div>`;
    }
    h += `</div></div>`;
  }
  $("icerik").innerHTML = h;
  const degisti = new Set();
  document.querySelectorAll("[data-her]").forEach((c) => c.onchange = () => {
    const l = kapaliListe("ortak"), k = c.dataset.her, i = l.indexOf(k);
    if (c.checked && i >= 0) l.splice(i, 1); if (!c.checked && i < 0) l.push(k);
    degisti.add("ortak"); const kart = c.closest(".film"); kart.classList.toggle("kapali", !c.checked);
    c.parentElement.lastChild.textContent = c.checked ? "Gösteriliyor" : "Hiçbir yerde gösterilmiyor";
    kart.querySelectorAll("[data-fo]").forEach((x) => x.disabled = !c.checked);
  });
  document.querySelectorAll("[data-fo]").forEach((x) => x.onclick = () => {
    const l = kapaliListe(x.dataset.fo), k = x.dataset.fk, i = l.indexOf(k);
    if (i >= 0) l.splice(i, 1); else l.push(k);
    x.classList.toggle("yok", i < 0); degisti.add(x.dataset.fo);
  });
  $("fKisi") && ($("fKisi").onchange = () => { const v = Number($("fKisi").value); belgeTaslak("ortak").reklam.kisiBasiEnFazla = v; degisti.add("ortak"); });
  $("fKaydet") && ($("fKaydet").onclick = async () => {
    if (!degisti.size) { bildir("Değişiklik yok"); return; }
    $("fKaydet").disabled = true;
    try {
      for (const b of degisti) {
        const t = belgeTaslak(b), veri = {param: t.param, push: t.push, puan: t.puan, popup: t.popup, reklam: t.reklam || {}, kapali: t.kapali, kampanyalar: t.kampanyalar};
        if (b === "ortak") delete veri.param; if (t.not) veri.not = t.not;
        await cagir("kontrolYaz", {islem: "kaydet", belge: "uzak_" + b, veri, beklenenSurum: t._surum || 0});
      }
      bildir(`Kaydedildi (${degisti.size} belge). Oyunlara 5 dakika içinde ulaşır.`, 5); await yukle();
    } catch (e) { bildir(e.durum === 409 ? "Başka biri aynı anda değiştirdi. Yenile'ye basıp tekrar dene." : e.message, 7); $("fKaydet").disabled = false; }
  });
}

/* ------------------------------------------------------------ demo (yalniz localhost ?demo=1) */
let DEMO_V = null;
async function demoCagir(uc, g) {
  if (!DEMO_V) DEMO_V = await (await fetch("demo.json")).json();
  if (uc === "kontrolOku" && g.islem === "onizle") return {sema: 1, oyun: g.oyun, param: (DEMO_V.belgeler[g.oyun] || {}).param || {}};
  if (uc === "kontrolOku") return kopya(DEMO_V);
  if (g.islem === "kaydet") {
    const ad = g.belge.replace(/^uzak_/, ""), eski = DEMO_V.belgeler[ad] || {};
    DEMO_V.belgeler[ad] = {...g.veri, surum: (eski.surum || 0) + 1, guncelMs: Date.now()};
    DEMO_V.gecmis.unshift({id: "d" + Date.now(), belge: g.belge, kim: DEMO_V.email, ms: Date.now(), islem: "kaydet", ozet: Object.keys(g.veri).join(", ")});
    return {ok: true, surum: DEMO_V.belgeler[ad].surum};
  }
  if (g.islem === "pushKaydet") { DEMO_V.pushKampanyalar = DEMO_V.pushKampanyalar.filter((x) => x.kimlik !== g.veri.kimlik).concat({...g.veri, guncelMs: Date.now()}); return {ok: true}; }
  if (g.islem === "pushTahmin") return {aday: 42};
  if (g.islem === "pushTest") return {cihaz: 2, gitti: 2, hata: 0};
  return {ok: true};
}

girisAkisi();
