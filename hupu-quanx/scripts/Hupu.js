// 虎扑去广告 Quantumult X 脚本
// 请求阶段把顶部频道版本号改成 -1，强制拉完整列表
// 响应阶段按接口清理广告和推广入口

const url = $request.url;

if (typeof $response === "undefined") {
  const path = $request.path.replace(/([?&]topNavVersion=)[^&]*/, "$1-1");
  $done({ path });
} else {
  let body = $response.body;
  try {
    const obj = JSON.parse(body);
    if (url.includes("/interfaceAd/getOther")) {
      obj.ad_code = -41;
      obj.ads = [];
      if ("interval" in obj) obj.interval = 0;
    } else if (url.includes("/reward-free-ad/popup")) {
      if (obj.data) {
        obj.data.showPopup = false;
        obj.data.adpid = 0;
        obj.data.hours = 0;
      }
    } else if (url.includes("/bplapi/user/v1/more")) {
      if (obj.result) {
        delete obj.result.inviteInfo;
        delete obj.result.vipInfo;
      }
    } else if (url.includes("/buffer/hotList")) {
      if (obj.result) {
        obj.result.topBanner = [];
        if (Array.isArray(obj.result.data)) {
          obj.result.data = obj.result.data.filter(
            (i) => i.type !== "aigameforge" && (!i.data || i.data.type !== "aigameforge") && !(i.xid || "").startsWith("aigameforge")
          );
        }
      }
    } else if (/\/topics\/\d/.test(url)) {
      if (obj.data) {
        obj.data.topicResources = [];
        obj.data.operatingBanner = null;
      }
      obj.operatingBanner = null;
    } else if (url.includes("/topics/topicSquareDetail")) {
      if (obj.data && Array.isArray(obj.data.list)) {
        obj.data.list = obj.data.list.filter((i) => i.cate_id !== -99);
      }
    } else if (url.includes("/bbsallapi/lego/data")) {
      if (obj.data && Array.isArray(obj.data.cards)) {
        obj.data.cards = obj.data.cards.filter(
          (i) => i.code !== "multiIcon" && i.code !== "subscribe" && i.code !== "advertisement"
        );
      }
    } else if (url.includes("/bplbffapi/device/v1/nav/content")) {
      if (obj.result && Array.isArray(obj.result.components)) {
        obj.result.components = obj.result.components
          .filter((i) => i.order !== 5)
          .map((i) => {
            if (i.code === "match" && i.data && Array.isArray(i.data.eventInfo)) {
              i.data.eventInfo = i.data.eventInfo.filter((e) => !/shaper|activity-static/.test(e.jumpLink || ""));
            } else if (i.code === "prominentSlot" && i.data && Array.isArray(i.data.configs)) {
              const rank = (t) => (t === "赛程" ? 0 : t === "主队" ? 1 : t === "数据" || t === "积分榜" ? 2 : 10);
              i.data.configs = i.data.configs
                .filter((c) => !["电竞工坊", "冠军经理", "足球游戏", "AI工坊", "NBA游戏"].includes(c.title))
                .sort((a, b) => rank(a.title) - rank(b.title));
            }
            return i;
          });
      }
    } else if (url.includes("/bbsallapi/tab/cardModule")) {
      obj.data = {};
    } else if (url.includes("/score/userspace/score/v2/detail")) {
      if (obj.data) delete obj.data.subscribeModuleList;
    } else if (url.includes("/bbsallapi/recommend/v2/getRecommendList")) {
      if (obj.result) {
        obj.result.ad_flow = [];
        if (obj.result.ad_poster) obj.result.ad_poster.is_ad = 0;
        if (obj.result.ad_inside_pop) obj.result.ad_inside_pop.is_ad = 0;
      }
    } else if (url.includes("/topics/getTopicThreads")) {
      if (obj.data) obj.data.ad_flow = null;
    } else if (url.includes("/basketballapi/news/")) {
      if (obj.result && Array.isArray(obj.result.newsCommonItems)) {
        obj.result.newsCommonItems = obj.result.newsCommonItems.filter((i) => {
          const d = i.data || {};
          const desc = (d.newsDescribeInfo && d.newsDescribeInfo.describeInfo) || "";
          return desc !== "AI工坊" && !(d.linkUrl || "").includes("activity-static.hupu.com/shaper") && !(d.newsContentLabel || "").includes("drj_aigame_id");
        });
      }
    } else if (url.includes("/matchallapi/liveTabList")) {
      if (obj.result && Array.isArray(obj.result.categoryList)) {
        const bad = (id) => ["live_lottery", "live_insight", "live_odds", "live_game"].includes(id) || (id || "").startsWith("live_custom_");
        obj.result.categoryList = obj.result.categoryList.filter((i) => !bad(i.categoryId));
        if (bad(obj.result.defaultCategoryId)) {
          obj.result.defaultCategoryId = obj.result.categoryList.length ? obj.result.categoryList[0].categoryId : null;
        }
      }
    } else if (url.includes("/bplapi/device/v1/nav/getBottomNav")) {
      if (obj.result && obj.result.normals && Array.isArray(obj.result.normals.navItems)) {
        obj.result.normals.navItems = obj.result.normals.navItems.filter(
          (i) => i.code !== "bbs" && i.code !== "post" && i.code !== "deeptalk"
        );
      }
    } else if (url.includes("/bpldeviceapi/device/v1/nav/detail")) {
      if (obj.result && obj.result.topNav && Array.isArray(obj.result.topNav.navs)) {
        obj.result.topNav.navs = obj.result.topNav.navs.filter((i) => i.en !== "videofeed");
      }
    } else if (/\/threads\/refactor\/\d+/.test(url)) {
      if (obj.data && obj.data.deepTalk) {
        obj.data.deepTalk.needShow = false;
        obj.data.deepTalk.replyAiShow = false;
      }
    } else if (/\/threads\/\d+/.test(url)) {
      if (obj.deepTalk) {
        obj.deepTalk.needShow = false;
        obj.deepTalk.replyAiShow = false;
      }
    } else if (url.includes("/deeptalk/search/summary/precheck")) {
      if (obj.data) obj.data.supportAiSummary = false;
    } else if (/\/search\/(all|v2\/suggest)/.test(url)) {
      if (Array.isArray(obj.result)) {
        obj.result = obj.result.filter((i) => i.type !== "aiWorkshop");
      }
    }
    body = JSON.stringify(obj);
  } catch (e) {}
  $done({ body });
}
