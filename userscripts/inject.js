// 网站去广告注入脚本，配合 http_response 类型的脚本配置使用。
// 打开目标网站时把 luestr/userscripts 对应站点的油猴脚本注入页面头部，页面内的广告清理逻辑全部由原脚本执行。
// 原脚本从上游仓库实时拉取并缓存六小时，上游更新广告域名和选择器后会自动跟上，不需要改这个文件。
// 拉取失败时优先用过期缓存，没有缓存就原样放行页面，不会因为脚本拉不到而打不开网站。
// 51吃瓜右下角的地陪浮标已经不在原脚本的选择器覆盖范围内，这里在注入时按文案和固定定位补删。

const SITES = [
  {
    host: "51cg1.com",
    key: "51cg",
    url: "https://raw.githubusercontent.com/luestr/userscripts/main/adblock/51cg_adblock.user.js",
  },
  {
    host: "555k06.com",
    key: "555movie",
    url: "https://raw.githubusercontent.com/luestr/userscripts/main/adblock/555Movie_adblock.user.js",
  },
  {
    host: "mrds66.com",
    key: "mrds",
    url: "https://raw.githubusercontent.com/luestr/userscripts/main/adblock/MRDS_adblock.user.js",
  },
  {
    host: "rou.video",
    key: "rou",
    url: "https://raw.githubusercontent.com/luestr/userscripts/main/adblock/rou_video_adblock.user.js",
  },
];

const CACHE_TTL = 6 * 60 * 60 * 1000;

// 51吃瓜的地陪浮标是右下角固定定位的头像加气泡，气泡文案是地区加地陪字样。
// 原脚本按 #adFloat 等选择器清理已经删不掉它，这里按文案找到它所在的固定定位容器整块删除。
// 只删固定定位容器里的短文案，正文和评论里提到地陪的内容不会被误删。
const EXTRA_51CG = [
  "(function () {",
  "  var KEYWORDS = /地陪|同城约|上门服务/;",
  "  function fixedBox(el) {",
  "    var box = null;",
  "    var node = el;",
  "    while (node && node !== document.body) {",
  "      try { if (getComputedStyle(node).position === 'fixed') box = node; } catch (e) {}",
  "      node = node.parentElement;",
  "    }",
  "    return box;",
  "  }",
  "  function sweep() {",
  "    if (!document.body) return;",
  "    var els = document.querySelectorAll('div,a,section,aside,span');",
  "    for (var i = 0; i < els.length; i++) {",
  "      var text = (els[i].textContent || '').trim();",
  "      if (text.length > 60 || !KEYWORDS.test(text)) continue;",
  "      var box = fixedBox(els[i]);",
  "      if (box) box.remove();",
  "    }",
  "  }",
  "  var pending = false;",
  "  function schedule() {",
  "    if (pending) return;",
  "    pending = true;",
  "    setTimeout(function () { pending = false; sweep(); }, 300);",
  "  }",
  "  try { new MutationObserver(schedule).observe(document, { childList: true, subtree: true }); } catch (e) {}",
  "  var ticks = 0;",
  "  var timer = setInterval(function () { sweep(); if (++ticks >= 75) clearInterval(timer); }, 400);",
  "  sweep();",
  "})();",
  "",
].join("\n");

const EXTRA = {
  "51cg": EXTRA_51CG,
};

// 油猴环境垫片，注入页面后 unsafeWindow 就是页面自己的 window。
// GM_addStyle 在页面里没有这个函数，这里补一个创建 style 元素的实现。
const SHIM = [
  "var unsafeWindow = window;",
  "var GM_addStyle = function (css) {",
  "  var style = document.createElement('style');",
  "  style.textContent = css;",
  "  (document.head || document.documentElement).appendChild(style);",
  "  return style;",
  "};",
  "",
].join("\n");

function siteFor(url) {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch (e) {
    return null;
  }
  for (const site of SITES) {
    if (host === site.host || host.endsWith("." + site.host)) return site;
  }
  return null;
}

// 去掉油猴脚本头部的元信息注释，剩下的代码才能直接在页面里执行。
function stripMetadata(code) {
  return code.replace(/\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==/, "").trim();
}

async function loadUserscript(ctx, site) {
  const cacheKey = "userscript:" + site.key;
  let cached = null;
  try {
    cached = ctx.storage.getJSON(cacheKey);
  } catch (e) {
    cached = null;
  }
  if (cached && cached.code && Date.now() - cached.at < CACHE_TTL) {
    return cached.code;
  }
  try {
    const resp = await ctx.http.get(site.url, { timeout: 8000, credentials: "omit" });
    if (resp.status === 200) {
      const raw = await resp.text();
      if (raw.includes("==UserScript==") && raw.length > 1000) {
        const code = SHIM + stripMetadata(raw);
        try {
          ctx.storage.setJSON(cacheKey, { at: Date.now(), code: code });
        } catch (e) {
          // 缓存写不进去不影响本次注入，下次打开页面再重新拉取。
        }
        return code;
      }
    }
  } catch (e) {
    // 拉取失败时落到下面的过期缓存，两个都没有就放行原页面。
  }
  return cached && cached.code ? cached.code : null;
}

export default async function (ctx) {
  const site = siteFor(ctx.request.url);
  if (!site) return;
  if (ctx.response.status !== 200) return;

  const contentType = (ctx.response.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("text/html")) return;
  // 非 UTF-8 页面转码后会乱码，这类页面直接放行不注入。
  const charset = contentType.match(/charset=([\w-]+)/);
  if (charset && charset[1] !== "utf-8" && charset[1] !== "utf8") return;

  // 只处理浏览器导航的文档响应，接口返回的 HTML 片段不注入。
  const dest = (ctx.request.headers.get("sec-fetch-dest") || "").toLowerCase();
  if (dest && dest !== "document" && dest !== "iframe") return;

  let html = await ctx.response.text();
  // 响应体已经读出来了，后面无论注入成功与否都要把 body 返回去，不能直接透传。
  if (!html || html.includes('data-egern-userscript="' + site.key + '"')) {
    return { body: html };
  }

  const loaded = await loadUserscript(ctx, site);
  if (!loaded) return { body: html };
  // 补删代码在注入时拼到原脚本后面，不进缓存，改补删逻辑不用等缓存过期。
  const code = loaded + (EXTRA[site.key] || "");

  // 页面自带的 CSP 会拦住注入的内联脚本，先把 meta 形式的 CSP 摘掉。
  html = html.replace(/<meta[^>]+http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, "");

  // 代码里出现的闭合标签写法会提前结束注入的 script 元素，注入前统一转义。
  const safeCode = code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
  const tag = '<script data-egern-userscript="' + site.key + '">' + safeCode + "</script>";

  // 注入到 head 最前面，让原脚本在站点脚本之前装好请求和弹窗的拦截钩子。
  if (/<head(?:\s[^>]*)?>/i.test(html)) {
    html = html.replace(/<head(?:\s[^>]*)?>/i, (m) => m + tag);
  } else if (/<html(?:\s[^>]*)?>/i.test(html)) {
    html = html.replace(/<html(?:\s[^>]*)?>/i, (m) => m + tag);
  } else {
    html = tag + html;
  }

  // 响应头形式的 CSP 同样会拦内联脚本，删掉后再把响应返回给浏览器。
  // body 已经改过长度和编码，旧的 content-length 和 content-encoding 一并删掉。
  const headers = ctx.response.headers;
  try {
    headers.delete("content-security-policy");
    headers.delete("content-security-policy-report-only");
    headers.delete("content-length");
    headers.delete("content-encoding");
  } catch (e) {
    // 响应头删不掉时仍返回注入后的 body，页面能打开，只是注入可能被 CSP 拦住。
  }
  return { body: html, headers: headers };
}
