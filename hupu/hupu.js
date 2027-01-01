// 虎扑去广告脚本，按接口清理开屏广告、信息流广告和推广入口。
(function () {
  var isEcho = typeof $task !== 'undefined';
  var url = $request.url;

  function doneBody(body) {
    $done({ body: body });
  }
  function doneMock(status, headers, body) {
    if (isEcho) {
      $done({ status: 'HTTP/1.1 ' + status + ' OK', headers: headers, body: body });
    } else {
      $done({ response: { status: status, headers: headers, body: body } });
    }
  }
  function doneKeep() {
    $done({});
  }
  function storeGet(key) {
    if (typeof $persistentStore !== 'undefined') return $persistentStore.read(key);
    if (typeof $prefs !== 'undefined') return $prefs.valueForKey(key);
    return null;
  }
  function storeSet(key, value) {
    if (typeof $persistentStore !== 'undefined') $persistentStore.write(value, key);
    else if (typeof $prefs !== 'undefined') $prefs.setValueForKey(value, key);
  }
  function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
  function rootObject(obj) {
    if (obj === null) return {};
    if (!isPlainObject(obj)) throw new Error('root is not an object');
    return obj;
  }
  function field(obj, key) {
    if (obj === null || obj === undefined) return null;
    if (!isPlainObject(obj)) throw new Error('cannot index non-object');
    var value = obj[key];
    return value === undefined ? null : value;
  }
  function ensureChild(obj, key) {
    if (!isPlainObject(obj)) throw new Error('cannot index non-object');
    var value = obj[key];
    if (value === null || value === undefined) {
      value = {};
      obj[key] = value;
    } else if (!isPlainObject(value)) {
      throw new Error('cannot index non-object');
    }
    return value;
  }
  function deletePath(obj, keys) {
    var current = obj;
    for (var i = 0; i < keys.length - 1; i++) {
      if (current === null || current === undefined) return;
      if (!isPlainObject(current)) throw new Error('cannot index non-object');
      current = current[keys[i]];
    }
    if (current === null || current === undefined) return;
    if (!isPlainObject(current)) throw new Error('cannot index non-object');
    delete current[keys[keys.length - 1]];
  }
  function filterField(obj, key, predicate) {
    if (!isPlainObject(obj)) throw new Error('cannot index non-object');
    var value = obj[key];
    if (!Array.isArray(value)) throw new Error('cannot iterate over non-array');
    obj[key] = value.filter(predicate);
  }
  function alternative(value, fallback) {
    return value === null || value === undefined || value === false ? fallback : value;
  }
  function startsWithText(value, prefix) {
    if (typeof value !== 'string') throw new Error('startswith requires string');
    return value.indexOf(prefix) === 0;
  }
  function containsText(value, part) {
    if (typeof value !== 'string') throw new Error('contains requires string');
    return value.indexOf(part) !== -1;
  }
  function matchesText(value, pattern) {
    if (typeof value !== 'string') throw new Error('test requires string');
    return pattern.test(value);
  }

  // 开屏广告接口在请求阶段直接返回无广告响应，响应体固定为 ad_code 为 -41 且 ads 为空数组。
  if (typeof $response === 'undefined') {
    if (/^https?:\/\/goblin\.hupu\.com\/\d+\/[\d.]+\/interfaceAd\/getOther\//i.test(url)) {
      doneMock(200, { 'Content-Type': 'application/json' }, '{"ad_code":-41,"show_type":0,"ads":[]}');
    } else {
      doneKeep();
    }
    return;
  }

  var body = $response.body;

  // 搜索开关接口把 searchai_iOS 的值从 2 改成 0，关闭帖子搜索的问 AI 入口。
  if (/^https:\/\/themis\.hupu\.com\/ab/i.test(url)) {
    doneBody(body.split('"k":"searchai_iOS","v":"2"').join('"k":"searchai_iOS","v":"0"'));
    return;
  }

  var obj;
  try {
    obj = JSON.parse(body);

    if (/^https:\/\/goblin\.hupu\.com\/\d+\/[\d.]+\/interfaceAd\/getOther/i.test(url)) {
      // 开屏广告接口把 ad_code 改成 -41 并清空 ads 数组，interval 字段存在时把它的值改成 0。
      obj = rootObject(obj);
      obj.ad_code = -41;
      obj.ads = [];
      if (Object.prototype.hasOwnProperty.call(obj, 'interval')) obj.interval = 0;
    } else if (/^https:\/\/games\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bplapi\/user\/v1\/more/i.test(url)) {
      // 我的页面接口删除 inviteInfo 邀请信息字段和 vipInfo 会员信息字段。
      deletePath(obj, ['result', 'inviteInfo']);
      deletePath(obj, ['result', 'vipInfo']);
    } else if (/^https:\/\/games\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/buffer\/hotList/i.test(url)) {
      // 热榜接口清空 result.topBanner 数组，并删除 result.data 数组里 type 为 aigameforge 的条目、data.type 为 aigameforge 的条目和 xid 以 aigameforge 开头的条目。
      obj = rootObject(obj);
      var hotResult = ensureChild(obj, 'result');
      hotResult.topBanner = [];
      filterField(hotResult, 'data', function (item) {
        return field(item, 'type') !== 'aigameforge' &&
          alternative(field(field(item, 'data'), 'type'), '') !== 'aigameforge' &&
          !startsWithText(alternative(field(item, 'xid'), ''), 'aigameforge');
      });
    } else if (/^https:\/\/bbs\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/topics\/\d/i.test(url)) {
      // 话题详情接口清空 data.topicResources 数组，并把 data.operatingBanner 和 operatingBanner 都置为 null。
      obj = rootObject(obj);
      var topicData = ensureChild(obj, 'data');
      topicData.topicResources = [];
      topicData.operatingBanner = null;
      obj.operatingBanner = null;
    } else if (/^https:\/\/bbs\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bbsallapi\/topics\/topicSquareDetail/i.test(url)) {
      // 话题广场接口删除 data.list 数组里 cate_id 为 -99 的条目。
      obj = rootObject(obj);
      filterField(ensureChild(obj, 'data'), 'list', function (item) {
        return field(item, 'cate_id') !== -99;
      });
    } else if (/^https:\/\/bbs\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bbsallapi\/lego\/data/i.test(url)) {
      // 首页卡片接口删除 data.cards 数组里 code 为 multiIcon、subscribe 和 advertisement 的卡片。
      obj = rootObject(obj);
      filterField(ensureChild(obj, 'data'), 'cards', function (item) {
        var code = field(item, 'code');
        return code !== 'multiIcon' && code !== 'subscribe' && code !== 'advertisement';
      });
    } else if (/^https:\/\/games\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bplbffapi\/device\/v1\/nav\/content/i.test(url)) {
      // 首页导航内容接口删除 result.components 数组里 order 为 5 的组件，删除 match 组件里 jumpLink 含 shaper 或 activity-static 的赛事条目，删除 prominentSlot 组件里标题为电竞工坊、冠军经理、足球游戏、AI工坊和 NBA游戏的配置，并把剩余配置按赛程、主队、数据和积分榜的顺序排在前面。
      obj = rootObject(obj);
      var navResult = ensureChild(obj, 'result');
      filterField(navResult, 'components', function (item) {
        return field(item, 'order') !== 5;
      });
      navResult.components = navResult.components.map(function (item) {
        var code = field(item, 'code');
        if (code === 'match' && Array.isArray(field(field(item, 'data'), 'eventInfo'))) {
          filterField(item.data, 'eventInfo', function (eventItem) {
            return !matchesText(alternative(field(eventItem, 'jumpLink'), ''), /shaper|activity-static/);
          });
        } else if (code === 'prominentSlot') {
          var slotData = ensureChild(item, 'data');
          filterField(slotData, 'configs', function (config) {
            var title = field(config, 'title');
            return title !== '电竞工坊' && title !== '冠军经理' && title !== '足球游戏' && title !== 'AI工坊' && title !== 'NBA游戏';
          });
          slotData.configs.sort(function (a, b) {
            return configRank(field(a, 'title')) - configRank(field(b, 'title'));
          });
        }
        return item;
      });
    } else if (/^https:\/\/bbs\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bbsallapi\/tab\/cardModule/i.test(url)) {
      // 卡片模块接口把 data 置为空对象，清空卡片模块的全部内容。
      obj = rootObject(obj);
      obj.data = {};
    } else if (/^https:\/\/games\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bplcommentapi\/bpl\/user\/score\/userspace\/score\/v2\/detail/i.test(url)) {
      // 用户空间评分接口删除 data.subscribeModuleList 订阅模块字段。
      deletePath(obj, ['data', 'subscribeModuleList']);
    } else if (/^https:\/\/goblin\.hupu\.com\/\d+\/[\d.]+\/reward-free-ad\/popup/i.test(url)) {
      // 免广告弹窗接口把 data.showPopup 改成 false、data.adpid 改成 0、data.hours 改成 0，关闭免广告弹窗。
      obj = rootObject(obj);
      var popupData = ensureChild(obj, 'data');
      popupData.showPopup = false;
      popupData.adpid = 0;
      popupData.hours = 0;
    } else if (/^https:\/\/bbs\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bbsallapi\/recommend\/v2\/getRecommendList/i.test(url)) {
      // 推荐列表接口清空 result.ad_flow 数组，并把 result.ad_poster.is_ad 和 result.ad_inside_pop.is_ad 都改成 0。
      obj = rootObject(obj);
      var recommendResult = ensureChild(obj, 'result');
      recommendResult.ad_flow = [];
      ensureChild(recommendResult, 'ad_poster').is_ad = 0;
      ensureChild(recommendResult, 'ad_inside_pop').is_ad = 0;
    } else if (/^https:\/\/bbs\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/topics\/getTopicThreads/i.test(url)) {
      // 话题帖子列表接口把 data.ad_flow 置为 null，删除话题帖子列表的广告流字段内容。
      obj = rootObject(obj);
      ensureChild(obj, 'data').ad_flow = null;
    } else if (/^https:\/\/games\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/basketballapi\/news\/(recommendNewsCommonList|newsCommonList)/i.test(url)) {
      // 新闻列表接口删除 result.newsCommonItems 数组里描述为 AI工坊的条目、linkUrl 含 activity-static.hupu.com/shaper 的条目和 newsContentLabel 含 drj_aigame_id 的条目。
      obj = rootObject(obj);
      filterField(ensureChild(obj, 'result'), 'newsCommonItems', function (item) {
        var data = field(item, 'data');
        return alternative(field(field(data, 'newsDescribeInfo'), 'describeInfo'), '') !== 'AI工坊' &&
          !containsText(alternative(field(data, 'linkUrl'), ''), 'activity-static.hupu.com/shaper') &&
          !containsText(alternative(field(data, 'newsContentLabel'), ''), 'drj_aigame_id');
      });
    } else if (/^https:\/\/match-api\.hupu\.com\/.*\/matchallapi\/liveTabList/i.test(url)) {
      // 直播频道接口删除 result.categoryList 数组里 categoryId 为 live_lottery、live_insight、live_odds、live_game 和以 live_custom_ 开头的频道，默认频道被删除时把 result.defaultCategoryId 改成剩余频道的第一个 categoryId，没有剩余频道时改成 null。
      obj = rootObject(obj);
      var liveResult = ensureChild(obj, 'result');
      filterField(liveResult, 'categoryList', function (item) {
        var categoryId = field(item, 'categoryId');
        return categoryId !== 'live_lottery' && categoryId !== 'live_insight' &&
          categoryId !== 'live_odds' && categoryId !== 'live_game' &&
          !startsWithText(categoryId, 'live_custom_');
      });
      var defaultCategoryId = field(liveResult, 'defaultCategoryId');
      if (defaultCategoryId === 'live_lottery' || defaultCategoryId === 'live_insight' ||
          defaultCategoryId === 'live_odds' || defaultCategoryId === 'live_game' ||
          startsWithText(defaultCategoryId, 'live_custom_')) {
        var firstCategory = liveResult.categoryList.length > 0 ? liveResult.categoryList[0] : null;
        liveResult.defaultCategoryId = alternative(field(firstCategory, 'categoryId'), null);
      }
    } else if (/^https:\/\/games\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bplapi\/device\/v1\/nav\/getBottomNav/i.test(url)) {
      // 底部导航接口删除 result.normals.navItems 数组里 code 为 bbs、post 和 deeptalk 的条目。
      obj = rootObject(obj);
      filterField(ensureChild(ensureChild(obj, 'result'), 'normals'), 'navItems', function (item) {
        var code = field(item, 'code');
        return code !== 'bbs' && code !== 'post' && code !== 'deeptalk';
      });
    } else if (/^https:\/\/games\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bpldeviceapi\/device\/v1\/nav\/detail/i.test(url)) {
      // 顶部频道接口只删除 en 为 videofeed 的视频频道，其余频道原样保留，过滤后的列表存一份备用。
      // 服务器返回空列表时用存的那份顶上，没有存过时用内置的已过滤列表。
      obj = rootObject(obj);
      var topNav = ensureChild(ensureChild(obj, 'result'), 'topNav');
      if (Array.isArray(topNav.navs) && topNav.navs.length > 0) {
        topNav.navs = topNav.navs.filter(function (item) { return field(item, 'en') !== 'videofeed'; });
        storeSet('hupu_top_nav', JSON.stringify(obj));
      } else {
        var savedNav = storeGet('hupu_top_nav');
        if (savedNav) {
          obj = JSON.parse(savedNav);
        } else {
          obj = JSON.parse('{"status":200,"msg":"success","result":{"topNav":{"navVersion":1721,"navConfig":{"guideNavPosition":7,"guideNavDays":30,"recordTabTime":1},"navs":[{"navId":1,"name":"热榜","en":"hotRank","type":"HOME","jumpLink":"huputiyu://home/hotRank","usePic":false,"isFollow":true,"resource":null,"property":{"canCustomize":false,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":2,"name":"推荐","en":"buffer","type":"HOME","jumpLink":"huputiyu://home/recommend","usePic":false,"isFollow":true,"resource":null,"property":{"canCustomize":false,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":3,"name":"NBA","en":"nba","type":"CONTENT","jumpLink":"huputiyu://home/category?en=nba&name=NBA&pageId=16","usePic":false,"isFollow":true,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":5,"name":"英雄联盟","en":"lol","type":"CONTENT","jumpLink":"huputiyu://home/category?en=lol&name=%E8%8B%B1%E9%9B%84%E8%81%94%E7%9B%9F&pageId=20","usePic":false,"isFollow":true,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":78,"name":"年度报告","en":"2026","type":"H5","jumpLink":"huputiyu://webview/create?hideNavBar=1&url=https%3A%2F%2Fm.hupu.com%2Factivity%2Fepic%2Fannual2026.html%3Ffullscreen%3D1%26showBack%3Dfalse%26naviSource%3D2026","usePic":true,"isFollow":false,"resource":{"daySelectImg":"https://i1.hoopchina.com.cn/newsPost/6974b42a4e17341e418c1a82da77f8d1.png","nightSelectImg":"https://i5.hoopchina.com.cn/newsPost/6974b42a4e17341e418c1a82da77f8d1.png","dayUnSelectImg":"https://i5.hoopchina.com.cn/newsPost/5a4489e60c39f36c952ecd3c0841e558.png","nightUnSelectImg":"https://i3.hoopchina.com.cn/newsPost/5a4489e60c39f36c952ecd3c0841e558.png","imgWidth":72,"imgHeight":36},"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":60,"name":"评分","en":"score","type":"HOME","jumpLink":"huputiyu://score/home?fromHome=1","usePic":false,"isFollow":true,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":["4"],"prohibitChannelList":null}},{"navId":4,"name":"国际足球","en":"fifa","type":"CONTENT","jumpLink":"huputiyu://home/category?en=fifa&name=%E5%9B%BD%E9%99%85%E8%B6%B3%E7%90%83&pageId=18","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":64,"name":"AI工坊","en":"aiai","type":"H5","jumpLink":"huputiyu://webview/create?hideNavBar=1&url=https%3A%2F%2Faiworks.hupu.com%2F%3Ffrom%3Dtab%26t%3D1145%26naviSource%3Daiai","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":50,"name":"播客","en":"latestpodcast","type":"CONTENT","jumpLink":"huputiyu://home/category?en=latestpodcast&name=%E6%92%AD%E5%AE%A2&pageId=77","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":["4"],"prohibitChannelList":null}},{"navId":6,"name":"综合体育","en":"commonhotsports","type":"CONTENT","jumpLink":"huputiyu://home/category?en=commonhotsports&name=%E7%BB%BC%E5%90%88%E4%BD%93%E8%82%B2&pageId=24","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":7,"name":"中国篮球","en":"cba","type":"CONTENT","jumpLink":"huputiyu://home/category?en=cba&name=%E4%B8%AD%E5%9B%BD%E7%AF%AE%E7%90%83&pageId=17","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":10,"name":"无畏契约","en":"val","type":"CONTENT","jumpLink":"huputiyu://home/category?en=val&name=%E6%97%A0%E7%95%8F%E5%A5%91%E7%BA%A6&pageId=22","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":56,"name":"辩论大赛","en":"hupuchallenge","type":"H5","jumpLink":"huputiyu://webview/create?hideNavBar=1&url=https%3A%2F%2Factivity-static.hupu.com%2Fcolorbox-activities%2Factivity-261016-6e7wtixr%2Findex.html%3Ft%3D1792145258635%26naviSource%3Dhupuchallenge","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":12,"name":"影视娱乐","en":"movie","type":"CONTENT","jumpLink":"huputiyu://home/category?en=movie&name=%E5%BD%B1%E8%A7%86%E5%A8%B1%E4%B9%90&pageId=5","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":15,"name":"恋爱","en":"love","type":"CONTENT","jumpLink":"huputiyu://home/category?en=love&name=%E6%81%8B%E7%88%B1&pageId=10","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":8,"name":"中国足球","en":"csl","type":"CONTENT","jumpLink":"huputiyu://home/category?en=csl&name=%E4%B8%AD%E5%9B%BD%E8%B6%B3%E7%90%83&pageId=19","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":9,"name":"王者荣耀","en":"kog","type":"CONTENT","jumpLink":"huputiyu://home/category?en=kog&name=%E7%8E%8B%E8%80%85%E8%8D%A3%E8%80%80&pageId=21","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":13,"name":"汽车","en":"cars","type":"CONTENT","jumpLink":"huputiyu://home/category?en=cars&name=%E6%B1%BD%E8%BD%A6&pageId=6","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":35,"name":"乒乓球","en":"pingpong","type":"CONTENT","jumpLink":"huputiyu://home/category?en=pingpong&name=%E4%B9%92%E4%B9%93%E7%90%83&pageId=47","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":11,"name":"CS2","en":"ewcsports","type":"CONTENT","jumpLink":"huputiyu://home/category?en=ewcsports&name=CS2&pageId=23","usePic":true,"isFollow":false,"resource":{"daySelectImg":"https://i1.hoopchina.com.cn/newsPost/261120-36f5gcrc-upload-1795166984488-11.png","nightSelectImg":"https://i5.hoopchina.com.cn/newsPost/261120-cz3zsprc-upload-1795166984488-9.png","dayUnSelectImg":"https://i5.hoopchina.com.cn/newsPost/261120-dejwtfrc-upload-1795166984488-5.png","nightUnSelectImg":"https://i1.hoopchina.com.cn/newsPost/261120-sxeq5trc-upload-1795166984488-7.png","imgWidth":148,"imgHeight":36},"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":17,"name":"装备","en":"equipment","type":"CONTENT","jumpLink":"huputiyu://home/category?en=equipment&name=%E8%A3%85%E5%A4%87&pageId=9","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":16,"name":"动漫","en":"anime","type":"CONTENT","jumpLink":"huputiyu://home/category?en=anime&name=%E5%8A%A8%E6%BC%AB&pageId=8","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":34,"name":"绝地求生","en":"pubg","type":"CONTENT","jumpLink":"huputiyu://home/category?en=pubg&name=%E7%BB%9D%E5%9C%B0%E6%B1%82%E7%94%9F&pageId=46","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":14,"name":"游戏","en":"game","type":"CONTENT","jumpLink":"huputiyu://home/category?en=game&name=%E6%B8%B8%E6%88%8F&pageId=7","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":39,"name":"和平精英","en":"pubgm","type":"CONTENT","jumpLink":"huputiyu://home/category?en=pubgm&name=%E5%92%8C%E5%B9%B3%E7%B2%BE%E8%8B%B1&pageId=65","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":24,"name":"预测","en":"caijing","type":"H5","jumpLink":"huputiyu://webview/create?hideNavBar=1&url=https%3A%2F%2Ffairy.mobileapi.hupu.com%2Fmang%3Fnight%3D0%26type%3D1%23%2Fmang%2Fhome%3FisNotVisibleNav%3Dtrue%26entrances%3Dcj%26naviSource%3Dcaijing","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":28,"name":"游戏中心","en":"yxzx","type":"H5","jumpLink":"huputiyu://webview/create?hideNavBar=1&url=https%3A%2F%2Ffairy.mobileapi.hupu.com%2Fcenter%2Fhome%3Ftab%3D1%26naviSource%3Dyxzx","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":["1"],"prohibitChannelList":["huawei","VIVO"]}},{"navId":69,"name":"选秀日","en":"hoorahgo","type":"H5","jumpLink":"huputiyu://webview/create?hideNavBar=1&url=https%3A%2F%2Fh5box.hupu.com%2F%3Fappid%3Dhoorahgo%26naviSource%3Dhoorahgo%26v%3D2","usePic":true,"isFollow":false,"resource":{"daySelectImg":"https://i1.hoopchina.com.cn/newsPost/2693-k6qovdrc-upload-1788434490307-23.png","nightSelectImg":"https://i1.hoopchina.com.cn/newsPost/2693-ukq8mirc-upload-1788434490307-25.png","dayUnSelectImg":"https://i5.hoopchina.com.cn/newsPost/2693-vcl36lrc-upload-1788434490307-27.png","nightUnSelectImg":"https://i1.hoopchina.com.cn/newsPost/2693-9mkapgrc-upload-1788434490307-29.png","imgWidth":44,"imgHeight":36},"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":25,"name":"主队资讯","en":"follow","type":"CONTENT","jumpLink":"huputiyu://home/category?en=follow&name=%E4%B8%BB%E9%98%9F%E8%B5%84%E8%AE%AF&pageId=25","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":true,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":18,"name":"英超","en":"epl","type":"CONTENT","jumpLink":"huputiyu://home/category?en=epl&name=%E8%8B%B1%E8%B6%85&pageId=26","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":19,"name":"西甲","en":"liga","type":"CONTENT","jumpLink":"huputiyu://home/category?en=liga&name=%E8%A5%BF%E7%94%B2&pageId=27","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":20,"name":"意甲","en":"seri","type":"CONTENT","jumpLink":"huputiyu://home/category?en=seri&name=%E6%84%8F%E7%94%B2&pageId=29","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":21,"name":"法甲","en":"fran","type":"CONTENT","jumpLink":"huputiyu://home/category?en=fran&name=%E6%B3%95%E7%94%B2&pageId=30","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":22,"name":"德甲","en":"bund","type":"CONTENT","jumpLink":"huputiyu://home/category?en=bund&name=%E5%BE%B7%E7%94%B2&pageId=28","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":23,"name":"欧冠","en":"chlg","type":"CONTENT","jumpLink":"huputiyu://home/category?en=chlg&name=%E6%AC%A7%E5%86%A0&pageId=31","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":65,"name":"留洋球员","en":"Formula1","type":"H5","jumpLink":"huputiyu://webview/create?hideNavBar=1&url=https%3A%2F%2Factivity-static.hupu.com%2Fcolorbox-activities%2Factivity-project-ai-1794222224908%2Findex.html%3FnaviSource%3DFormula1","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}},{"navId":76,"name":"三角洲行动","en":"DeltaForce","type":"H5","jumpLink":"huputiyu://webview/create?hideNavBar=1&url=https%3A%2F%2Factivity-static.hupu.com%2Fshaper%2Fpublished%2Fapp_d9fe93555a%2Findex.html%3FhideCornerTool%3D1%26from%3Dtab%26naviSource%3DDeltaForce","usePic":false,"isFollow":false,"resource":null,"property":{"canCustomize":true,"needRemember":false,"prohibitAppProject":null,"prohibitChannelList":null}}]}}}');
          storeSet('hupu_top_nav', JSON.stringify(obj));
        }
      }
    } else if (/^https:\/\/bbs\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/threads\/refactor\/\d+/i.test(url)) {
      // 帖子详情接口把 data.deepTalk.needShow 和 data.deepTalk.replyAiShow 都改成 false，关闭帖子详情的问 AI 入口。
      obj = rootObject(obj);
      var refactorDeepTalk = ensureChild(ensureChild(obj, 'data'), 'deepTalk');
      refactorDeepTalk.needShow = false;
      refactorDeepTalk.replyAiShow = false;
    } else if (/^https:\/\/bbs\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/threads\/\d+/i.test(url)) {
      // 帖子详情接口把 deepTalk.needShow 和 deepTalk.replyAiShow 都改成 false，关闭帖子详情的问 AI 入口。
      obj = rootObject(obj);
      var deepTalk = ensureChild(obj, 'deepTalk');
      deepTalk.needShow = false;
      deepTalk.replyAiShow = false;
    } else if (/^https:\/\/bbs\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/deeptalkcoremsv\/api\/deeptalk\/search\/summary\/precheck/i.test(url)) {
      // 搜索摘要预检接口把 data.supportAiSummary 改成 false，关闭搜索结果的 AI 摘要。
      obj = rootObject(obj);
      ensureChild(obj, 'data').supportAiSummary = false;
    } else if (/^https:\/\/games\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/search\/(all|v2\/suggest)/i.test(url)) {
      // 搜索接口删除 result 数组里 type 为 aiWorkshop 的条目，删除搜索结果的 AI工坊推广条目。
      obj = rootObject(obj);
      filterField(obj, 'result', function (item) {
        return field(item, 'type') !== 'aiWorkshop';
      });
    } else if (/^https:\/\/games\.mobileapi\.hupu\.com\/\d+\/[\d.]+\/bbsallapi\/bubbles\/queryLatest/i.test(url)) {
      // 底部气泡接口把 data 置为 null，删除底部栏上方推广气泡的全部内容。
      obj = rootObject(obj);
      obj.data = null;
    } else {
      doneKeep();
      return;
    }
  } catch (error) {
    doneKeep();
    return;
  }
  doneBody(JSON.stringify(obj));

  function configRank(title) {
    if (title === '赛程') return 0;
    if (title === '主队') return 1;
    if (title === '数据' || title === '积分榜') return 2;
    return 10;
  }
})();
