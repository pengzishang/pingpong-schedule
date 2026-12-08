'use strict';
/**
 * 渲染层测试 —— 断言构建函数产出的 HTML 字符串。
 * 不装 jsdom、不测挂载层(挂载依赖真实 DOM,Node 里没意义)。
 */

const test = require('node:test');
const assert = require('node:assert');
const { loadApp, loadJSON } = require('./_harness');
const {
  RECAP_0829, META_0829, NOTE_RANKLABEL_TRAP, NOTE_WITH_ROSTER, NOTE_SEED_NO_NAME, VIDEO_NOTE,
  SCHEDULE_BLOB, RANK_POINT
} = require('./_fixtures');

const api = loadApp();

// ===========================================================================
// 一、renderRecapHtml(录像/典藏回顾三层结构)
// ===========================================================================

test('renderRecapHtml: 产出 headline / result / boards / highlight 四层', () => {
  const h = api.renderRecapHtml(api.parseRecapProgram(RECAP_0829));
  assert.match(h, /class="prog__headline"/);
  assert.match(h, /class="prog__result"/);
  assert.match(h, /class="prog__boards"/);
  assert.match(h, /class="prog__highlight"/);
});

test('renderRecapHtml: 逐盘条数与解析结果一致', () => {
  const p = api.parseRecapProgram(RECAP_0829);
  const h = api.renderRecapHtml(p);
  const count = (h.match(/<li class="prog__board"/g) || []).length;
  assert.strictEqual(count, p.boards.length);
  assert.strictEqual(count, 4);
});

test('renderRecapHtml: ok=false 时返回空串(交由调用方回退原文)', () => {
  assert.strictEqual(api.renderRecapHtml(api.parseRecapProgram('比赛5')), '');
  assert.strictEqual(api.renderRecapHtml(null), '');
});

test('renderRecapHtml: HTML 已转义,原始文本里的尖括号不会注入', () => {
  const p = api.parseRecapProgram(
    'X杯1/8决赛,甲<img src=x onerror=alert(1)>不敌乙,止步16强:第一盘甲0-3乙(8-11/8-11/6-11),' +
    '第二盘甲3-1丙(11-4/11-13/11-8/11-2),第三盘甲2-3乙,第四盘甲2-3乙,决胜局11-13惜败——故事');
  const h = api.renderRecapHtml(p);
  assert.ok(h.indexOf('<img src=x') < 0, '裸 img 标签必须被转义掉');
  assert.match(h, /&lt;img/);
});

// ===========================================================================
// 二、renderEventMetaHtml(赛事信息 key-value)
// ===========================================================================

test('renderEventMetaHtml: 产出 title + facts + points 三段', () => {
  const h = api.renderEventMetaHtml(api.parseEventMeta(META_0829));
  assert.match(h, /class="emeta__title"/);
  assert.match(h, /class="emeta__facts"/);
  assert.match(h, /class="emeta__points"/);
});

test('renderEventMetaHtml: facts 与 points 条数与解析一致,含队要点加 --team', () => {
  const p = api.parseEventMeta(META_0829);
  const h = api.renderEventMetaHtml(p);
  assert.strictEqual((h.match(/<li class="emeta__fact"/g) || []).length, p.facts.length);
  assert.strictEqual((h.match(/<li class="emeta__point/g) || []).length, p.points.length);
  assert.match(h, /emeta__point--team/, '含「队」的要点应升权');
});

test('renderEventMetaHtml: ok=false 返回空串', () => {
  assert.strictEqual(api.renderEventMetaHtml(api.parseEventMeta('')), '');
});

// ===========================================================================
// 三、renderNextCard —— roster 卡片组路径
// ===========================================================================

test('renderNextCard[roster]: 出战男左女右双栏 + 缺席卡 + 结构化 meta', () => {
  const h = api.renderNextCard({ note: NOTE_WITH_ROSTER, date: '2026-09-25', daysAway: 27 });
  assert.match(h, /squad-grid/);
  assert.match(h, /squad-card--male/);
  assert.match(h, /squad-card--female/);
  assert.match(h, /absent-card/);
  assert.match(h, /emeta__title/, 'roster 路径的 meta 也要走结构化');
});

test('renderNextCard[roster]: 头号种子 callout 带国旗 + 人名 + 年龄', () => {
  const h = api.renderNextCard({ note: NOTE_WITH_ROSTER, date: '2026-09-25', daysAway: 27 });
  assert.match(h, /next__callout/);
  assert.ok(h.indexOf('🇯🇵') >= 0, '应显示日本国旗');
  assert.ok(h.indexOf('张本美和') >= 0);
  assert.ok(h.indexOf('17岁') >= 0);
});

test('renderNextCard[roster]: 有姓名时不显示「待官方公布」', () => {
  const h = api.renderNextCard({ note: NOTE_WITH_ROSTER, date: '2026-09-25', daysAway: 27 });
  assert.ok(h.indexOf('待官方公布') < 0);
});

// ===========================================================================
// 四、renderNextCard —— fallback 路径(无 roster)
// ===========================================================================

test('renderNextCard[fallback]: meta 同样走 emeta 结构化(不再是一坨)', () => {
  const h = api.renderNextCard({ note: META_0829, date: '2026-09-08', daysAway: 10 });
  assert.match(h, /emeta__title/);
  assert.match(h, /emeta__facts/);
  assert.match(h, /emeta__points/);
});

test('renderNextCard[fallback]: 无姓名种子 → 显示「待官方公布」+ tbd 弱化样式', () => {
  const h = api.renderNextCard({ note: NOTE_SEED_NO_NAME, date: '2026-09-08', daysAway: 10 });
  assert.ok(h.indexOf('待官方公布') >= 0);
  assert.match(h, /next__callout--tbd/);
});

// 8/29 真实 note 里「世界第1」是王楚钦的 rankLabel,本来就该出现在出战卡里;
// 关键是它**不能混进头号种子 callout** —— 旧实现正是把它整个当成了种子选手名。
test('renderNextCard: 头号种子 callout 只渲染张本美和,不混入 rankLabel 片段', () => {
  const h = api.renderNextCard({ note: NOTE_RANKLABEL_TRAP, date: '2026-09-08', daysAway: 10 });
  const callout = (h.match(/<div class="next__callout">[\s\S]*?<\/div>/) || [''])[0];
  assert.ok(callout, '应产出 callout');
  assert.ok(callout.indexOf('张本美和') >= 0, 'callout 应含真实种子选手');
  assert.ok(callout.indexOf('6289分') >= 0, 'callout 应带积分');
  assert.ok(callout.indexOf('世界第') < 0, 'callout 不得混入 rankLabel 片段');
});

// ===========================================================================
// 五、renderItemListHtml(录像/典藏列表:长回顾与短节目混合)
// ===========================================================================

test('renderItemListHtml: 短节目名单行 prog__text,长回顾走结构化', () => {
  const h = api.renderItemListHtml('pending__section--pp', '🏓 乒乓节目(录像/典藏)', [
    { channel: 'CCTV-16', time: '12:20', program: '奥林匹克典藏-东京奥运会乒乓球女子单打决赛' },
    { channel: 'CCTV-5', time: '16:00', program: '比赛5' },
    { channel: 'CCTV-16', time: '17:00', program: RECAP_0829 }
  ]);
  assert.strictEqual((h.match(/prog__text/g) || []).length, 2, '两条短节目走单行');
  assert.ok(h.indexOf('prog__headline') >= 0, '长回顾走结构化');
  assert.ok(h.indexOf('prog__boards') >= 0);
});

test('renderItemListHtml: 每条都带时间与频道', () => {
  const h = api.renderItemListHtml('s', '标题', [
    { channel: 'CCTV-16', time: '17:00', program: RECAP_0829 }
  ]);
  assert.match(h, /pending__time/);
  assert.match(h, /CCTV-16/);
});

// ===========================================================================
// 六、renderMatchNoteHtml(视频块 chip)
// ===========================================================================

test('renderMatchNoteHtml: chips + lead + hint 都渲染', () => {
  const h = api.renderMatchNoteHtml(api.parseMatchNote(VIDEO_NOTE));
  assert.match(h, /vchip/);
  assert.match(h, /vmatch__lead/);
  assert.match(h, /vmatch__hint/);
});

test('renderMatchNoteHtml: 空解析返回空串(调用方回退原文 esc)', () => {
  assert.strictEqual(api.renderMatchNoteHtml(api.parseMatchNote('')), '');
});

// ===========================================================================
// 七、整页构建(真实 data.json)—— 防 undefined / [object Object] 泄漏
// ===========================================================================

test('buildAbove/buildBelow: 真实 data.json 整页渲染无异常、无脏值', () => {
  const data = loadJSON('data.json');
  if (!data) return;   // 数据文件缺失时跳过,不误报失败

  const ctx = api.prepareCtx(data);
  const all = api.buildAbove(ctx, data) + api.buildBelow(ctx, data);

  assert.ok(all.length > 500, '应产出实质 HTML');
  assert.ok(all.indexOf('>undefined<') < 0, '不得出现 >undefined<');
  assert.ok(!/\sundefined\s/.test(all), '不得出现孤立 undefined');
  assert.ok(all.indexOf('[object Object]') < 0);
  assert.ok(all.indexOf('>NaN<') < 0);
});

test('buildAbove/buildBelow: 产出不含未转义的裸 script(防注入)', () => {
  const data = loadJSON('data.json');
  if (!data) return;
  const ctx = api.prepareCtx(data);
  const all = api.buildAbove(ctx, data) + api.buildBelow(ctx, data);
  assert.ok(all.indexOf('<script') < 0, '渲染产物不应含 script 标签');
});

// 2026-10-22 子上反馈:最近一场就是今天(countdownDays=0)时,「还有 0 天」无意义,
// 首屏应直接给赛程,不得渲染 gap-banner;仅 >0 天才显示倒计时。
test('buildAbove: countdownDays=0(今天就有比赛)时不渲染 gap-banner', () => {
  const ctx = { gapMode: true, countdownDays: 0, upcomingContent: [] };
  const html = api.buildAbove(ctx, {});
  assert.ok(html.indexOf('gap-banner') < 0, '0 天不得显示倒计时横幅');
});

test('buildAbove: countdownDays>0 且 gapMode 时渲染 gap-banner 与天数', () => {
  const ctx = { gapMode: true, countdownDays: 2, upcomingContent: [] };
  const html = api.buildAbove(ctx, {});
  assert.match(html, /class="gap-banner"/);
  assert.ok(html.indexOf('还有 <strong>2</strong> 天') >= 0, '应渲染正确天数');
});

// 2026-08-31 线上复盘:真实下一站数据不得再出现 695 字赛程大坨 / 126 字排行榜巨行
// 2026-11-23 修正:原用例无条件断言旧 blob 专属结构(next__lines/emeta__rank >=10),
//   但那只对 8/31 那份含 695 字赛程+126 字排行榜的 note 成立;此后 nextEvent 改成
//   结构化 emeta 卡片(title/facts/points),renderNextCard 走新分支,旧结构自然为 0 →
//   该断言永远 fail,而 deploy-pages.yml 的 Test gate 一旦 fail 就拒绝部署,线上因此
//   冻结在 11/12。改为:仅当 note 仍含旧 blob 特征时才强制旧拆分(守卫不失效);
//   否则验证新结构化卡片正常渲染,且两种 blob 都不得以单一大坨出现。
test('renderNextCard[真实数据]: 下一站卡片无大坨(旧 blob 拆行 / 新结构化)', () => {
  const data = loadJSON('data.json');
  if (!data || !data.nextEvent) return;
  const h = api.renderNextCard(data.nextEvent);
  const note = data.nextEvent.note || '';

  // 旧 8/31 blob 特征仍在 → 必须仍拆成 next__lines / emeta__rank
  const hasOldBlob = note.indexOf(SCHEDULE_BLOB) >= 0 || note.indexOf(RANK_POINT) >= 0;
  if (hasOldBlob) {
    assert.ok(h.indexOf('next__lines') >= 0, '赛程/直播描述段应拆成多行列表');
    assert.ok((h.match(/<ul class="next__lines">/g) || []).length >= 1,
      '应至少出现一个 next__lines');
    assert.ok(h.indexOf('emeta__rank') >= 0, '排行榜要点应拆成子列表');
    assert.ok((h.match(/emeta__rank-item/g) || []).length >= 10, '排行榜应 >=10 名各一行');
  } else {
    // 新结构化卡片:必须有标题 + facts/points 之一,证明走了现代渲染分支
    assert.ok(h.indexOf('emeta__title') >= 0 || h.indexOf('emeta__facts') >= 0,
      '新结构化卡片应渲染 emeta__title/facts');
  }

  assert.strictEqual(h.indexOf(SCHEDULE_BLOB), -1,
    '整段 695 字赛程不得再以单一连续段落出现(已被 ； 拆开)');
  assert.strictEqual(h.indexOf(RANK_POINT), -1,
    '整条 126 字排行榜不得再以单一连续巨行出现(已被拆开)');
});

// 2026-09-01 线上复盘:空窗天叙事体说明(880 字)不得再整坨
test('buildBelow[真实数据]: 空窗天说明拆成 pending__points,容器内最长要点 ≤120 字', () => {
  const data = loadJSON('data.json');
  if (!data) return;
  // 2026-09-08 空窗期结束(澳门站开赛):只有「窗口内可见、且当天无央视直播」的空窗天
  // 才会渲染 dayNote 要点块。若四日窗口内已无此类空窗天(今日/明日/后日都有真实直播),
  // pending__points 自然为 0,本守卫自动休眠;下一个空窗期到来时自动恢复生效。
  const _n = new Date();
  const todayStr = _n.getFullYear() + '-' +
    String(_n.getMonth() + 1).padStart(2, '0') + '-' +
    String(_n.getDate()).padStart(2, '0');
  const hasVisibleEmptyDay = (data.days || []).some(function (x) {
    return x.date >= todayStr && !(x.matches || []).length && x.dayNote;
  });
  if (!hasVisibleEmptyDay) return;
  const ctx = api.prepareCtx(data);
  const all = api.buildAbove(ctx, data) + api.buildBelow(ctx, data);
  const idx = all.indexOf('pending__points');
  assert.ok(idx >= 0, '空窗说明应渲染成 pending__points 要点列表');
  // 取 pending__points 容器段(到其闭合 </div>),逐文本块查最长
  const end = all.indexOf('</div>', idx);
  const seg = all.substring(idx, end + 6);
  const texts = seg.split(/<[^>]+>/).map(s => s.trim()).filter(Boolean);
  const longest = texts.reduce((m, t) => Math.max(m, t.length), 0);
  assert.ok(longest <= 120,
    'pending__points 内最长要点应 ≤120 字(适老化无大坨),实际=' + longest +
    ' :: ' + (texts.sort((a, b) => b.length - a.length)[0] || '').substring(0, 50));
});

// ===========================================================================
// 八、stage 括号说明拆层(2026-09-13)
// 标题 pill 只留「赛事 · 轮次」,括号里的赛制/后续赛程另起一条说明。
// 用线上 9/13 真实 stage 形态构造一天,走整页构建链路断言。
// ===========================================================================

const STAGE_WITH_DETAIL = '女单半决赛(七局四胜,胜者进今晚18:30决赛)';
// 线上 2026-09-13 13:05 真实形态:第一场半决赛已打完
const STAGE_DONE = '女单半决赛(七局四胜),陈熠已晋级今晚18:30决赛';

function stageFixtureData(stage) {
  const data = loadJSON('data.json');
  if (!data) return null;
  const clone = JSON.parse(JSON.stringify(data));
  // 2026-09-14 修复:原写死 2026-09-13,日期推进后该日变成「昨天」,视频兜底块只在
  // 今天/明天/后天分支渲染 → 用例拿不到 vmatch__stage-detail。改为相对 new Date() 动态取今天。
  const t0 = new Date();
  const todayKey = t0.getFullYear() + '-' + String(t0.getMonth() + 1).padStart(2, '0') +
                   '-' + String(t0.getDate()).padStart(2, '0');
  clone.days = [{
    date: todayKey, weekday: '周日',
    matches: [{
      time: '11:00', channel: 'CCTV-5', tournament: 'WTT澳门冠军赛2026',
      stage: stage || STAGE_WITH_DETAIL,
      nationHome: '中国', playerHome: '陈熠',
      playerHomeInfo: '国乒女单,本站8号种子,1/4决赛4-0零封德国43岁削球老将韩莹',
      nationAway: '日本', playerAway: '早田希娜',
      playerAwayInfo: '日本女单,本站4号种子,1/4决赛4-1淘汰队友大藤沙月'
    }],
    schedule: [], pending: []
  }];
  clone.nextEvent = null;
  return clone;
}

test('match 卡: 括号说明不留在标题 pill,另起 .match__stage-detail 条目', () => {
  const data = stageFixtureData();
  if (!data) return;
  const ctx = api.prepareCtx(data);
  const all = api.buildAbove(ctx, data) + api.buildBelow(ctx, data);

  // 标题 pill:赛事 + 轮次,不带括号
  assert.match(all, /class="match__event">🏆 WTT澳门冠军赛2026 · 女单半决赛</);
  assert.strictEqual(all.indexOf('女单半决赛(七局四胜'), -1, '括号说明不得留在标题里');
  // 说明条目紧随其后
  assert.ok(all.indexOf('<div class="match__stage-detail">七局四胜 · 胜者进今晚18:30决赛</div>') >= 0,
    '应产出独立说明条目');
  // 说明条目必须排在标题 pill 之后、时间条之前
  const iEvent = all.indexOf('class="match__event"');
  const iDetail = all.indexOf('class="match__stage-detail"');
  const iBar = all.indexOf('class="match__bar"');
  assert.ok(iEvent > -1 && iDetail > iEvent && iBar > iDetail,
    '顺序应为 标题 → 说明条目 → 时间条');
  // 不得复用 .match__event 的类名(否则两条视觉同级,层次又糊了)
  assert.strictEqual((all.match(/class="match__stage-detail">/g) || []).length, 1);
});

test('match 卡: 已完赛形态(括号在中间 + 逗号后补充)标题同样只留主体', () => {
  const data = stageFixtureData(STAGE_DONE);
  if (!data) return;
  const ctx = api.prepareCtx(data);
  const all = api.buildAbove(ctx, data) + api.buildBelow(ctx, data);

  assert.match(all, /class="match__event">🏆 WTT澳门冠军赛2026 · 女单半决赛</);
  assert.strictEqual(all.indexOf('(七局四胜)'), -1, '括号说明不得留在标题里');
  assert.strictEqual(all.indexOf(',陈熠已晋级'), -1, '逗号后的补充不得留在标题里');
  assert.ok(all.indexOf('<div class="match__stage-detail">七局四胜 · 陈熠已晋级今晚18:30决赛</div>') >= 0,
    '应产出独立说明条目');
});

// 真实数据守卫:标题 pill 一律不得含括号说明(本项目约定 tournament 名称本身不带括号)。
// 窗口里没有带括号的 stage 时本守卫无害通过。
test('buildAbove[真实数据]: 标题 pill 一律不含 stage 括号说明', () => {
  const data = loadJSON('data.json');
  if (!data) return;
  const ctx = api.prepareCtx(data);
  const all = api.buildAbove(ctx, data) + api.buildBelow(ctx, data);
  const events = (all.match(/class="match__event">(.*?)<\/div>/g) || []);
  for (const e of events) {
    assert.ok(e.indexOf('(') < 0 && e.indexOf('（') < 0,
      '标题 pill 不得含括号说明: ' + e);
  }
});

test('match 卡: stage 无括号时不得凭空产出说明条目', () => {
  const data = stageFixtureData();
  if (!data) return;
  data.days[0].matches[0].stage = '女单1/4决赛';
  const ctx = api.prepareCtx(data);
  const all = api.buildAbove(ctx, data) + api.buildBelow(ctx, data);
  assert.match(all, /class="match__event">🏆 WTT澳门冠军赛2026 · 女单1\/4决赛</);
  assert.strictEqual(all.indexOf('match__stage-detail'), -1, '无括号说明时不应产出空条目');
});

// 2026-09-27 子上反馈:今天/明天的赛程早已公布(对阵清清楚楚),页面却顶着「📋 待公布」。
// 根因在两处:① 当天有 CCTV 节目单但无 matches → 徽章走「待公布」分支;
// ② 头部 tag 只在 tvMatches 存在时显示「N 场」,否则写「待公布」。
test('[真实数据] 当天已有赛程时不出现「待公布」,徽章改写「今日赛程」', () => {
  const data = loadJSON('data.json');
  if (!data) return;
  const t0 = new Date();
  const fmt = d => d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
  const todayKey = fmt(t0);
  const tomorrowKey = fmt(new Date(t0.getTime() + 86400000));
  const todayDay = (data.days || []).find(x => x.date === todayKey);
  // 数据窗口推进、今天没有赛程时本守卫休眠
  if (!todayDay || !(todayDay.schedule || []).length) return;
  // 今天已有确定性对阵(matches)时渲染的是比赛卡片,本就不产 pending 徽章,守卫休眠。
  // 2026-12-09 WTT香港总决赛开赛日实证:12/09 有6场matches+2条schedule,当天走比赛卡
  // 分支、无「📺 今天赛程」占位徽章,旧断言误报(与 43a0476 同类过时守卫)。
  if ((todayDay.matches || []).length) return;

  const ctx = api.prepareCtx(data);
  const all = api.buildAbove(ctx, data) + api.buildBelow(ctx, data);
  const end = all.indexOf(tomorrowKey) > 0 ? all.indexOf(tomorrowKey) : all.length;
  const seg = all.substring(all.indexOf(todayKey), end);

  assert.ok(!/pending__badge">📋 待公布/.test(seg),
    '当天赛程已公布,徽章不得再是「待公布」');
  assert.match(seg, /pending__badge">📺 今天赛程</, '应显示「今天赛程」徽章');
  // 头部标签按赛程数走,不再退化成「待公布」
  assert.ok(!/tag--muted">待公布</.test(seg), '头部标签不得显示「待公布」');
  assert.match(seg, /tag tag--muted">(\d+) 场</, '头部标签应显示赛程/场次');
});

test('isPPTVWindow: 只留央视电视上的乒乓直播窗口,剔除录像与非乒乓栏目', () => {
  assert.strictEqual(api.isPPTVWindow({ channel: 'CCTV-5', tournament: '第20届名古屋亚运会乒乓球', content: '女单半决赛 王曼昱 vs 张本美和' }), true);
  assert.strictEqual(api.isPPTVWindow({ channel: 'CCTV-5', tournament: 'x', content: '澳门站实况录像' }), false, '录像不算直播窗口');
  assert.strictEqual(api.isPPTVWindow({ channel: '咪咕视频', tournament: 'WTT', content: '女单决赛' }), false, 'app 平台不算');
  assert.strictEqual(api.isPPTVWindow({ channel: 'CCTV-5', tournament: '央视体育新闻', content: '今日体育要闻' }), false, '新闻类不算');
  assert.strictEqual(api.isPPTVWindow({ channel: 'CCTV-5' }), false, '缺 content/tournament 时安全返回 false');
  // 原「已知宽口径」已修复:词表原含 决赛/单打/团体/世界杯/锦标 等跨项目通用词,
  // 实测 8 样本误判 5 个(足球世界杯预选赛/羽毛球/网球中网/排球世锦赛/全国田径锦标赛)。
  // 现只留乒乓专属词,以下跨项目样本必须判 false —— 否则外婆会按足球时间打开电视。
  assert.strictEqual(api.isPPTVWindow({ channel: 'CCTV-5', tournament: '全国田径锦标赛', content: '男子百米' }), false, '田径不算乒乓');
  assert.strictEqual(api.isPPTVWindow({ channel: 'CCTV-5', tournament: '世界杯预选赛', content: '中国 vs 韩国' }), false, '足球不算乒乓');
  assert.strictEqual(api.isPPTVWindow({ channel: 'CCTV-5', tournament: '中国羽毛球公开赛', content: '男双决赛' }), false, '羽毛球不算乒乓');
  assert.strictEqual(api.isPPTVWindow({ channel: 'CCTV-5', tournament: '排球世锦赛', content: '女子团体决赛' }), false, '排球不算乒乓');
  // 乒乓本身必须仍判 true(赛事名或 content 含专属词)
  assert.strictEqual(api.isPPTVWindow({ channel: 'CCTV-5', tournament: '', content: '乒乓球男单半决赛' }), true, 'content 含乒乓仍算');
});

test('视频块: 走同一条拆分规则(.vmatch__stage-detail),标题 pill 也不带括号', () => {
  const data = stageFixtureData();
  if (!data) return;
  const m = data.days[0].matches[0];
  const video = {
    time: m.time, platform: '咪咕视频', tournament: m.tournament, stage: m.stage,
    nationHome: m.nationHome, playerHome: m.playerHome, playerHomeInfo: m.playerHomeInfo,
    nationAway: m.nationAway, playerAway: m.playerAway, playerAwayInfo: m.playerAwayInfo
  };
  // 无央视电视直播 → 该日走视频块兜底分支
  data.days[0].matches = [];
  data.days[0].videoMatches = [video];
  const ctx = api.prepareCtx(data);
  const all = api.buildAbove(ctx, data) + api.buildBelow(ctx, data);

  assert.match(all, /class="vmatch__event">🏆 WTT澳门冠军赛2026 · 女单半决赛</);
  assert.strictEqual(all.indexOf('女单半决赛(七局四胜'), -1, '视频块标题同样不得带括号');
  assert.ok(all.indexOf('<div class="vmatch__stage-detail">七局四胜 · 胜者进今晚18:30决赛</div>') >= 0,
    '视频块应产出独立说明条目');
});

// ===========================================================================
// 八、style.css 语法守卫(2026-10-22 踩坑后新增)
// 教训:本次修 .gap-banner 时误把 JS 风格 // 注释写进 CSS。CSS 只认 /* */,
// // 会让后续声明解析错乱,而 node --test 只测 app.js 逻辑、完全不覆盖 CSS,
// 错误直接上线。本守卫剥掉合法块注释后,再扫行内 // —— 出现即红。
// ===========================================================================

test('style.css: 不含 CSS 非法的 // 注释(只认 /* */)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const lines = stripped.split('\n');
  const bad = [];
  lines.forEach((line, i) => {
    // url(//...) 之类协议写法少见,本仓库无外链 url(); 命中即视为误写注释
    if (line.includes('//')) bad.push('第 ' + (i + 1) + ' 行: ' + line.trim());
  });
  assert.strictEqual(bad.length, 0, 'CSS 不支持 // 注释,请改为 /* */:\n' + bad.join('\n'));
});
