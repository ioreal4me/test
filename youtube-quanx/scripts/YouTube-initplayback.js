// YouTube-initplayback.js — YouTube 脚本
// 对 initplayback 请求直接返回空的成功响应，拦下贴片广告。
$done({
  status: "HTTP/1.1 200 OK",
  headers: { "content-length": "0" },
  body: ""
});
