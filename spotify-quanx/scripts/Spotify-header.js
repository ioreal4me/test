// Spotify-header.js — Spotify 请求头脚本
// 删除 Spotify 请求中的 if-none-match 头，使响应不走缓存。
const headers = $request.headers || {};
for (const name of Object.keys(headers)) {
  if (name.toLowerCase() === "if-none-match") delete headers[name];
}
$done({ headers });
