// YouTube-header.js — YouTube 响应头脚本
// 删除 YouTube 响应中的 Alt-Svc 头，避免客户端走 QUIC。
const headers = $response.headers || {};
for (const name of Object.keys(headers)) {
  if (name.toLowerCase() === "alt-svc") delete headers[name];
}
$done({ headers });
