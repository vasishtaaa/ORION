// Navigation fallback only. Never cache financial data, API requests or login callbacks.
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.mode !== "navigate" ||
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.search
  )
    return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ORION offline</title><body style="font:16px system-ui;color:#fff;background:#090b10;padding:9vw"><main><h1>ORION</h1><p>You’re offline. Reconnect to check the market and review paper orders.</p><a style="color:#f6c099" href="">Try again</a></main></body></html>',
          {
            status: 503,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
              "Content-Security-Policy":
                "default-src 'none'; style-src 'unsafe-inline'",
            },
          },
        ),
    ),
  );
});
