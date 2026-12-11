// JD-lite.js — 京东去广告精简版脚本（测试版）
// 配套模块是同目录的 JD-lite.yaml。慢慢买比价不在这个脚本里，
// 是模块里另外两个入口。
// 只做这些事：
// 1. 去开屏广告；
// 2. 去消息页、我的页下面的推荐信息流；
// 3. 去首页右上角轮播和下拉二楼；
// 4. 逛页只留「关注」分栏；
// 5. 去小红点和气泡（底栏角标、消息推广红点、我的页红点和工具气泡、
// 逛页关注红点、商品页分享领福利气泡、引导气泡、悬浮挂件，
// 以及特价 / 新品页底部「下滑领取优惠券」这类浮标）；
// 6. 搜索精简：首页搜索框轮播推广词、搜索页底部热榜、秒送搜索推荐榜单
// 由模块本地应答和脚本清空，「搜索发现」不动。
// 不做：首页图标排和顶栏、购物车、订单物流、秒送外卖、活动页楼层精简。
// 没有开关、没有设置页，装上就按上面范围生效。
// 安全原则：整个脚本包在 try 里，任何一步出错都直接放行原响应（$done({})），
// 绝不让 App 卡住等超时；没改动时也原样放行，只有真的改了才返回新 body。
function jdLite() {
const url = ($request && $request.url) || "";
if (typeof $response === "undefined") return $done({});
const body = $response && typeof $response.body === "string"? $response.body: "";
if (body.length < 10) return $done({});
if (url.includes("/mall/active/")) return h5Float();

// 按 URL 里的 functionId 查表，只处理认识的接口，不认识的放行。
// uniformRecommend 只认无后缀的消息页抽屉，首页 / 特价 / 购物车商品流不动；
// queryMessages 带版本后缀，用正则兜底。响应不是 JSON（比如密文）直接放行；
// 处理函数返回 true 表示改过了，这时才把新 body 交回去。
const m = url.match(/[?&]functionId=([^&#]+)/);
let fid = m? m[1]: "";
try { fid = decodeURIComponent(fid);} catch (_) {}
const H = {
basicConfig,
start,
uniformRecommend: recommend,
msgConfig,
welcomeHome,
personinfoBusiness: personinfo,
jdDiscoveryFloorWithList: discovery,
hotSearchTerms,
qryAppBabelFloors: babelFloors,
queryUpgradeMultiTab: babelTabs,
queryWechatDomainActivity_jsf: shareBubble
};
const handler = (Object.prototype.hasOwnProperty.call(H, fid) && H[fid]) ||
(/^queryMessages/.test(fid)? queryMessages: null);
if (!handler) return $done({});
if (fid === "queryWechatDomainActivity_jsf" &&!/bubbleTextContent/.test(body)) return $done({});
if (fid === "hotSearchTerms" && !/"rankName"/.test(body)) return $done({});
const c = body.charAt(0) === "{"? "{": body.trimStart().charAt(0);
if (c!== "{") return $done({});
let obj;
try { obj = JSON.parse(body);} catch (_) { return $done({});}
if (!obj || typeof obj!== "object") return $done({});
let changed = false;
try { changed = handler(obj) === true;} catch (_) { changed = false;}
return $done(changed? { body: JSON.stringify(obj)}: {});

// del 删掉对象里存在的指定键，filt 过滤数组字段，
// 两者都返回有没有改动，用来判断响应要不要交回新 body。
function del(o, keys) {
let hit = false;
if (o && typeof o === "object") for (const k of keys) if (k in o) { delete o[k]; hit = true;}
return hit;
}
function filt(o, k, keep) {
const a = o && o[k];
if (!Array.isArray(a)) return false;
const b = a.filter(keep);
if (b.length === a.length) return false;
o[k] = b;
return true;
}

// ── 一、启动 ──
// 开屏和基础配置，App 冷启动时先处理。

// basicConfig 是京东启动时拉的基础配置。精简版只关会影响上面
// 处理能不能生效的开关：
// 1. 关 HTTPDNS（httpdns / dnsvip / dnsvip_v6 / JDReactDNS），让域名解析
// 走代理软件，广告域名才能被模块规则拦住；
// 2. 关传输和请求体加密（encryptTransmission、PhcEngine、购物车和搜索的
// 请求体加密），让请求走普通 HTTPS，脚本才能读到明文响应；
// 3. 删私有加密通道开关（JDCronet 的 enc_switch / enc_businessTask），
// 走私有通道的请求绕过 MITM，删掉后直接走 HTTPS，模块里另有规则
// 在网络层拦这条通道，两边配合；
// 4. 关启动页开关（xviewLaunchReqOptA2.close，和开屏相关）、消息页推荐
// 抽屉的本地缓存、我的页推荐预加载、推送引导弹窗、特价标签提示。
function basicConfig(obj) {
const d = obj.data;
if (!d || typeof d!== "object") return false;
if (d.JDHttpToolKit && d.JDHttpToolKit.httpdns) { d.JDHttpToolKit.httpdns.httpdns = "0"; d.JDHttpToolKit.httpdns.dnsvip = "";}
if (d.JDHttpToolKit && d.JDHttpToolKit.dnsvipV6) d.JDHttpToolKit.dnsvipV6.dnsvip_v6 = "";
const fc = d.JDFoundationConfig;
if (fc && fc.NetworkConfig) { fc.NetworkConfig.encryptTransmission = "0"; fc.NetworkConfig.encryptFailedThreshold = 1;}
if (fc && fc.PhcEngineConfig) fc.PhcEngineConfig.phcEngineConfig = "0";
if (d.JDReact && d.JDReact.JDReactDNS) d.JDReact.JDReactDNS.switch = "0";
if (d.JDCart && d.JDCart.requestEncryption) d.JDCart.requestEncryption.isRequestBodyEncrypt = "0";
const s = d.JDSearch;
if (s && s.couponEncryptBodySwitcher) s.couponEncryptBodySwitcher.shouldOpenEncrypt = "0";
if (s && s.searchRequest) s.searchRequest.isEncryptBody = "0";
// 消息页底部推荐抽屉（source 101）本地缓存张数改 0，不然接口回空了还显示上次的
const cc = d.JDUniformRecommend && d.JDUniformRecommend.cacheCardCount;
if (cc && cc.value && typeof cc.value === "object") cc.value["101"] = "0";
if (d.JDMyJd && d.JDMyJd.recommendPreloadSwitchV15110) d.JDMyJd.recommendPreloadSwitchV15110.value = "0";
const msg = d.JDMessage;
if (msg && msg.pushguide) { msg.pushguide.popUpTimes = "0"; msg.pushguide.requestTimes = "0"; msg.pushguide.pushDialogStyle4 = "0";}
if (d.JDXView && d.JDXView.TejiaTabTip && d.JDXView.TejiaTabTip.config) d.JDXView.TejiaTabTip.config.disable = true;
if (d.JDXView && d.JDXView.xviewLaunchReqOptA2) d.JDXView.xviewLaunchReqOptA2.close = 1;
if (d.JDCronet) del(d.JDCronet, ["enc_switch", "enc_businessTask"]);
return true;
}

// start 是开屏广告配置：images 是开屏图片列表，data 是另一份素材
// 列表，showTimesDaily 是每天展示次数。三个都清掉 / 归零，App 就没有开屏
// 可放。只在字段是非空数组时才清，避免把不是数组的 data 改坏导致回退缓存。
function start(obj) {
let ch = false;
if (Array.isArray(obj.images) && obj.images.length) { obj.images = []; ch = true;}
if (Array.isArray(obj.data) && obj.data.length) { obj.data = []; ch = true;}
if ("showTimesDaily" in obj && obj.showTimesDaily!== 0) { obj.showTimesDaily = 0; ch = true;}
return ch;
}

// ── 二、首页 ──
// 首页本体、搜索页、顶部的特价 / 新品页。

// welcomeHome 是首页数据。精简版只删：右上角轮播、下拉二楼、
// 搜索推广图标、悬浮层、活动日历、顶部大背景图、皮肤配置，
// 以及轮播和悬浮类的楼层。顶栏、图标排、商品流都不动。
function welcomeHome(obj) {
let ch = false;
for (const o of [obj, obj.data]) {
if (!o || typeof o !== "object") continue;
if (del(o, ["promotionTabs", "searchIcon", "floatLayer", "pullDownFloor", "calender", "topBgImgBig", "skinConfig"])) ch = true;
if (Array.isArray(o.webViewFloorList) && o.webViewFloorList.length) { o.webViewFloorList = []; ch = true; }
if (filt(o, "floorList", (fl) => !(fl && /^(?:topRotate|searchIcon|photoCeiling|bottomXview|float|ruleFloat|xview|popWindow|tabBarAtmosphere)$/.test(String(fl.type || ""))))) ch = true;
}
return ch;
}

// hotSearchTerms 是搜索页底部的热榜（京东热榜 / 今日热搜 / 数码极客…，
// 京东和秒送的搜索页都是这个接口），整表清空；「搜索发现」不在这个接口里。
function hotSearchTerms(obj) {
if (!Array.isArray(obj.data) || !obj.data.length) return false;
obj.data = [];
return true;
}

// qryAppBabelFloors 是特价 / 新品等活动页的楼层数据。只清悬浮层：
// floatLayerList 列表、floatLayer 字段、template 为 floatLayer 的楼层，
// 也就是页面底部「下滑领取优惠券」这类浮标。活动页楼层本身不动。
function babelFloors(obj) {
let ch = false;
for (const o of [obj, obj.data]) {
if (!o || typeof o !== "object") continue;
if (Array.isArray(o.floatLayerList) && o.floatLayerList.length) { o.floatLayerList = []; ch = true; }
if (del(o, ["floatLayer"])) ch = true;
if (filt(o, "floorList", (f) => !(f && f.template === "floatLayer"))) ch = true;
}
return ch;
}

// queryUpgradeMultiTab 是特价 / 新品页的顶部分栏配置。只删
// beckonLayerConfig，也就是进页面后飘出来的引导浮标，分栏本身不动。
function babelTabs(obj) {
let ch = del(obj, ["beckonLayerConfig"]);
const mt = obj.upgradeMultiTab;
if (mt && mt.tabConfig && del(mt.tabConfig, ["beckonLayerConfig"])) ch = true;
return ch;
}

// 新品页是 H5 页面，右下角「赢明星红包」这类浮标在页面内嵌的
// __react_data__ 数据里（activityData 的 floatLayerList 和 template 为
// floatLayer 的楼层），不在服务器渲染的楼层里，可以安全地从数据里去掉。
// 只去浮标，页面楼层本身不动，也不注入样式。
function h5Float() {
const mark = "window.__react_data__ = ";
const st = body.indexOf(mark);
const a = st < 0 ? -1 : st + mark.length;
const b = a < 0 ? -1 : body.indexOf("\n", a);
if (b <= a) return $done({});
let raw = body.slice(a, b).trimEnd();
const semi = raw.endsWith(";");
if (semi) raw = raw.slice(0, -1);
let d = null;
try { d = JSON.parse(raw); } catch (_) { d = null; }
const ad = d && d.activityData;
if (!ad || !Array.isArray(ad.floorList)) return $done({});
const isFloat = (f) => f && f.template === "floatLayer";
if (!ad.floorList.some(isFloat) && !(Array.isArray(ad.floatLayerList) && ad.floatLayerList.length)) return $done({});
ad.floorList = ad.floorList.filter((f) => !isFloat(f));
if (Array.isArray(ad.orderedFloorList)) ad.orderedFloorList = ad.orderedFloorList.filter((f) => !isFloat(f));
ad.floatLayerList = [];
if ("haveFloatLayer" in ad) ad.haveFloatLayer = false;
const json = JSON.stringify(d).replace(/<\//g, "<\\/").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
return $done({ body: body.slice(0, a) + json + (semi ? ";" : "") + body.slice(b) });
}

// ── 三、逛 ──

// jdDiscoveryFloorWithList 只留「关注」分栏并清它的红点，
// 底栏「逛」本身是主程序写死的，去不掉。
function discovery(obj) {
if (!Array.isArray(obj.indexBanner)) return false;
const kept = obj.indexBanner.filter((b) => b && String(b.title || "").trim() === "关注");
if (!kept.length || kept.length === obj.indexBanner.length) return false;
kept[0].redPointStatus = 0;
obj.indexBanner = kept; obj.defaultTabId = String(kept[0].id); obj.redShowTabId = "";
return true;
}

// ── 四、消息 ──
// 底部推荐抽屉和推广标签红点。

// uniformRecommend 无后缀就是消息页底部推荐抽屉：
// 第 1 页带 recommend_message_tab，往下滑的每一页都带 userFlagInfo +
// isRetry + title，认出来就把商品列表和分类标签全清空。消息中心
// （appid=MessageCenter）直接回空结果。其余 uniformRecommend 不进这里。
function recommend(obj) {
if (/[?&]appid=MessageCenter(?:&|$)/i.test(url)) {
for (const k of Object.keys(obj)) delete obj[k];
Object.assign(obj, { code: "0", hasNext: false, wareInfoList: [], floors: [], data: [], list: []});
return true;
}
const isMsg = (obj.tabTnInfo && JSON.stringify(obj.tabTnInfo).includes("recommend_message_tab")) ||
("userFlagInfo" in obj && "isRetry" in obj && "title" in obj);
if (!isMsg) return false;
obj.wareInfoList = []; obj.tabs = []; obj.hasNext = false; delete obj.interactiveTab;
return true;
}

// msgConfig 控制消息页底部推荐抽屉的吸底和露出高度，
// 改成不吸底、高度 0，等于把抽屉藏起来，和上面清数据配合。
function msgConfig(obj) {
const ab = obj.abtestResultMap;
let ch = false;
if (ab && ab.feedStickyBottom && ab.feedStickyBottom.result && ab.feedStickyBottom.result.hitFeedStickyBottom === "1") { ab.feedStickyBottom.result.hitFeedStickyBottom = "0"; ch = true;}
if (ab && ab.feedHeightTest && ab.feedHeightTest.result && ab.feedHeightTest.result.feedHeight!== "0") { ab.feedHeightTest.result.feedHeight = "0"; ch = true;}
return ch;
}

// queryMessages 里「优惠」「互动」两个推广标签的红点清零。
// 只清红点，标签和列表本身不动。
function queryMessages(obj) {
let ch = false;
const isPromo = (x) => x && (/^(?:Promotion|Interact)$/.test(String(x.tabName)) ||
String(x.accountType) === "2" || String(x.accountType) === "12" ||
x.tabId === "1_2" || x.tabId === "1_12");
if (Array.isArray(obj.topTabList)) {
for (const p of obj.topTabList.filter(isPromo)) {
if (p.bubblesCount || p.redPoint || p.oldBubblesCount || p.oldRedPoint) ch = true;
p.bubblesCount = 0; p.oldBubblesCount = 0; p.redPoint = false; p.oldRedPoint = false;
}
}
return ch;
}

// ── 五、我的 ──
// 下面推荐信息流和红点气泡。

// personinfoBusiness 只做两件事：
// 1. 删下面的推荐信息流楼层（recommendfloor / recommendFloor /
// recommendFloorTN）；
// 2. 清小红点和气泡：楼层内部的红点列表、标题栏气泡、常见提示和弹窗
// 列表，以及右上角设置图标上的「工具」气泡。
// 钱包、订单、资产等楼层本身都不动。
function personinfo(obj) {
const DROP = new Set(["recommendfloor", "recommendFloor", "recommendFloorTN"]);
const POP = ["titleBarIconBubble", "titleBarIconBubbleHeadGp"];
let ch = false;
const clean = (floors) => {
if (!Array.isArray(floors)) return floors;
const out = [];
for (const f of floors) {
if (!f || typeof f!== "object") continue;
if (DROP.has(String(f.mId || "")) || DROP.has(String(f.refId || ""))) { ch = true; continue;}
const d = f.data;
if (d && typeof d === "object") {
if (del(d, POP)) ch = true;
if (Array.isArray(d.commonTips) && d.commonTips.length) { d.commonTips = []; ch = true;}
if (Array.isArray(d.commonWindows) && d.commonWindows.length) { d.commonWindows = []; ch = true;}
const td = d.tnData;
if (td && typeof td === "object" && del(td, ["redDotList"])) ch = true;
const nav = d.topNavigationBar;
if (nav && Array.isArray(nav.settingInfos)) {
for (const s of nav.settingInfos) if (s && s.redDot && s.redDot.bubbleText) { delete s.redDot; ch = true;}
}
}
out.push(f);
}
return out;
};
if (Array.isArray(obj.floors)) obj.floors = clean(obj.floors);
if (obj.others && Array.isArray(obj.others.floors)) obj.others.floors = clean(obj.others.floors);
if (del(obj, POP)) ch = true;
return ch;
}

// ── 六、商品页 ──

// queryWechatDomainActivity_jsf 是商品页右上角分享键上
// 冒出来的「领福利」气泡，清空文字和红点，分享本身不受影响。
function shareBubble(obj) {
const d = obj.data;
if (!d || typeof d!== "object" ||!d.bubbleTextContent) return false;
d.bubbleTextContent = ""; d.redDotStatus = 0; d.hitActivity = false; d.isHitActivity = false;
return true;
}

}
// 入口：跑主函数，任何意外都放行原响应，绝不卡住 App。
try { jdLite();} catch (_) { $done({});}
