// 配信停止ページ：GETで確認画面、POSTで停止（メールのリンク先読み込みで勝手に停止されないように）
const { rpc, esc } = require("./_lib");
const page = (body) => `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>配信停止</title>
<style>body{margin:0;background:#0b0b0d;color:#eee;font-family:"Hiragino Mincho ProN","Yu Mincho",serif;line-height:1.9}main{max-width:520px;margin:12vh auto;padding:28px 20px;border:1px solid #b8963e;text-align:center}h1{font-size:20px;color:#d8b45c;letter-spacing:.1em}button{background:#b8963e;color:#111;border:0;padding:12px 28px;font-size:16px;cursor:pointer;margin-top:14px}a{color:#d8b45c}small{color:#aaa}</style></head><body><main>${body}</main></body></html>`;
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  let e = "", t = "";
  try {
    const u = new URL(req.url, "http://x");
    e = (u.searchParams.get("e") || "").trim(); t = (u.searchParams.get("t") || "").trim();
    if (req.method === "POST") {
      let raw = ""; for await (const c of req) raw += c;
      const p = new URLSearchParams(raw); e = (p.get("e") || e).trim(); t = (p.get("t") || t).trim();
    }
  } catch {}
  if (!e || !t) return res.status(400).end(page(`<h1>配信停止</h1><p>リンクが正しくないようです。<br>お手数ですが、メールにご返信ください。</p>`));
  if (req.method !== "POST") {
    return res.status(200).end(page(`<h1>配信停止</h1><p>${esc(e)} への<br>村主悠真×つっちー イベントのご案内メールを停止します。</p>
<form method="post"><input type="hidden" name="e" value="${esc(e)}"><input type="hidden" name="t" value="${esc(t)}"><button type="submit">配信を停止する</button></form><p><small>お申し込み済みのイベントの受付・当日のご連絡は、そのままお届けします。</small></p>`));
  }
  try {
    const ok = await rpc("adm_optout", { p_email: e, p_token: t });
    if (!ok) return res.status(400).end(page(`<h1>配信停止</h1><p>リンクが正しくないようです。<br>お手数ですが、メールにご返信ください。</p>`));
    return res.status(200).end(page(`<h1>配信を停止しました</h1><p>今後、ご案内メールはお送りしません。<br>これまでありがとうございました。</p><p><small>つっちー</small></p>`));
  } catch (err) {
    return res.status(500).end(page(`<h1>配信停止</h1><p>うまく処理できませんでした。<br>お手数ですが、メールにご返信ください。</p>`));
  }
};
