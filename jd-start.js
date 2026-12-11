// 只处理 functionId=start 的开屏配置：清空开屏图片和数据、清掉 callback 里的广告素材 ID，其余原样放行
function main() {
  try {
    var url = ($request && $request.url) || "";
    if (url.indexOf("functionId=start") === -1) return $done({});
    var body = $response && typeof $response.body === "string" ? $response.body : "";
    if (!body || body.trim().charAt(0) !== "{") return $done({});
    var obj;
    try { obj = JSON.parse(body); } catch (e) { return $done({}); }
    if (!obj || typeof obj !== "object") return $done({});
    var ch = false;
    if (Array.isArray(obj.images) && obj.images.length) { obj.images = []; ch = true; }
    if (Array.isArray(obj.data) && obj.data.length) { obj.data = []; ch = true; }
    if ("showTimesDaily" in obj && obj.showTimesDaily !== 0) { obj.showTimesDaily = 0; ch = true; }
    if (typeof obj.callback === "string" && obj.callback.indexOf("adMaterialId") !== -1) {
      try {
        var cb = JSON.parse(obj.callback);
        if (cb && typeof cb === "object" && "adMaterialId" in cb) {
          delete cb.adMaterialId;
          obj.callback = JSON.stringify(cb);
          ch = true;
        }
      } catch (e) {}
    }
    return $done(ch ? { body: JSON.stringify(obj) } : {});
  } catch (e) {
    return $done({});
  }
}
main();
