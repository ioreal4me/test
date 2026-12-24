// Spotify-gabo.js — Spotify 脚本
// 对 gabo 接口直接返回空的成功响应。
console.log("Auto-generated gabo response");
$done({
  status: "HTTP/1.1 200 OK",
  headers: {
    "cache-control": "no-cache",
    "content-length": "0",
    "server-timing": "edge;dur=666",
    "strict-transport-security": "max-age=31536000",
    "x-content-type-options": "nosniff",
    "alt-svc": 'h3=":443"; ma=2592000,h3-29=":443"; ma=2592000',
    "date": new Date().toUTCString(),
    "server": "envoy",
    "via": "HTTP/2 edgeproxy, 1.1 google"
  },
  body: ""
});
