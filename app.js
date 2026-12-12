const express = require('express');
const crypto = require('crypto');
const https = require('https');

const app = express();
const PORT = process.env.PORT || 3000;

const CHANNEL_ACCESS_TOKEN = process.env.CHANNEL_ACCESS_TOKEN || '';
const CHANNEL_SECRET = process.env.CHANNEL_SECRET || '';

const menuItems = [
  { id: 1, category: '超值套餐', name: '幸福特餐（原味蛋餅+蘿蔔糕+中杯紅茶）', price: 85 },
  { id: 2, category: '超值套餐', name: '活力滿分餐（豬肉滿福堡+薯餅+中杯奶茶）', price: 95 },
  { id: 3, category: '超值套餐', name: '經典美式餐（培根牛肉堡+脆薯+中杯紅茶）', price: 110 },
  { id: 4, category: '漢堡與吐司', name: '招牌豬肉蛋堡', price: 50 },
  { id: 5, category: '漢堡與吐司', name: '卡啦雞腿堡（原味/辣味）', price: 75 },
  { id: 6, category: '漢堡與吐司', name: '火腿蛋吐司', price: 40 },
  { id: 7, category: '蛋餅與點心', name: '原味蛋餅', price: 30 },
  { id: 8, category: '蛋餅與點心', name: '玉米起司蛋餅', price: 45 },
  { id: 9, category: '蛋餅與點心', name: '港式蘿蔔糕', price: 40 },
  { id: 10, category: '蛋餅與點心', name: '黃金薯餅（2片）', price: 35 },
  { id: 11, category: '飲品', name: '錫蘭紅茶（冰/熱）', price: 25 },
  { id: 12, category: '飲品', name: '招牌奶茶（冰/熱）', price: 30 },
  { id: 13, category: '飲品', name: '研磨美式咖啡（冰/熱）', price: 45 }
];

const userCarts = {};
const completedOrders = {};
let orderCounter = 1001;

app.use('/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).send('測試麥味登 LINE 點餐系統運作正常！');
});

function verifySignature(rawBody, signature) {
  if (!CHANNEL_SECRET || !signature) return false;
  const hash = crypto
    .createHmac('sha256', CHANNEL_SECRET)
    .update(rawBody)
    .digest('base64');
  return hash === signature;
}

function replyMessage(replyToken, messages) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      replyToken,
      messages: Array.isArray(messages) ? messages : [messages]
    });

    const options = {
      hostname: 'api.line.me',
      path: '/v2/bot/message/reply',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + CHANNEL_ACCESS_TOKEN,
        'Content-Length': Buffer.byteLength(payload)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(data);
        } else {
          console.error('LINE Reply Error:', res.statusCode, data);
          reject(new Error('LINE API status ' + res.statusCode));
        }
      });
    });

    req.on('error', (err) => {
      console.error('HTTPS Request Error:', err);
      reject(err);
    });

    req.write(payload);
    req.end();
  });
}

function buildCategoryGuide() {
  const text = [
    '歡迎光臨【測試麥味登】早午餐點餐系統！',
    '',
    '請輸入以下分類名稱查看餐點：',
    '1. 超值套餐',
    '2. 漢堡與吐司',
    '3. 蛋餅與點心',
    '4. 飲品',
    '5. 全部菜單',
    '',
    '常用指令：',
    '- 點餐 編號（例如：點餐 1）',
    '- 點餐 編號 數量（例如：點餐 4 2）',
    '- 查詢訂單（查看目前購物車與已送出訂單）',
    '- 送出訂單（確認結帳並產生取餐編號）',
    '- 清空訂單（清除目前購物車）'
  ].join('\n');

  return { type: 'text', text };
}

function buildMenuByCategory(categoryName) {
  const items = categoryName === '全部菜單'
    ? menuItems
    : menuItems.filter((m) => m.category === categoryName);

  if (items.length === 0) {
    return buildCategoryGuide();
  }

  const lines = items.map((m) => m.id + '. ' + m.name + ' - $' + m.price).join('\n');
  const sampleId = items[0].id;

  const text = [
    '【' + categoryName + '】',
    '',
    lines,
    '',
    '點餐請輸入「點餐 編號」（例如：點餐 ' + sampleId + '）',
    '輸入「查詢訂單」看明細，輸入「菜單」回分類總覽'
  ].join('\n');

  return { type: 'text', text };
}

function buildCartSummary(userId) {
  const cart = userCarts[userId] || [];
  const lastOrder = completedOrders[userId];

  if (cart.length === 0) {
    const emptyLines = ['目前購物車是空的喔！輸入「菜單」即可開始點餐。'];
    if (lastOrder) {
      emptyLines.push('');
      emptyLines.push('您最近一筆已送出訂單：');
      emptyLines.push('取餐編號：#' + lastOrder.orderId + '（總金額 $' + lastOrder.total + '）');
    }
    return { type: 'text', text: emptyLines.join('\n') };
  }

  let total = 0;
  const itemLines = cart.map((entry, idx) => {
    const sub = entry.price * entry.qty;
    total += sub;
    return (idx + 1) + '. ' + entry.name + ' x' + entry.qty + ' = $' + sub;
  });

  const text = [
    '【目前購物車明細】',
    '',
    itemLines.join('\n'),
    '',
    '總金額：$' + total,
    '',
    '確認無誤請輸入「送出訂單」',
    '若要重選請輸入「清空訂單」'
  ].join('\n');

  return { type: 'text', text };
}

function handleUserText(userId, rawText) {
  const text = rawText.trim();

  if (text === '菜單' || text === '點餐' || text === '目錄' || text === '開始') {
    return buildCategoryGuide();
  }

  if (['超值套餐', '漢堡與吐司', '蛋餅與點心', '飲品', '全部菜單'].includes(text)) {
    return buildMenuByCategory(text);
  }

  if (text === '1') return buildMenuByCategory('超值套餐');
  if (text === '2') return buildMenuByCategory('漢堡與吐司');
  if (text === '3') return buildMenuByCategory('蛋餅與點心');
  if (text === '4') return buildMenuByCategory('飲品');
  if (text === '5') return buildMenuByCategory('全部菜單');

  const orderMatch = text.match(/^點餐\s*(\d+)(?:\s*[xX*]?\s*(\d+))?$/);
  if (orderMatch) {
    const itemId = parseInt(orderMatch[1], 10);
    const qty = orderMatch[2] ? parseInt(orderMatch[2], 10) : 1;
    const found = menuItems.find((m) => m.id === itemId);

    if (!found) {
      return { type: 'text', text: '找不到編號 ' + itemId + ' 的餐點，請輸入「菜單」確認編號。' };
    }
    if (qty <= 0 || qty > 50) {
      return { type: 'text', text: '餐點數量請輸入 1 到 50 之間的數字。' };
    }

    if (!userCarts[userId]) {
      userCarts[userId] = [];
    }

    const existing = userCarts[userId].find((c) => c.id === found.id);
    if (existing) {
      existing.qty += qty;
    } else {
      userCarts[userId].push({
        id: found.id,
        name: found.name,
        price: found.price,
        qty
      });
    }

    const currentTotal = userCarts[userId].reduce((sum, c) => sum + c.price * c.qty, 0);
    const replyLines = [
      '已加入購物車：' + found.name + ' x' + qty,
      '目前累計金額：$' + currentTotal,
      '',
      '繼續點餐請輸入「點餐 編號」，確認結帳請輸入「送出訂單」'
    ];
    return { type: 'text', text: replyLines.join('\n') };
  }

  if (text === '查詢訂單' || text === '購物車' || text === '訂單') {
    return buildCartSummary(userId);
  }

  if (text === '清空訂單' || text === '取消訂單') {
    userCarts[userId] = [];
    return { type: 'text', text: '已為您清空目前購物車，輸入「菜單」可重新點餐。' };
  }

  if (text === '送出訂單' || text === '結帳' || text === '確認訂單') {
    const cart = userCarts[userId] || [];
    if (cart.length === 0) {
      return { type: 'text', text: '購物車目前沒有餐點喔！請先輸入「菜單」選購。' };
    }

    let total = 0;
    const summaryLines = cart.map((entry, idx) => {
      const sub = entry.price * entry.qty;
      total += sub;
      return (idx + 1) + '. ' + entry.name + ' x' + entry.qty + ' ($' + sub + ')';
    });

    const newOrderId = orderCounter++;
    completedOrders[userId] = {
      orderId: newOrderId,
      items: cart,
      total,
      createdAt: new Date().toISOString()
    };
    userCarts[userId] = [];

    const confirmText = [
      '【訂單已成立】感謝您的訂購！',
      '取餐編號：#' + newOrderId,
      '',
      summaryLines.join('\n'),
      '',
      '應付總金額：$' + total,
      '請於取餐時出示此編號，祝您用餐愉快！'
    ].join('\n');

    return { type: 'text', text: confirmText };
  }

  return {
    type: 'text',
    text: '您好！請輸入「菜單」查看測試麥味登餐點，或輸入「查詢訂單」確認目前明細。'
  };
}

app.post('/webhook', async (req, res) => {
  const signature = req.headers['x-line-signature'];
  const rawBody = req.body;

  if (!verifySignature(rawBody, signature)) {
    console.warn('Invalid LINE signature');
    return res.status(401).send('Invalid signature');
  }

  let body;
  try {
    body = JSON.parse(rawBody.toString('utf8'));
  } catch (err) {
    return res.status(400).send('Invalid JSON');
  }

  const events = body.events || [];
  for (const event of events) {
    if (event.type === 'message' && event.message.type === 'text') {
      const userId = (event.source && event.source.userId) || 'guest';
      const replyObj = handleUserText(userId, event.message.text);
      try {
        await replyMessage(event.replyToken, replyObj);
      } catch (err) {
        console.error('Failed to send reply:', err);
      }
    }
  }

  res.status(200).send('OK');
});

app.listen(PORT, () => {
  console.log('Maweideng LINE Bot server running on port ' + PORT);
});
