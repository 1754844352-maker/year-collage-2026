// Declarative blueprints for all 9 scrapbook calendar cards (logical canvas: 900 x 1200)
window.YearCollage = window.YearCollage || {};

(function (YC) {
  const MONTH_NAMES_EN = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const MONTH_NAMES_CN = [
    "一月", "二月", "三月", "四月", "五月", "六月",
    "七月", "八月", "九月", "十月", "十一月", "十二月"
  ];

  const FILTERS = [
    { id: "none", label: "原图直出", css: "none", tint: null },
    { id: "fuji", label: "富士胶片", css: "contrast(1.06) saturate(1.14) brightness(1.03)", tint: "rgba(255, 236, 205, 0.08)" },
    { id: "fresh", label: "日系清透", css: "brightness(1.07) contrast(0.95) saturate(1.08)", tint: "rgba(220, 244, 255, 0.08)" },
    { id: "vintage", label: "复古暖调", css: "sepia(0.18) contrast(1.06) saturate(0.92)", tint: "rgba(235, 195, 140, 0.10)" },
    { id: "cool", label: "冬日冷感", css: "saturate(0.88) contrast(1.05) brightness(1.03)", tint: "rgba(175, 208, 250, 0.12)" },
    { id: "dreamy", label: "柔光微醺", css: "brightness(1.06) contrast(0.93) saturate(1.10)", tint: "rgba(255, 212, 224, 0.09)" }
  ];

  const TEMPLATES = [
    {
      id: "jan",
      order: 1,
      shortTitle: "01 · January",
      cnTitle: "一月 · 初雪序章",
      months: [0],
      defaultHighlightDays: { 0: 31 },
      bgDemoKey: "bg_jan",
      bgOverlayTint: "rgba(28, 52, 92, 0.16)",
      accentColor: "#6B8FC4",
      clipType: "acrylic_blue",
      clipX: 450,
      clipY: 118,
      calendars: [
        { x: 105, y: 128, w: 690, h: 775, rot: 0, monthIndex: 0, style: "ios", spiral: false }
      ],
      slots: [
        { id: "jan_2", name: "右上雪景拍立得", x: 682, y: 472, w: 224, h: 244, rot: 8, frameStyle: "polaroid", demoKey: "p_snow_forest", pinAccessory: "tape_blue" },
        { id: "jan_1", name: "复古数码相机屏", x: 248, y: 452, w: 294, h: 204, rot: -5, frameStyle: "camera_vintage", demoKey: "g_snow_selfie", pinAccessory: "none" },
        { id: "jan_3", name: "左下冬日拍立得", x: 215, y: 798, w: 216, h: 238, rot: -9, frameStyle: "polaroid", demoKey: "p_cocoa_snow", pinAccessory: "tape_pink" },
        { id: "jan_4", name: "中下闺蜜冬照", x: 465, y: 822, w: 224, h: 242, rot: 5, frameStyle: "polaroid", demoKey: "g_winter_besties", pinAccessory: "none" }
      ],
      textFields: [
        { key: "captionMain", label: "底部手写体", defaultValue: "A Snowy Season" },
        { key: "bubbleText", label: "右上雪景气泡", defaultValue: "snowy season" },
        { key: "archiveLabel", label: "胶带英文", defaultValue: "Archive" }
      ],
      decorations: ["snowflakes", "puffy_stars_blue", "top_right_bubble"]
    },
    {
      id: "feb",
      order: 2,
      shortTitle: "02 · February",
      cnTitle: "二月 · 烟火浪漫",
      months: [1],
      defaultHighlightDays: { 1: 28 },
      bgDemoKey: "bg_feb",
      bgOverlayTint: "rgba(56, 16, 44, 0.16)",
      accentColor: "#D1536F",
      clipType: "pink_wire",
      clipX: 450,
      clipY: 118,
      calendars: [
        { x: 105, y: 128, w: 690, h: 775, rot: 0, monthIndex: 1, style: "ios", spiral: false }
      ],
      slots: [
        { id: "feb_3", name: "中间红围巾自拍", x: 420, y: 492, w: 200, h: 216, rot: 4, frameStyle: "polaroid", demoKey: "g_red_scarf_selfie", pinAccessory: "bow_crimson" },
        { id: "feb_1", name: "右上红格闺蜜照", x: 688, y: 312, w: 240, h: 212, rot: 7, frameStyle: "red_gingham", demoKey: "g_fireworks_besties", pinAccessory: "bow_red" },
        { id: "feb_2", name: "左中热气火锅框", x: 216, y: 634, w: 226, h: 242, rot: -7, frameStyle: "polaroid", demoKey: "p_hotpot", pinAccessory: "none" },
        { id: "feb_5", name: "右下红格花边框", x: 734, y: 668, w: 220, h: 228, rot: 4, frameStyle: "red_gingham", demoKey: "p_bakery_latte", pinAccessory: "none" },
        { id: "feb_4", name: "中下烟花拍立得", x: 506, y: 742, w: 212, h: 230, rot: -5, frameStyle: "polaroid", demoKey: "p_sparklers", pinAccessory: "none" }
      ],
      textFields: [
        { key: "captionMain", label: "左上角手写语", defaultValue: "每个瞬间..." },
        { key: "favText", label: "右上收藏标签", defaultValue: "Add to favorites" },
        { key: "bubbleText", label: "气泡贴纸文字", defaultValue: "愿你永远开心" },
        { key: "voiceDuration", label: "语音条时长", defaultValue: "0:12" }
      ],
      decorations: ["firework_sparkles", "fav_pill", "voice_memo_widget", "coffee_flower_stickers"]
    },
    {
      id: "mar",
      order: 3,
      shortTitle: "03 · March",
      cnTitle: "三月 · 春日收集",
      months: [2],
      defaultHighlightDays: { 2: 31 },
      bgDemoKey: "bg_mar",
      bgOverlayTint: "rgba(22, 46, 20, 0.12)",
      accentColor: "#6F9B58",
      clipType: "polka_tape",
      clipX: 450,
      clipY: 120,
      calendars: [
        { x: 105, y: 128, w: 690, h: 775, rot: 0, monthIndex: 2, style: "ios", spiral: false }
      ],
      slots: [
        { id: "mar_1", name: "右上花园自拍", x: 692, y: 274, w: 224, h: 240, rot: 6, frameStyle: "polaroid", demoKey: "g_spring_cafe_selfie", pinAccessory: "none" },
        { id: "mar_3", name: "中上小猫拍立得", x: 486, y: 452, w: 216, h: 230, rot: 4, frameStyle: "polaroid", demoKey: "p_orange_cat", pinAccessory: "tape_green" },
        { id: "mar_2", name: "左下青绿木窗框", x: 204, y: 664, w: 232, h: 290, rot: 0, frameStyle: "wood_window", demoKey: "p_matcha", pinAccessory: "none" },
        { id: "mar_4", name: "右下郁金香人像", x: 692, y: 626, w: 222, h: 238, rot: -10, frameStyle: "polaroid", demoKey: "g_tulip_portrait", pinAccessory: "tape_dot" }
      ],
      textFields: [
        { key: "captionMain", label: "右上角手写体", defaultValue: "「收集春日碎片」" },
        { key: "diaryLabel", label: "手帐贴纸标题", defaultValue: "春日手帐" },
        { key: "diaryNote", label: "底部日记便签", defaultValue: "风里有花香，日子慢慢发光" }
      ],
      decorations: ["music_note_wave", "cat_doodle", "paw_diary_card", "reaction_bar_5"]
    },
    {
      id: "apr_may",
      order: 4,
      shortTitle: "04 · Apr & May",
      cnTitle: "四五月 · 肆意生长",
      months: [3, 4],
      defaultHighlightDays: { 3: 30, 4: 20 },
      bgDemoKey: "bg_apr_may",
      bgOverlayTint: "rgba(38, 18, 28, 0.12)",
      accentColor: "#DF789A",
      clipType: "none_spiral",
      calendars: [
        { x: 84, y: 112, w: 468, h: 486, rot: -2, monthIndex: 3, style: "spiral", spiral: true },
        { x: 342, y: 548, w: 472, h: 492, rot: 1.5, monthIndex: 4, style: "spiral", spiral: true }
      ],
      slots: [
        { id: "apr_2", name: "右上粉框向日葵", x: 652, y: 248, w: 196, h: 218, rot: -6, frameStyle: "pink_polaroid", demoKey: "p_sunflower", pinAccessory: "tape_blue" },
        { id: "apr_3", name: "右侧牛皮便签框", x: 786, y: 374, w: 176, h: 200, rot: 8, frameStyle: "kraft_note", demoKey: "p_tulips", pinAccessory: "none" },
        { id: "apr_1", name: "四月花海闺蜜照", x: 382, y: 378, w: 206, h: 226, rot: -3, frameStyle: "polaroid", demoKey: "g_flower_besties", pinAccessory: "none" },
        { id: "may_1", name: "左中甜点拍立得", x: 186, y: 696, w: 196, h: 216, rot: -7, frameStyle: "polaroid", demoKey: "p_bakery_latte", pinAccessory: "tape_beige" },
        { id: "may_2", name: "左下对镜自拍", x: 204, y: 924, w: 198, h: 226, rot: 2, frameStyle: "polaroid", demoKey: "g_mirror_winter", pinAccessory: "none" },
        { id: "may_3", name: "五月野餐闺蜜照", x: 562, y: 806, w: 218, h: 228, rot: -5, frameStyle: "yellow_sticky_polaroid", demoKey: "g_picnic_besties", pinAccessory: "none" }
      ],
      textFields: [
        { key: "memoNote", label: "左侧蓝色横线便签", defaultValue: "那样\n肆无忌惮的时光\n值得怀念" },
        { key: "luckyNote", label: "右侧牛皮便签字", defaultValue: "Your Lucky Day!" },
        { key: "stickyNote", label: "五月黄色便签字", defaultValue: "Today is..." },
        { key: "tagText", label: "年份小标签", defaultValue: "#2026" },
        { key: "tapeBottom", label: "底部蓝底胶带", defaultValue: "LIFE IS SHORT" }
      ],
      decorations: ["blue_ruled_slip", "life_is_short_tape", "doodle_arrows_hearts"]
    },
    {
      id: "jun_jul",
      order: 5,
      shortTitle: "05 · Jun & Jul",
      cnTitle: "六七月 · 盛夏海风",
      months: [5, 6],
      defaultHighlightDays: { 5: 28, 6: 29 },
      bgDemoKey: "bg_jun_jul",
      bgOverlayTint: "rgba(12, 48, 86, 0.08)",
      accentColor: "#4285C4",
      clipType: "wire_heart",
      clipX: 332,
      clipY: 112,
      calendars: [
        { x: 96, y: 114, w: 468, h: 468, rot: -2, monthIndex: 5, style: "ios", spiral: false },
        { x: 174, y: 604, w: 472, h: 470, rot: 1.5, monthIndex: 6, style: "ios", spiral: false }
      ],
      slots: [
        { id: "jun_2", name: "六月右向日葵框", x: 500, y: 360, w: 196, h: 214, rot: 5, frameStyle: "polaroid", demoKey: "p_sunflower", pinAccessory: "none" },
        { id: "jun_1", name: "六月左海边闺蜜", x: 224, y: 392, w: 202, h: 220, rot: -6, frameStyle: "polaroid", demoKey: "g_beach_besties", pinAccessory: "none" },
        { id: "jun_3", name: "右上拱门冰饮框", x: 742, y: 472, w: 194, h: 222, rot: -4, frameStyle: "arch_cutout", demoKey: "p_fruit_soda", pinAccessory: "none" },
        { id: "jul_1", name: "七月左日落海滩", x: 268, y: 892, w: 204, h: 224, rot: -7, frameStyle: "polaroid", demoKey: "p_beach_sunset", pinAccessory: "none" },
        { id: "jul_2", name: "七月右海边合照", x: 510, y: 870, w: 200, h: 220, rot: 6, frameStyle: "polaroid", demoKey: "g_seaside_sunset_besties", pinAccessory: "none" },
        { id: "jul_3", name: "右下草帽夏日自拍", x: 756, y: 824, w: 186, h: 212, rot: 5, frameStyle: "polaroid", demoKey: "g_summer_selfie", pinAccessory: "tape_yellow_grid" }
      ],
      textFields: [
        { key: "loadingText", label: "电量加载标签", defaultValue: "Loading" },
        { key: "captionMain", label: "盛夏小字标记", defaultValue: "plog" },
        { key: "waveLabel", label: "底部日期批注", defaultValue: "Summer Breeze" }
      ],
      decorations: ["yellow_polka_backing", "loading_battery", "seagull_wave_doodles", "round_clock_sticker"]
    },
    {
      id: "aug_sep",
      order: 6,
      shortTitle: "06 · Aug & Sep",
      cnTitle: "八九月 · 晚风音乐",
      months: [7, 8],
      defaultHighlightDays: { 7: 30, 8: 29 },
      bgDemoKey: "bg_aug_sep",
      bgOverlayTint: "rgba(38, 28, 16, 0.10)",
      accentColor: "#7E6BC4",
      clipType: "none_spiral",
      calendars: [
        { x: 256, y: 94, w: 486, h: 468, rot: -2, monthIndex: 7, style: "spiral", spiral: true },
        { x: 114, y: 586, w: 486, h: 476, rot: 1.5, monthIndex: 8, style: "spiral", spiral: true }
      ],
      slots: [
        { id: "aug_1", name: "八月左上书咖照", x: 218, y: 294, w: 180, h: 196, rot: -10, frameStyle: "polaroid", demoKey: "p_coffee_book", pinAccessory: "none" },
        { id: "aug_3", name: "八月右上野餐照", x: 568, y: 288, w: 186, h: 202, rot: 6, frameStyle: "polaroid", demoKey: "p_picnic", pinAccessory: "none" },
        { id: "aug_2", name: "八月中闺蜜贴贴", x: 356, y: 408, w: 186, h: 202, rot: 4, frameStyle: "polaroid", demoKey: "g_cafe_besties", pinAccessory: "none" },
        { id: "aug_4", name: "右侧粉框自拍", x: 774, y: 474, w: 182, h: 206, rot: 7, frameStyle: "pink_polaroid", demoKey: "g_summer_selfie", pinAccessory: "none" },
        { id: "sep_1", name: "九月左生日蛋糕", x: 170, y: 828, w: 186, h: 202, rot: -8, frameStyle: "polaroid", demoKey: "p_birthday_cake", pinAccessory: "none" },
        { id: "sep_3", name: "九月右上秋意拿铁", x: 682, y: 746, w: 196, h: 216, rot: 5, frameStyle: "polaroid", demoKey: "p_autumn_latte", pinAccessory: "none" },
        { id: "sep_2", name: "九月中薰衣草框", x: 374, y: 896, w: 198, h: 218, rot: 3, frameStyle: "lavender_polaroid", demoKey: "g_birthday_selfie", pinAccessory: "none" }
      ],
      textFields: [
        { key: "dymoText", label: "黑胶打字带文字", defaultValue: "HAVE A NICE DAY" },
        { key: "stickerGood", label: "八月右贴纸文字", defaultValue: "GOOD\nDAY!" },
        { key: "songTitle", label: "播放器歌名", defaultValue: "去见九月风" },
        { key: "songArtist", label: "播放器歌手", defaultValue: "夏日限定 · 单曲循环" }
      ],
      decorations: ["dymo_tape", "folder_tabs_3", "music_player_widget"]
    },
    {
      id: "oct",
      order: 7,
      shortTitle: "07 · October",
      cnTitle: "十月 · 落叶秋意",
      months: [9],
      defaultHighlightDays: { 9: 31 },
      bgDemoKey: "bg_oct",
      bgOverlayTint: "rgba(42, 28, 14, 0.14)",
      accentColor: "#B37444",
      clipType: "amber_tortoise",
      clipX: 450,
      clipY: 120,
      calendars: [
        { x: 105, y: 128, w: 690, h: 775, rot: 0, monthIndex: 9, style: "ios", spiral: false }
      ],
      slots: [
        { id: "oct_2", name: "中上阅读咖啡照", x: 472, y: 470, w: 212, h: 228, rot: 3, frameStyle: "polaroid", demoKey: "p_coffee_book", pinAccessory: "none" },
        { id: "oct_1", name: "左中棕色格纹框", x: 204, y: 530, w: 224, h: 254, rot: -6, frameStyle: "brown_check", demoKey: "g_autumn_selfie", pinAccessory: "none" },
        { id: "oct_3", name: "右上回形针闺蜜", x: 702, y: 446, w: 216, h: 234, rot: 7, frameStyle: "polaroid", demoKey: "g_autumn_besties", pinAccessory: "paperclip" },
        { id: "oct_4", name: "左下栗子拍立得", x: 244, y: 826, w: 212, h: 232, rot: -5, frameStyle: "polaroid", demoKey: "p_chestnuts", pinAccessory: "none" },
        { id: "oct_5", name: "右下枫叶拿铁照", x: 686, y: 786, w: 216, h: 232, rot: -4, frameStyle: "polaroid", demoKey: "p_autumn_latte", pinAccessory: "none" }
      ],
      textFields: [
        { key: "captionMain", label: "右上秋日手写", defaultValue: "Hello Autumn~" },
        { key: "badgeMain", label: "花边圆章英文", defaultValue: "my daily" },
        { key: "badgeSub", label: "花边圆章中文", defaultValue: "(日常)" }
      ],
      decorations: ["autumn_leaves", "pink_daily_badge", "star_divider"]
    },
    {
      id: "nov",
      order: 8,
      shortTitle: "08 · November",
      cnTitle: "十一月 · 暖光胶片",
      months: [10],
      defaultHighlightDays: { 10: 30 },
      bgDemoKey: "bg_nov",
      bgOverlayTint: "rgba(32, 22, 14, 0.16)",
      accentColor: "#9F7B5B",
      clipType: "plush_teddy",
      clipX: 450,
      clipY: 120,
      calendars: [
        { x: 105, y: 128, w: 690, h: 775, rot: 0, monthIndex: 10, style: "ios", spiral: false }
      ],
      slots: [
        { id: "nov_4", name: "中上红围巾自拍", x: 492, y: 392, w: 204, h: 218, rot: -2, frameStyle: "polaroid", demoKey: "g_red_scarf_selfie", pinAccessory: "tape_kraft" },
        { id: "nov_5", name: "右上围巾窗景照", x: 722, y: 312, w: 206, h: 222, rot: 8, frameStyle: "polaroid", demoKey: "p_knit_window", pinAccessory: "none" },
        { id: "nov_6", name: "中下回形针对镜拍", x: 502, y: 702, w: 206, h: 222, rot: -4, frameStyle: "polaroid", demoKey: "g_mirror_winter", pinAccessory: "paperclip" },
        { id: "nov_7", name: "右下暖阳小猫照", x: 734, y: 692, w: 202, h: 218, rot: 5, frameStyle: "polaroid", demoKey: "p_orange_cat", pinAccessory: "none" },
        { id: "nov_film_1", name: "左胶片条 · 第1格", x: 204, y: 426, w: 164, h: 164, rot: -6, frameStyle: "film_cell", filmGroup: "nov_film", demoKey: "p_autumn_latte", pinAccessory: "none" },
        { id: "nov_film_2", name: "左胶片条 · 第2格", x: 223, y: 608, w: 164, h: 164, rot: -6, frameStyle: "film_cell", filmGroup: "nov_film", demoKey: "g_autumn_besties", pinAccessory: "none" },
        { id: "nov_film_3", name: "左胶片条 · 第3格", x: 242, y: 790, w: 164, h: 164, rot: -6, frameStyle: "film_cell", filmGroup: "nov_film", demoKey: "p_hotpot", pinAccessory: "none" }
      ],
      textFields: [
        { key: "verticalTitle", label: "右上竖排手写字", defaultValue: "秋分" },
        { key: "kraftTapeText", label: "牛皮花边贴纸字", defaultValue: "Have a nice day." },
        { key: "filmFooter", label: "胶片底边小字", defaultValue: "Keep the moment" },
        { key: "captionMain", label: "底部暖心语录", defaultValue: "愿你在奔赴未来的路上，\n依然拥有随时出发的勇气和温柔。" }
      ],
      decorations: ["film_strip_nov_backdrop", "coffee_bear_doodles", "warm_quote_footer"]
    },
    {
      id: "dec",
      order: 9,
      shortTitle: "09 · December",
      cnTitle: "十二月 · 岁末欢歌",
      months: [11],
      defaultHighlightDays: { 11: 31 },
      bgDemoKey: "bg_dec",
      bgOverlayTint: "rgba(38, 16, 14, 0.14)",
      accentColor: "#C83E4D",
      clipType: "red_polka",
      clipX: 450,
      clipY: 120,
      calendars: [
        { x: 105, y: 128, w: 690, h: 775, rot: 0, monthIndex: 11, style: "ios", spiral: false }
      ],
      slots: [
        { id: "dec_2", name: "右上热可可圣诞照", x: 560, y: 392, w: 212, h: 230, rot: 6, frameStyle: "polaroid", demoKey: "p_cocoa_snow", pinAccessory: "none" },
        { id: "dec_1", name: "左中红波点圣诞自拍", x: 242, y: 472, w: 226, h: 256, rot: -7, frameStyle: "red_polka", demoKey: "g_xmas_selfie", pinAccessory: "none" },
        { id: "dec_3", name: "左下冬雪松林照", x: 220, y: 784, w: 206, h: 230, rot: -8, frameStyle: "polaroid", demoKey: "p_snow_forest", pinAccessory: "none" },
        { id: "dec_4", name: "中下圣诞闺蜜合照", x: 446, y: 748, w: 214, h: 232, rot: -2, frameStyle: "polaroid", demoKey: "g_xmas_besties", pinAccessory: "none" },
        { id: "dec_5", name: "右下冰蓝蕾丝花环", x: 706, y: 756, w: 226, h: 266, rot: 4, frameStyle: "cloud_lace", demoKey: "p_xmas_wreath", pinAccessory: "mini_blue_clip" }
      ],
      textFields: [
        { key: "bubbleText", label: "左上冬日气泡", defaultValue: "Hello\nWinter" },
        { key: "byeTapeText", label: "右上黄色胶带", defaultValue: "2026, Bye ✨" },
        { key: "blocksText", label: "底部字母方块(6位)", defaultValue: "WINTER" }
      ],
      decorations: ["winter_bubble", "yellow_bye_tape", "xmas_stickers", "winter_blocks", "festive_confetti"]
    }
  ];

  YC.MONTH_NAMES_EN = MONTH_NAMES_EN;
  YC.MONTH_NAMES_CN = MONTH_NAMES_CN;
  YC.FILTERS = FILTERS;
  YC.TEMPLATES = TEMPLATES;

  YC.getTemplateById = function (id) {
    return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
  };
})(window.YearCollage);
