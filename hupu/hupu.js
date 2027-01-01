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
      // 服务器返回空列表时用存的那份顶上，没存过就原样放行，等服务器发完整列表。
      obj = rootObject(obj);
      var topNav = ensureChild(ensureChild(obj, 'result'), 'topNav');
      if (Array.isArray(topNav.navs) && topNav.navs.length > 0) {
        topNav.navs = topNav.navs.filter(function (item) { return field(item, 'en') !== 'videofeed'; });
        storeSet('hupu_top_nav_v2', JSON.stringify(obj));
      } else {
        var savedNav = storeGet('hupu_top_nav_v2');
        if (savedNav) obj = JSON.parse(savedNav);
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
