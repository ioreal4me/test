// jd_price_ck.js — 京东比价获取脚本
// 获取慢慢买请求的 CK 并存入本地存储，供 jd_price.js 嵌入比价时使用。

async function main() {
  const body = $request.body || "";
  if (body && body.indexOf("c_mmbDevId") !== -1) {
    if (storeGet("manmanbuy_val") !== body) storeSet("manmanbuy_val", body);
    try {
      const fp = fingerprint(body);
      if (storeGet("manmanbuy_fp") !== fp) {
        storeSet("manmanbuy_fp", fp);
        notify("京东比价", "获取慢慢买ck成功🎉");
      }
    } catch (e) {}
  }
  if (body) return { body };
}

function fingerprint(body) {
  const params = {};
  for (const pair of body.split("&")) {
    const i = pair.indexOf("=");
    if (i === -1) continue;
    params[decodeURIComponent(pair.slice(0, i))] = decodeURIComponent(pair.slice(i + 1) || "");
  }
  for (const k of ["t", "token"]) delete params[k];
  return Object.keys(params).sort().map((k) => k + "=" + params[k]).join("&");
}

// 通用接口层：Loon / Surge 用 $persistentStore 与 $notification，Quantumult X 用 $prefs 与 $notify。
function storeGet(key) {
  if (typeof $persistentStore !== "undefined") return $persistentStore.read(key);
  if (typeof $prefs !== "undefined") return $prefs.valueForKey(key);
  return null;
}

function storeSet(key, value) {
  if (typeof $persistentStore !== "undefined") return $persistentStore.write(value, key);
  if (typeof $prefs !== "undefined") return $prefs.setValueForKey(value, key);
  return false;
}

function notify(title, body) {
  if (typeof $notification !== "undefined") $notification.post(title, "", body);
  else if (typeof $notify !== "undefined") $notify(title, "", body);
}

main().then(
  (result) => $done(result || {}),
  (e) => {
    console.log(String((e && e.message) || e));
    $done({});
  }
);
