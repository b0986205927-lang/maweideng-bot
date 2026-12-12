const express = require('express');
const line = require('@line/bot-sdk');

const config = {
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
  channelSecret: process.env.CHANNEL_SECRET,
};

const client = new line.Client(config);
const app = express();

// 麥味登完整不重複菜單（依四張菜單照片彙整）
const menuItems = [
  // 鬆餅堡系列
  { id: 'MWD001', category: '鬆餅堡', name: '鬆餅起司蛋', price: 75 },
  { id: 'MWD002', category: '鬆餅堡', name: '超厚雞肉起司蛋鬆餅堡', price: 85 },
  { id: 'MWD003', category: '鬆餅堡', name: '超厚牛肉起司蛋鬆餅堡', price: 90 },
  { id: 'MWD004', category: '鬆餅堡', name: '原塊嫩雞起司蛋鬆餅堡', price: 115 },

  // 豆皮蛋餅系列
  { id: 'MWD005', category: '豆皮蛋餅', name: '時蔬豆皮蛋餅特餐', price: 145 },
  { id: 'MWD006', category: '豆皮蛋餅', name: '黑胡椒豬里肌豆皮蛋餅', price: 75 },
  { id: 'MWD007', category: '豆皮蛋餅', name: '時蔬雙蛋豆皮蛋餅', price: 60 },

  // 漢堡 / 吐司系列（基礎價）
  { id: 'MWD008', category: '漢堡吐司', name: '香雞漢堡/吐司', price: 35 },
  { id: 'MWD009', category: '漢堡吐司', name: '豬肉漢堡/吐司', price: 40 },
  { id: 'MWD010', category: '漢堡吐司', name: '鮮蛋沙拉漢堡/吐司', price: 40 },
  { id: 'MWD011', category: '漢堡吐司', name: '鮮蔬漢堡/吐司', price: 40 },
  { id: 'MWD012', category: '漢堡吐司', name: '鮪魚漢堡/吐司', price: 45 },
  { id: 'MWD013', category: '漢堡吐司', name: '歐姆蛋漢堡/吐司', price: 45 },
  { id: 'MWD014', category: '漢堡吐司', name: '培根漢堡/吐司', price: 45 },
  { id: 'MWD015', category: '漢堡吐司', name: '燻雞漢堡/吐司', price: 45 },
  { id: 'MWD016', category: '漢堡吐司', name: '黑胡椒豬里肌漢堡/吐司', price: 50 },
  { id: 'MWD017', category: '漢堡吐司', name: '卡啦雞腿漢堡/吐司', price: 65 },
  { id: 'MWD018', category: '漢堡吐司', name: '超厚雞肉起司漢堡/吐司', price: 65 },
  { id: 'MWD019', category: '漢堡吐司', name: '超厚牛肉起司漢堡/吐司', price: 70 },
  { id: 'MWD020', category: '漢堡吐司', name: '超厚蔬肉漢堡/吐司', price: 70 },
  { id: 'MWD021', category: '漢堡吐司', name: '原塊嫩雞起司漢堡/吐司', price: 85 },

  // 丹麥堡 / 可頌系列（基礎價）
  { id: 'MWD022', category: '丹麥可頌', name: '香雞丹麥堡/可頌', price: 50 },
  { id: 'MWD023', category: '丹麥可頌', name: '豬肉丹麥堡/可頌', price: 55 },
  { id: 'MWD024', category: '丹麥可頌', name: '鮮蛋沙拉丹麥堡/可頌', price: 55 },
  { id: 'MWD025', category: '丹麥可頌', name: '鮮蔬丹麥堡/可頌', price: 55 },
  { id: 'MWD026', category: '丹麥可頌', name: '鮪魚丹麥堡/可頌', price: 60 },
  { id: 'MWD027', category: '丹麥可頌', name: '歐姆蛋丹麥堡/可頌', price: 60 },
  { id: 'MWD028', category: '丹麥可頌', name: '培根丹麥堡/可頌', price: 60 },
  { id: 'MWD029', category: '丹麥可頌', name: '燻雞丹麥堡/可頌', price: 60 },
  { id: 'MWD030', category: '丹麥可頌', name: '黑胡椒豬里肌丹麥堡/可頌', price: 65 },
  { id: 'MWD031', category: '丹麥可頌', name: '卡啦雞腿丹麥堡/可頌', price: 80 },
  { id: 'MWD032', category: '丹麥可頌', name: '超厚雞肉起司丹麥堡/可頌', price: 80 },
  { id: 'MWD033', category: '丹麥可頌', name: '超厚牛肉起司丹麥堡/可頌', price: 85 },
  { id: 'MWD034', category: '丹麥可頌', name: '超厚蔬肉丹麥堡/可頌', price: 85 },
  { id: 'MWD035', category: '丹麥可頌', name: '原塊嫩雞起司丹麥堡/可頌', price: 100 },

  // 滿分堡系列
  { id: 'MWD036', category: '滿分堡', name: '歐姆蛋滿分堡', price: 45 },
  { id: 'MWD037', category: '滿分堡', name: '火腿薯餅滿分堡', price: 45 },
  { id: 'MWD038', category: '滿分堡', name: '豬肉起司滿分堡', price: 50 },
  { id: 'MWD039', category: '滿分堡', name: '鮪魚蛋滿分堡', price: 55 },
  { id: 'MWD040', category: '滿分堡', name: '黑胡椒豬里肌滿分堡', price: 55 },
  { id: 'MWD041', category: '滿分堡', name: '超厚雞肉起司滿分堡', price: 60 },
  { id: 'MWD042', category: '滿分堡', name: '花生厚牛起司滿分堡', price: 70 },
  { id: 'MWD043', category: '滿分堡', name: '蔥抓起司蛋滿分堡', price: 70 },
  { id: 'MWD044', category: '滿分堡', name: '原塊嫩雞起司滿分堡', price: 75 },
  { id: 'MWD045', category: '滿分堡', name: '超厚蔬肉起司滿分堡', price: 75 },

  // 中式系列
  { id: 'MWD046', category: '中式', name: '原味蛋餅', price: 30 },
  { id: 'MWD047', category: '中式', name: '鮮蔬玉米蛋餅', price: 45 },
  { id: 'MWD048', category: '中式', name: '鮪魚蛋餅', price: 50 },
  { id: 'MWD049', category: '中式', name: '薯餅蛋餅', price: 50 },
  { id: 'MWD050', category: '中式', name: '培根蛋餅', price: 55 },
  { id: 'MWD051', category: '中式', name: '豬里肌蛋餅', price: 55 },
  { id: 'MWD052', category: '中式', name: '蘿蔔糕', price: 35 },
  { id: 'MWD053', category: '中式', name: '手工蔥抓餅', price: 45 },
  { id: 'MWD054', category: '中式', name: '黃金泡菜蔥抓餅', price: 45 },
  { id: 'MWD055', category: '中式', name: '黃金泡菜酥炸餃', price: 45 },
  { id: 'MWD056', category: '中式', name: '黃金泡菜蘿蔔糕', price: 50 },
  { id: 'MWD057', category: '中式', name: '中式拼盤', price: 65 },
  { id: 'MWD058', category: '中式', name: '古早味拼盤', price: 70 },

  // 鐵板麵 & 蛋捲餅系列
  { id: 'MWD059', category: '麵與捲餅', name: '黑胡椒鐵板麵', price: 50 },
  { id: 'MWD060', category: '麵與捲餅', name: '蘑菇鐵板麵', price: 50 },
  { id: 'MWD061', category: '麵與捲餅', name: '眷村麻醬麵', price: 55 },
  { id: 'MWD062', category: '麵與捲餅', name: '川味麻辣湯板條', price: 65 },
  { id: 'MWD063', category: '麵與捲餅', name: '番茄雞蛋捲餅', price: 65 },
  { id: 'MWD064', category: '麵與捲餅', name: '鮪魚蛋捲餅', price: 65 },
  { id: 'MWD065', category: '麵與捲餅', name: '培根雞蛋捲餅', price: 65 },
  { id: 'MWD066', category: '麵與捲餅', name: '燻雞雞蛋捲餅', price: 65 },
  { id: 'MWD067', category: '麵與捲餅', name: '德腸雞蛋捲餅', price: 65 },
  { id: 'MWD068', category: '麵與捲餅', name: '豬里肌雞蛋捲餅', price: 65 },
  { id: 'MWD069', category: '麵與捲餅', name: '起司雙重奏雞蛋捲餅', price: 65 },

  // 早午餐特餐系列
  { id: 'MWD070', category: '特餐', name: '美式鬆餅特餐', price: 105 },
  { id: 'MWD071', category: '特餐', name: '法式特餐', price: 115 },
  { id: 'MWD072', category: '特餐', name: '幸福特餐', price: 115 },
  { id: 'MWD073', category: '特餐', name: '樂活特餐', price: 120 },
  { id: 'MWD074', category: '特餐', name: '羅勒燻雞三明治特餐', price: 125 },
  { id: 'MWD075', category: '特餐', name: '法式蘿蔔鮪魚特餐', price: 130 },
  { id: 'MWD076', category: '特餐', name: '台式特餐', price: 130 },
  { id: 'MWD077', category: '特餐', name: '優蛋白餐', price: 135 },
  { id: 'MWD078', category: '特餐', name: '泰式卡滋脆雞特餐', price: 155 },
  { id: 'MWD079', category: '特餐', name: '威爾遜嫩煎腿排可頌餐', price: 160 },

  // 飯類 & 義大利麵系列
  { id: 'MWD080', category: '飯麵主餐', name: '嫩雞燕麥穀片', price: 110 },
  { id: 'MWD081', category: '飯麵主餐', name: '茄汁德腸燉飯', price: 130 },
  { id: 'MWD082', category: '飯麵主餐', name: '羅勒燻雞燉飯', price: 130 },
  { id: 'MWD083', category: '飯麵主餐', name: '奶油蘑菇燉飯', price: 130 },
  { id: 'MWD084', category: '飯麵主餐', name: '咖哩杏鮑菇燉飯', price: 130 },
  { id: 'MWD085', category: '飯麵主餐', name: '紫米時蔬嫩雞飯', price: 130 },
  { id: 'MWD086', category: '飯麵主餐', name: '青醬雞肉義大利麵', price: 120 },
  { id: 'MWD087', category: '飯麵主餐', name: '茄汁原塊嫩雞義大利麵', price: 130 },
  { id: 'MWD088', category: '飯麵主餐', name: '奶油培根義大利麵', price: 110 },
  { id: 'MWD089', category: '飯麵主餐', name: '青醬蘑菇義大利麵', price: 120 },
  { id: 'MWD090', category: '飯麵主餐', name: '巧達義式餃', price: 120 },

  // 點心 / 抹醬 / 沙拉 / 湯品
  { id: 'MWD091', category: '點心沙拉', name: '菜頭蛋', price: 25 },
  { id: 'MWD092', category: '點心沙拉', name: '法式吐司', price: 35 },
  { id: 'MWD093', category: '點心沙拉', name: '煎荷包蛋', price: 15 },
  { id: 'MWD094', category: '點心沙拉', name: '熱狗(3條)', price: 30 },
  { id: 'MWD095', category: '點心沙拉', name: '黃金脆薯', price: 40 },
  { id: 'MWD096', category: '點心沙拉', name: '香酥雞塊(5塊)', price: 45 },
  { id: 'MWD097', category: '點心沙拉', name: '四角薯餅(2片)', price: 40 },
  { id: 'MWD098', category: '點心沙拉', name: '美式脆餅', price: 40 },
  { id: 'MWD099', category: '點心沙拉', name: '薯餅蛋塔', price: 45 },
  { id: 'MWD100', category: '點心沙拉', name: '台灣春捲', price: 45 },
  { id: 'MWD101', category: '點心沙拉', name: '經典雞柳條', price: 50 },
  { id: 'MWD102', category: '點心沙拉', name: '酥炸義式餃', price: 50 },
  { id: 'MWD103', category: '點心沙拉', name: '羅勒脆雞', price: 65 },
  { id: 'MWD104', category: '點心沙拉', name: '原塊嫩雞', price: 65 },
  { id: 'MWD105', category: '點心沙拉', name: '唐揚雞塊', price: 70 },
  { id: 'MWD106', category: '點心沙拉', name: '酥炸杏鮑菇', price: 70 },
  { id: 'MWD107', category: '點心沙拉', name: '抹醬吐司/厚片(湯種)', price: 25 },
  { id: 'MWD108', category: '點心沙拉', name: '鮮蛋沙拉', price: 70 },
  { id: 'MWD109', category: '點心沙拉', name: '燻雞沙拉', price: 75 },
  { id: 'MWD110', category: '點心沙拉', name: '地瓜沙拉', price: 80 },
  { id: 'MWD111', category: '點心沙拉', name: '嫩雞沙拉', price: 90 },
  { id: 'MWD112', category: '點心沙拉', name: '奶油玉米濃湯', price: 30 },
  { id: 'MWD113', category: '點心沙拉', name: '巧達濃湯', price: 45 },

  // 咖啡 & 風味飲品（M杯/基礎價）
  { id: 'MWD114', category: '飲品', name: '美式咖啡', price: 40 },
  { id: 'MWD115', category: '飲品', name: '拿鐵咖啡', price: 50 },
  { id: 'MWD116', category: '飲品', name: '焦糖拿鐵', price: 55 },
  { id: 'MWD117', category: '飲品', name: '榛果拿鐵', price: 55 },
  { id: 'MWD118', category: '飲品', name: '萊姆檸萃咖啡(L)', price: 65 },
  { id: 'MWD119', category: '飲品', name: '錫蘭紅茶', price: 20 },
  { id: 'MWD120', category: '飲品', name: '冰釀綠茶', price: 20 },
  { id: 'MWD121', category: '飲品', name: '無糖豆漿', price: 20 },
  { id: 'MWD122', category: '飲品', name: '豆漿紅茶', price: 20 },
  { id: 'MWD123', category: '飲品', name: '奶茶', price: 25 },
  { id: 'MWD124', category: '飲品', name: '紅茶拿鐵', price: 35 },
  { id: 'MWD125', category: '飲品', name: '山藥薏仁漿', price: 40 },
  { id: 'MWD126', category: '飲品', name: '可可牛乳', price: 40 },
  { id: 'MWD127', category: '飲品', name: '紐西蘭牛奶', price: 45 },
  { id: 'MWD128', category: '飲品', name: '金萱包種茶', price: 35 },
  { id: 'MWD129', category: '飲品', name: '芙香蘋果茶', price: 40 },
  { id: 'MWD130', category: '飲品', name: '手熬冬瓜茶(XL)', price: 40 },
  { id: 'MWD131', category: '飲品', name: '鮮檸冬瓜茶(XL)', price: 50 },
  { id: 'MWD132', category: '飲品', name: '夏威夷冰茶(XL)', price: 50 },
  { id: 'MWD133', category: '飲品', name: '熱帶水果茶(XL)', price: 50 },
  { id: 'MWD134', category: '飲品', name: '萊姆蜜紅茶(XL)', price: 50 },
  { id: 'MWD135', category: '飲品', name: '黑糖Ｑ撞奶(L)', price: 65 },

  // 升級套餐
  { id: 'MWDA', category: '套餐', name: '升級A餐(菜頭蛋+錫蘭紅茶)', price: 40 },
  { id: 'MWDB', category: '套餐', name: '升級B餐(雞塊5塊+錫蘭紅茶)', price: 55 },
  { id: 'MWDC', category: '套餐', name: '升級C餐(四角薯餅2片+錫蘭紅茶)', price: 55 },
];

const categories = [...new Set(menuItems.map((item) => item.category))];

// 暫存每位使用者的購物車
const userCarts = {};

function buildCategoryGuide() {
  return {
    type: 'text',
    text:
      '【麥味登點餐菜單分類】\n' +
      '請直接輸入以下分類名稱查看餐點：\n' +
      categories.map((c) => `▸ ${c}`).join('\n') +
      '\n\n💡 看到想吃的餐點請輸入「點餐 編號」（例如：點餐 MWD001）\n' +
      '📋 輸入「查詢訂單」可看目前購物車明細，輸入「清空訂單」可重選。',
  };
}

function buildCategoryMenu(categoryName) {
  const items = menuItems.filter((m) => m.category === categoryName);
  if (items.length === 0) {
    return buildCategoryGuide();
  }
  const lines = items.map((m) => `${m.id}｜${m.name} $${m.price}`).join('\n');
  return {
    type: 'text',
    text:
      `【${categoryName}】\n\n
      ${lines}\n\n 
      💡 點餐請輸入「點餐 編號」（例如：點餐 ${items[0].id}）\n +
      `📋 輸入「查詢訂單」看明細，輸入「菜單」回分類總覽。`,
  };
}

function buildCartSummary(userId) {
  const cart = userCarts[userId] || [];
  if (cart.length === 0) {
    return {
      type: 'text',
      text: '🛒 目前購物車是空的喔！輸入「菜單」即可開始點餐。',
    };
  }
  let total = 0;
  const lines = cart
    .map((item, idx) => {
      const sub = item.price * item.qty;
      total += sub;
      return `${idx + 1}. ${item.name} x${item.qty} ＝ $${sub}`;
    })
    .join('\n');

  return {
    type: 'text',
    text:
      🧾 【麥味登 龜山中興店－目前訂單】\n +
      ${lines}\n +
      ──────────────\n +
      💰 總金額：$${total} 元\n\n +
      ✅ 確認送出請輸入「送出訂單」\n +
      `🗑️ 重新點餐請輸入「清空訂單」`,
  };
}

async function handleEvent(event) {
  if (event.type !== 'message' || event.message.type !== 'text') {
    return Promise.resolve(null);
  }

  const userId = event.source.userId || 'guest';
  const rawText = event.message.text.trim();
  const normalized = rawText.replace(/\s+/g, ' ');

  // 1. 查詢菜單總覽
  if (normalized === '菜單' || normalized === '點餐' || normalized === '開始點餐') {
    return client.replyMessage(event.replyToken, buildCategoryGuide());
  }

  // 2. 點選特定分類
  const matchedCategory = categories.find((c) => normalized.includes(c));
  if (matchedCategory && !normalized.startsWith('點餐 ')) {
    return client.replyMessage(event.replyToken, buildCategoryMenu(matchedCategory));
  }

  // 3. 加入餐點（支援「點餐 MWD001」或直接輸入「MWD001」）
  const orderMatch = normalized.match(/^(?:點餐\s*)?(MWD\d+)(?:\s*[*xX×]?\s*(\d+))?$/i);
  if (orderMatch) {
    const code = orderMatch[1].toUpperCase();
    const qty = orderMatch[2] ? Math.max(1, parseInt(orderMatch[2], 10)) : 1;
    const found = menuItems.find((m) => m.id === code);

    if (!found) {
      return client.replyMessage(event.replyToken, {
        type: 'text',
        text: `❌ 找不到編號「${code}」的餐點喔！請輸入「菜單」確認正確編號。`,
      });
    }

    if (!userCarts[userId]) {
      userCarts[userId] = [];
    }
    const existing = userCarts[userId].find((i) => i.id === found.id);
    if (existing) {
      existing.qty += qty;
    } else {
      userCarts[userId].push({
        id: found.id,
        name: found.name,
        price: found.price,
        qty,
      });
    }

    return client.replyMessage(event.replyToken, {
      type: 'text',
      text:
        ✅ 已加入購物車：${found.name} x${qty}（$${found.price * qty}）\n +
        `📋 輸入「查詢訂單」看明細，或輸入「菜單」繼續加點！`,
    });
  }

  // 4. 查詢目前訂單
  if (normalized === '查詢訂單' || normalized === '購物車' || normalized === '明細') {
    return client.replyMessage(event.replyToken, buildCartSummary(userId));
  }

  // 5. 清空訂單
  if (normalized === '清空訂單' || normalized === '取消訂單') {
    userCarts[userId] = [];
    return client.replyMessage(event.replyToken, {
      type: 'text',
      text: '🗑️ 已清空購物車！輸入「菜單」可重新點餐。',
    });
  }

  // 6. 送出訂單
  if (normalized === '送出訂單' || normalized === '確認訂單') {
    const cart = userCarts[userId] || [];
    if (cart.length === 0) {
      return client.replyMessage(event.replyToken, {
        type: 'text',
        text: '🛒 購物車是空的，無法送出喔！請先輸入「菜單」點餐。',
      });
    }
    let total = 0;
    const lines = cart
      .map((item, idx) => {
        const sub = item.price * item.qty;
        total += sub;
        return `${idx + 1}. ${item.name} x${item.qty} ＝ $${sub}`;
      })
      .join('\n');

    userCarts[userId] = [];
    return client.replyMessage(event.replyToken, {
      type: 'text',
      text:
        🎉 【麥味登 龜山中興店－訂單已成立】\n +
        ${lines}\n +
        ──────────────\n +
        💰 應付總金額：$${total} 元\n +
        `👨‍🍳 餐點現點現做中，感謝您的訂購！`,
    });
  }

  // 7. 預設引導回覆
  return client.replyMessage(event.replyToken, {
    type: 'text',
    text: '早安！歡迎來到【麥味登 龜山中興店】☀️\n請輸入「菜單」查看完整餐點並開始點餐！',
  });
}
app.get('/', (req, res) => {
  res.send('Maweideng bot is running');
});
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Maweideng LINE bot server is running on port ${port}`);
});
