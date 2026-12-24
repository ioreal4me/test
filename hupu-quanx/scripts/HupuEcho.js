// 虎扑开屏广告接口直接返回无广告，不等服务器响应
$done({
  status: "HTTP/1.1 200 OK",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ ad_code: -41, show_type: 0, ads: [] })
});
