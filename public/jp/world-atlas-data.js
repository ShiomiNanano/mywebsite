/* ============================================================================
   白日梦咖啡馆 · 绘空事 — 《索格诺世界海图》地理与自定义编排注册表 (world-atlas-data.js)
   特性：
   1. 纯地理版图：奥里亚联邦 / 辰海共和国 / 维洛利亚合众国 / 公海群岛（含汐凪双屿）；
      不放置隐世众 / 幻梦牌 / 诺斯塔伽，保持海图纯粹克制。
   2. 小巧精致的几何特殊图钉（菱形 / 四角星 / 六边形 / 圆印 / 旗标 / 锚点 / 双环）+ 自选色票；
   3. 支持店长后台「海图编排」实时自定义增删地标、点击拾取坐标、绑定任意数据库词条与分配人物。
   ============================================================================ */
(function () {
  'use strict';

  const LS_PREVIEW_CUSTOM = 'daydream-jp-preview-atlas-custom-v6';
  const WORLD_VIEWBOX = [0, 0, 1600, 900];

  /* 可自选的精致小图钉形状 */
  const PIN_SHAPES = [
    { id: 'diamond', name: '菱形', glyph: '◆' },
    { id: 'star',    name: '星形', glyph: '✦' },
    { id: 'hex',     name: '六角', glyph: '⬡' },
    { id: 'circle',  name: '圆印', glyph: '●' },
    { id: 'ring',    name: '双环', glyph: '◎' },
    { id: 'flag',    name: '旗标', glyph: '⚑' },
    { id: 'anchor',  name: '锚点', glyph: '⚓' },
  ];

  /* 日系海图推荐自选色票（亦支持后台取色器任选任意颜色） */
  const PIN_COLORS = [
    { hex: '#2e749e', name: '秩序群青' },
    { hex: '#388578', name: '青黛松绿' },
    { hex: '#c9822e', name: '镜湾琥珀' },
    { hex: '#2c8fa8', name: '澄海汐蓝' },
    { hex: '#c84b44', name: '朱砂鸟居' },
    { hex: '#7c5db8', name: '星夜暮紫' },
    { hex: '#b85c78', name: '樱绯暗粉' },
    { hex: '#5f6f7e', name: '冷岩铅灰' },
  ];

  const DEFAULT_REGIONS = [
    {
      id: 'aurea',
      name: '奥里亚联邦',
      code: 'AUREA',
      en: 'Aurea Federation',
      tagline: '冰冷陡峭的北方秩序大陆 · 峡湾、冰原与玻璃碗天枢城',
      themeKey: 'aurea',
      badge: '西北大陆 · 冰峻秩序',
      matchTitles: ['奥里亚联邦｜AUREA', '奥里亚联邦'],
      fallbackId: 36,
      zoomBox: [-40, -12, 740, 400],
      editorBox: [-40, -12, 600, 400],
      labelPos: { x: 240, y: 162 },
      characters: ['桐谷诺艾', '榎本亚伦'],
      landmarks: [
        {
          id: 'aurea-uni',
          name: '奥里亚联邦国立大学',
          short: '奥国大',
          shape: 'hex',
          color: '#2e749e',
          x: 165.2,
          y: 95.2,
          matchTitles: ['奥里亚联邦国立大学'],
          fallbackId: 31,
          footnote: {
            subtitle: '天枢城深橡区 · 大陆顶尖学府',
            summary: '坐落于首都天枢城深橡区，校训「真理照亮秩序」，以计算机科学、人工智能与社会控制论闻名。白色大理石建筑群与每天被擦得能照出人脸的主楼旋转门，是秩序之城最具代表性的剪影。',
            tags: ['天枢城', '深橡区', '桐谷诺艾母校'],
          },
        },
        {
          id: 'aurea-tianshu',
          name: '天枢城',
          short: '天枢城',
          shape: 'star',
          color: '#2e749e',
          x: 260.0,
          y: 188.0,
          matchTitles: ['天枢城'],
          footnote: {
            subtitle: '奥里亚联邦首都 · 政治与科技中心',
            summary: '整座城市宛如一只巨大的玻璃碗——碗底是深橡区，碗壁是反射灰蓝色天光的摩天楼群，碗口常年悬着不散的厚云。空气干净得像被过滤过，连路口红灯亮起时，所有人都会在同一秒安静停步。',
            tags: ['首都', '玻璃碗', '科技枢纽'],
          },
        },
        {
          id: 'aurea-info',
          name: '联邦信息处理中心',
          short: '信息中心',
          shape: 'diamond',
          color: '#5f6f7e',
          x: 68.0,
          y: 242.0,
          matchTitles: ['联邦信息处理中心'],
          footnote: {
            subtitle: '天枢城 · 灰色无标识建筑',
            summary: '伫立在天枢城核心街区的灰色巨构，外墙没有任何铭牌与标识，但全城居民都心照不宣它所承担的监控与数据枢纽职能。',
            tags: ['联邦机构', '秩序监控'],
          },
        },
        {
          id: 'aurea-xingang',
          name: '新港市',
          short: '新港市',
          shape: 'anchor',
          color: '#2c8fa8',
          x: 366.8,
          y: 278.0,
          matchTitles: ['新港市', '新港国际港口'],
          footnote: {
            subtitle: '奥里亚最大港口与金融重镇',
            summary: '节奏极快的深水国际商港，连接奥里亚内陆与公海群岛的航线门户。桐谷诺艾的家乡所在，也是白波伊祈之母白波优子任职的城市。',
            tags: ['国际港口', '航线起点', '桐谷诺艾故乡'],
          },
        },
      ],
    },

    {
      id: 'chenhai',
      name: '辰海共和国',
      code: 'CHR',
      en: 'Chenhai Republic',
      tagline: '群山叠嶂与东海群岛环抱的烟雨大陆 · 礼数、古都与神明信仰',
      themeKey: 'chenhai',
      badge: '东北山海 · 群山群岛',
      matchTitles: ['辰海共和国｜CHR', '辰海共和国'],
      fallbackId: 49,
      zoomBox: [960, -12, 920, 500],
      editorBox: [960, -12, 750, 500],
      labelPos: { x: 1332, y: 178 },
      characters: ['羽生曉音', '冷泉朔枫', '海野和夫'],
      landmarks: [
        {
          id: 'chenhai-yunjin',
          name: '云津',
          short: '云津',
          shape: 'star',
          color: '#388578',
          x: 1335.0,
          y: 110.5,
          matchTitles: ['云津', '云津市'],
          footnote: {
            subtitle: '辰海共和国首都 · 最高政府与云端皇家庭院',
            summary: '常年细雨绵绵的海湾首府，高台云雾间耸立着宛如天上宫阙的皇家庭院，山下飞檐青瓦的古建筑与现代议会广场隔街相望，城中随处可见香火绵延的神社与旧家藏书楼。',
            tags: ['首都', '天上宫阙', '细雨皇庭'],
          },
        },
        {
          id: 'chenhai-guanlan',
          name: '观澜文理大学',
          short: '观澜大学',
          shape: 'hex',
          color: '#2e749e',
          x: 1257.0,
          y: 348.0,
          matchTitles: ['观澜文理大学'],
          footnote: {
            subtitle: '云津旧城区水庭 · 文学史学与民俗学顶尖学府',
            summary: '前身为皇家御用修史馆，校名取自「观水有术，必观其澜」。坐落于临湾水庭洲渚之上，曲桥垂柳环绕；海野和夫曾在此执教，也是羽生曉音心仪的志愿院校。',
            tags: ['云津旧城', '人文名校', '羽生曉音志愿'],
          },
        },
        {
          id: 'chenhai-quanzaki',
          name: '泉崎古都',
          short: '泉崎古都',
          shape: 'diamond',
          color: '#c84b44',
          x: 1447.5,
          y: 385.5,
          matchTitles: ['泉崎', '泉崎古都', '清水世家'],
          footnote: {
            subtitle: '红枫山谷古都 · 清水庭园与沧桑古街',
            summary: '被秋枫与山谷薄雾环抱的古老城邑，密布着年久沧桑的老建筑街巷与古塔；城中最宏大的核心建筑便是清水世家的「清水庭园」——高墙回廊之内莲池曲桥相连，传说中能听见「无垢之音」的清水旧宅便隐于其间。',
            tags: ['红枫古都', '清水庭园', '冷泉朔枫故乡'],
          },
        },
      ],
    },

    {
      id: 'veloria',
      name: '维洛利亚合众国',
      code: 'U.S.V',
      en: 'United States of Veloria',
      tagline: '被镜湾海峡一分为二的繁华商业合众国 · 霓虹高塔与公海航路',
      themeKey: 'veloria',
      badge: '西南海峡 · 商贸金融',
      matchTitles: ['维洛利亚合众国｜U.S.V', '维洛利亚合众国'],
      fallbackId: 42,
      zoomBox: [-40, 588, 740, 400],
      editorBox: [-40, 588, 600, 400],
      labelPos: { x: 214, y: 626 },
      characters: ['月宮琉玥', '朝仓青葉'],
      landmarks: [
        {
          id: 'veloria-tsukimiya',
          name: '月宫集团',
          short: '月宫集团',
          shape: 'diamond',
          color: '#a97ef0',
          x: 102.8,
          y: 738.4,
          matchTitles: ['月宫集团', '月宮集团'],
          fallbackId: 43,
          footnote: {
            subtitle: '镜湾北岸商业中心 · 家族商业帝国总部',
            summary: '维洛利亚最具权势的家族企业之一，业务横跨高端酒店、国际航运与科技研发。夜色里月宫大厦顶层的三面落地玻璃，如一只悬于云端的华丽鸟笼。',
            tags: ['商业帝国', '月宫大厦', '月宮琉玥家族'],
          },
        },
        {
          id: 'veloria-mirrorbay',
          name: '镜湾城区',
          short: '镜湾城区',
          shape: 'star',
          color: '#f0b254',
          x: 257.0,
          y: 722.0,
          matchTitles: ['镜湾城区', '镜湾城'],
          footnote: {
            subtitle: '维洛利亚首都 · 扼守镜湾海峡北岸的金融枢纽',
            summary: '奢华与秩序交织的滨海不夜城，维洛利亚元在此流向世界各地。跨过镜湾海峡即是海市传媒区与度假岬角，商船游轮日夜往来于公海群岛之间。',
            tags: ['首都', '镜湾海峡', '维洛利亚元'],
          },
        },
        {
          id: 'veloria-daily',
          name: '神岛日报社总部',
          short: '神岛日报社',
          shape: 'hex',
          color: '#46c6e0',
          x: 251.6,
          y: 912.8,
          matchTitles: ['神岛日报社', '神岛日报社总部'],
          footnote: {
            subtitle: '海峡南岸·海市双子楼 · 跨海传媒机构',
            summary: '坐落于镜湾海峡南岸海市离岛的一栋现代双子楼，在公海各主要岛屿均设有分社，除新闻采编外亦涉足泉崎地区古籍的回收整理。朝仓青葉曾长期在此总部任职。',
            tags: ['海市双子楼', '镜湾海峡南岸', '朝仓青葉'],
          },
        },
        {
          id: 'veloria-oldpier',
          name: '旧城区小码头',
          short: '旧城码头',
          shape: 'anchor',
          color: '#d87a6a',
          x: 392.0,
          y: 726.0,
          matchTitles: ['旧城区小码头'],
          footnote: {
            subtitle: '镜湾东岬边缘 · 货运渔船与隐秘出海口',
            summary: '与光鲜的镜湾邮轮港不同，这里停满货船与老旧渔船，偶尔载着不想留下记录的旅人悄然驶往公海。月宮琉玥离家出走的那一夜，正是从这里登船。',
            tags: ['货运码头', '公海暗航', '琉玥出逃起点'],
          },
        },
      ],
    },

    {
      id: 'highseas',
      name: '公海群岛',
      code: 'HIGH SEAS ARCHIPELAGO',
      en: 'High Seas Archipelago',
      tagline: '三国海域交界的广袤无国籍群岛 · 十余座岛屿散落其间，汐凪双屿隐于一隅',
      themeKey: 'tide',
      badge: '中央公海 · 无国籍群岛',
      matchTitles: ['汐凪双屿', '汐凪岛'],
      fallbackId: 37,
      zoomBox: [556, 256, 650, 462],
      subFocus: {
        id: 'shionagi',
        name: '汐凪双屿',
        code: 'SHIONAGI TWIN ISLES',
        badge: '公海群岛之一 · 无国籍自治双屿',
        tagline: '地图上只被随手画了一道淡灰圆圈的普通双屿，却藏着白日梦咖啡馆与守渊塔',
        zoomBox: [744, 448, 142, 104],
        editorBox: [748, 448, 104, 104],
        ringCenter: { x: 835, y: 498, r: 44 },
      },
      labelPos: { x: 816, y: 410 },
      characters: ['神代桐悠', '潮見柒乃', '白波伊祈', '白波陆藏', '海野和夫', '坂本洋平', '神尾雪', '遊佐陽斗', '真壁律子'],
      landmarks: [
        {
          id: 'shionagi-beach',
          name: '汐凪海滨浴场',
          short: '北岛白沙',
          shape: 'circle',
          color: '#c9822e',
          x: 796.0,
          y: 463.5,
          matchTitles: ['汐凪海滨浴场', '北岛海滩'],
          footnote: {
            subtitle: '汐凪岛最北端 · 细白沙滩与棕榈湾',
            summary: '清澈海浪轻拍着细白柔软的沙岸，是星历 230 年前一位失去故乡的旅人最初醒来的海边，也是潮見柒乃常去拾捡发光石子与贝壳的地方。',
            tags: ['北岛沙滩', '序章起点', '拾贝海滩'],
          },
        },
        {
          id: 'shionagi-townhall',
          name: '汐凪镇镇公所',
          short: '镇公所',
          shape: 'flag',
          color: '#2c8fa8',
          x: 800.2,
          y: 491.2,
          matchTitles: ['汐凪镇镇公所', '汐凪镇公所'],
          fallbackId: 45,
          footnote: {
            subtitle: '主岛中北部 · 汐凪镇自治行政机关',
            summary: '坐落于千岛神社东北侧、北岛住宅区下方，是无国籍自治小镇的唯一行政管理机构。不向任何国家备案，镇长由岛民民选产生，现任镇长白波陆藏在此办公。',
            tags: ['民选自治', '白波陆藏', '中北市政区'],
          },
        },
        {
          id: 'shionagi-shrine',
          name: '千岛神社',
          short: '千岛神社',
          shape: 'star',
          color: '#c84b44',
          x: 779.5,
          y: 494.5,
          matchTitles: ['千岛神社'],
          footnote: {
            subtitle: '主岛西侧制高点 · 供奉至高神『汐』',
            summary: '坐落于汐凪镇最高处的樱林山岬，立于拜殿石阶可尽览全镇海岸线。神女「神尾雪」清晨扫阶祈祷，台风季更在此行「凪祈」以护海面安宁；古井泉水清冽甘甜。',
            tags: ['主神『汐』', '神尾雪', '制高点'],
          },
        },
        {
          id: 'shionagi-academy',
          name: '汐凪学院',
          short: '汐凪学院',
          shape: 'hex',
          color: '#2e749e',
          x: 785.5,
          y: 513.0,
          matchTitles: ['汐凪学院'],
          fallbackId: 44,
          footnote: {
            subtitle: '镇西大型校园 · 「潮起潮落，学无止境」',
            summary: '汐凪镇唯一一所学校，涵盖初中至高中部，校内禁行交通工具。标志性的红土操场与三层教学楼紧邻海风樱道，海野和夫校长每天清晨都会在校门口叫出每位学生的名字。',
            tags: ['唯一学校', '海野和夫', '白波伊祈 / 羽生曉音'],
          },
        },
        {
          id: 'shionagi-cafe',
          name: '白日梦咖啡馆',
          short: '白日梦咖啡馆',
          shape: 'star',
          color: '#c9822e',
          x: 799.2,
          y: 537.8,
          matchTitles: ['白日梦咖啡馆'],
          footnote: {
            subtitle: '南岸码头旁 · 星历 227.7.7 创立',
            summary: '深黑色海风木门、手绘小猫招牌与来自千岛神社的铜风铃。潮見柒乃创立、神代桐悠主持吧台；白日飘着现磨咖啡香，入夜化作低放老爵士的静谧夜吧，台风天里更是敞开门煮关东煮的家。',
            tags: ['故事主舞台', '神代桐悠 / 潮見柒乃', '夜吧与避风港'],
          },
        },
        {
          id: 'shionagi-pier',
          name: '汐凪码头',
          short: '汐凪码头',
          shape: 'anchor',
          color: '#5f6f7e',
          x: 796.5,
          y: 543.5,
          matchTitles: ['汐凪码头', '干屿港口'],
          footnote: {
            subtitle: '主岛最南端 · 对外唯一海上门户',
            summary: '来自新港、镜湾与云津的渡轮与渔船在此停靠。老渔夫坂本洋平常在栈桥整理渔网，也是一封封神秘邀请信的收件人们踏上汐凪岛的第一步。',
            tags: ['南岸栈桥', '坂本洋平', '对外航道'],
          },
        },
        {
          id: 'shionagi-tower',
          name: '守渊塔',
          short: '守渊塔',
          shape: 'ring',
          color: '#7c5db8',
          x: 765.2,
          y: 532.2,
          matchTitles: ['守渊塔'],
          footnote: {
            subtitle: '汐凪岛左下方孤礁 · 四面环海的守渊灯塔',
            summary: '独立坐落于汐凪岛西南外海的孤礁之上，四面环海不连陆岸。塔身由青石与深海寒凉的镇基石垒砌而成，年轻岛民只当它是夜航灯塔，古卷却记述它长久「注视」着深海之下的封印海域。',
            tags: ['西南海上孤礁', '镇基石', '黑渊镇封录'],
          },
        },
        {
          id: 'shionagi-whaleisle',
          name: '鲸落屿',
          short: '鲸落屿',
          shape: 'diamond',
          color: '#388578',
          x: 828.5,
          y: 495.5,
          matchTitles: ['鲸落屿'],
          footnote: {
            subtitle: '东侧附属副岛 · 跨海小桥相连',
            summary: '隔海与主岛以一座小桥相接，北半部是大片温室农园与梯田耕地，南端点缀着少量手作文旅工房。每年五月五日「鲸落日」，渔民们会在此向大海撒米祈福。',
            tags: ['副岛', '温室农园', '鲸落日'],
          },
        },
      ],
    },
  ];

  const SEA_ROUTES = [
    { id: 'route-aurea', from: 'aurea', d: 'M 378 292 Q 590 368 784 518', label: '新港—公海航线' },
    { id: 'route-veloria', from: 'veloria', d: 'M 456 680 Q 630 622 786 522', label: '镜湾—公海商道' },
    { id: 'route-chenhai', from: 'chenhai', d: 'M 1218 242 Q 1030 412 802 522', label: '云津—公海航线' },
    { id: 'route-north', from: 'highseas', d: 'M 392 282 Q 800 176 1212 222', label: '北洋干线', subtle: true },
  ];

  /* 13 座形态各异、按自然洋流与海脊错落分布的公海邻近岛屿（打破环绕汐凪的圆形排布） */
  const HIGHSEAS_ISLANDS = [
    // 西北长条海脊岛（狭长弯折）
    { x: 642, y: 368, d: 'M 604 374 L 618 361 L 636 355 L 658 352 L 678 358 L 686 367 L 672 374 L 654 372 L 636 378 L 618 383 Z', name: '长脊岛', major: true },
    // 西北偏北碎礁群
    { x: 716, y: 344, d: 'M 704 342 L 714 335 L 728 338 L 732 347 L 719 351 L 708 349 Z', name: '北雾礁' },
    // 东北双湾钩角大岛（不规则折臂）
    { x: 918, y: 366, d: 'M 884 364 L 898 348 L 916 344 L 932 354 L 948 350 L 958 362 L 946 376 L 932 372 L 920 384 L 902 386 L 894 374 Z', name: '远风岛', major: true },
    { x: 968, y: 394, d: 'M 960 392 L 970 386 L 979 392 L 975 401 L 964 400 Z', name: '' },
    // 中偏东瘦长弯屿
    { x: 894, y: 446, d: 'M 874 440 L 890 434 L 908 438 L 916 449 L 902 456 L 884 452 Z', name: '东汐屿' },
    // 正西偏南月牙环礁（明显月牙海湾形态）
    { x: 626, y: 494, d: 'M 602 478 L 616 472 L 632 476 L 642 488 L 638 504 L 626 516 L 610 518 L 604 508 L 618 504 L 626 494 L 620 484 L 606 484 Z', name: '月牙环礁', major: true },
    // 西南偏远窄沙洲
    { x: 678, y: 564, d: 'M 654 568 L 668 558 L 686 554 L 702 558 L 696 567 L 678 568 L 662 574 Z', name: '银沙洲' },
    // 正南偏西不规则双叶岛
    { x: 742, y: 632, d: 'M 716 626 L 728 614 L 744 618 L 758 610 L 774 618 L 778 634 L 764 644 L 748 638 L 732 646 L 718 638 Z', name: '白鸥双屿', major: true },
    // 东南偏远尖角火山岛
    { x: 928, y: 598, d: 'M 902 598 L 914 580 L 932 574 L 948 584 L 960 598 L 950 612 L 932 618 L 914 610 Z', name: '南星岛', major: true },
    // 东南拖尾小岛链
    { x: 874, y: 566, d: 'M 862 564 L 874 557 L 886 562 L 884 572 L 870 573 Z', name: '青螺礁' },
    { x: 974, y: 544, d: 'M 962 544 L 972 536 L 986 540 L 988 550 L 974 554 Z', name: '' },
    // 偏北孤立小礁
    { x: 786, y: 398, d: 'M 778 398 L 786 391 L 796 394 L 795 403 L 783 404 Z', name: '' },
    // 偏西孤立礁石
    { x: 682, y: 448, d: 'M 674 448 L 682 442 L 691 446 L 688 454 L 678 453 Z', name: '' },
  ];

  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /* 读取生效配置（将后台自定义地标/人物合并到默认地理骨架上） */
  function getEffectiveRegions(customOverride) {
    const base = cloneDeep(DEFAULT_REGIONS);
    let custom = customOverride;
    if (customOverride === undefined) {
      try {
        const raw = localStorage.getItem(LS_PREVIEW_CUSTOM);
        if (raw) custom = JSON.parse(raw);
      } catch (e) {}
    }
    if (!custom || typeof custom !== 'object') return base;
    for (const reg of base) {
      const ov = custom[reg.id];
      if (!ov || typeof ov !== 'object') continue;
      if (Array.isArray(ov.landmarks)) reg.landmarks = cloneDeep(ov.landmarks);
      if (Array.isArray(ov.characters)) reg.characters = ov.characters.slice();
    }
    return base;
  }

  /* 导出精简自定义 JSON（仅保存各区域的 landmarks 与 characters，便于存入 D1 / localStorage） */
  function extractCustomPayload(regions) {
    const out = {};
    for (const r of regions) {
      out[r.id] = {
        landmarks: cloneDeep(r.landmarks || []),
        characters: Array.isArray(r.characters) ? r.characters.slice() : [],
      };
    }
    return out;
  }

  function savePreviewCustom(regions) {
    try {
      localStorage.setItem(LS_PREVIEW_CUSTOM, JSON.stringify(extractCustomPayload(regions)));
      return true;
    } catch (e) {
      return false;
    }
  }

  function resetPreviewCustom() {
    try { localStorage.removeItem(LS_PREVIEW_CUSTOM); } catch (e) {}
  }

  /* 隐藏里世界：《诺斯塔伽 · 残响星图》（点击右下角星历胶囊触发现实撕裂后呈现） */
  const NOSTALGIA_REALM = {
    id: 'nostalgia',
    name: '诺斯塔伽',
    en: 'NOSTALGIA · 已抹除的世界',
    badge: '信号丢失 · 五级恒星文明残骸',
    tagline: '围绕双恒星公转的故土，如今只剩被橡皮擦淡的灰烬与虚空回响。',
    eraLabel: '信号丢失 · 诺斯塔伽 · 返回现世',
    matchTitles: ['诺斯塔伽', '诺斯塔伽｜Nostalgia'],
    fallbackId: 35,
    echoes: [
      {
        id: 'nostalgia-tower',
        name: '恒星能量传导塔 · 残骸',
        short: '能量传导塔',
        x: 800,
        y: 468,
        subtitle: '诺斯塔伽技术巅峰 · 塔尖已化作空白',
        quote: '「塔尖先消失了，然后塔身一节一节地变淡、变透明、变成什么都没有。」',
        summary: '倾注全世界科研人员毕生心血建成的恒星级能量传导巨塔，曾将双恒星的炽烈光辉化作整颗星球的脉搏。在天幕骤然漆黑的那一秒，它没有倾倒，而是像画纸上的线条一样被人从上至下悄然擦去。',
        tags: ['恒星能量传导', '抹除中心', '序章残响'],
      },
      {
        id: 'nostalgia-lab',
        name: '前沿科研所 · 遗址',
        short: '前沿科研所',
        x: 464,
        y: 385,
        subtitle: '西蒙娜 · 伊尔诺 · 索伦 · 佐拉 · ■■■■',
        quote: '「这就是你说的雪？」「……对。这就是雪。」',
        summary: '围绕两颗太阳公转、正常气温永不低于 0℃ 的星球上，唯独这处崩裂的观测露台边缘残留着一小片不肯融化的银白微霜——那是伊尔诺用粒子冷凝器，为一位来自异乡的朋友造出的唯一一场人造雪。',
        tags: ['科研前沿小组', '唯一一场雪', '微光植物余脉'],
      },
      {
        id: 'nostalgia-rift',
        name: '弹射舱 · 空间撕裂点',
        short: '空间撕裂点',
        x: 1014,
        y: 720,
        subtitle: '全种类信号屏蔽余晖 · 最后一道缝隙',
        quote: '「……你要记得……」',
        summary: '诺斯塔伽最后的信号屏蔽技术在这里燃尽微光，将仅容一人的圆形弹射舱从正在闭合的黑暗中抛出——穿过无法描述的边界，坠向星海巨鲸与另一片从未见过的蔚蓝沙滩。',
        tags: ['全种类信号屏蔽', '圆形弹射舱', '星海彼端'],
      },
    ],
  };

  window.WorldAtlasData = {
    WORLD_VIEWBOX,
    PIN_SHAPES,
    PIN_COLORS,
    DEFAULT_REGIONS,
    SEA_ROUTES,
    HIGHSEAS_ISLANDS,
    NOSTALGIA_REALM,
    getEffectiveRegions,
    extractCustomPayload,
    savePreviewCustom,
    resetPreviewCustom,
  };
})();
