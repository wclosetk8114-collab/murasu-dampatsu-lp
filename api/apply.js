const { mail1221, zoomMail, PAIR_OFF, normN, refOff, noReward, archiveMail, ARCH, ARCH_PRICE, rpc, PRICES, HALF, LIMITS, PASSES, NEEDS, remaining, person, isEarly, EARLY_OFF, lectureValue } = require("./_lib");
// 申し込み受付：Supabaseに保存 → 確認メール送信（RESEND_API_KEY があるとき）
const SB_URL = "https://cczerefroeveoobdlhoj.supabase.co/rest/v1/event_applications";
const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNjemVyZWZyb2V2ZW9vYmRsaG9qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc4OTg1NjYsImV4cCI6MjEwMzQ3NDU2Nn0.KsQtf2gYD5EOFYB9Jq-uH8pHI1dVIrUH99J0qkUJy54";
const MAIL_FROM = process.env.MAIL_FROM || "村主悠真×つっちー 講演会事務局 <hello@musubi-kakeizu.com>";
const NOTIFY_TO = process.env.NOTIFY_TO || "w.closet.k8114@gmail.com";
const REPLY_TO = process.env.REPLY_TO || "kyoten.zimukyoku@gmail.com";
const ZOOM_1220 = "https://us06web.zoom.us/j/81769078695?pwd=F92kUYXQwSfg7oG3SN5JXbsH6yJbo5.1";
const ZOOM_1104 = "https://us06web.zoom.us/j/81711000222?pwd=lUX2jfPKkPvRgav3HQfdDtWaMmBuja.1";
const LABEL = {
  "11/4 オンライン対談": "11/4（水）20:00〜 オンライン対談【オンライン参加・Zoom】",
  "11/4 対談アーカイブ": "11/4 オンライン対談 アーカイブ【オンライン視聴】",
  "12/20 オンライン対談（瞑想）": "12/20（日）21:30〜 オンライン対談「なぜあの人は、迷わず願いを叶えていくのか。」（瞑想×虚次元）【オンライン参加・Zoom】",
  "12/20 オンライン対談（瞑想・アーカイブのみ）": "12/20（日）オンライン対談「なぜあの人は、迷わず願いを叶えていくのか。」（瞑想×虚次元）アーカイブのみ【アーカイブ視聴】",
  "11/27 講演会（アーカイブのみ）": "11/27（金）講演会 アーカイブのみ【アーカイブ視聴】",
  "12/21 虚点（アーカイブのみ）": "12/21（月）虚点 アーカイブのみ【アーカイブ視聴】",
  "11/27 講演会": "11/27（金）講演会のみ【会場参加・東京都内】",
  "11/27 講演会（オンライン）": "11/27（金）講演会のみ【オンライン参加】",
  "11/27 講演会＋懇親会セット": "11/27（金）講演会＋懇親会セット【会場参加・東京都内】",
  "12/21 虚点": "12/21（月）虚点【会場参加・東京都内】",
  "12/21 虚点（オンライン）": "12/21（月）虚点【オンライン参加】",
  "冬の通し券（会場）": "冬の通し券：11/27 講演会＋懇親会 ＋ 12/21 虚点【会場参加・東京都内】",
  "冬の通し券 ライト（会場）": "冬の通し券 ライト：11/27 講演会 ＋ 12/21 虚点【会場参加・東京都内】",
  "冬の通し券 ライト（オンライン）": "冬の通し券 ライト：11/27 講演会 ＋ 12/21 虚点【オンライン参加】",
};
const lab = (p) => LABEL[p] || p;
const OPENCHAT = "https://line.me/ti/g2/A6vHp2wI6sO00NYHovnl-rYSg7fXp-voM7pEjQ";
const SITE = "https://murasu-dampatsu-lp.vercel.app";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const crypto = require("crypto");
const s = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const yen = (n) => n.toLocaleString("ja-JP") + "円";

// 11/27（講演会・セット・通し券）を申し込んだ人は、11/4アーカイブが無料でついてくる
const gets1127 = (plans) => plans.some((k) => k.startsWith("11/27") || k.startsWith("12/21") || PASSES.includes(k));
// 特別価格リンク（?p=コード）：対象プランだけ1人あたりの固定価格にする（学生割・ペア割・早割はかからない）
const PROMOS = { "tc27free": { "11/27 講演会": 0, "11/27 講演会＋懇親会セット": 5000 }, "tc27invite": { "11/27 講演会": 0, "11/27 講演会＋懇親会セット": 0 } };
function calc(allPlans, pair, stu, pstu, referred, promo) {
  const P = promo || {};
  const plans = allPlans.filter((k) => !(k in P));
  const promoSum = allPlans.filter((k) => k in P).reduce((a, k) => a + P[k], 0) * (pair ? 2 : 1);
  const set = allPlans.includes("11/27 講演会＋懇親会セット");
  const early = isEarly();
  const full = person(plans, stu, false, early);
  const own = pair && plans.length ? Math.max(0, full - 1500) : full;
  const hasPass = plans.some((k) => PASSES.includes(k));
  const discount = hasPass && referred >= 4 ? own : referred >= 2 ? Math.min(lectureValue(plans, stu), own) : 0;
  const partner = pair && plans.length ? Math.max(0, person(plans, pstu, false, early) - 1500) : 0;
  const arch = allPlans.includes(ARCH) && !gets1127(allPlans) ? ARCH_PRICE * (pair ? 2 : 1) : 0;
  return { total: own - discount + partner + arch + promoSum, set, discount, fullPass: hasPass && referred >= 4 && discount > 0 };
}

async function checkout(key, { total, name, email, plans, pair, pair_email, id }) {
  const f = new URLSearchParams();
  f.append("mode", "payment");
  f.append("locale", "ja");
  f.append("customer_email", email);
  f.append("success_url", SITE + "/?paid=1&session_id={CHECKOUT_SESSION_ID}#apply");
  f.append("cancel_url", SITE + "/?cancel=1#apply");
  f.append("expires_at", String(Math.floor(Date.now() / 1000) + 31 * 60));
  f.append("line_items[0][quantity]", "1");
  f.append("line_items[0][price_data][currency]", "jpy");
  f.append("line_items[0][price_data][unit_amount]", String(total));
  f.append("line_items[0][price_data][product_data][name]", "2027年をどう生きるか ─ 村主悠真×つっちー" + (pair ? "（2名）" : ""));
  f.append("line_items[0][price_data][product_data][description]", plans.map(lab).join(" / "));
  f.append("metadata[name]", name);
  f.append("metadata[plans]", plans.map(lab).join(" / "));
  f.append("metadata[pair]", pair ? "yes" : "no");
  f.append("metadata[app_ref]", id);
  if (plans.includes(ARCH) || gets1127(plans)) f.append("metadata[archive]", "yes");
  if (pair && pair_email) f.append("metadata[pair_email]", pair_email);
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" }, body: f.toString(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error("stripe error", r.status, j.error && j.error.message); return { _err: (j.error && (j.error.code || j.error.type)) || String(r.status), _msg: j.error && j.error.message ? String(j.error.message).replace(/sk_[a-z]+_[A-Za-z0-9*]+/g, "sk_***") : "" }; }
  return j;
}

async function sendMail(key, to, subject, html, bcc) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from: MAIL_FROM, to, bcc, reply_to: REPLY_TO, subject, html }),
  });
  return r.ok;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};
  const name = s(b.name, 100), email = s(b.email, 200);
  const plans = Array.isArray(b.plans) ? b.plans.filter((p) => p in PRICES && p !== "11/4 オンライン対談") : [];
  const pair = !!b.pair;
  const pair_name = pair ? s(b.pair_name, 100) : "";
  const pair_email = pair ? s(b.pair_email, 200) : "";
  const referrer = s(b.referrer, 100), ref_code = s(b.ref_code, 100);
  const promoCode = s(b.promo, 40); const promo = PROMOS[promoCode] || null;
  const message = s(b.message, 1000);
  if (!name || !EMAIL_RE.test(email) || !plans.length) return res.status(400).json({ error: "input" });
  // 11/27 22時以降は、11/27の参加・通し券は受け付けない（アーカイブのみ販売）
  if (Date.now() >= new Date("2026-11-27T22:00:00+09:00").getTime() && plans.some((p) => PASSES.includes(p) || (p.startsWith("11/27") && !p.includes("アーカイブのみ")))) return res.status(400).json({ error: "closed1127" });
  if (pair && (!pair_name || !EMAIL_RE.test(pair_email))) return res.status(400).json({ error: "pair" });
  if (plans.filter((p) => PASSES.includes(p)).length > 1) return res.status(400).json({ error: "input" });
  if (plans.some((p) => PASSES.includes(p)) && plans.some((p) => p.startsWith("11/27") || p.startsWith("12/21"))) return res.status(400).json({ error: "input" });
  if (plans.filter((p) => p.startsWith("11/27")).length > 1) return res.status(400).json({ error: "input" });
  if (plans.filter((p) => p.startsWith("12/21")).length > 1) return res.status(400).json({ error: "input" });
  if (plans.filter((p) => p.startsWith("12/20")).length > 1) return res.status(400).json({ error: "input" });
  // 12/20は開催終了（アーカイブはくう公式LINEでプレゼント）
  if (plans.some((p) => p.startsWith("12/20"))) return res.status(400).json({ error: "closed" });
  // 2026-12-23 12/21虚点は開催終了：会場・オンライン・通し券は受け付けない（アーカイブのみ可）
  if (plans.some((p) => p === "12/21 虚点" || p === "12/21 虚点（オンライン）" || PASSES.includes(p))) return res.status(400).json({ error: "closed" });
  const student = !!b.student, pair_student = pair && !!b.pair_student;
  // 定員チェック（セット30名・虚点会場25名）
  const need = pair ? 2 : 1;
  try {
    const rem = await remaining();
    const full = plans.filter((p) => (NEEDS[p] || []).some((k) => rem[k] < need));
    // 上野ひかりさんの紹介（?ref=上野ひかり／紹介者欄）からは、満席でも会場で受け付ける
    const vipRef = /上野ひかり/.test(String((b.ref_code || "") + (b.referrer || "")).replace(/[\s　]/g, ""));
    if (full.length && !vipRef) return res.status(409).json({ error: "full", plans: full, remaining: rem });
  } catch {}
  // 紹介特典：支払い済みの人を2人以上紹介した人は11/27講演会が無料（ページには書かない）
  let referred = 0;
  if (!noReward(name)) { try { referred = Number(await rpc("adm_paid_referral_count", { p_name: name })) || 0; } catch {} }
  const c0 = calc(plans, pair, student, pair_student, referred, promo);
  const { set, discount, fullPass } = c0;
  const rOff = plans.some((k) => k.startsWith("11/27") || k.startsWith("12/21") || PASSES.includes(k)) ? refOff(ref_code || referrer) : 0;
  // あとからペア割：1人で申し込み済み（支払い済み）の人の名前を紹介者欄に書くと、申し込み者は1,500円オフ（紹介した人にも1,500円返金）
  let pairInviter = null;
  if (!pair && referrer && plans.some((k) => k.startsWith("11/27") || k.startsWith("12/21") || PASSES.includes(k))) {
    const cands = referrer.split(/[、,，・\/／\n]+/).map((x) => x.replace(/(さん|ちゃん|様|さま|くん)$/, "").trim()).filter(Boolean).slice(0, 4);
    for (const c of cands) {
      if (normN(c) === normN(name)) continue;
      try { const r = await rpc("adm_pair_inviter", { p_name: c, p_email: email }); if (r && r[0]) { pairInviter = r[0]; break; } } catch {}
    }
  }
  const pOff = pairInviter ? PAIR_OFF : 0;
  // 11/27終了後：12/21に申し込んだ人（同時申し込み・申し込み済み）は、11/27アーカイブが1,100円オフ
  let d1221 = 0;
  if (Date.now() >= new Date("2026-11-27T22:00:00+09:00").getTime() && plans.includes("11/27 講演会（アーカイブのみ）")) {
    let ok = plans.some((k) => k.startsWith("12/21") && !k.includes("アーカイブのみ"));
    if (!ok) { try { ok = !!(await rpc("adm_has_1221", { p_email: email })); } catch {} }
    if (ok) d1221 = 1100 * (pair ? 2 : 1);
  }
  const total = Math.max(0, c0.total - rOff * (pair ? 2 : 1) - pOff - d1221);
  const free = discount > 0;

  // 有料ならStripeの決済画面をつくる（STRIPE_SECRET_KEY があるとき）
  let session = null;
  const skey = process.env.STRIPE_SECRET_KEY;
  if (skey && total > 0) {
    session = await checkout(skey, { total, name, email, plans, pair, pair_email, id: Date.now().toString(36) });
    if (!session || session._err) return res.status(502).json({ error: "stripe", code: session && session._err, detail: session && session._msg });
  }

  const pay_token = crypto.randomUUID();
  const row = { pay_token, event_key: "murasu-2026winter", name, email, plans, pair, pair_name: pair_name || null, pair_email: pair_email || null,
    referrer: referrer || null, ref_code: ref_code || null, message: (promo ? `[特別価格:${promoCode}] ` : "") + (message || "") || null, total, student, pair_student, free_by_referral: free, referral_discount: discount, stripe_session_id: session ? session.id : null };
  const ins = await fetch(SB_URL, { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(row) });
  if (!ins.ok) return res.status(500).json({ error: "save" });
  if (pairInviter) { try { await rpc("adm_add_pair_invite", { p_inviter: pairInviter.id, p_token: pay_token }); } catch {} }

  if (!session && gets1127(plans)) { try { await archiveMail(pair ? [email, pair_email] : [email], name); } catch {} }
  if (!session && plans.some((k) => (k.startsWith("11/27") && !k.includes("アーカイブのみ")) || PASSES.includes(k)) && Date.now() < new Date("2026-11-27T21:30:00+09:00").getTime()) { try { await zoomMail(pair ? [email, pair_email] : [email], name); } catch {} }
  if (!session && plans.some((k) => (k.startsWith("12/21") && !k.includes("アーカイブのみ")) || PASSES.includes(k)) && Date.now() < new Date("2026-12-21T21:00:00+09:00").getTime()) { try { await mail1221(pair ? [email, pair_email] : [email], name); } catch {} }
  const key = (process.env.RESEND_API_KEY || process.env.resend);
  let mailed = false;
  if (key) {
    const list = plans.map((p) => `<li>${esc(lab(p))}（${promo && p in promo ? (promo[p] ? yen(promo[p]) : "無料") + "・特別価格" : p === ARCH && gets1127(plans) ? "無料・特典" : PRICES[p] ? yen(student && HALF.includes(p) ? PRICES[p] / 2 : PRICES[p]) : "無料"}）</li>`).join("");
    const early = isEarly() && plans.some((p) => p.startsWith("11/27"));
    const extra = [promo && plans.some((k) => k in promo) ? "特別価格" : "", rOff ? `紹介割（1人${rOff}円オフ）` : "", pOff ? `ペア割（${pairInviter.name}様とペア・1,500円オフ）` : "", d1221 ? "12/21申込特典（11/27アーカイブ1,100円オフ）" : "", free ? (fullPass ? "紹介特典（通し券 無料）" : "紹介特典（11/27 講演会 無料）") : "", early ? "早割（11/27 1人1,000円オフ）" : "", student ? "学生半額" : "", pair_student ? "同伴者 学生半額" : "", pair ? "ペア割（1人1,500円オフ）" : ""].filter(Boolean).join("／");
    const body = `<div style="font-family:sans-serif;line-height:1.9;color:#2a2f3a;max-width:560px">
<p>${esc(name)} 様</p>
<p>「2027年をどう生きるか ─ 村主悠真 × つっちー」にお申し込みいただき、ありがとうございます。<br>以下の内容で受け付けました。</p>
${session ? `<div style="border:2px solid #b8963e;background:#fbf8f1;padding:18px 20px;margin:16px 0;text-align:center">
<b style="font-size:16px">お支払いがまだお済みでない方へ</b><br>
<span style="font-size:14px">下のボタンから、カードでお支払いいただけます。</span><br>
<a href="${SITE}/api/pay?t=${pay_token}" style="display:inline-block;margin:12px 0 6px;background:#16305a;color:#fff;text-decoration:none;padding:14px 32px;border-radius:4px;font-size:17px;font-weight:bold">カードで支払う（${yen(total)}）</a><br>
<small style="color:#666">ボタンはいつ押しても使えます。お支払いが済んだ方は、このご案内は不要です。<br>お支払いが完了するまで、お申し込みは確定しません。</small>
</div>` : ""}
<div style="border:1px solid #d8cdb6;padding:16px 20px;margin:16px 0">
<b>参加する回</b><ul style="margin:6px 0 10px">${list}</ul>
${pair ? `<b>一緒に参加する方</b><br>${esc(pair_name)} 様<br><br>` : ""}
${referrer ? `<b>紹介者</b><br>${esc(referrer)}<br><br>` : ""}
<b>合計</b>：${yen(total)}${pair ? "（2人分）" : ""}${extra ? `<br><small>${extra} 適用</small>` : ""}
</div>
${plans.includes(ARCH) || gets1127(plans) ? `<p><b>11/4 対談アーカイブについて</b><br>${gets1127(plans) ? "12/21（または11/27）にお申し込みの方には、11/4対談のアーカイブを無料でプレゼントしています。" : ""}お支払いを確認したあと、アーカイブのURLをメールでお送りします。</p>` : ""}${plans.some((p) => p.includes("アーカイブのみ")) ? `<p><b>アーカイブについて</b><br>イベント終了後、アーカイブの準備ができしだい、視聴URLをメールでお送りします。</p>` : ""}${plans.some((p) => (p.startsWith("11/27") && !p.includes("オンライン") && !p.includes("アーカイブ")) || p === "冬の通し券（会場）" || p === "冬の通し券 ライト（会場）") ? `<div style="border:1px solid #d8cdb6;padding:14px 18px;margin:14px 0"><b>11/27（金）の会場</b><br>秋葉原加藤ビル<br>〒101-0025 東京都千代田区神田佐久間町2-15<br><a href="https://maps.google.com/maps?q=35.6983505,139.7761308&zoom=16">Googleマップで見る</a></div>` : ""}<p>（11/27は18:00〜21:30、12/21は18:00〜21:00。12/21の会場の詳細は、あらためてご連絡します）</p>
${plans.includes("11/4 オンライン対談") ? `<div style="border:2px solid #2d8cff;background:#f2f8ff;padding:16px 20px;margin:16px 0">
<b>11/4（水）20:00〜 オンライン対談の参加URL（Zoom）</b><br>
当日はこちらから入室してください。<br>
<a href="${ZOOM_1104}" style="display:inline-block;margin-top:10px;background:#2d8cff;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">Zoomに参加する</a><br>
<small>${ZOOM_1104}</small><br>
<small>ミーティングID：817 1100 0222</small>
</div>` : ""}
${plans.includes("12/20 オンライン対談（瞑想）") ? `<div style="border:2px solid #2d8cff;background:#f2f8ff;padding:16px 20px;margin:16px 0">
<b>12/20（日）21:30〜 オンライン対談「なぜあの人は、迷わず願いを叶えていくのか。」の参加URL（Zoom）</b><br>
当日はこちらから入室してください。<br>
<a href="${ZOOM_1220}" style="display:inline-block;margin-top:10px;background:#2d8cff;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">Zoomに参加する</a><br>
<small>${ZOOM_1220}</small><br>
<small>ミーティングID：817 6907 8695／パスコード：536387</small><br>
<small>当日参加の方にも、あとからアーカイブをお送りします。</small>
</div>` : ""}${plans.includes("12/20 オンライン対談（瞑想・アーカイブのみ）") ? `<div style="border:2px solid #2d8cff;background:#f2f8ff;padding:16px 20px;margin:16px 0">
<b>12/20（日）オンライン対談「なぜあの人は、迷わず願いを叶えていくのか。」アーカイブについて</b><br>
対談のあと、アーカイブ（録画）のURLをこのメールアドレスにお送りします。
</div>` : ""}${plans.some((p) => p.startsWith("12/20")) ? `<div style="border:2px solid #06c755;background:#f3fcf6;padding:16px 20px;margin:16px 0">
<b>公式LINE特典：瞑想タイプ診断</b><br>
4つの質問で、あなたに合う瞑想のやり方がわかります。<br>公式LINEに登録すると、診断のページが届きます。<br>
<a href="https://lin.ee/qWZuRXs" style="display:inline-block;margin-top:10px;background:#06c755;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">公式LINEに登録する</a><br>
<small>https://lin.ee/qWZuRXs</small>
</div>
${plans.some((p) => p.startsWith("12/21")) ? "" : `<div style="border:2px solid #b8963e;background:#fbf8f1;padding:16px 20px;margin:16px 0">
<b>翌日 12/21（月）は「虚点」へ</b><br>
12/20で聞いた瞑想と虚次元の話を、自分の仕事・お金・人間関係にどう形として落とすか。村主悠真 × つっちーの対談と交流会で、2027年の一歩まで言葉にします。<br>
18:00〜21:00／東京都内の会場・オンライン（アーカイブあり）<br>
<a href="${SITE}/#apply" style="display:inline-block;margin-top:10px;background:#16305a;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">12/21の詳細・お申し込み</a>
</div>`}
<div style="border:1px solid #9cc6ee;background:#eef5fc;padding:16px 20px;margin:16px 0">
<b>瞑想アプリ × コミュニティ「くう（KUU）」</b><br>
静けさにもどる。視座が、ひらく。<br>
毎日の瞑想タイマーと記録、瞑想するほど育つ竜など、アプリとしてひとりで気軽に使えます。無料ではじめられます。<br>
仲間と一緒に続けたくなったら、みんなでの瞑想や月1回の思想講座など、コミュニティにも参加できます。<br>
<a href="https://meisou-community.vercel.app/" style="display:inline-block;margin-top:10px;background:#3b6db5;color:#fff;text-decoration:none;padding:10px 22px;border-radius:999px">くう（KUU）を無料でつかってみる</a><br>
<small>https://meisou-community.vercel.app/</small>
</div>` : ""}
${plans.some((p) => !p.startsWith("12/20")) ? `<div style="border:1px solid #06c755;background:#f3fcf6;padding:16px 20px;margin:16px 0">
<b>LINEオープンチャットにご参加ください</b><br>
「村主悠真×つっちー｜11/4 20時〜オンライン｜11/27夜 講演会＆懇親会｜12/21夜 虚点」<br>
会場・時間のお知らせ、当日の案内はこちらで発信します。<br>
<a href="${OPENCHAT}" style="display:inline-block;margin-top:10px;background:#06c755;color:#fff;text-decoration:none;padding:10px 22px;border-radius:2px">オープンチャットに参加する</a><br>
<small>${OPENCHAT}</small>
</div>
<div style="border:1px solid #d8cdb6;padding:16px 20px;margin:16px 0">
<b>■ 村主悠真 各種プロジェクト</b><br>
当日までに見ておくと、お話の理解がぐっと深まるのでおすすめです。<br>今のあなたに響く入口から、村主悠真の世界に触れてみてください。
<ol style="margin:8px 0 0;padding-left:1.4em"><li style="margin:6px 0">Λ瞑想・θ回廊などの村主悠真関連PJ告知用ΩLINE<br><a href="https://index.yuma-muranushi.jp/line/open/BeSzTQHJdaun">https://index.yuma-muranushi.jp/line/open/BeSzTQHJdaun</a></li><li style="margin:6px 0">虚点・講演会公式LINE（村主プロジェクト診断や全国の開催情報を配信中）<br><a href="https://lin.ee/PJS8mvNW">https://lin.ee/PJS8mvNW</a></li><li style="margin:6px 0">村主悠真公式YouTubeチャンネル<br><a href="https://youtu.be/A8_ahHcLG1Y?si=hSzRYUt3I7mxv4r5">https://youtu.be/A8_ahHcLG1Y?si=hSzRYUt3I7mxv4r5</a></li><li style="margin:6px 0">虚次元メディア『視座プラス』（構造視力を養うメディア）<br><a href="https://iii-iii.com/i.media/">https://iii-iii.com/i.media/</a></li><li style="margin:6px 0">村主悠真論文サイト（虚数拡張理論を基に論文を更新中）<br><a href="https://iii-iii.com/i.fragmenta/">https://iii-iii.com/i.fragmenta/</a></li><li style="margin:6px 0">iPeace（世界平和ブランド）<br><a href="https://iii-iii.com/i.peace/">https://iii-iii.com/i.peace/</a></li></ol>
</div>` : ""}
<p>イベントページ：<a href="${SITE}">${SITE}</a></p>
<p>ご不明な点は、このメールにそのまま返信してください。</p>
<p>つっちー（結び）</p></div>`;
    const kinds = [...new Set(plans.map((p) => lab(p).match(/【(.+?)】/)[1].replace(/・.*/, "")))].join("・");
    const subject = `【お申し込み受付】2027年をどう生きるか ─ 村主悠真 × つっちー（${kinds}）`;
    const to = pair ? [email, pair_email] : [email];
    try { mailed = await sendMail(key, to, subject, body, [NOTIFY_TO]); } catch { mailed = false; }
    // 11/4 オンライン対談の申し込み者に、Zoom案内メールを別送（11/3までは「明日」、11/4当日は「今日」。11/5以降は送らない）
    if (plans.includes("11/4 オンライン対談")) {
      const jst = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      if (jst <= "2026-11-04") {
        const D = jst === "2026-11-04" ? "今日" : "明日";
        const zsub = `【${D}20時〜】村主悠真 × つっちー オンライン対談のご案内（Zoom URL）`;
        const zbody = `<div style="font-family:sans-serif;line-height:1.9;color:#2a2f3a;max-width:560px">
<p>こんにちは、つっちーです。</p>
<p>このたびは「2027年をどう生きるか ─ 村主悠真 × つっちー」オンライン対談にお申し込みいただき、本当にありがとうございます。</p>
<p>いよいよ${D}、冬の講演シリーズがスタートします。<br>村主さんがどんな人生を歩み、いま何を見ているのか。そして2027年に向けて、時代はどう変わっていくのか。<br>私自身、聴きたいことがたくさんあって、今からとても楽しみにしています。</p>
<p>当日の参加方法をお送りしますね。</p>
<p>━━━━━━━━━━<br>■ 日時<br>2026年11月4日（水）20:00〜</p>
<p>■ 参加URL（Zoom）<br><a href="${ZOOM_1104}">${ZOOM_1104}</a><br>ミーティングID：817 1100 0222<br>━━━━━━━━━━</p>
<p>お時間になりましたら、上のURLから気軽に入ってください。<br>カメラのオン・オフは自由です。お茶でも飲みながら、リラックスしてご参加いただけたらうれしいです。</p>
<p>当日ご都合が合わなくなった方も、あとからアーカイブでご覧いただけます。<br>ただ、その場でしか生まれない空気や質問のやりとりもあるので、ぜひリアルタイムでお会いできたらうれしいです。</p>
<p>★ 11/27の講演会の早割は、11/6（金）23:59まで<br>講演会・セットが1,000円オフになります。<br>対談を聴いて「もっと深く聴いてみたい」と思ったら、ぜひこちらもご覧ください。<br><a href="${SITE}">${SITE}</a></p>
<p>${D === "今日" ? "今夜" : "明日の夜"}、画面越しにお会いできるのを心から楽しみにしています。</p>
<p>つっちー</p></div>`;
        try { await sendMail(key, pair ? [email, pair_email] : [email], zsub, zbody); } catch {}
      }
    }
    // 紹介経由の申し込みは、事務局あてに別途お知らせ（件名で紹介者がわかる）
    const refBy = ref_code || referrer;
    if (refBy) {
      const note = `<div style="font-family:sans-serif;line-height:1.8;color:#2a2f3a"><p><b>紹介経由の申し込みがありました</b></p>
<p>紹介者：${esc(refBy)}${ref_code ? "（専用リンク経由）" : "（フォームに記入）"}<br>申し込み者：${esc(name)} 様（${esc(email)}）<br>${pair ? `同伴者：${esc(pair_name)} 様<br>` : ""}参加する回：<br>${plans.map((p) => "・" + esc(lab(p))).join("<br>")}<br>合計：${yen(total)}${session ? "（カード決済待ち→支払い後に確定）" : ""}</p></div>`;
      try { await sendMail(key, [NOTIFY_TO], `【紹介：${refBy}】${name}様が申し込みました（${[...new Set(plans.map((p) => lab(p).match(/【(.+?)】/)[1].replace(/・.*/, "")))].join("・")}）`, note); } catch {}
    }
  }
  return res.status(200).json({ ok: true, mailed, checkout_url: session ? session.url : null });
};
