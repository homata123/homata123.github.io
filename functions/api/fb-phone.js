// Ada's Feed — Facebook phone lookup proxy (Cloudflare Pages Function)
// Route: /api/fb-phone — runs only on Cloudflare Pages, behind Cloudflare Access.
// POST {phone} forwards the number to fbnumber.com's phone-check endpoint
// (the browser cannot call it directly because of CORS) and returns the
// upstream body untouched, so the page can show the raw response.
// Nothing is stored server-side; the recent-lookup list lives in the
// visitor's own browser (localStorage).

const UPSTREAM = "https://fbnumber.com/wp-json/fbn/v1/phone-check";

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

export async function onRequestPost(context) {
  // Access injects this header after the visitor signs in; without it the
  // request did not come through the Access wall.
  const email = context.request.headers.get("Cf-Access-Authenticated-User-Email");
  if (!email) return json({ error: "not authenticated" }, 403);

  let phone = "";
  try {
    const body = await context.request.json();
    phone = (body.phone || "").toString().replace(/[\s.\-()]/g, "");
  } catch (e) { /* no body */ }
  if (!/^\+?\d{9,15}$/.test(phone)) {
    return json({ error: "số điện thoại không hợp lệ (9-15 chữ số)" }, 400);
  }

  let upstream;
  try {
    upstream = await fetch(UPSTREAM, {
      method: "POST",
      headers: {
        "accept": "*/*",
        "accept-language": "vi-VN,vi;q=0.9,en-US;q=0.6,en;q=0.5",
        "content-type": "application/json",
        "origin": "https://fbnumber.com",
        "referer": "https://fbnumber.com/",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36"
      },
      body: JSON.stringify({ phone: phone, website: "", ts: "" })
    });
  } catch (e) {
    return json({ error: "không kết nối được fbnumber.com: " + e.message }, 502);
  }

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
