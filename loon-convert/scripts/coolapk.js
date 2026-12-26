// coolapk.js — 酷安广告过滤脚本
// 按接口清理广告卡片和推广入口，逻辑与模块版的 jq 过滤一致。
// 通用 $ API 版：Loon / Surge / Quantumult X 及兼容层均可运行。

(function () {
  var url = ($request && $request.url) || '';
  var obj;
  try {
    obj = JSON.parse($response.body);
  } catch (_) {
    $done({});
    return;
  }
  if (!obj || typeof obj !== 'object') {
    $done({});
    return;
  }

  function isArray(v) { return Array.isArray(v); }
  function filterEntities(item, keep) {
    if (item && isArray(item.entities)) item.entities = item.entities.filter(keep);
  }

  try {
    if (url.indexOf('/v6/feed/detail') >= 0) {
      var data = obj.data;
      if (data && typeof data === 'object') {
        if (isArray(data.hotReplyRows)) data.hotReplyRows = data.hotReplyRows.filter(function (r) { return r && r.id; });
        if (isArray(data.topReplyRows)) data.topReplyRows = data.topReplyRows.filter(function (r) { return r && r.id; });
        data.detailSponsorCard = [];
        data.include_goods = [];
        data.include_goods_ids = [];
      }
    } else if (url.indexOf('/v6/feed/replyList') >= 0) {
      if (isArray(obj.data) && obj.data.length > 0) {
        obj.data = obj.data.filter(function (r) { return r && r.id; });
      }
    } else if (url.indexOf('/v6/main/dataList') >= 0) {
      if (isArray(obj.data) && obj.data.length > 0) {
        obj.data = obj.data.filter(function (item) {
          return item && item.entityTemplate !== 'sponsorCard' && item.title !== '精选配件';
        });
      }
    } else if (url.indexOf('/v6/page/dataList') >= 0) {
      if (isArray(obj.data) && obj.data.length > 0) {
        var dropIds = [36104, 24309, 12889, 21063, 35730, 35846, 28374, 28375, 27332, 20090, 28773, 29343, 21106];
        obj.data = obj.data.filter(function (item) {
          return item && item.title !== '话题热议' && item.title !== '酷安热搜'
            && item.entityTemplate !== 'imageScaleCard' && item.entityTemplate !== 'sponsorCard'
            && dropIds.indexOf(item.entityId) < 0;
        });
        obj.data.forEach(function (item) {
          filterEntities(item, function (e) { return e && e.title !== '睡个好觉需要什么？'; });
        });
      }
    } else if (url.indexOf('/v6/main/indexV8') >= 0) {
      if (isArray(obj.data)) {
        var dropIndexIds = [8639, 29349, 33006, 32557, 28621];
        obj.data = obj.data.filter(function (item) {
          return item && item.entityTemplate !== 'sponsorCard'
            && item.entityTemplate !== 'imageCarouselCard_1'
            && dropIndexIds.indexOf(item.entityId) < 0
            && item.title !== '值得买' && item.title !== '红包';
        });
      }
    } else if (url.indexOf('/v6/main/init') >= 0) {
      if (isArray(obj.data)) {
        var dropInitIds = [944, 945, 6390, 24455, 36839, 1635];
        var dropEntityIds = [1635, 2261, 1633, 413, 417, 1754, 1966, 2274, 1170, 1175, 1190, 2258];
        obj.data = obj.data.filter(function (item) {
          return item && dropInitIds.indexOf(item.entityId) < 0 && item.title !== '关注';
        });
        obj.data.forEach(function (item) {
          if (item.entityId === 20131) {
            filterEntities(item, function (e) { return e && e.title !== '酷品'; });
          }
          filterEntities(item, function (e) {
            return e && dropEntityIds.indexOf(e.entityId) < 0 && e.title !== '关注';
          });
        });
      }
    } else if (url.indexOf('/v6/account/loadConfig') >= 0) {
      if (isArray(obj.data)) {
        var dropCardIds = [1001, 1003, 1004, 1005];
        obj.data = obj.data.filter(function (item) {
          return item && item.entityType !== 'textLink' && dropCardIds.indexOf(item.entityId) < 0;
        });
        obj.data.forEach(function (item) {
          filterEntities(item, function (e) { return e && e.entityType !== 'textLink'; });
        });
      }
    } else {
      $done({});
      return;
    }
  } catch (_) {
    $done({});
    return;
  }

  $done({ body: JSON.stringify(obj) });
})();
