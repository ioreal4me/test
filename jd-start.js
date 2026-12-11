// 开屏处理：start 接口清开屏配置和广告素材 ID；basicConfig 接口关京东私有加密通道，其余原样放行
function main() {
  try {
    var url = ($request && $request.url) || "";
    var isStart = url.indexOf("functionId=start") !== -1;
    var isBasic = url.indexOf("functionId=basicConfig") !== -1;
    if (!isStart && !isBasic) return $done({});
    var body = $response && typeof $response.body === "string" ? $response.body : "";
    if (!body || body.trim().charAt(0) !== "{") return $done({});
    var obj;
    try { obj = JSON.parse(body); } catch (e) { return $done({}); }
    if (!obj || typeof obj !== "object") return $done({});
    var ch = false;
    if (isStart) {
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
    } else {
      var d = obj.data;
      if (d && typeof d === "object") {
        if (d.JDHttpToolKit && d.JDHttpToolKit.httpdns) {
          if (d.JDHttpToolKit.httpdns.httpdns !== "0") { d.JDHttpToolKit.httpdns.httpdns = "0"; ch = true; }
          if (d.JDHttpToolKit.httpdns.dnsvip) { d.JDHttpToolKit.httpdns.dnsvip = ""; ch = true; }
        }
        if (d.JDHttpToolKit && d.JDHttpToolKit.dnsvipV6 && d.JDHttpToolKit.dnsvipV6.dnsvip_v6) {
          d.JDHttpToolKit.dnsvipV6.dnsvip_v6 = ""; ch = true;
        }
        var fc = d.JDFoundationConfig;
        if (fc && fc.NetworkConfig && fc.NetworkConfig.encryptTransmission !== "0") {
          fc.NetworkConfig.encryptTransmission = "0"; ch = true;
        }
        if (d.JDCronet && typeof d.JDCronet === "object") {
          if ("enc_switch" in d.JDCronet) { delete d.JDCronet.enc_switch; ch = true; }
          if ("enc_businessTask" in d.JDCronet) { delete d.JDCronet.enc_businessTask; ch = true; }
        }
      }
    }
    return $done(ch ? { body: JSON.stringify(obj) } : {});
  } catch (e) {
    return $done({});
  }
}
main();
