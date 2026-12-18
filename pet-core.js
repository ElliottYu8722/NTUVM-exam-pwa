/* pet-core.js  純邏輯，不碰 DOM */
(function (root) {
  'use strict';
  var DAY = 86400000;
  var CFG = {
    ageSpeed: 1, decayPerDay: 40, startHappy: 60, startBcs: 5, overUnit: 10,
    graceDays: 7, catchupDays: 7, mealGain: 10, snackGain: 3, snackMax: 5, mealMax: 3,
    playFull: 600, playMinWalk: 300, playGain: 50, firstPlayBonus: 10,
    happyRefuse: 30, capNoCare: 70, levelCosts: [30, 30, 30, 30], maxLevel: 5,
    neuterPrice: 50, dewormPrice: 10, checkupPrice: 20, snackPrice: 1, harnessPrice: 15,
    strollerPrice: 20, dailyNeed: 9, deficitDays: 2, cannedPrice: 10, cannedGain: 20, cannedUnits: 3,
    toyGain: 8, scratchGain: 5, trickGain: 2, trickMax: 6, nailGain: 5, nailDays: 7
  };
  var MEALS = [
    { id: 'small', name: '少量', units: 1, price: 1 },
    { id: 'meal', name: '一餐', units: 3, price: 3 },
    { id: 'big', name: '大份', units: 5, price: 5 }
  ];
  var AUTO_FEEDER = {
    maxCount: 5,
    price: 25,
    capPerUnit: 15,
    intervalHours: 6,
    intervalMs: 6 * 3600 * 1000,
    unitsPerFeed: 3,
    packs: [
      { id: 'small', name: '小包飼料（+5 單位）', units: 5, price: 4 },
      { id: 'medium', name: '中包飼料（+15 單位）', units: 15, price: 11 },
      { id: 'large', name: '大包飼料（+30 單位）', units: 30, price: 20 }
    ]
  };
  var ROOM_EXPAND_PRICE = 100;
  var ROOM_ITEMS = {
    guitar:  { name: '吉他',   icon: '🎸', price: 30, desc: '雙雙線圈＋4+2 旋鈕琴頭的經典電吉他' },
    bass:    { name: '貝斯',   icon: '🎸', price: 30, desc: '漸層虎紋琴身＋金色五金的高級電貝斯' },
    drums:   { name: '鼓',     icon: '🥁', price: 30, desc: '珍珠白五件式爵士鼓與黃銅鈸套裝' },
    piano:   { name: '鋼琴',   icon: '🎹', price: 30, desc: '亮面黑漆三角演奏鋼琴與琴凳' },
    beanbag: { name: '懶骨頭', icon: '🛋️', price: 5,  desc: '柔軟包覆的療癒懶骨頭沙發' }
  };
  var SNACKS = {
    dog: [{ id: 'dbiscuit', name: '狗餅乾' }, { id: 'dental', name: '潔牙骨' }, { id: 'bone', name: '狗骨頭' }, { id: 'jerky', name: '肉乾' }],
    cat: [{ id: 'cbiscuit', name: '貓餅乾' }, { id: 'catgrass', name: '貓草' }, { id: 'puree', name: '貓肉泥' }, { id: 'cdental', name: '貓潔牙骨' }],
    bird: [{ id: 'sunseed', name: '葵花籽' }, { id: 'mineral', name: '鳥類礦物棒' }, { id: 'millet', name: '小米穗' }, { id: 'fruit', name: '蘋果丁' }],
    turtle: [{ id: 'shrimp', name: '乾燥蝦乾' }, { id: 'leaf', name: '地瓜葉' }, { id: 'worm', name: '蚯蚓' }, { id: 'mealworm', name: '麵包蟲' }],
    gecko: [{ id: 'mealworm', name: '麵包蟲' }, { id: 'dubia', name: '杜比亞蟑螂' }, { id: 'superworm', name: '大麥蟲' }, { id: 'silkworm', name: '蠶寶寶' }],
    fish: [{ id: 'bloodworm', name: '紅蟲' }, { id: 'brine', name: '豐年蝦' }, { id: 'krill', name: '磷蝦乾' }, { id: 'algae', name: '藻片' }],
    frog: [{ id: 'waxworm', name: '蠟蟲' }, { id: 'mealworm', name: '麵包蟲' }, { id: 'superworm', name: '大麥蟲' }, { id: 'bsfl', name: '黑水虻幼蟲' }],
    hedgehog: [{ id: 'mealworm', name: '麵包蟲' }, { id: 'fruit', name: '蘋果丁' }, { id: 'waxworm', name: '蠟蟲' }, { id: 'dubia', name: '杜比亞蟑螂' }],
    ferret: [{ id: 'fjerky', name: '雞肉乾' }, { id: 'egg', name: '水煮蛋黃' }, { id: 'fmeat', name: '冷凍肉塊' }, { id: 'fpaste', name: '營養膏' }],
    rodent: [{ id: 'sunseed', name: '葵花籽' }, { id: 'timothy', name: '提摩西草' }, { id: 'carrot', name: '胡蘿蔔丁' }, { id: 'fruit', name: '蘋果丁' }],
    iguana: [{ id: 'igleaf', name: '地瓜葉' }, { id: 'ighibiscus', name: '扶桑花' }, { id: 'igpumpkin', name: '南瓜丁' }, { id: 'igberry', name: '藍莓' }]
  };
  var FOOD = {
    dog: { meal: '狗飼料', canned: '高級罐頭' },
    cat: { meal: '貓飼料', canned: '高級罐頭' },
    bird: { meal: '滋養丸', canned: '新鮮蔬果盤' },
    turtle: { meal: '烏龜浮水飼料', canned: '新鮮小魚蝦' },
    gecko: { meal: '蟋蟀（灑鈣粉）', canned: '蜂蠟蟲大餐' },
    fish: { meal: '魚飼料片', canned: '冷凍鮮蝦' },
    frog: { meal: '蟋蟀（灑鈣粉）', canned: '大隻蚯蚓' },
    hedgehog: { meal: '刺蝟專用飼料', canned: '蟲蟲果丁大餐' },
    ferret: { meal: '貂專用高蛋白飼料', canned: '鮮肉肉泥罐頭' },
    rodent: { meal: '鼠鼠專用飼料', canned: '新鮮蔬果穀物盤' },
    iguana: { meal: '鬣蜥高纖草食飼料', canned: '新鮮蔬果花草沙拉' }
  };
  var GEAR = {
    dog: { base: { name: '初級項圈', desc: '一開始就有，可以直接出門散步' },
      harness: { name: '胸背帶', price: 15, desc: '裝備後可以出門散步' },
      stroller: { name: '外出推車', price: 20, ride: true, model: 'stroller', desc: '裝備後用推車出門，BCS 8 以上也能出門，坐推車不計入減重' } },
    bird: { base: { name: '小鳥籠', ride: true, model: 'cageS', desc: '一開始就有，在家住這裡，也能提著出門' },
      harness: { name: '站棍', price: 10, desc: '出門站在站棍上跟著你，可以下地跳跳走走' },
      stroller: { name: '高級大鳥籠', price: 40, ride: true, model: 'cageL', desc: '寬敞的大籠子，在家和外出都更舒服' } },
    turtle: { base: { name: '塑膠箱輪子推車', ride: true, model: 'tub', desc: '一開始就有，在家住小塑膠箱，外出用有輪子的箱子推車' },
      harness: null,
      stroller: { name: '不鏽鋼玻璃高級推車', price: 40, ride: true, model: 'steel', desc: '不鏽鋼框配玻璃的高級推車' } },
    gecko: { base: { name: '小外出箱', ride: true, model: 'box', desc: '一開始就有，可以裝著出門' },
      harness: null,
      stroller: { name: '小生態箱', price: 30, ride: true, model: 'terra', desc: '有造景和躲避屋的小生態箱，也能帶出門' } },
    fish: { base: { name: '初級水族箱', ride: true, model: 'tankS', desc: '一開始就有，住在這裡，也能放推車上帶出門' },
      harness: null,
      stroller: { name: '高級外出水族箱', price: 40, ride: true, model: 'tankL', desc: '有打氣和水草的大水族箱推車，出門更舒服' } },
    frog: { base: { name: '小外出箱', ride: true, model: 'box', desc: '一開始就有，可以裝著出門' },
      harness: null,
      stroller: { name: '濕土生態缸', price: 30, ride: true, model: 'terra', desc: '鋪了濕潤土壤和躲避屋的生態缸，也能帶出門' } },
    hedgehog: { base: { name: '小外出箱', ride: true, model: 'box', desc: '一開始就有，可以裝著出門' },
      harness: null,
      stroller: { name: '豪華刺蝟跑輪箱', price: 30, ride: true, model: 'terra', desc: '寬敞舒適的小窩推車，也能帶出門' } },
    ferret: { base: { name: '小外出箱', ride: true, model: 'box', desc: '一開始就有，可以裝著出門' },
      harness: { name: '貂專用胸背帶', price: 15, desc: '裝備後可以牽著出門散步探險' },
      stroller: { name: '豪華貂鼠外出籠車', price: 30, ride: true, model: 'terra', desc: '有吊床與小窩的舒適推車，也能帶出門' } },
    rodent: { base: { name: '小外出箱', ride: true, model: 'box', desc: '一開始就有，可以裝著出門' },
      harness: null,
      stroller: { name: '豪華鼠鼠跑輪箱', price: 30, ride: true, model: 'terra', desc: '有跑輪和木屑窩的小生態箱，也能帶出門' } },
    iguana: { base: { name: '小外出箱', ride: true, model: 'box', desc: '一開始就有，可以裝著出門' },
      harness: { name: '蜥蜴專用胸背帶', price: 20, desc: '裝備後可以帶出門曬太陽散步' },
      stroller: { name: '恆溫豪華爬蟲移動箱', price: 40, ride: true, model: 'terra', desc: '有棲木與加溫空間的大生態箱，出門更舒服' } }
  };
  GEAR.cat = GEAR.dog;
  var GO = {
    dog: ['下推車', '上推車'], cat: ['下推車', '上推車'], bird: ['出籠子', '回籠子'], turtle: ['下推車', '回推車'], gecko: ['出箱子', '回箱子'], iguana: ['出箱子', '回箱子'], frog: ['出箱子', '回箱子'], hedgehog: ['出箱子', '回箱子'], ferret: ['出箱子', '回箱子'], rodent: ['出箱子', '回箱子'], fish: null
  };
  var TRICK_SP = { shake: ['dog', 'cat', 'bird', 'ferret'], down: ['dog', 'cat'], spin: ['dog', 'cat', 'bird', 'ferret', 'iguana'], grin: ['dog', 'cat'], nails: ['dog', 'cat', 'bird', 'ferret', 'iguana'] };
  var TOYS = {
    toy: { name: '藏食玩具', price: 15, sp: ['dog', 'cat', 'bird', 'hedgehog', 'ferret', 'rodent'], desc: '把飼料藏在裡面，每天玩一次開心 +' + 8 },
    scratcher: { name: '貓抓板', price: 15, sp: ['cat'], desc: '每天抓一次開心 +' + 5 },
    bubble: { name: '打氣石', price: 15, sp: ['fish'], desc: '每天開一次，看泡泡開心 +' + 5 },
    uvb: { name: 'UVB 曬背燈', price: 15, sp: ['turtle', 'gecko', 'iguana'], desc: '每天曬一次開心 +' + 5 + '，爬蟲類需要 UVB 幫助鈣質代謝' }
  };
  var TRICKS = {
    shake: { name: '握手', price: 20 },
    down: { name: '趴下', price: 20 },
    spin: { name: '轉圈', price: 30 },
    grin: { name: '露齒笑', price: 30 },
    nails: { name: '乖乖剪指甲', price: 20 }
  };
  var ACH = [
    { id: 'meals', name: '一般餐點', steps: [10, 50, 100], reward: [5, 10, 20] },
    { id: 'canned', name: '高級罐頭', steps: [5, 20, 50], reward: [5, 10, 20] },
    { id: 'snacks', name: '零食', steps: [10, 50, 100], reward: [3, 6, 12] },
    { id: 'walks', name: '出去玩', steps: [5, 20, 50], reward: [5, 10, 20] }
  ];
  var LOOK = {
    body: ['瘦', '適中', '胖'],
    hair: ['清爽短髮', '潮流刺蝟頭', '韓系中分', '高馬尾', '柔順長直髮', '氣質丸子頭', '日系鮑伯頭', '浪漫大捲髮', '雙馬尾', '狼尾層次頭', '油頭側分', '法式公主頭'],
    top: ['T 恤', '帽 T', '襯衫', '連身裙', '實驗袍', '條紋衫', 'Polo 衫', '毛茸茸外套', '風衣外套', 'Vet life 棉連帽外套', '針織毛衣', '西裝外套', '短版針織開襟衫', '露肩澎袖上衣', '牛仔夾克', '復古棒球外套', '芭蕾舞衣'],
    bottom: ['長褲', '短褲', '裙子', '工作褲', '寬深色牛仔褲', '淡藍牛仔褲', '工裝褲', '百褶短裙', '優雅長裙', '休閒卡其褲', '寬版運動棉褲', '純白內褲'],
    hairCol: ['#2b2220', '#5a3a26', '#a0662e', '#e2b65a', '#c9c9cf', '#c2475b', '#3e5fae', '#181619', '#7a4c32', '#e8c6a8', '#e9a6b8'],
    cloth: ['#ffffff', '#2b2b33', '#e8833a', '#4aa3df', '#4caf7a', '#f07aa0', '#f6c343', '#8d6bd1', '#c0392b', '#7d8da0', '#f5eedc', '#c8a882', '#4f6b4e', '#1e2d4d', '#6b3b2a', '#d4c4e8'],
    skin: ['#ffe0c7', '#f5cba7', '#e0ac85', '#b9825a', '#8a5a3c'],
    earring: ['無', '金耳釘', '銀耳釘', '金圓環', '銀圓環', '珍珠垂墜', '星星垂墜'],
    glasses: ['無', '經典黑墨鏡', '飛行員墨鏡', '復古圓墨鏡', '貓眼墨鏡', '運動反光墨鏡', '琥珀茶墨鏡'],
    metal: ['無', '金', '銀'],
    thick: ['細', '中', '粗'],
    neckCharm: ['無墜飾', '小蝴蝶', '相扣兩環', '相扣三環'],
    vmWatch: ['無', '左手（午夜黑）', '右手（午夜黑）', '左手（星光銀）', '右手（星光銀）', '左手（香檳金）', '右手（香檳金）']
  };
  function defaultLook(g) {
    var base = g === 'f'
      ? { g: 'f', body: 1, skin: 0, hair: 4, hairCol: 1, top: 0, topCol: 5, bottom: 2, botCol: 1 }
      : { g: 'm', body: 1, skin: 0, hair: 0, hairCol: 0, top: 0, topCol: 3, bottom: 0, botCol: 1 };
    base.earring = 0; base.glasses = 0;
    base.neckMetal = 0; base.neckThick = 1; base.neckCharm = 0;
    base.braceLMetal = 0; base.braceLThick = 1;
    base.braceRMetal = 0; base.braceRThick = 1;
    base.vmWatch = 0;
    return base;
  }
  function normalizeLook(lk) {
    var d = defaultLook(lk && lk.g === 'f' ? 'f' : 'm');
    if (!lk || typeof lk !== 'object') return d;
    for (var k in d) if (lk[k] == null) lk[k] = d[k];
    return lk;
  }
  var XMAS_UNTIL = new Date(2027, 0, 5, 23, 59, 59).getTime();
  var CLOTHES = {
    normal: { name: '一般衣服', price: 10, bonus: 1 },
    trend: { name: '潮衣', price: 30, bonus: 3 },
    gold: { name: '高級華麗金光閃閃衣服', price: 80, bonus: 5, allSp: true },
    xmas: { name: '聖誕限定服飾（衣服＋帽子＋鈴鐺項圈）', price: 20, bonus: 5, until: XMAS_UNTIL, allSp: true },
    butterfly: { name: '大藍閃蝶套裝（蝴蝶翅膀＋觸角）', price: 60, bonus: 5, allSp: true },
    angel: { name: '天使套裝（光環＋羽毛翅膀）', price: 60, bonus: 5, allSp: true },
    sales: { name: '業務員襯衫套裝（白襯衫＋領帶＋識別證）', price: 35, bonus: 4, allSp: true },
    sailor: { name: '學生水手服套裝（水手領＋蝴蝶結＋水手帽）', price: 35, bonus: 4, allSp: true },
    rocker: { name: 'Rocker 搖滾套裝（皮衣＋墨鏡＋鉚釘＋電吉他）', price: 45, bonus: 4, allSp: true },
    vet: { name: '小小獸醫白袍套裝（醫師袍＋聽診器）', price: 40, bonus: 4, allSp: true },
    wizard: { name: '星空魔法師套裝（巫師帽＋星月披風）', price: 50, bonus: 5, allSp: true },
    varsity: { name: 'VM 連帽棒球外套（奶油藍配色）', price: 45, bonus: 4, allSp: true },
    police: { name: '警察套裝', price: 50, bonus: 5, allSp: true },
    party: { name: 'Party裝', price: 50, bonus: 5, allSp: true },
    dino: { name: '連身恐龍裝', price: 50, bonus: 5, allSp: true },
    reindeer: { name: '麋鹿裝', price: 50, bonus: 5, allSp: true },
    chucky: { name: '恰吉裝', price: 50, bonus: 5 },
    sushi: { name: '鮭魚握壽司裝（鮭魚片＋醋飯＋海苔腰帶）', price: 18, bonus: 3, allSp: true, anim: false },
    boba: { name: '台灣珍奶裝（黑糖珍珠奶茶杯＋粗吸管）', price: 20, bonus: 3, allSp: true, anim: false },
    hotdog: { name: '大亨堡熱狗裝（熱狗麵包＋黃芥末波浪醬）', price: 18, bonus: 3, allSp: true, anim: false },
    cardboard: { name: '紙箱宅急便裝（瓦楞紙箱＋易碎貼紙）', price: 15, bonus: 2, allSp: true, anim: false },
    ramen: { name: '拉麵碗裝（青花瓷碗＋溏心蛋＋鳴門卷＋筷子）', price: 24, bonus: 4, allSp: true, anim: false },
    pineapple: { name: '金鑽鳳梨裝（格紋鳳梨身＋鳳梨葉皇冠）', price: 20, bonus: 3, allSp: true, anim: false },
    toast: { name: '吐司麵包臉裝（厚片吐司頭套＋荷包蛋披風）', price: 16, bonus: 3, allSp: true, anim: false },
    chef: { name: '五星大廚裝（雙排扣廚師服＋高聳廚師帽）', price: 26, bonus: 4, allSp: true, anim: false },
    banana: { name: '剝皮香蕉裝（四瓣外翻香蕉皮＋黑梗頭飾）', price: 18, bonus: 3, allSp: true, anim: false },
    cactus: { name: '沙漠仙人掌裝（仙人掌手臂＋頭頂小粉花）', price: 22, bonus: 3, allSp: true, anim: false },
    ufo: { name: '幽浮外星綁架裝（旋轉飛碟＋脈衝光束）', price: 32, bonus: 5, allSp: true, anim: true },
    jetpack: { name: '火箭噴射背包裝（雙噴嘴火焰脈衝＋火花）', price: 30, bonus: 5, allSp: true, anim: true },
    propeller: { name: '竹蜻蜓飛行帽裝（高速旋轉螺旋槳＋護目鏡）', price: 24, bonus: 4, allSp: true, anim: true },
    raincloud: { name: '專屬雷雨雲裝（飄浮烏雲＋落雨滴＋閃電）', price: 28, bonus: 4, allSp: true, anim: true },
    planet: { name: '迷你太陽系星環裝（旋轉土星環＋公轉行星）', price: 34, bonus: 5, allSp: true, anim: true },
    ghost: { name: '飄浮幽靈床單裝（波浪飄動鬼布＋發光南瓜燈）', price: 26, bonus: 4, allSp: true, anim: true },
    samurai: { name: '烈焰武士鎧甲裝（飄揚戰旗＋跳動烈焰）', price: 36, bonus: 5, allSp: true, anim: true },
    bubblesuit: { name: '夢幻泡泡機裝（背負泡泡機＋飄升彩色泡泡）', price: 26, bonus: 4, allSp: true, anim: true },
    dj: { name: '霓虹 DJ 音浪裝（發光耳機＋跳動彩色音柱）', price: 32, bonus: 5, allSp: true, anim: true },
    dragon: { name: '舞龍舞獅燈籠裝（擺動龍頭帽＋搖曳紅燈籠）', price: 38, bonus: 5, allSp: true, anim: true },
    briefs: { name: '純白內褲', price: 15, bonus: 2, allSp: true, anim: false },
    ballet: { name: '芭蕾舞衣', price: 36, bonus: 5, allSp: true, anim: true }
  };
  var BREEDS = [
    { id: 'akita', name: '大秋田', sp: 'dog', tier: 'hard' },
    { id: 'doberman', name: '杜賓', sp: 'dog', tier: 'hard' },
    { id: 'labrador', name: '拉布拉多', sp: 'dog', tier: 'hard' },
    { id: 'blacklab', name: '黑色拉布拉多', sp: 'dog', tier: 'hard' },
    { id: 'golden', name: '黃金獵犬', sp: 'dog', tier: 'hard' },
    { id: 'samoyed', name: '薩摩耶', sp: 'dog', tier: 'hard' },
    { id: 'gsd', name: '德國狼犬', sp: 'dog', tier: 'hard' },
    { id: 'twnative', name: '台灣土狗', sp: 'dog', tier: 'mid' },
    { id: 'shiba', name: '柴犬', sp: 'dog', tier: 'mid' },
    { id: 'borderCollie', name: '邊境牧羊犬（黑白）', sp: 'dog', tier: 'mid' },
    { id: 'borderCollieGold', name: '邊境牧羊犬（黃白）', sp: 'dog', tier: 'mid' },
    { id: 'mixdog', name: '米克斯', sp: 'dog', tier: 'mid' },
    { id: 'twdog', name: '台灣犬（高山犬）', sp: 'dog', tier: 'mid' },
    { id: 'corgi', name: '柯基', sp: 'dog', tier: 'mid' },
    { id: 'beagle', name: '米格魯', sp: 'dog', tier: 'mid' },
    { id: 'cockerBrown', name: '可卡犬（咖啡色）', sp: 'dog', tier: 'mid' },
    { id: 'americanBully', name: '惡霸犬', sp: 'dog', tier: 'mid' },
    { id: 'maltese', name: '馬爾濟斯', sp: 'dog', tier: 'easy' },
    { id: 'pom', name: '博美', sp: 'dog', tier: 'easy' },
    { id: 'yorkie', name: '約克夏', sp: 'dog', tier: 'easy' },
    { id: 'schnauzer', name: '雪納瑞', sp: 'dog', tier: 'easy' },
    { id: 'chihuahua', name: '吉娃娃', sp: 'dog', tier: 'easy' },
    { id: 'chiBW', name: '吉娃娃（黑白）', sp: 'dog', tier: 'easy' },
    { id: 'poodleBlack', name: '貴賓（黑色）', sp: 'dog', tier: 'easy' },
    { id: 'poodleOrange', name: '貴賓（杏橘）', sp: 'dog', tier: 'easy' },
    { id: 'poodleCream', name: '貴賓（奶油）', sp: 'dog', tier: 'easy' },
    { id: 'poodleRed', name: '貴賓（紅貴賓）', sp: 'dog', tier: 'easy' },
    { id: 'orange', name: '橘色短毛貓（大貓）', sp: 'cat', tier: 'hard' },
    { id: 'bsh', name: '英國短毛貓', sp: 'cat', tier: 'mid' },
    { id: 'ash', name: '美國短毛貓', sp: 'cat', tier: 'mid' },
    { id: 'tabby', name: '台灣虎斑米克斯貓', sp: 'cat', tier: 'mid' },
    { id: 'persian', name: '波斯貓', sp: 'cat', tier: 'mid' },
    { id: 'calico', name: '三花貓', sp: 'cat', tier: 'mid' },
    { id: 'siamese', name: '暹羅貓', sp: 'cat', tier: 'easy' },
    { id: 'rblue', name: '俄羅斯藍貓', sp: 'cat', tier: 'easy' },
    { id: 'abys', name: '阿比西尼亞貓', sp: 'cat', tier: 'easy' },
    { id: 'singa', name: '新加坡貓', sp: 'cat', tier: 'easy' },
    { id: 'bombay', name: '孟買貓', sp: 'cat', tier: 'easy' },
    { id: 'munchkin', name: '黃色曼赤肯', sp: 'cat', tier: 'easy' },
    { id: 'flatCatOrange', name: '扁臉貓（橘貓）', sp: 'cat', tier: 'mid' },
    { id: 'flatCatGray', name: '扁臉貓（灰色）', sp: 'cat', tier: 'mid' },
    { id: 'ragdoll', name: '布偶貓', sp: 'cat', tier: 'mid' },
    { id: 'cockatoo', name: '巴丹鸚鵡', sp: 'bird', tier: 'hard' },
    { id: 'grey', name: '灰鸚鵡', sp: 'bird', tier: 'hard' },
    { id: 'myna', name: '八哥', sp: 'bird', tier: 'mid' },
    { id: 'monk', name: '和尚鸚鵡', sp: 'bird', tier: 'mid' },
    { id: 'gcaique', name: '金頭凱克', sp: 'bird', tier: 'mid' },
    { id: 'bcaique', name: '黑頭凱克', sp: 'bird', tier: 'mid' },
    { id: 'lory', name: '吸蜜鸚鵡', sp: 'bird', tier: 'mid' },
    { id: 'budgie', name: '虎皮鸚鵡', sp: 'bird', tier: 'easy' },
    { id: 'budgieBlue', name: '虎皮鸚鵡（天空藍）', sp: 'bird', tier: 'easy' },
    { id: 'budgieViolet', name: '虎皮鸚鵡（紫羅蘭）', sp: 'bird', tier: 'easy' },
    { id: 'budgieYellowface', name: '虎皮鸚鵡（黃臉藍）', sp: 'bird', tier: 'easy' },
    { id: 'budgieLutino', name: '虎皮鸚鵡（黃化金黃）', sp: 'bird', tier: 'easy' },
    { id: 'budgieAlbino', name: '虎皮鸚鵡（白化純白）', sp: 'bird', tier: 'easy' },
    { id: 'budgiePied', name: '虎皮鸚鵡（派特花紋）', sp: 'bird', tier: 'easy' },
    { id: 'tielk', name: '玄鳳鸚鵡・黑', sp: 'bird', tier: 'easy' },
    { id: 'tielw', name: '玄鳳鸚鵡・白', sp: 'bird', tier: 'easy' },
    { id: 'tiely', name: '玄鳳鸚鵡・黃', sp: 'bird', tier: 'easy' },
    { id: 'slider', name: '巴西龜', sp: 'turtle', tier: 'mid' },
    { id: 'stripedTurtle', name: '斑龜', sp: 'turtle', tier: 'mid' },
    { id: 'hedgehog', name: '刺蝟', sp: 'hedgehog', tier: 'easy' },
    { id: 'ferret', name: '貂（雪貂）', sp: 'ferret', tier: 'easy' },
    { id: 'guineaPig', name: '天竺鼠', sp: 'rodent', tier: 'easy' },
    { id: 'mapleHamster', name: '楓葉鼠', sp: 'rodent', tier: 'easy' },
    { id: 'hamsterYellow', name: '小倉鼠（黃色）', sp: 'rodent', tier: 'easy' },
    { id: 'hamsterGray', name: '小倉鼠（灰色）', sp: 'rodent', tier: 'easy' },
    { id: 'fancyRat', name: '花枝鼠', sp: 'rodent', tier: 'easy' },
    { id: 'leo', name: '守宮（豹紋守宮）', sp: 'gecko', tier: 'easy' },
    { id: 'leoBW', name: '守宮（黑白色）', sp: 'gecko', tier: 'easy' },
    { id: 'iguana', name: '綠鬣蜥', sp: 'iguana', tier: 'easy' },
    { id: 'horned', name: '角蛙', sp: 'frog', tier: 'mid' },
    { id: 'tai', name: '鯛魚', sp: 'fish', tier: 'easy' }
  ];
  var EXOTIC_SP = ['hedgehog', 'ferret', 'rodent', 'iguana', 'frog', 'gecko', 'fish'];
  var SPECIES = [['dog', '狗'], ['cat', '貓'], ['bird', '鳥'], ['turtle', '烏龜'], ['exotic', '特寵']];
  function adoptGroupOf(b) { var sp = typeof b === 'string' ? b : (b && b.sp); return EXOTIC_SP.indexOf(sp) >= 0 ? 'exotic' : sp; }
  var FEED_STYLE = { dog: 'bowl', cat: 'bowl', bird: 'dish', turtle: 'float', gecko: 'tongs', iguana: 'dish', frog: 'tongs', hedgehog: 'dish', ferret: 'bowl', rodent: 'dish', fish: 'flake' };

  function breed(id) { for (var i = 0; i < BREEDS.length; i++) if (BREEDS[i].id === id) return BREEDS[i]; return null; }
  function spOf(p) { var b = breed(p && p.breedId); return b ? b.sp : 'dog'; }
  function food(p) { return FOOD[spOf(p)] || FOOD.dog; }
  function feedStyle(p) { return FEED_STYLE[spOf(p)] || 'bowl'; }
  function gearSet(p) { return GEAR[spOf(p)] || GEAR.dog; }
  function gearOf(p) {
    var G = gearSet(p), it = p.items || {}, eq = p.equip || {};
    if (G.stroller && it.stroller && eq.stroller) return { key: 'stroller', name: G.stroller.name, ride: !!G.stroller.ride, model: G.stroller.model };
    if (G.harness && it.harness && eq.harness) return { key: 'harness', name: G.harness.name, ride: false, model: '' };
    return { key: 'base', name: G.base.name, ride: !!G.base.ride, model: G.base.model || '' };
  }
  function goText(p) { var k = spOf(p); return k in GO ? GO[k] : GO.dog; }
  function trickOk(p, k) { return (TRICK_SP[k] || []).indexOf(spOf(p)) >= 0; }
  function mammal(p) { var sp = spOf(p); return sp === 'dog' || sp === 'cat'; }
  function clothOk(p, k) { return !!(CLOTHES[k] && (mammal(p) || CLOTHES[k].allSp)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function monthKey(ts) { return dayKey(ts).slice(0, 7); }
  function nextDay(k) {
    var a = k.split('-'); var d = new Date(+a[0], +a[1] - 1, +a[2] + 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rid(len, alphabet) {
    var out = '', i, arr = new Uint32Array(len);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(arr);
    else for (i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 4294967295);
    for (i = 0; i < len; i++) out += alphabet.charAt(arr[i] % alphabet.length);
    return out;
  }
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function newState() {
    return { v: 1, owner: null, coins: 100, gift100: 1, pets: [], quizSeen: {}, examRecSeen: {}, roomItems: {}, roomExpanded: false, stats: newStats(), ach: {}, friends: [], studyLog: [], studyGoals: {}, createdTs: Date.now() };
  }
  function newStats() { return { quizCorrect: 0, meals: 0, canned: 0, snacks: 0, walks: 0 }; }
  function migratePet(p) {
    if (!p.items) p.items = {};
    if (!p.items.clothes) p.items.clothes = {};
    for (var ck in CLOTHES) if (p.items.clothes[ck] == null) p.items.clothes[ck] = false;
    if (!p.equip) p.equip = { harness: !!p.items.harness, stroller: false };
    if (p.items.toy == null) p.items.toy = false;
    if (p.items.scratcher == null) p.items.scratcher = false;
    if (p.items.uvb == null) p.items.uvb = false;
    if (p.items.bubble == null) p.items.bubble = false;
    if (!p.tricks) p.tricks = {};
    if (!p.daily) p.daily = {};
    if (p.nailTs == null) p.nailTs = p.adoptTs || Date.now();
    if (p.tricksToday == null) p.tricksToday = 0;
    if (!p.autoFeeder || typeof p.autoFeeder !== 'object') p.autoFeeder = { count: 0, food: 0, lastFeedTs: 0 };
    p.autoFeeder.count = clamp(Math.floor(Number(p.autoFeeder.count) || 0), 0, AUTO_FEEDER.maxCount);
    p.autoFeeder.food = clamp(Math.floor(Number(p.autoFeeder.food) || 0), 0, p.autoFeeder.count * AUTO_FEEDER.capPerUnit);
    p.autoFeeder.lastFeedTs = Math.max(0, Number(p.autoFeeder.lastFeedTs) || 0);
    return p;
  }
  function migrate(s) {
    if (!s) return s;
    if (!s.stats) s.stats = newStats();
    var d = newStats(); for (var k in d) if (typeof s.stats[k] !== 'number') s.stats[k] = d[k];
    if (!s.ach) s.ach = {};
    if (!Array.isArray(s.friends)) s.friends = [];
    if (!s.quizSeen) s.quizSeen = {};
    if (!s.examRecSeen || typeof s.examRecSeen !== 'object') s.examRecSeen = {};
    if (!s.roomItems || typeof s.roomItems !== 'object') s.roomItems = {};
    if (typeof s.roomExpanded !== 'boolean') s.roomExpanded = false;
    if (!Array.isArray(s.studyLog)) s.studyLog = [];
    if (!s.studyGoals || typeof s.studyGoals !== 'object' || Array.isArray(s.studyGoals)) s.studyGoals = {};
    if (!s.gift100) { s.gift100 = 1; s.coins = (s.coins || 0) + 100; }
    if (s.owner) s.owner.look = normalizeLook(s.owner.look);
    (s.pets || []).forEach(migratePet);
    return s;
  }
  var DAY = 86400000;
  function waitText(ms) { var h = Math.ceil(ms / 3600000); return h > 24 ? Math.ceil(h / 24) + ' 天' : h + ' 小時'; }
  function renamePet(s, id, name, now) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    name = String(name || '').trim().slice(0, 12); if (!name) return { ok: false, msg: '請輸入名字' };
    if (name === p.name) return { ok: false, msg: '名字沒有改變' };
    var left = (p.renameTs || 0) + 7 * DAY - now;
    if (left > 0) return { ok: false, msg: '寵物名字一週只能改一次，還要 ' + waitText(left) };
    p.name = name; p.renameTs = now; return { ok: true, msg: '改名為 ' + name };
  }
  function renameOwner(s, name, now) {
    if (!s.owner) return { ok: false, msg: '請先建立飼主資料' };
    name = String(name || '').trim().slice(0, 12); if (!name) return { ok: false, msg: '請輸入名字' };
    if (name === s.owner.name) return { ok: false, msg: '名字沒有改變' };
    var left = (s.owner.renameTs || 0) + DAY - now;
    if (left > 0) return { ok: false, msg: '飼主名字一天只能改一次，還要 ' + waitText(left) };
    s.owner.name = name; s.owner.renameTs = now; return { ok: true, msg: '改名為 ' + name };
  }
  function createOwner(s, name) {
    s.owner = {
      name: name, level: 1, look: defaultLook('m'),
      friendCode: rid(8, ALPHA),
      recoveryCode: rid(4, ALPHA) + '-' + rid(4, ALPHA) + '-' + rid(4, ALPHA)
    };
    return { ok: true, msg: '已建立飼主資料' };
  }
  function need(p) { return p.neutered ? CFG.dailyNeed - 1 : CFG.dailyNeed; }
  function clothesBonus(p) { return p.wear && CLOTHES[p.wear] && p.items.clothes[p.wear] ? CLOTHES[p.wear].bonus : 0; }
  function ageDays(p, now) { return p.initAgeDays + Math.max(0, now - p.adoptTs) / DAY * CFG.ageSpeed; }
  function ageText(p, now) {
    var d = Math.floor(ageDays(p, now)); var y = Math.floor(d / 365); var m = Math.floor((d % 365) / 30);
    if (y > 0) return y + ' 歲 ' + m + ' 個月';
    if (m > 0) return m + ' 個月';
    return d + ' 天';
  }
  function bcsLabel(b) { return b <= 3 ? '過瘦' : (b <= 5 ? '理想' : (b <= 7 ? '過重' : '肥胖')); }
  var MUSCLE = ['普通', '精壯', '超壯'];

  function adopt(s, breedId, name, initAgeDays, now) {
    if (!s.owner) return { ok: false, msg: '請先建立飼主資料' };
    if (s.pets.length >= s.owner.level) return { ok: false, msg: '飼主等級 ' + s.owner.level + ' 最多養 ' + s.owner.level + ' 隻，請先升級' };
    var b = breed(breedId); if (!b) return { ok: false, msg: '找不到品種' };
    name = String(name || '').trim(); if (!name) return { ok: false, msg: '請幫牠取名字' };
    var mk = monthKey(now);
    var cl0 = {}; for (var ck in CLOTHES) cl0[ck] = false;
    var p = {
      id: 'p' + now.toString(36) + rid(3, ALPHA), name: name, breedId: breedId,
      adoptTs: now, initAgeDays: Math.max(0, Math.round(initAgeDays || 0)),
      neutered: false, bcs: 5, happy: CFG.startHappy, happyTs: now, muscle: 0,
      muscleWalks: 0, walkTotal: 0, walkCounter: 0, deficitDays: 0, excess: 0,
      dayKey: dayKey(now), fed: 0, meals: 0, snacks: 0, playedToday: false,
      care: { deworm: mk, checkup: mk },
      items: { harness: false, stroller: false, toy: false, scratcher: false, clothes: cl0 },
      equip: { harness: false, stroller: false }, tricks: {}, daily: {}, nailTs: now, tricksToday: 0,
      autoFeeder: { count: 0, food: 0, lastFeedTs: 0 },
      wear: ''
    };
    s.pets.push(p);
    return { ok: true, msg: name + ' 成為你的家人了', pet: p };
  }
  function removePet(s, id) {
    if (!s || !Array.isArray(s.pets)) return { ok: false, msg: '找不到寵物' };
    var idx = -1;
    for (var i = 0; i < s.pets.length; i++) if (s.pets[i].id === id) { idx = i; break; }
    if (idx < 0) return { ok: false, msg: '找不到寵物' };
    var removed = s.pets.splice(idx, 1)[0];
    return { ok: true, msg: '已清除 ' + removed.name + ' 的資料', pet: removed };
  }

  function closeDay(p) {
    var N = need(p);
    if (p.fed <= 0) { p.bcs = clamp(p.bcs - 1, 1, 9); p.deficitDays = 0; p.excess = 0; }
    else if (p.fed < N) {
      p.deficitDays++; p.excess = 0;
      if (p.deficitDays >= CFG.deficitDays) { p.bcs = clamp(p.bcs - 1, 1, 9); p.deficitDays = 0; }
    } else {
      p.deficitDays = 0; p.excess += p.fed - N;
      if (p.excess >= CFG.overUnit) { p.bcs = clamp(p.bcs + 1, 1, 9); p.excess -= CFG.overUnit; }
      p.excess = Math.min(p.excess, CFG.overUnit * 3);
    }
    p.fed = 0; p.meals = 0; p.snacks = 0; p.playedToday = false; p.daily = {}; p.tricksToday = 0;
  }
  function overdueCare(p, now) {
    if (new Date(now).getDate() <= CFG.graceDays) return false;
    var mk = monthKey(now);
    return p.care.deworm !== mk || p.care.checkup !== mk;
  }
  function settle(p, now) {
    var rate = (CFG.decayPerDay - clothesBonus(p)) / DAY;
    var curTs = p.happyTs || now;
    var today = dayKey(now), guard = 0;
    function advanceDaysTo(targetDay) {
      while (p.dayKey < targetDay && guard < CFG.catchupDays) { closeDay(p); p.dayKey = nextDay(p.dayKey); guard++; }
      if (p.dayKey < targetDay) { p.dayKey = targetDay; p.fed = 0; p.meals = 0; p.snacks = 0; p.playedToday = false; p.daily = {}; p.tricksToday = 0; }
    }
    // 自動餵食器：有儲糧時每 6 小時自動放飯 1 次（依時間順序逐次結算開心值與跨日）
    if (p.autoFeeder && p.autoFeeder.count > 0 && p.autoFeeder.food > 0) {
      if (!p.autoFeeder.lastFeedTs || p.autoFeeder.lastFeedTs <= 0) p.autoFeeder.lastFeedTs = curTs;
      var minStart = now - CFG.catchupDays * DAY;
      if (p.autoFeeder.lastFeedTs < minStart) p.autoFeeder.lastFeedTs = minStart;
      while (p.autoFeeder.food > 0 && p.autoFeeder.lastFeedTs + AUTO_FEEDER.intervalMs <= now) {
        var feedTs = p.autoFeeder.lastFeedTs + AUTO_FEEDER.intervalMs;
        if (feedTs > curTs) {
          p.happy = Math.max(0, p.happy - rate * Math.min(feedTs - curTs, 14 * DAY));
          curTs = feedTs;
        }
        var feedDay = dayKey(feedTs);
        if (p.dayKey < feedDay) advanceDaysTo(feedDay);
        var u = Math.min(AUTO_FEEDER.unitsPerFeed, p.autoFeeder.food);
        p.autoFeeder.food -= u;
        p.fed += u;
        p.meals++;
        p.happy = clamp(p.happy + CFG.mealGain, 0, 100);
        p.autoFeeder.lastFeedTs = feedTs;
      }
    }
    if (now > curTs) {
      p.happy = Math.max(0, p.happy - rate * Math.min(now - curTs, 14 * DAY));
    }
    p.happyTs = now;
    if (p.dayKey < today) advanceDaysTo(today);
    if (overdueCare(p, now)) p.happy = Math.min(p.happy, CFG.capNoCare);
  }
  function tick(s, now) { migrate(s); for (var i = 0; i < s.pets.length; i++) settle(s.pets[i], now); s.lastTs = now; }
  function bump(s, key) {
    s.stats[key] = (s.stats[key] || 0) + 1;
    var out = [];
    ACH.forEach(function (a) {
      if (a.id !== key) return;
      var got = s.ach[a.id] || 0;
      while (got < a.steps.length && s.stats[key] >= a.steps[got]) {
        s.coins += a.reward[got]; out.push(a.name + ' ' + a.steps[got] + ' 次成就 +' + a.reward[got] + ' 金幣'); got++;
      }
      s.ach[a.id] = got;
    });
    return out.length ? '，' + out.join('，') : '';
  }
  function gain(p, v, now) {
    p.happy = clamp(p.happy + v, 0, 100);
    if (overdueCare(p, now)) p.happy = Math.min(p.happy, CFG.capNoCare);
  }
  function findPet(s, id) { for (var i = 0; i < s.pets.length; i++) if (s.pets[i].id === id) return s.pets[i]; return null; }
  function spend(s, n) { if (s.coins < n) return false; s.coins -= n; return true; }

  function mealById(id) { for (var i = 0; i < MEALS.length; i++) if (MEALS[i].id === id) return MEALS[i]; return null; }
  function feed(s, id, kind, now) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    var canned = kind === 'canned', F = food(p), m = canned ? { name: F.canned, units: CFG.cannedUnits, price: CFG.cannedPrice } : mealById(kind);
    if (!m) return { ok: false, msg: '未知餐點' };
    if (!spend(s, m.price)) return { ok: false, msg: '金幣不夠，需要 ' + m.price + ' 金幣' };
    var g = canned ? CFG.cannedGain : CFG.mealGain;
    p.meals++; p.fed += m.units; gain(p, g, now);
    var extra = bump(s, canned ? 'canned' : 'meals');
    return { ok: true, msg: '吃了' + (canned ? F.canned : m.name + F.meal) + '，開心 +' + g + extra, food: canned ? 'canned' : 'kibble', style: feedStyle(p) };
  }
  function snackList(p) { return SNACKS[spOf(p)] || SNACKS.dog; }
  function snack(s, id, now, snackId) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    var list = snackList(p), it = list[0];
    for (var i = 0; i < list.length; i++) if (list[i].id === snackId) it = list[i];
    if (!spend(s, CFG.snackPrice)) return { ok: false, msg: '金幣不夠' };
    p.snacks++; p.fed += 1; gain(p, CFG.snackGain, now);
    return { ok: true, msg: it.name + '，開心 +' + CFG.snackGain + bump(s, 'snacks'), snack: it.id, style: feedStyle(p) };
  }
  function canPlay(p) {
    var gr = gearOf(p);
    if (p.happy < CFG.happyRefuse) return { ok: false, msg: p.name + ' 太沒精神了，先餵牠吃東西吧' };
    if (p.bcs >= 8 && !gr.ride) return { ok: false, msg: p.name + ' 太胖走不動，需要裝備推車' };
    return { ok: true, msg: 'OK', stroller: gr.ride, model: gr.model, gear: gr.name, go: goText(p), sp: spOf(p) };
  }
  function playFinish(s, id, seconds, now, walkSec) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    seconds = clamp(Math.floor(seconds), 0, CFG.playFull);
    var pts = Math.floor(CFG.playGain * seconds / CFG.playFull);
    var full = seconds >= CFG.playFull, msgs = [];
    if (full && !p.playedToday) { pts += CFG.firstPlayBonus; msgs.push('今日首次完成 +' + CFG.firstPlayBonus); }
    if (seconds >= CFG.playFull) p.playedToday = true;
    gain(p, pts, now);
    msgs.unshift('開心 +' + pts);
    if (seconds >= CFG.playMinWalk) {
      var strollerWalk = walkSec == null ? gearOf(p).ride : walkSec < CFG.playMinWalk;
      p.walkTotal++;
      if (!strollerWalk) {
        if (p.bcs >= 6) {
          p.walkCounter++;
          if (p.walkCounter >= 3) { p.walkCounter = 0; p.bcs = clamp(p.bcs - 1, 1, 9); msgs.push('BCS -1'); }
        } else if (p.bcs >= 4) {
          p.muscleWalks++;
          var m = p.muscleWalks >= 100 ? 2 : (p.muscleWalks >= 30 ? 1 : 0);
          if (m > p.muscle) { p.muscle = m; msgs.push('體態升級：' + MUSCLE[m]); }
        }
      } else msgs.push('待在' + (gearOf(p).ride ? gearOf(p).name : '推車') + '裡的時間不計入 BCS');
    }
    var ex = seconds >= 60 ? bump(s, 'walks') : '';
    return { ok: true, msg: msgs.join('，') + ex, points: pts };
  }
  function buyItem(s, id, item) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    if (item === 'harness' || item === 'stroller') {
      var G = gearSet(p)[item];
      if (!G) return { ok: false, msg: '這個寵物用不到' };
      if (p.items[item]) return { ok: false, msg: '已經有了' };
      if (!spend(s, G.price)) return { ok: false, msg: '金幣不夠' };
      p.items[item] = true; p.equip[item] = true; p.equip[item === 'harness' ? 'stroller' : 'harness'] = false;
      return { ok: true, msg: '買了' + G.name + '，已裝備' };
    }
    if (TOYS[item]) {
      if (TOYS[item].sp.indexOf(spOf(p)) < 0) return { ok: false, msg: '這個寵物用不到' };
      if (p.items[item]) return { ok: false, msg: '已經有了' };
      if (!spend(s, TOYS[item].price)) return { ok: false, msg: '金幣不夠' };
      p.items[item] = true; return { ok: true, msg: '買了' + TOYS[item].name + '，放在房間裡了' };
    }
    if (CLOTHES[item]) {
      if (!clothOk(p, item)) return { ok: false, msg: '這個寵物不適合穿衣服' };
      if (CLOTHES[item].until && Date.now() > CLOTHES[item].until) return { ok: false, msg: '聖誕限定服飾已經下架了' };
      if (p.items.clothes[item]) return { ok: false, msg: '已經有了' };
      if (!spend(s, CLOTHES[item].price)) return { ok: false, msg: '金幣不夠' };
      p.items.clothes[item] = true; p.wear = item; return { ok: true, msg: '買了' + CLOTHES[item].name + '並穿上' };
    }
    return { ok: false, msg: '未知商品' };
  }
  function equip(s, id, item, on) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    if (!p.items[item]) return { ok: false, msg: '還沒買' };
    p.equip[item] = !!on;
    if (on) p.equip[item === 'harness' ? 'stroller' : 'harness'] = false;
    var G = gearSet(p)[item], nm = G ? G.name : '';
    return { ok: true, msg: on ? '已裝備' + nm : '已卸下' + nm };
  }
  function useToy(s, id, item, now) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    if (!p.items[item]) return { ok: false, msg: '還沒買' };
    if (p.daily[item]) return { ok: false, msg: '今天玩過了，明天再來' };
    p.daily[item] = 1;
    var g = item === 'toy' ? CFG.toyGain : CFG.scratchGain; gain(p, g, now);
    if (item === 'uvb') return { ok: true, msg: '曬了 UVB 燈，開心 +' + g };
    if (item === 'bubble') return { ok: true, msg: '打氣石冒出好多泡泡，開心 +' + g };
    return { ok: true, msg: TOYS[item].name + '，開心 +' + g };
  }
  function learn(s, id, trick) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    var t = TRICKS[trick]; if (!t) return { ok: false, msg: '未知技能' };
    if (!trickOk(p, trick)) return { ok: false, msg: '這個寵物學不了這招' };
    if (p.tricks[trick]) return { ok: false, msg: '已經學會了' };
    if (!spend(s, t.price)) return { ok: false, msg: '金幣不夠，需要 ' + t.price + ' 金幣' };
    p.tricks[trick] = 1; return { ok: true, msg: p.name + ' 學會「' + t.name + '」了' };
  }
  function perform(s, id, trick, now) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    if (!p.tricks[trick]) return { ok: false, msg: '還沒學會' };
    var g = 0;
    if (p.tricksToday < CFG.trickMax) { p.tricksToday++; g = CFG.trickGain; gain(p, g, now); }
    return { ok: true, msg: TRICKS[trick].name + (g ? '，開心 +' + g : '') };
  }
  function nailDue(p, now) { return now - (p.nailTs || 0) >= CFG.nailDays * DAY; }
  function trimNails(s, id, now) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    if (!p.tricks.nails) return { ok: false, msg: '先學會「乖乖剪指甲」' };
    var due = nailDue(p, now); p.nailTs = now;
    if (due) gain(p, CFG.nailGain, now);
    return { ok: true, msg: due ? '剪好指甲了，開心 +' + CFG.nailGain : '指甲修好了（' + CFG.nailDays + ' 天後再剪會加開心）' };
  }
  function wear(s, id, item) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    if (item && !p.items.clothes[item]) return { ok: false, msg: '還沒買這件' };
    p.wear = item || ''; return { ok: true, msg: item ? '已穿上' : '已脫下' };
  }
  function care(s, id, kind, now) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    var mk = monthKey(now);
    if (kind === 'neuter') {
      if (!mammal(p)) return { ok: false, msg: '這個寵物不需要結紮' };
      if (p.neutered) return { ok: false, msg: '已經結紮過了' };
      if (!spend(s, CFG.neuterPrice)) return { ok: false, msg: '金幣不夠' };
      p.neutered = true; return { ok: true, msg: '結紮完成，食量需求 -10%' };
    }
    if (kind !== 'deworm' && kind !== 'checkup') return { ok: false, msg: '未知項目' };
    if (p.care[kind] === mk) return { ok: false, msg: '本月已完成' };
    var price = kind === 'deworm' ? CFG.dewormPrice : CFG.checkupPrice;
    if (!spend(s, price)) return { ok: false, msg: '金幣不夠' };
    p.care[kind] = mk; return { ok: true, msg: kind === 'deworm' ? '驅蟲完成' : '健康檢查完成' };
  }
  function upgrade(s) {
    if (!s.owner) return { ok: false, msg: '請先建立飼主資料' };
    if (s.owner.level >= CFG.maxLevel) return { ok: false, msg: '已經是最高等級' };
    var cost = CFG.levelCosts[s.owner.level - 1];
    if (!spend(s, cost)) return { ok: false, msg: '需要 ' + cost + ' 金幣' };
    s.owner.level++; return { ok: true, msg: '升到等級 ' + s.owner.level + '，最多可養 ' + s.owner.level + ' 隻' };
  }
  function awardQuiz(s, qid, now, sid) {
    if (!qid) return 0;
    var key = (sid || 'x') + '|' + qid;
    if (s.quizSeen[key]) return 0;
    s.quizSeen[key] = now; s.coins++; s.stats.quizCorrect++;
    var keys = Object.keys(s.quizSeen);
    if (keys.length > 1500) for (var i = 0; i < keys.length; i++) if (now - s.quizSeen[keys[i]] >= 2 * DAY) delete s.quizSeen[keys[i]];
    return 1;
  }
  function recordStudy(s, sec, place, now) {
    if (!s) return false;
    sec = Math.round(sec || 0);
    if (sec < 1) return false;
    if (!Array.isArray(s.studyLog)) s.studyLog = [];
    var ts = now == null ? Date.now() : now;
    s.studyLog.push({ day: dayKey(ts), sec: sec, place: place || 'room', ts: ts });
    if (s.studyLog.length > 400) s.studyLog.splice(0, s.studyLog.length - 400);
    return true;
  }
  function studyStats(s, now, liveSec, numDays) {
    var ts = now == null ? Date.now() : now, n = numDays || 7, live = Math.max(0, Math.round(liveSec || 0));
    var days = [], map = {}, i;
    for (i = n - 1; i >= 0; i--) {
      var d = new Date(ts - i * DAY), dk = dayKey(d.getTime());
      var entry = { day: dk, label: (d.getMonth() + 1) + '/' + d.getDate(), sec: 0, min: 0 };
      days.push(entry); map[dk] = entry;
    }
    var log = (s && Array.isArray(s.studyLog)) ? s.studyLog : [];
    var totalSec = 0, sessionsCount = 0, maxFocusSec = 0;
    for (i = 0; i < log.length; i++) {
      var it = log[i]; if (!it || !(it.sec > 0)) continue;
      totalSec += it.sec; sessionsCount++;
      if (it.sec > maxFocusSec) maxFocusSec = it.sec;
      if (map[it.day]) map[it.day].sec += it.sec;
    }
    if (live >= 1) {
      totalSec += live; sessionsCount++;
      if (live > maxFocusSec) maxFocusSec = live;
      var td = days[days.length - 1];
      if (td) td.sec += live;
    }
    var weekSec = 0, maxDaySec = 0;
    for (i = 0; i < days.length; i++) {
      days[i].min = Math.round(days[i].sec / 60 * 10) / 10;
      weekSec += days[i].sec;
      if (days[i].sec > maxDaySec) maxDaySec = days[i].sec;
    }
    return {
      days: days,
      todaySec: days.length ? days[days.length - 1].sec : 0,
      weekSec: weekSec,
      totalSec: totalSec,
      sessionsCount: sessionsCount,
      avgFocusSec: sessionsCount > 0 ? Math.round(totalSec / sessionsCount) : 0,
      maxFocusSec: maxFocusSec,
      maxDaySec: maxDaySec
    };
  }

  function getStudyGoals(s, dk) {
    if (!s || !dk) return [];
    if (!s.studyGoals || typeof s.studyGoals !== 'object') s.studyGoals = {};
    var arr = s.studyGoals[dk];
    if (!Array.isArray(arr)) return [];
    return arr.filter(function (g) { return g && typeof g === 'object' && g.subject; });
  }
  function addStudyGoal(s, dk, subject, hours) {
    if (!s || !dk) return { ok: false, msg: '日期無效' };
    var sub = String(subject || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 24);
    var hrs = Math.round(Number(hours) * 10) / 10;
    if (!sub) return { ok: false, msg: '請輸入要讀的科目' };
    if (!(hrs > 0 && hrs <= 24)) return { ok: false, msg: '請輸入正確的目標小時數（0.1～24）' };
    if (!s.studyGoals || typeof s.studyGoals !== 'object') s.studyGoals = {};
    if (!Array.isArray(s.studyGoals[dk])) s.studyGoals[dk] = [];
    if (s.studyGoals[dk].length >= 16) return { ok: false, msg: '單日最多設定 16 個科目目標' };
    var item = { id: 'sg' + Date.now().toString(36) + rid(3, ALPHA), subject: sub, hours: hrs, done: false };
    s.studyGoals[dk].push(item);
    return { ok: true, item: item, list: s.studyGoals[dk] };
  }
  function removeStudyGoal(s, dk, id) {
    if (!s || !s.studyGoals || !Array.isArray(s.studyGoals[dk])) return false;
    var prev = s.studyGoals[dk].length;
    s.studyGoals[dk] = s.studyGoals[dk].filter(function (g) { return g && g.id !== id; });
    if (!s.studyGoals[dk].length) delete s.studyGoals[dk];
    return prev !== (s.studyGoals[dk] ? s.studyGoals[dk].length : 0);
  }
  function toggleStudyGoal(s, dk, id) {
    if (!s || !s.studyGoals || !Array.isArray(s.studyGoals[dk])) return false;
    for (var i = 0; i < s.studyGoals[dk].length; i++) {
      if (s.studyGoals[dk][i] && s.studyGoals[dk][i].id === id) {
        s.studyGoals[dk][i].done = !s.studyGoals[dk][i].done;
        return s.studyGoals[dk][i].done;
      }
    }
    return false;
  }
  function studyDaySummary(s, dk, liveSec, now) {
    var ts = now == null ? Date.now() : now;
    var today = dayKey(ts);
    var goals = getStudyGoals(s, dk);
    var goalHours = 0, doneCount = 0;
    for (var i = 0; i < goals.length; i++) {
      goalHours += Number(goals[i].hours) || 0;
      if (goals[i].done) doneCount++;
    }
    goalHours = Math.round(goalHours * 10) / 10;
    var goalSec = Math.round(goalHours * 3600);
    var studiedSec = 0;
    var log = (s && Array.isArray(s.studyLog)) ? s.studyLog : [];
    for (var j = 0; j < log.length; j++) {
      var it = log[j];
      if (it && it.day === dk && it.sec > 0) studiedSec += it.sec;
    }
    if (dk === today && liveSec >= 1) studiedSec += Math.round(liveSec);
    var studiedMin = Math.round(studiedSec / 60);
    var achieved = goalSec > 0 && (studiedSec >= goalSec || (goals.length > 0 && doneCount === goals.length));
    var pct = goalSec > 0 ? Math.min(100, Math.round(studiedSec / goalSec * 100)) : 0;
    return {
      day: dk,
      goals: goals,
      goalHours: goalHours,
      goalSec: goalSec,
      doneCount: doneCount,
      studiedSec: studiedSec,
      studiedMin: studiedMin,
      achieved: achieved,
      pct: pct
    };
  }

  function autoFeederCap(p) {
    var c = (p && p.autoFeeder && p.autoFeeder.count) ? p.autoFeeder.count : 0;
    return c * AUTO_FEEDER.capPerUnit;
  }
  function autoFeederInfo(p, now) {
    var af = (p && p.autoFeeder) ? p.autoFeeder : { count: 0, food: 0, lastFeedTs: 0 };
    var count = clamp(Math.floor(Number(af.count) || 0), 0, AUTO_FEEDER.maxCount);
    var cap = count * AUTO_FEEDER.capPerUnit;
    var curFood = clamp(Math.floor(Number(af.food) || 0), 0, cap);
    var lastTs = Math.max(0, Number(af.lastFeedTs) || 0);
    var refNow = (typeof now === 'number' && now > 0) ? now : Date.now();
    var nextTs = (count > 0 && curFood > 0 && lastTs > 0) ? (lastTs + AUTO_FEEDER.intervalMs) : 0;
    var nextInMs = nextTs > 0 ? Math.max(0, nextTs - refNow) : 0;
    return {
      count: count, maxCount: AUTO_FEEDER.maxCount, food: curFood, cap: cap,
      price: AUTO_FEEDER.price, capPerUnit: AUTO_FEEDER.capPerUnit,
      intervalHours: AUTO_FEEDER.intervalHours, intervalMs: AUTO_FEEDER.intervalMs,
      unitsPerFeed: AUTO_FEEDER.unitsPerFeed, lastFeedTs: lastTs, nextFeedTs: nextTs, nextFeedInMs: nextInMs
    };
  }
  function buyAutoFeeder(s, id) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    migratePet(p);
    if (p.autoFeeder.count >= AUTO_FEEDER.maxCount) return { ok: false, msg: '自動餵食器已達上限（最多 ' + AUTO_FEEDER.maxCount + ' 個）' };
    if (!spend(s, AUTO_FEEDER.price)) return { ok: false, msg: '金幣不夠，需要 ' + AUTO_FEEDER.price + ' 金幣' };
    p.autoFeeder.count++;
    var cap = autoFeederCap(p);
    return { ok: true, msg: '添購了第 ' + p.autoFeeder.count + ' 個自動餵食器（總容量 ' + cap + ' 單位，每 ' + AUTO_FEEDER.intervalHours + ' 小時自動放飯 1 次）', count: p.autoFeeder.count, cap: cap };
  }
  function refillAutoFeeder(s, id, packId, now) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    migratePet(p);
    if (p.autoFeeder.count <= 0) return { ok: false, msg: '請先購買自動餵食器' };
    var pack = null;
    for (var i = 0; i < AUTO_FEEDER.packs.length; i++) if (AUTO_FEEDER.packs[i].id === packId) { pack = AUTO_FEEDER.packs[i]; break; }
    if (!pack) return { ok: false, msg: '未知飼料包' };
    var cap = autoFeederCap(p), space = cap - p.autoFeeder.food;
    if (space <= 0) return { ok: false, msg: '自動餵食器已經裝滿了' };
    if (!spend(s, pack.price)) return { ok: false, msg: '金幣不夠，需要 ' + pack.price + ' 金幣' };
    var wasEmpty = p.autoFeeder.food <= 0;
    var added = Math.min(pack.units, space);
    p.autoFeeder.food += added;
    if (wasEmpty || !p.autoFeeder.lastFeedTs) {
      p.autoFeeder.lastFeedTs = (typeof now === 'number' && now > 0) ? now : Date.now();
    }
    return { ok: true, msg: '已放入 ' + added + ' 單位' + food(p).meal + '進自動餵食器（目前 ' + p.autoFeeder.food + ' / ' + cap + ' 單位）', added: added, food: p.autoFeeder.food, cap: cap };
  }
  function dispenseAutoFeeder(s, id, now) {
    var p = findPet(s, id); if (!p) return { ok: false, msg: '找不到寵物' };
    migratePet(p);
    if (p.autoFeeder.count <= 0) return { ok: false, msg: '還沒有自動餵食器' };
    if (p.autoFeeder.food <= 0) return { ok: false, msg: '自動餵食器裡沒有飼料了，請到商店補充' };
    var units = Math.min(AUTO_FEEDER.unitsPerFeed, p.autoFeeder.food);
    p.autoFeeder.food -= units;
    p.autoFeeder.lastFeedTs = (typeof now === 'number' && now > 0) ? now : Date.now();
    p.meals++; p.fed += units;
    gain(p, CFG.mealGain, now);
    var extra = bump(s, 'meals');
    return { ok: true, msg: '自動餵食器出糧 ' + units + ' 單位，開心 +' + CFG.mealGain + extra, food: 'kibble', style: feedStyle(p), units: units, remaining: p.autoFeeder.food };
  }

  function buyRoomItem(s, itemId) {
    var item = ROOM_ITEMS[itemId];
    if (!item) return { ok: false, msg: '找不到這項房間擺設' };
    if (!s.roomItems || typeof s.roomItems !== 'object') s.roomItems = {};
    if (s.roomItems[itemId]) return { ok: false, msg: '你已經擁有「' + item.name + '」了' };
    if (!spend(s, item.price)) return { ok: false, msg: '金幣不足，需要 ' + item.price + ' 金幣' };
    s.roomItems[itemId] = 1;
    return { ok: true, itemId: itemId, price: item.price, msg: '已購買「' + item.name + '」並擺進房間！（-' + item.price + ' 金幣）' };
  }

  function expandRoom(s) {
    if (s.roomExpanded) return { ok: false, msg: '房間已經擴增為兩倍大並附帶陽台了' };
    if (!spend(s, ROOM_EXPAND_PRICE)) return { ok: false, msg: '金幣不足，擴增房間需要 ' + ROOM_EXPAND_PRICE + ' 金幣' };
    s.roomExpanded = true;
    return { ok: true, price: ROOM_EXPAND_PRICE, msg: '房間已擴增為兩倍大，並解鎖戶外陽台！（-' + ROOM_EXPAND_PRICE + ' 金幣）' };
  }

  function examRecordKey(row) {
    if (!row || typeof row !== 'object') return '';
    var ts = row.ts != null ? String(row.ts) : '';
    var subj = row.subj != null ? String(row.subj) : '';
    var year = row.year != null ? String(row.year) : '';
    var round = row.round != null ? String(row.round) : '';
    var total = row.total != null ? String(row.total) : '';
    var correct = row.correct != null ? String(row.correct) : '';
    if (!ts && !subj && !total) return '';
    return [ts, subj, year, round, total, correct].join('|');
  }

  function syncExamRecords(s, records) {
    if (!s) return { ok: false, addedCoins: 0, syncedCount: 0, totalCorrect: 0 };
    if (!s.examRecSeen || typeof s.examRecSeen !== 'object') s.examRecSeen = {};
    if (!Array.isArray(records) || !records.length) {
      return { ok: true, addedCoins: 0, syncedCount: 0, totalCorrect: 0 };
    }
    var addedCoins = 0, syncedCount = 0, totalCorrect = 0;
    for (var i = 0; i < records.length; i++) {
      var row = records[i];
      var key = examRecordKey(row);
      if (!key || s.examRecSeen[key]) continue;
      var correct = Math.max(0, Math.floor(Number(row.correct) || 0));
      s.examRecSeen[key] = correct || 1;
      syncedCount += 1;
      totalCorrect += correct;
      if (correct > 0) {
        s.coins += correct;
        addedCoins += correct;
      }
    }
    if (totalCorrect > 0) {
      if (!s.stats) s.stats = newStats();
      s.stats.quizCorrect = (s.stats.quizCorrect || 0) + totalCorrect;
    }
    return { ok: true, addedCoins: addedCoins, syncedCount: syncedCount, totalCorrect: totalCorrect };
  }

  root.PetCore = {
    CFG: CFG, CLOTHES: CLOTHES, BREEDS: BREEDS, MUSCLE: MUSCLE, MEALS: MEALS, AUTO_FEEDER: AUTO_FEEDER, ROOM_ITEMS: ROOM_ITEMS, ROOM_EXPAND_PRICE: ROOM_EXPAND_PRICE, SNACKS: SNACKS, TOYS: TOYS,
    TRICKS: TRICKS, ACH: ACH, renamePet: renamePet, renameOwner: renameOwner, FOOD: FOOD, GEAR: GEAR, SPECIES: SPECIES, EXOTIC_SP: EXOTIC_SP, adoptGroupOf: adoptGroupOf, spOf: spOf, food: food, gearSet: gearSet, gearOf: gearOf,
    goText: goText, trickOk: trickOk, feedStyle: feedStyle, FEED_STYLE: FEED_STYLE, mammal: mammal, clothOk: clothOk, LOOK: LOOK, defaultLook: defaultLook, normalizeLook: normalizeLook, migrate: migrate, snackList: snackList,
    equip: equip, useToy: useToy, learn: learn, perform: perform, trimNails: trimNails, nailDue: nailDue, rid: rid,
    breed: breed, dayKey: dayKey, monthKey: monthKey, newState: newState, createOwner: createOwner,
    need: need, ageText: ageText, ageDays: ageDays, bcsLabel: bcsLabel, adopt: adopt, removePet: removePet, tick: tick,
    feed: feed, snack: snack, canPlay: canPlay, playFinish: playFinish, buyItem: buyItem, wear: wear,
    autoFeederCap: autoFeederCap, autoFeederInfo: autoFeederInfo, buyAutoFeeder: buyAutoFeeder, refillAutoFeeder: refillAutoFeeder, dispenseAutoFeeder: dispenseAutoFeeder,
    buyRoomItem: buyRoomItem, expandRoom: expandRoom, examRecordKey: examRecordKey, syncExamRecords: syncExamRecords,
    care: care, upgrade: upgrade, awardQuiz: awardQuiz, recordStudy: recordStudy, studyStats: studyStats,
    getStudyGoals: getStudyGoals, addStudyGoal: addStudyGoal, removeStudyGoal: removeStudyGoal, toggleStudyGoal: toggleStudyGoal, studyDaySummary: studyDaySummary,
    findPet: findPet, overdueCare: overdueCare,
    xmasOpen: function (t) { return (t == null ? Date.now() : t) <= XMAS_UNTIL; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
