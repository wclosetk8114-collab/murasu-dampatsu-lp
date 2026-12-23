// 共通：Supabase(管理用RPC) / Stripe / メール / 紹介特典の返金
const SB = "https://cczerefroeveoobdlhoj.supabase.co/rest/v1";
const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNjemVyZWZyb2V2ZW9vYmRsaG9qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc4OTg1NjYsImV4cCI6MjEwMzQ3NDU2Nn0.KsQtf2gYD5EOFYB9Jq-uH8pHI1dVIrUH99J0qkUJy54";
const MAIL_FROM = process.env.MAIL_FROM || "村主悠真×つっちー 講演会事務局 <hello@musubi-kakeizu.com>";
const NOTIFY_TO = process.env.NOTIFY_TO || "w.closet.k8114@gmail.com";
const REPLY_TO = process.env.REPLY_TO || "kyoten.zimukyoku@gmail.com";
const SITE = "https://murasu-dampatsu-lp.vercel.app";
const PRICES = { "11/4 オンライン対談": 0, "12/20 オンライン対談（瞑想）": 0, "12/20 オンライン対談（瞑想・アーカイブのみ）": 0, "11/27 講演会": 6600, "11/27 講演会（オンライン）": 6600, "11/27 講演会＋懇親会セット": 15500, "12/21 虚点": 11000, "12/21 虚点（オンライン）": 11000,
  "冬の通し券（会場）": 24400, "冬の通し券 ライト（会場）": 15800, "冬の通し券 ライト（オンライン）": 15800, "11/4 対談アーカイブ": 1000, "11/27 講演会（アーカイブのみ）": 6600, "12/21 虚点（アーカイブのみ）": 11000 };
// 紹介割：この紹介者経由の申し込みは参加者が1人500円オフ（そのかわり紹介者本人の無料特典はなし）
const normN = (s) => String(s || "").replace(/[\s　]/g, "");
const REF_OFF = { "藤本まどか": 500, "渡辺真緒": 1000, "上野ひかり": 750 };
const NO_REWARD = ["藤本まどか", "渡辺真緒"];
const refOff = (ref) => REF_OFF[normN(ref)] || 0;
const noReward = (name) => NO_REWARD.includes(normN(name));
const ARCH = "11/4 対談アーカイブ", ARCH_PRICE = 1000, ARCH_URL = "https://youtu.be/eV8eeX3alE0";
const PASSES = ["冬の通し券（会場）", "冬の通し券 ライト（会場）", "冬の通し券 ライト（オンライン）"];
const HALF = ["11/27 講演会", "11/27 講演会（オンライン）", "11/27 講演会＋懇親会セット", "11/27 講演会（アーカイブのみ）"].concat(PASSES);
const LIMITS = { "11/27 講演会＋懇親会セット": 30 }; // 2026-12-20 12/21虚点の会場は申し込み制限なし
// 定員の数え方：通し券（会場）はセットと虚点会場を1席ずつ、ライト（会場）は虚点会場を1席使う
const SEAT_USERS = { "11/27 講演会＋懇親会セット": ["11/27 講演会＋懇親会セット", "冬の通し券（会場）"], "12/21 虚点": ["12/21 虚点", "冬の通し券（会場）", "冬の通し券 ライト（会場）"] };
// 通し券は、虚点の会場20席が埋まったあとも+3席まで販売できる
const PASS_EXTRA = 0; // 2026-12-18 追加枠は1席だけにするため0に
const NEEDS = { "冬の通し券（会場）": ["11/27 講演会＋懇親会セット", "12/21 虚点（通し券枠）"], "冬の通し券 ライト（会場）": ["12/21 虚点（通し券枠）"], "11/27 講演会＋懇親会セット": ["11/27 講演会＋懇親会セット"], "12/21 虚点": ["12/21 虚点"] };
// 旧料金（2026-11-03より前の申し込み）の返金計算用
const LEGACY = { "11/27 講演会": 5500, "11/27 講演会（オンライン）": 5500, "11/27 懇親会": 11000 };
const PAIR_OFF = 1500;
const yen = (n) => Number(n).toLocaleString("ja-JP") + "円";
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// 早割：2026/11/6 23:59（日本時間）までの申し込みは、11/27の講演会・セットが1人1,000円オフ
const EARLY_END = new Date("2026-11-06T23:59:59+09:00");
const EARLY_OFF = 1000;
const isEarly = (d) => (d ? new Date(d) : new Date()) <= EARLY_END;
function person(plans, stu, legacy, early) {
  const T = legacy ? Object.assign({}, PRICES, LEGACY) : PRICES;
  const H = legacy ? HALF.concat(["11/27 懇親会"]) : HALF;
  let p = plans.filter((k) => k !== ARCH).reduce((a, k) => a + (stu && H.includes(k) ? (T[k] || 0) / 2 : T[k] || 0), 0);
  if (legacy && plans.includes("11/27 講演会") && plans.includes("11/27 懇親会")) p -= stu ? 750 : 1500;
  if (early && !legacy && plans.some((k) => k.startsWith("11/27"))) p -= EARLY_OFF;
  return Math.max(0, p);
}
// 紹介特典：支払い済みの人を2人以上紹介した人は「11/27 講演会」が無料（セットの人は講演会分を引く）
const LECTURE_PLANS = ["11/27 講演会", "11/27 講演会（オンライン）", "11/27 講演会＋懇親会セット", "11/27 講演会（アーカイブのみ）"].concat(PASSES);
function lectureValue(plans, stu) {
  return (plans || []).some((k) => LECTURE_PLANS.includes(k)) ? (stu ? 3300 : 6600) : 0;
}
async function remaining() {
  const out = {};
  for (const k of Object.keys(LIMITS)) {
    let used = 0;
    for (const u of SEAT_USERS[k] || [k]) { try { used += (await rpc("adm_plan_count", { p_plan: u })) || 0; } catch {} }
    out[k] = Math.max(0, LIMITS[k] - used);
    if (k === "12/21 虚点") out["12/21 虚点（通し券枠）"] = Math.max(0, LIMITS[k] + PASS_EXTRA - used);
  }
  return out;
}

async function rpc(fn, args) {
  const r = await fetch(`${SB}/rpc/${fn}`, { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ p_secret: process.env.ADMIN_SECRET, ...args }) });
  if (!r.ok) throw new Error(fn + " " + r.status);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function stripe(method, path, form) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  const r = await fetch("https://api.stripe.com/v1/" + path, {
    method, headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  if (!r.ok) return null;
  return r.json();
}

async function sendMail(to, subject, html, bcc) {
  const key = (process.env.RESEND_API_KEY || process.env.resend);
  if (!key) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from: MAIL_FROM, to, bcc, reply_to: REPLY_TO, subject, html }),
  });
  return r.ok;
}

// アーカイブ購入者に、支払い確認後にURLを送る（1回だけ）
async function sendArchive(s) {
  const m = s.metadata || {};
  if (m.archive !== "yes" || m.archive_sent === "yes") return;
  await stripe("POST", "checkout/sessions/" + encodeURIComponent(s.id), { "metadata[archive_sent]": "yes" });
  const to = [s.customer_email || (s.customer_details && s.customer_details.email)].concat(m.pair_email ? [m.pair_email] : []).filter(Boolean);
  if (!to.length) return;
  await archiveMail(to, m.name || "");
}
async function archiveMail(to, name) {
  return sendMail(to, "【アーカイブのご案内】11/4 村主悠真×つっちー オンライン対談",
    `<div style="font-family:sans-serif;line-height:1.9;color:#2a2f3a;max-width:560px">
<p>${esc(name)} 様</p>
<p>こんにちは、つっちーです。<br>お申し込みいただき、ありがとうございます。お支払いを確認しました。<br>11/4 オンライン対談のアーカイブをお届けします。</p>
<div style="border:2px solid #b8963e;background:#fbf8f1;padding:16px 20px;margin:16px 0">
<b>▼ アーカイブはこちら</b><br>
<a href="${ARCH_URL}" style="display:inline-block;margin-top:10px;background:#16305a;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">アーカイブを見る</a><br>
<small>${ARCH_URL}</small>
</div>
<p>※ このURLは、ご購入いただいた方だけのご案内です。ほかの方への共有はご遠慮ください。</p>
<p>村主さんがどんな人生を歩み、いま何を見ているのか。そして2027年に向けて、時代はどう変わっていくのか。<br>ゆっくり聴いていただけたらうれしいです。</p>
<p><b>■ この続きは、11/27の講演会のアーカイブで</b><br>11/27の講演会では、村主さんが「時代の構造」から、AI・お金・世界の動き、そして恋愛やパートナーシップまで読み解きました。当日の録画を、アーカイブでご覧いただけます（6,600円）。</p>
<p><b>■ 12/21（月）は、冬の講演シリーズ最終回「虚点」</b><br>見えてきた時代の流れを、自分の仕事・お金・人間関係にどう落とし込むか。村主悠真×つっちーの対談と、仲間との交流の時間です。<br>年明けからは、村主さんに直接会える機会がぐっと減ります。会場は残りわずかです。<br>※ 12/21にお申し込みの方は、11/27のアーカイブが1,100円オフ（5,500円）になります。</p>
<div style="text-align:center;margin:18px 0"><a href="${SITE}" style="display:inline-block;background:#b8963e;color:#fff;text-decoration:none;padding:12px 26px;border-radius:2px;font-weight:bold">12/21のお申し込み・11/27アーカイブはこちら</a><br><small>${SITE}</small></div>
<p>つっちー（結び）</p></div>`, [NOTIFY_TO]);
}

// 11/27のZoom URL：支払いが確認できたら自動で送る（会場・オンライン問わず。1回だけ、11/27 21時半まで）
const ZOOM_1127 = "https://us06web.zoom.us/j/88061309123?pwd=kJ9b0zvKdtJDMMsmcmJpATaAqjttiT.1";
const OPENCHAT = "https://line.me/ti/g2/A6vHp2wI6sO00NYHovnl-rYSg7fXp-voM7pEjQ";
const has1127Live = (labels) => String(labels || "").split(" / ").some((l) => l.includes("11/27") && !l.includes("アーカイブ視聴"));
async function sendZoom(s) {
  const m = s.metadata || {};
  if (m.zoom_sent === "yes" || !has1127Live(m.plans)) return;
  if (Date.now() > new Date("2026-11-27T21:30:00+09:00").getTime()) return;
  await stripe("POST", "checkout/sessions/" + encodeURIComponent(s.id), { "metadata[zoom_sent]": "yes" });
  const to = [s.customer_email || (s.customer_details && s.customer_details.email)].concat(m.pair_email ? [m.pair_email] : []).filter(Boolean);
  if (to.length) await zoomMail(to, m.name || "");
}
async function zoomMail(to, name) {
  return sendMail(to, "【11/27（金）18:00〜】村主悠真 講演会のご案内（会場・Zoom URL）",
    `<div style="font-family:sans-serif;line-height:1.9;color:#2a2f3a;max-width:560px">
<p>${esc(name)} 様</p>
<p>こんにちは、つっちーです。<br>お支払いを確認しました。11/27（金）の講演会のご案内をお送りします。</p>
<div style="border:1px solid #d8cdb6;padding:16px 20px;margin:16px 0">
<b>■ 日時</b><br>11月27日（金）18:00〜21:30<br><br>
<b>■ 会場（会場参加の方）</b><br>秋葉原加藤ビル<br>〒101-0025 東京都千代田区神田佐久間町2-15 秋葉原加藤ビル<br><a href="https://maps.google.com/maps?q=35.6983505,139.7761308&zoom=16">Googleマップで見る</a>
</div>
<div style="border:2px solid #2d8cff;background:#f2f8ff;padding:16px 20px;margin:16px 0">
<b>■ Zoom（オンライン参加の方／会場に来られなくなった場合も）</b><br>
<a href="${ZOOM_1127}" style="display:inline-block;margin-top:10px;background:#2d8cff;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">Zoomに参加する</a><br>
<small>${ZOOM_1127}</small><br>ミーティングID：880 6130 9123<br>パスコード：110419
</div>
<div style="border:1px solid #06c755;background:#f3fcf6;padding:16px 20px;margin:16px 0">
<b>■ LINEオープンチャットにご参加ください</b><br>当日の最新情報やご連絡は、オープンチャットでお知らせします。<br>
<a href="${OPENCHAT}" style="display:inline-block;margin-top:10px;background:#06c755;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">オープンチャットに参加する</a>
</div>
<p>当日お会いできるのを楽しみにしています。</p><p>つっちー（結び）</p></div>`, [NOTIFY_TO]);
}

// 12/21 虚点：支払いが確認できたら、会場住所とZoom URLを自動で送る（1回だけ、12/21 21時まで）
const ZOOM_1221 = "https://us06web.zoom.us/j/88200271510?pwd=XFQiZVf0lPTAvB1v0N25w5fqqRlGWD.1";
const has1221Live = (labels) => String(labels || "").split(" / ").some((l) => (l.includes("12/21") || l.includes("通し券")) && !l.includes("アーカイブ視聴"));
async function send1221(s) {
  const m = s.metadata || {};
  if (m.z1221_sent === "yes" || !has1221Live(m.plans)) return;
  if (Date.now() > new Date("2026-12-21T21:00:00+09:00").getTime()) return;
  await stripe("POST", "checkout/sessions/" + encodeURIComponent(s.id), { "metadata[z1221_sent]": "yes" });
  const to = [s.customer_email || (s.customer_details && s.customer_details.email)].concat(m.pair_email ? [m.pair_email] : []).filter(Boolean);
  if (to.length) await mail1221(to, m.name || "");
}
async function mail1221(to, name) {
  return sendMail(to, "【12/21（月）18:00〜】虚点｜村主悠真 × つっちー 対談のご案内（会場・Zoom URL）",
    `<div style="font-family:sans-serif;line-height:1.9;color:#2a2f3a;max-width:560px">
<p>${esc(name)} 様</p>
<p>こんにちは、つっちーです☺️<br>お申し込みありがとうございます。12/21（月）「虚点｜虚次元×現実創造」のご案内をお送りします。</p>
<div style="border:1px solid #d8cdb6;padding:16px 20px;margin:16px 0">
<b>■ スケジュール</b><br>17:45　開場<br>18:00　村主悠真 × つっちー 対談<br>19:30　交流会（村主さんとグループごとに交流・質問ができます）<br>21:00　終了
</div>
<div style="border:1px solid #d8cdb6;padding:16px 20px;margin:16px 0">
<b>■ 会場（会場でご参加の方）</b><br>東邦深澤ビル 2階（エレベーターあり）<br>東京都文京区湯島2-2-1<br><a href="https://maps.app.goo.gl/QcYB8y4BGE8WJSKBA">Googleマップで見る</a>
</div>
<div style="border:2px solid #2d8cff;background:#f2f8ff;padding:16px 20px;margin:16px 0">
<b>■ Zoom（オンラインでご参加の方）</b><br>
<a href="${ZOOM_1221}" style="display:inline-block;margin-top:10px;background:#2d8cff;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">Zoomに参加する</a><br>
<small>${ZOOM_1221}</small><br>ミーティングID：882 0027 1510<br>パスコード：586033<br><small>※アーカイブは後日お送りします。</small>
</div>
<p>それでは、お会いできるのを楽しみにしております☺️</p><p>つっちー</p></div>`, [NOTIFY_TO]);
}

// 11/27講演会のアーカイブ（アーカイブのみ購入）：支払い確認後にYouTubeのURLを自動で送る（1回だけ）
const ARCH1127_URL = "https://youtube.com/watch?v=-q7l9bw3zdI";
const has1127Arch = (labels) => String(labels || "").split(" / ").some((l) => l.includes("11/27") && l.includes("アーカイブ視聴"));
async function send1127Archive(s) {
  const m = s.metadata || {};
  if (m.arch1127_sent === "yes" || !has1127Arch(m.plans)) return;
  if ((s.created || 0) * 1000 < new Date("2026-12-01T00:00:00+09:00").getTime()) return; // それ以前の購入者には手動で送付済み
  await stripe("POST", "checkout/sessions/" + encodeURIComponent(s.id), { "metadata[arch1127_sent]": "yes" });
  const to = [s.customer_email || (s.customer_details && s.customer_details.email)].concat(m.pair_email ? [m.pair_email] : []).filter(Boolean);
  if (to.length) await archive1127Mail(to, m.name || "");
}
async function archive1127Mail(to, name) {
  return sendMail(to, "【アーカイブのご案内】11/27 村主悠真 講演会",
    `<div style="font-family:sans-serif;line-height:1.9;color:#2a2f3a;max-width:560px">
<p>${esc(name)} 様</p>
<p>こんにちは、つっちーです。<br>お申し込みいただき、ありがとうございます。お支払いを確認しました。<br>11/27 村主悠真 講演会のアーカイブをお届けします。</p>
<div style="border:2px solid #b8963e;background:#fbf8f1;padding:16px 20px;margin:16px 0">
<b>▼ アーカイブはこちら</b><br>
<a href="${ARCH1127_URL}" style="display:inline-block;margin-top:10px;background:#16305a;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">アーカイブを見る</a><br>
<small>${ARCH1127_URL}</small>
</div>
<p>※ このURLは、ご購入いただいた方だけのご案内です。ほかの方への共有はご遠慮ください。</p>
<p>AI・お金・世界の動き、そして恋愛やパートナーシップまで。村主さんが「時代の構造」から読み解いた2時間です。<br>聞いて終わりにせず、気づいたことを一つでも行動に移してみてください。</p>
<p><b>■ 12/21（月）は、冬の講演シリーズ最終回「虚点」</b><br>見えてきた時代の流れを、自分の仕事・お金・人間関係にどう落とし込むか。村主悠真×つっちーの対談と、仲間との交流の時間です。<br>年明けからは、村主さんに直接会える機会がぐっと減ります。会場は残りわずかです。</p>
<div style="text-align:center;margin:18px 0"><a href="${SITE}" style="display:inline-block;background:#b8963e;color:#fff;text-decoration:none;padding:12px 26px;border-radius:2px;font-weight:bold">12/21 虚点の詳細・お申し込み</a><br><small>${SITE}</small></div>
<p>つっちー（結び）</p></div>`, [NOTIFY_TO]);
}

// 12/21 虚点のアーカイブ（アーカイブのみ購入）：支払い確認後に、アーカイブ・資料・関連リンクを自動で送る（1回だけ）
const ARCH1221_URL = "https://us06web.zoom.us/rec/share/dcmrgx00tBY9qPDw_NAwtReon1q5B-O2G0686vxmtn0JeTW-QhSx-WLJUhf8u00.bUYmGbsjyMNczrMQ";
const ARCH1221_PASS = "2Q53Q?zr";
const SLIDES1221 = "https://docs.google.com/presentation/d/1pf__1J4B4fp1kZ6qQ-0P6gxkJatz6ZIO/edit?usp=drivesdk&ouid=112145790981549085637&rtpof=true&sd=true";
const has1221Arch = (labels) => String(labels || "").split(" / ").some((l) => l.includes("12/21") && l.includes("アーカイブ視聴"));
async function send1221Archive(s) {
  const m = s.metadata || {};
  if (m.arch1221_sent === "yes" || !has1221Arch(m.plans)) return;
  if ((s.created || 0) * 1000 < new Date("2026-12-22T17:39:00+09:00").getTime()) return; // それ以前の購入者には手動で送付済み
  await stripe("POST", "checkout/sessions/" + encodeURIComponent(s.id), { "metadata[arch1221_sent]": "yes" });
  const to = [s.customer_email || (s.customer_details && s.customer_details.email)].concat(m.pair_email ? [m.pair_email] : []).filter(Boolean);
  if (to.length) await archive1221Mail(to, m.name || "");
}
const L1221 = [
  ["村主悠真 講義アーカイブ", "これまでの対談・講義を、まとめて学びたい方へ。", "https://archive.yuma-muranushi.jp/"],
  ["Λ瞑想・θ回廊", "村主さんの瞑想を、さらに深く学びたい方へ。", "https://iii-iii.com/la-th/"],
  ["つっちー × 村主㊙プロジェクト", "やりたいことも、ビジョンも、形にする。<br>やりたいことやビジョンはあるけれど、どう形にして、マネタイズにつなげればいいかはまだ見えていない。そんな方のための、2ヶ月限定のオンラインプログラムです。<br>月1回の村主悠真さんのミニグルコンで視座を引き上げ、毎週のZoomでつっちーが具体的な動き方をお伝えします。<br>ひとりではなく、仲間と共に。助け合いながら成長できる2ヶ月です。", "https://business-bootcamp-theta.vercel.app/"],
  ["虚点・講演会 公式LINE", "全国の開催情報や村主関連情報を配信しています。", "https://lin.ee/PJS8mvNW"],
  ["村主悠真 公式YouTube", "動画で村主さんのお話に触れたい方へ。", "https://youtu.be/A8_ahHcLG1Y?si=hSzRYUt3I7mxv4r5"],
  ["虚次元メディア『視座プラス』", "村主さんの視点や考えを、記事で読みたい方へ。", "https://iii-iii.com/i.media/"],
  ["村主悠真 論文サイト", "思想や理論を、さらに深く知りたい方へ。", "https://iii-iii.com/i.fragmenta/"],
  ["iPeace｜世界平和ブランド", "", "https://iii-iii.com/i.peace/"],
  ["遺言プロジェクト", "プロジェクトの詳細はこちら。", "https://iii-iii.com/i.media/yuma-suguri-last-words/"],
  ["瞑想アプリ × コミュニティ「くう（KUU）」", "対談を聞いて「瞑想をやってみたい」と思ったら、今日から始められます。<br>毎日の瞑想タイマーと記録など、アプリとしてひとりで気軽に使えます。", "https://meisou-community.vercel.app/"],
];
async function archive1221Mail(to, name) {
  const nums = "①②③④⑤⑥⑦⑧⑨⑩";
  const links = L1221.map(([t, d, u], i) => `<p>${nums[i]} ${t}<br>${d ? d + "<br>" : ""}<a href="${u.replace(/&/g, "&amp;")}">${u.replace(/&/g, "&amp;")}</a></p>`).join("");
  return sendMail(to, "【アーカイブのご案内】12/21 虚点｜村主悠真 × つっちー 対談",
    `<div style="font-family:sans-serif;line-height:1.9;color:#2a2f3a;max-width:560px">
<p>${esc(name)} 様</p>
<p>こんにちは、つっちーです☺️<br>お申し込みいただき、ありがとうございます。お支払いを確認しました。<br>12/21「虚点｜虚次元×現実創造」のアーカイブをお届けします。</p>
<p>また、虚点の事務局、そして虚次元メディアの管理人として、約1年活動させていただきました。<br>この1年で、たくさんの方と出会い、私自身も成長・進化させていただく機会をたくさんいただきました。<br>出会えた皆さま、本当にありがとうございます！</p>
<p>聞いて終わりにせず、気づきを一つでも、日々の選択や行動にいかしてもらえたらうれしいです🌿</p>
<div style="border:2px solid #b8963e;background:#fbf8f1;padding:16px 20px;margin:16px 0">
<b>■ アーカイブ（取り急ぎ版・約1時間40分）</b><br>
まずは取り急ぎ、録画をお送りします。編集したものは、できしだいあらためてお送りします。<br>
<a href="${ARCH1221_URL}" style="display:inline-block;margin-top:10px;background:#16305a;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">アーカイブを見る</a><br>
<small>${ARCH1221_URL}</small><br>パスコード：${esc(ARCH1221_PASS)}
</div>
<div style="border:1px solid #d8cdb6;padding:16px 20px;margin:16px 0">
<b>■ 当日の資料</b><br><a href="${SLIDES1221.replace(/&/g, "&amp;")}">資料を開く</a>
</div>
<p><small>※ アーカイブと資料は、お申し込みいただいた方だけのご案内です。ほかの方への共有はご遠慮ください。</small></p>
<p><b>■ さらに学びを深めたい方へ</b></p>
${links}
<p>あらためて、ありがとうございました。<br>またどこかでお会いできるのを楽しみにしています☺️</p><p>つっちー</p></div>`, [NOTIFY_TO]);
}

// 決済済みかStripeに確認して、済んでいればDBに記録
async function confirmSession(sessionId) {
  const s = await stripe("GET", "checkout/sessions/" + encodeURIComponent(sessionId));
  if (!s || s.payment_status !== "paid") return false;
  await rpc("adm_mark_paid", { p_session: sessionId });
  await sendArchive(s).catch(() => {});
  await sendZoom(s).catch(() => {});
  await send1221(s).catch(() => {});
  await send1127Archive(s).catch(() => {});
  await send1221Archive(s).catch(() => {});
  return true;
}

// 2人以上（支払い済み）紹介した人が、すでに払っていたら本人分を自動返金
async function runReferralRefunds() {
  const done = [];
  const list = (await rpc("adm_refund_candidates", {})) || [];
  for (const a of list) {
    if (noReward(a.name)) continue;
    const legacy = (a.plans || []).includes("11/27 懇親会") || new Date(a.created_at) < new Date("2026-11-03T00:00:00+09:00");
    const disc = a.referral_discount || 0, refunded = a.refunded_amount || 0;
    const ownFull = a.pair ? Math.max(0, person(a.plans || [], a.student, legacy, isEarly(a.created_at)) - 1500) : (a.total || 0) + disc - ((a.plans || []).includes(ARCH) ? ARCH_PRICE : 0);
    const hasPass = (a.plans || []).some((k) => PASSES.includes(k));
    const full = hasPass && a.referred >= 4;
    const target = full ? ownFull : Math.min(lectureValue(a.plans, a.student), ownFull);
    const delta = target - disc - refunded;
    if (delta <= 0 || !a.stripe_session_id) continue;
    const s = await stripe("GET", "checkout/sessions/" + encodeURIComponent(a.stripe_session_id));
    if (!s || !s.payment_intent) continue;
    const refundAmt = Math.min(delta, (s.amount_total || 0) - refunded);
    if (refundAmt <= 0) continue;
    const rf = await stripe("POST", "refunds", { payment_intent: s.payment_intent, amount: String(refundAmt), "metadata[reason]": full ? "referral_free_pass" : "referral_free" });
    if (!rf || !rf.id) continue;
    await rpc("adm_mark_refunded", { p_id: a.id, p_amount: refundAmt, p_refund: rf.id });
    const what = full ? "冬の通し券の参加費" : "11/27 講演会の参加費";
    const after = full ? "（通し券が無料になります）" : "（講演会が無料になります）";
    await sendMail([a.email], "【紹介特典】参加費を返金しました ─ 2027年をどう生きるか",
      `<div style="font-family:sans-serif;line-height:1.9;color:#2a2f3a;max-width:560px"><p>${esc(a.name)} 様</p>
<p>お知り合いを${a.referred}名ご紹介いただき、ありがとうございます。<br>紹介特典として、${what} <b>${yen(refundAmt)}</b> を返金しました${after}。</p>
<p>カード会社によって、返金の反映まで数日〜1か月ほどかかる場合があります。</p>
<p>当日お会いできるのを楽しみにしています。</p><p>つっちー（結び）</p></div>`, [NOTIFY_TO]).catch(() => {});
    done.push({ id: a.id, amount: refundAmt });
  }
  return done;
}

// あとからペア割：お誘いした人（1人で申し込み済み）に1,500円返金。Stripeの承認待ちになっても二重に依頼しない
async function runPairRefunds() {
  const done = [];
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return done;
  const list = (await rpc("adm_pair_refund_candidates", {})) || [];
  for (const a of list) {
    let mark = null, ok = false;
    try {
      const s = a.stripe_session_id ? await stripe("GET", "checkout/sessions/" + encodeURIComponent(a.stripe_session_id)) : null;
      if (!s || !s.payment_intent) { mark = "manual:no_payment"; }
      else {
        const r = await fetch("https://api.stripe.com/v1/refunds", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ payment_intent: s.payment_intent, amount: String(a.amount), "metadata[reason]": "pair_invite" }).toString() });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.id) { mark = j.id; ok = true; }
        else mark = "pending:" + String((j.error && j.error.message) || r.status).slice(0, 180);
      }
    } catch (e) { mark = "pending:error"; }
    await rpc("adm_done_pair_refund", { p_invite: a.invite_id, p_refund: mark });
    await sendMail([a.email], "【ペア割】1,500円を返金します ─ 2027年をどう生きるか",
      `<div style="font-family:sans-serif;line-height:1.9;color:#2a2f3a;max-width:560px"><p>${esc(a.name)} 様</p>
<p>${esc(a.invitee_name)} 様をお誘いいただき、ありがとうございます。<br>ペア割として、${esc(a.name)} 様のお支払いから <b>${yen(a.amount)}</b> を返金します。</p>
<p>お支払いに使ったカードに返金されます。カード会社によって、反映まで数日〜1か月ほどかかる場合があります。</p>
<p>当日、お二人にお会いできるのを楽しみにしています。</p><p>つっちー（結び）</p></div>`, [NOTIFY_TO]).catch(() => {});
    if (!ok) await sendMail([NOTIFY_TO], `【要対応】ペア割の返金 ${a.name}様 ${yen(a.amount)}`,
      `<p>${esc(a.name)} 様（${esc(a.email)}）へのペア割返金 ${yen(a.amount)} が、自動では完了していません。</p><p>状態：${esc(mark)}</p><p>Stripeのダッシュボードで返金の承認（または手動返金）をお願いします。</p>`).catch(() => {});
    done.push({ invite: a.invite_id, ok, mark });
  }
  return done;
}

module.exports = { mail1221, zoomMail, PAIR_OFF, normN, runPairRefunds, refOff, noReward, archiveMail, ARCH, ARCH_PRICE, SB, SB_KEY, SITE, PRICES, HALF, LIMITS, PASSES, NEEDS, remaining, isEarly, EARLY_OFF, lectureValue, yen, esc, person, rpc, stripe, sendMail, confirmSession, runReferralRefunds };
