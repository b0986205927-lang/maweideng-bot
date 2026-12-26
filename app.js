const express = require('express');
const line = require('@line/bot-sdk');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const channels = {
  default: {
    channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
    channelSecret: process.env.CHANNEL_SECRET,
    client: new line.Client({
      channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
      channelSecret: process.env.CHANNEL_SECRET,
    }),
  },
  mwei: {
    channelAccessToken: process.env.MWEI_CHANNEL_ACCESS_TOKEN,
    channelSecret: process.env.MWEI_CHANNEL_SECRET,
    client: new line.Client({
      channelAccessToken: process.env.MWEI_CHANNEL_ACCESS_TOKEN,
      channelSecret: process.env.MWEI_CHANNEL_SECRET,
    }),
  },
};

const OWNER_USER_ID = process.env.OWNER_USER_ID;
const BANK_INFO = process.env.BANK_INFO || '';
const TWQR_INFO = process.env.TWQR_INFO || '';
const LINEPAY_PERSONAL_INFO = process.env.LINEPAY_PERSONAL_INFO || '';

function detectChannelKey(rawBody, signature) {
  if (!signature || !rawBody) return null;
  for (const [key, ch] of Object.entries(channels)) {
    const secret = ch.channelSecret ? ch.channelSecret.trim() : '';
    if (!secret) continue;
    const hash = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('base64');
    if (hash === signature) {
      return key;
    }
  }
  return null;
}

const COUNTER_FILE = path.join(__dirname, 'line_push_counter.json');
const MAX_LINE_PUSH = 190;
let printerPrintQueue = [];

function getPushState() {
  const thisMonth = new Date().toISOString().slice(0, 7);
  try {
    if (fs.existsSync(COUNTER_FILE)) {
      const data = JSON.parse(fs.readFileSync(COUNTER_FILE, 'utf8'));
      if (data.month === thisMonth) return data;
    }
  } catch (e) {}
  return { month: thisMonth, count: 0 };
}

function savePushState(state) {
  fs.writeFileSync(COUNTER_FILE, JSON.stringify(state, null, 2));
}
const userLangDB = new Map();

function getUserLang(userId) {
  return userLangDB.get(userId) || 'zh';
}

const i18n = {
  zh: {
    langSwitched: '已切換為「繁體中文」介面！輸入「我要點餐」或「搜尋 關鍵字」開始點餐。',
    menuTitle: '菜單分類與套餐（共 {count} 項）',
    menuHint: '可選分類瀏覽，或直接輸入「點餐 編號」、「搜尋 關鍵字」。',
    allCat: '全部餐點',
    addBtn: '加購',
    soldOutBtn: '完售',
    soldOutText: '已售完',
    prevPage: '上一頁',
    nextPage: '下一頁',
    switchCat: '切換分類 / 套餐',
    goCheckout: '前往選擇取餐時間',
    searchHint: '想找哪道菜？請輸入「搜尋 關鍵字」（例如：搜尋 蛋餅、搜尋 奶茶）。',
    searchNoResult: '找不到包含「{keyword}」的餐點，請換個關鍵字或輸入「我要點餐」看分類。',
    searchResultTitle: '搜尋「{keyword}」結果（共 {count} 項）',
    addedTitle: '已加入購物車：#{id} {name} x1',
    currentTotal: '目前累計金額：${total}',
    continueMenu: '繼續看菜單',
    checkoutTimeBtn: '選擇取餐時間結帳',
    cartEmpty: '您的購物車目前是空的喔！請輸入「我要點餐」選購餐點。',
    cartTitle: '目前購物車',
    totalLabel: '總金額：${total}',
    clearCartBtn: '清空購物車',
    cartCleared: '購物車已清空！輸入「我要點餐」可重新點餐。',
    pickupTitle: '請選擇預計取餐時間',
    orderAmount: '目前訂單金額：${total}',
    payMethodTitle: '選擇付款方式',
    pickupAndTotal: '取餐時間：{time}｜總金額：${total}',
    over500Note: '訂單金額滿 $500，轉帳可選擇訂金一半或一次付清；現場付款滿 $500 需先付一半訂金。',
    normalPayNote: '請選擇您的付款方式：',
    payBank: '銀行轉帳 / TWQR',
    payLinePay: 'LINE Pay 個人轉帳',
    payCash: '現場付款',
    cashPayLabel: '現場付',
    cashOver500Title: '現金訂單滿 $500 訂金提醒',
    cashOver500Msg: '本筆訂單總金額 ${total} 已滿 $500，現場付款需先支付一半訂金 ${deposit}。',
    cashOver500Btn: '同意付一半訂金 ${deposit} 並成立',
    cashOver500Confirmed: '現場付（滿500已確認一半訂金 ${deposit}）',
    askLast5: '請直接輸入您的「轉帳帳號末五碼」（例如：12345），方便店家核對【{label}】款項。',
    invalidLast5: '請輸入 5 碼數字的「轉帳帳號末五碼」（例如：12345）。',
    orderCreated: '訂單成立！',
    pickupCodeLabel: '取餐碼：{code}',
    orderIdLabel: '單號：{id}',
    pickupTimeLabel: '預計取餐：{time}',
    payStatusLabel: '付款方式：{status}',
    cancelOrderBtn: '取消此筆訂單',
    orderCanceled: '訂單 {id} 已為您取消！若需重新點餐請輸入「我要點餐」。',
    noOrderYet: '您目前還沒有成立的訂單喔！想點餐請輸入「我要點餐」。',
    latestOrderTitle: '您的最新訂單',
    transferHalfLabel: '訂金一半',
    transferFullLabel: '全部付清',
    transferPaidLabel: '已付清',
    transferLast5Suffix: '末五碼',
  },
  en: {
    langSwitched: 'Switched to English! Type "menu" or "search <keyword>" to order.',
    menuTitle: 'Menu Categories & Combos ({count} items)',
    menuHint: 'Browse by category, or type an item ID or "search <keyword>".',
    allCat: 'All Items',
    addBtn: 'Add',
    soldOutBtn: 'Sold Out',
    soldOutText: 'Sold out',
    prevPage: 'Previous',
    nextPage: 'Next',
    switchCat: 'Switch Category / Combo',
    goCheckout: 'Select Pickup Time',
    searchHint: 'Looking for a dish? Type "search <keyword>" (e.g. search egg pancake, search milk tea).',
    searchNoResult: 'No items match "{keyword}". Try another keyword or type "menu".',
    searchResultTitle: 'Search results for "{keyword}" ({count} items)',
    addedTitle: 'Added to cart: #{id} {name} x1',
    currentTotal: 'Current total: ${total}',
    continueMenu: 'Continue browsing',
    checkoutTimeBtn: 'Select pickup time & checkout',
    cartEmpty: 'Your cart is empty! Type "menu" to browse items.',
    cartTitle: 'Current Cart',
    totalLabel: 'Total: ${total}',
    clearCartBtn: 'Clear cart',
    cartCleared: 'Cart cleared! Type "menu" to start a new order.',
    pickupTitle: 'Select estimated pickup time',
    orderAmount: 'Current order total: ${total}',
    payMethodTitle: 'Select payment method',
    pickupAndTotal: 'Pickup: {time} | Total: ${total}',
    over500Note: 'Orders over $500 require a 50% deposit for bank transfer or cash.',
    normalPayNote: 'Please select your payment method:',
    payBank: 'Bank Transfer / TWQR',
    payLinePay: 'LINE Pay P2P',
    payCash: 'Pay at store',
    cashPayLabel: 'Cash (at store)',
    cashOver500Title: 'Deposit Notice (Orders over $500)',
    cashOver500Msg: 'Your order total ${total} is over $500; a 50% deposit (${deposit}) is required.',
    cashOver500Btn: 'Confirm ${deposit} deposit & place order',
    cashOver500Confirmed: 'Cash (over $500: ${deposit} deposit confirmed)',
    askLast5: 'Please enter the last 5 digits of your bank account (e.g. 12345).',
    invalidLast5: 'Please enter 5 digits for the last 5 account digits (e.g. 12345).',
    orderCreated: 'Order confirmed!',
    pickupCodeLabel: 'Pickup code: {code}',
    orderIdLabel: 'Order No.: {id}',
    pickupTimeLabel: 'Est. pickup: {time}',
    payStatusLabel: 'Payment: {status}',
    cancelOrderBtn: 'Cancel this order',
    orderCanceled: 'Order {id} has been canceled. Type "menu" to order again.',
    noOrderYet: 'You have no orders yet. Type "menu" to start ordering.',
    latestOrderTitle: 'Latest Order',
    transferHalfLabel: '50% deposit',
    transferFullLabel: 'Full payment',
    transferPaidLabel: 'Paid in full',
    transferLast5Suffix: 'last 5 digits',
  },
  vi: {
    langSwitched: 'Đã chuyển sang Tiếng Việt! Nhập "Đặt món" hoặc "tìm từ khóa" để chọn món.',
    menuTitle: 'Danh mục thực đơn & Combo ({count} món)',
    menuHint: 'Chọn danh mục hoặc nhập "點餐 số", "tìm từ khóa".',
    allCat: 'Tất cả món ăn',
    addBtn: 'Thêm',
    soldOutBtn: 'Hết món',
    soldOutText: 'Đã hết',
    prevPage: 'Trang trước',
    nextPage: 'Trang sau',
    switchCat: 'Đổi danh mục / Combo',
    goCheckout: 'Chọn giờ lấy món',
    searchHint: 'Nhập "tìm từ khóa" hoặc "搜尋 關鍵字" để tìm món (VD: tìm gà).',
    searchNoResult: 'Không tìm thấy món nào khớp "{keyword}". Hãy thử từ khóa khác hoặc nhập "Đặt món".',
    searchResultTitle: 'Kết quả tìm "{keyword}" ({count} món)',
    addedTitle: 'Đã thêm vào giỏ: #{id} {name} x1',
    currentTotal: 'Tổng tạm tính: ${total}',
    continueMenu: 'Xem tiếp thực đơn',
    checkoutTimeBtn: 'Chọn giờ lấy & Thanh toán',
    cartEmpty: 'Giỏ hàng đang trống! Nhập "Đặt món" hoặc "我要點餐" để chọn món.',
    cartTitle: 'Giỏ hàng hiện tại',
    totalLabel: 'Tổng cộng: ${total}',
    clearCartBtn: 'Xóa giỏ hàng',
    cartCleared: 'Đã xóa giỏ hàng! Nhập "Đặt món" để đặt lại.',
    pickupTitle: 'Chọn thời gian lấy món dự kiến',
    orderAmount: 'Tổng tiền đơn hàng: ${total}',
    payMethodTitle: 'Chọn thanh toán',
    pickupAndTotal: 'Giờ lấy: {time} | Tổng: ${total}',
    over500Note: 'Đơn từ $500 có thể chọn cọc 50% hoặc thanh toán hết; tiền mặt từ $500 cần đặt cọc 50%.',
    normalPayNote: 'Vui lòng chọn phương thức thanh toán:',
    payBank: 'CK ngân hàng / TWQR',
    payLinePay: 'CK LINE Pay',
    payCash: 'Tiền mặt tại quầy',
    cashPayLabel: 'Tiền mặt (tại quầy)',
    cashOver500Title: 'Nhắc cọc 50% cho đơn tiền mặt từ $500',
    cashOver500Msg: 'Đơn hàng ${total} từ $500 trở lên, thanh toán tiền mặt cần cọc trước 50% (${deposit}).',
    cashOver500Btn: 'Đồng ý cọc 50% (${deposit}) & Đặt đơn',
    cashOver500Confirmed: 'Tiền mặt (Đã xác nhận cọc 50% ${deposit})',
    askLast5: 'Vui lòng nhập "5 số cuối tài khoản chuyển khoản" (VD: 12345) để quán đối chiếu [{label}].',
    invalidLast5: 'Vui lòng nhập đúng 5 chữ số cuối tài khoản (VD: 12345).',
    orderCreated: 'Đặt đơn thành công!',
    pickupCodeLabel: 'Mã lấy món: {code}',
    orderIdLabel: 'Mã đơn: {id}',
    pickupTimeLabel: 'Giờ lấy dự kiến: {time}',
    payStatusLabel: 'Thanh toán: {status}',
    cancelOrderBtn: 'Hủy đơn hàng này',
    orderCanceled: 'Đã hủy đơn {id}! Nhập "Đặt món" nếu muốn đặt lại.',
    noOrderYet: 'Bạn chưa có đơn hàng nào! Nhập "Đặt món" để đặt món.',
    latestOrderTitle: 'Đơn hàng mới nhất của bạn',
    transferHalfLabel: 'Cọc 50%',
    transferFullLabel: 'Thanh toán đủ',
    transferPaidLabel: 'Đã thanh toán đủ',
    transferLast5Suffix: '5 số cuối',
  },
};

function t(userId, key, vars) {
  const lang = getUserLang(userId);
  const dict = i18n[lang] || i18n.zh;
  const fallbackKey = Object.keys(i18n.zh).find((k) => k.toLowerCase() === String(key).toLowerCase()) || key;
  let text = dict[key] || dict[fallbackKey] || i18n.zh[key] || i18n.zh[fallbackKey] || key;
  if (vars) {
    Object.keys(vars).forEach(function (k) {
      text = text.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
    });
  }
  return text;
}
const categoryLabelsVi = {
  全部餐點: 'Tất cả món ăn',
  超值套餐: 'Combo tiết kiệm',
  漢堡吐司: 'Burger & Bánh mì nướng',
  蛋餅點心: 'Bánh trứng & Đồ ăn vặt',
  麵食炸物: 'Mì & Đồ chiên',
  飲料咖啡: 'Đồ uống & Cà phê',
};

const categoryLabelsEn = {
  全部餐點: 'All Items',
  超值套餐: 'Value Combos',
  漢堡吐司: 'Burgers & Toast',
  蛋餅點心: 'Egg Pancakes & Snacks',
  麵食炸物: 'Noodles & Fried Food',
  飲料咖啡: 'Drinks & Coffee',
};

function getCategoryLabel(category, lang) {
  if (lang === 'en') return categoryLabelsEn[category] || category;
  if (lang === 'vi') return categoryLabelsVi[category] || category;
  return category;
}

const pickupTimeLabelsEn = {
  '15分鐘後': 'In 15 mins',
  '30分鐘後': 'In 30 mins',
  '45分鐘後': 'In 45 mins',
  '1小時後': 'In 1 hour',
};

const pickupTimeLabelsVi = {
  '15分鐘後': 'Sau 15 phút',
  '30分鐘後': 'Sau 30 phút',
  '45分鐘後': 'Sau 45 phút',
  '1小時後': 'Sau 1 giờ',
};

function formatCategoryName(cat, lang) {
  if (lang === 'en') return getCategoryLabel(cat, 'en');
  if (lang === 'vi') return categoryLabelsVi[cat] || cat;
  return cat;
}

function formatPickupTime(timeZh, lang) {
  if (lang === 'en' && pickupTimeLabelsEn[timeZh]) return pickupTimeLabelsEn[timeZh];
  if (lang === 'vi' && pickupTimeLabelsVi[timeZh]) return pickupTimeLabelsVi[timeZh];
  return timeZh;
}

function formatItemName(item, lang) {
  if (!item) return '';
  if (lang === 'en') return item.name_en || item.name;
  if (lang === 'vi') return item.name_vi || item.name;
  return item.name;
}
const baseMenuDB = [
  { item_id: '1', category: '超值套餐', name: 'A餐：招牌咔啦雞腿堡+薯條+紅茶', name_en: 'Combo A: Crispy Chicken Burger + Fries + Black Tea', name_vi: 'Combo A: Burger gà giòn + Khoai chiên + Hồng trà', price: 115, is_sold_out: false },
  { item_id: '2', category: '超值套餐', name: 'B餐：厚切豬排蛋吐司+雞塊+奶茶', name_en: 'Combo B: Pork Egg Toast + Nuggets + Milk Tea', name_vi: 'Combo B: Bánh mì heo chiên trứng + Gà viên + Trà sữa', price: 105, is_sold_out: false },
  { item_id: '3', category: '超值套餐', name: 'C餐：培根起司堡+熱狗+紅茶', name_en: 'Combo C: Bacon Cheese Burger + Hot Dog + Black Tea', name_vi: 'Combo C: Burger thịt xông khói phô mai + Xúc xích + Hồng trà', price: 110, is_sold_out: false },
  { item_id: '4', category: '漢堡吐司', name: '招牌咔啦雞腿堡', name_en: 'Signature Crispy Chicken Burger', name_vi: 'Burger đùi gà giòn đặc biệt', price: 75, is_sold_out: false },
  { item_id: '5', category: '漢堡吐司', name: '厚切豬排蛋吐司', name_en: 'Thick-Cut Pork & Egg Toast', name_vi: 'Bánh mì nướng thịt heo dày + trứng', price: 65, is_sold_out: false },
  { item_id: '6', category: '蛋餅點心', name: '原味手工蛋餅', name_en: 'Classic Hand-Rolled Egg Pancake', name_vi: 'Bánh trứng cuộn truyền thống', price: 35, is_sold_out: false },
  { item_id: '7', category: '蛋餅點心', name: '薯餅起司蛋餅', name_en: 'Hash Brown & Cheese Egg Pancake', name_vi: 'Bánh trứng khoai tây chiên & phô mai', price: 55, is_sold_out: false },
  { item_id: '8', category: '蛋餅點心', name: '黃金甜不辣', name_en: 'Golden Tempura (Taiwanese)', name_vi: 'Chả cá chiên giòn kiểu Đài Loan', price: 50, is_sold_out: false },
  { item_id: '9', category: '麵食炸物', name: '咖哩炒烏龍麵', name_en: 'Curry Stir-Fried Udon', name_vi: 'Mì udon xào cà ri', price: 85, is_sold_out: false },
  { item_id: '10', category: '麵食炸物', name: '脆薯（中）', name_en: 'Crispy Fries (Medium)', name_vi: 'Khoai tây chiên giòn (vừa)', price: 40, is_sold_out: false },
  { item_id: '11', category: '飲料咖啡', name: '古早味紅茶', name_en: 'Traditional Black Tea', name_vi: 'Hồng trà truyền thống', price: 30, is_sold_out: false },
  { item_id: '12', category: '飲料咖啡', name: '鮮奶茶', name_en: 'Fresh Milk Tea', name_vi: 'Trà sữa tươi', price: 50, is_sold_out: false },
  { item_id: '13', category: '飲料咖啡', name: '研磨美式咖啡', name_en: 'Fresh Brewed Americano', name_vi: 'Cà phê Mỹ nguyên chất', price: 45, is_sold_out: false },
];

const categoriesList = ['超值套餐', '漢堡吐司', '蛋餅點心', '麵食炸物', '飲料咖啡'];

function buildLargeMenuDB(totalCount) {
  const list = [...baseMenuDB];
  for (let i = list.length + 1; i <= totalCount; i++) {
    const cat = categoriesList[(i - 1) % categoriesList.length];
    const catVi = formatCategoryName(cat, 'vi');
    const catEn = getCategoryLabel(cat, 'en');
    const price = cat === '超值套餐' ? 95 + (i % 5) * 10 : 35 + (i % 8) * 10;
    list.push({
      item_id: String(i),
      category: cat,
      name: cat + ' 精選 #' + i,
      name_en: catEn + ' Special #' + i,
      name_vi: catVi + ' Đặc biệt #' + i,
      price: price,
      is_sold_out: false,
    });
  }
  return list;
}

const menuDB = buildLargeMenuDB(150);
const ITEMS_PER_PAGE = 8;

const cartDB = new Map();
const pendingDepositDB = new Map();
const ordersDB = [];
const pickupCodesDB = new Map();
let linePickupSeq = 0;
function normalizeCode(rawCode) {
  return String(rawCode || '').trim().toUpperCase();
}

function registerPickupCode(code, source, orderId) {
  const cleanCode = normalizeCode(code);
  if (!cleanCode) return null;
  if (!pickupCodesDB.has(cleanCode)) {
    pickupCodesDB.set(cleanCode, {
      code: cleanCode,
      source: source || 'line_pickup',
      orderId: orderId || cleanCode,
      verified: false,
      verifiedAt: null,
      verifyCount: 0,
    });
  }
  return pickupCodesDB.get(cleanCode);
}

function verifyPickupCode(rawCode, sourceHint) {
  const cleanCode = normalizeCode(rawCode);
  if (!cleanCode) {
    return { ok: false, duplicate: false, beep: true, message: '請提供有效的取餐號碼' };
  }
  let record = pickupCodesDB.get(cleanCode);
  if (!record) {
    record = {
      code: cleanCode,
      source: sourceHint || 'delivery',
      orderId: cleanCode,
      verified: true,
      verifiedAt: new Date().toISOString(),
      verifyCount: 1,
    };
    pickupCodesDB.set(cleanCode, record);
    return {
      ok: true,
      duplicate: false,
      beep: false,
      message: '核銷成功（取餐碼 ' + cleanCode + '）',
      record: record,
    };
  }
  if (record.verified) {
    record.verifyCount += 1;
    const warnMsg =
      '重複取餐／重複掃碼！號碼 ' +
      cleanCode +
      '（來源：' +
      record.source +
      '）已核銷過，累計第 ' +
      record.verifyCount +
      ' 次掃描';
    printerPrintQueue.push({
      id: Date.now(),
      title: '⚠️ 重複取餐警告 - 嗶嗶提醒',
      orderId: cleanCode,
      reason: warnMsg,
      time: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
      beep: true,
    });
    return {
      ok: false,
      duplicate: true,
      beep: true,
      message: warnMsg,
      record: record,
    };
  }
  record.verified = true;
  record.verifiedAt = new Date().toISOString();
  record.verifyCount += 1;
  return {
    ok: true,
    duplicate: false,
    beep: false,
    message: '核銷成功（取餐碼 ' + cleanCode + '）',
    record: record,
  };
}

async function sendBossWarning(orderId, reasonText) {
  const state = getPushState();
  if (state.count < MAX_LINE_PUSH) {
    if (typeof OWNER_USER_ID !== 'undefined' && OWNER_USER_ID) {
      await channels.default.client.pushMessage(OWNER_USER_ID, {
        type: 'text',
        text:
          '⚠️ 異常取餐警告\n單號：' +
          orderId +
          '\n原因：' +
          reasonText +
          '\n(本月額度：' +
          (state.count + 1) +
          '/190)',
      });
    }
    state.count += 1;
    savePushState(state);
    console.log('[LINE推播成功] 本月累計：' + state.count + '/190');
  } else {
    printerPrintQueue.push({
      id: Date.now(),
      title: '⚠️ 異常取餐警告 - LINE 額度已滿轉出單',
      orderId: orderId,
      reason: reasonText,
      time: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
      beep: true,
    });
    console.log('[LINE已鎖定] 滿 190 則，已轉出單機列印警告：單號 ' + orderId);
  }
}

const app = express();
app.use('/api', express.json());

app.get('/api/printer-warnings', (req, res) => {
  const jobs = [...printerPrintQueue];
  printerPrintQueue = [];
  res.json({ warnings: jobs });
});

app.post('/api/verify-pickup', (req, res) => {
  const code = req.body && req.body.code;
  const source = req.body && req.body.source;
  const result = verifyPickupCode(code, source);
  res.status(result.ok ? 200 : 409).json(result);
});
function addToCart(userId, item, options) {
  const opt = options || '';
  const cart = cartDB.get(userId) || [];
  const existing = cart.find(function (c) {
    return c.item_id === item.item_id && c.options === opt;
  });
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      item_id: item.item_id,
      name: item.name,
      name_en: item.name_en || item.name,
      name_vi: item.name_vi || item.name,
      price: item.price,
      qty: 1,
      options: opt,
    });
  }
  cartDB.set(userId, cart);
}

function getCartSummary(userId) {
  const lang = getUserLang(userId);
  const list = cartDB.get(userId) || [];
  let totalAmount = 0;
  const lines = list.map(function (item) {
    const subtotal = item.price * item.qty;
    totalAmount += subtotal;
    const optText = item.options ? '(' + item.options + ')' : '';
    const displayName = formatItemName(item, lang);
    return '[' + item.item_id + '] ' + displayName + optText + ' x' + item.qty + ' - $' + subtotal;
  });
  return {
    list: list,
    totalAmount: totalAmount,
    summaryText: lines.length ? lines.join('\n') : t(userId, 'cartEmpty'),
  };
}

function sendLanguagePickerFlex(replyToken, activeClient) {
  const heroUrl =
    process.env.MENU_HERO_IMAGE_URL ||
    'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1200&q=80';

  return activeClient.replyMessage(replyToken, {
    type: 'flex',
    altText: '選擇語言 / Select language / Chọn ngôn ngữ',
    contents: {
      type: 'bubble',
      hero: {
        type: 'image',
        url: heroUrl,
        size: 'full',
        aspectRatio: '20:13',
        aspectMode: 'cover',
      },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: 'MWD BREAKFAST',
            weight: 'bold',
            size: 'xs',
            color: '#1DB446',
          },
          {
            type: 'text',
            text: '請選擇點餐語言',
            weight: 'bold',
            size: 'lg',
            color: '#1E293B',
            margin: 'xs',
          },
          {
            type: 'text',
            text: 'Please select your language · Chọn ngôn ngữ đặt món',
            size: 'xs',
            color: '#64748B',
            margin: 'xs',
            wrap: true,
          },
          { type: 'separator', margin: 'md' },
          {
            type: 'button',
            style: 'primary',
            color: '#1DB446',
            margin: 'md',
            height: 'sm',
            action: {
              type: 'postback',
              label: '🇹🇼 繁體中文',
              data: 'action=set_lang&lang=zh',
            },
          },
          {
            type: 'button',
            style: 'primary',
            color: '#2B6CB0',
            margin: 'sm',
            height: 'sm',
            action: {
              type: 'postback',
              label: '🇺🇸 English',
              data: 'action=set_lang&lang=en',
            },
          },
          {
            type: 'button',
            style: 'primary',
            color: '#E63946',
            margin: 'sm',
            height: 'sm',
            action: {
              type: 'postback',
              label: '🇻🇳 Tiếng Việt',
              data: 'action=set_lang&lang=vi',
            },
          },
        ],
      },
    },
  });
}

function getMenuHeroUrl() {
  return (
    process.env.MENU_HERO_IMAGE_URL ||
    'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1200&q=80'
  );
}

function sendCategoryPickerFlex(replyToken, userId, activeClient) {
  const lang = getUserLang(userId);
  const heroUrl = getMenuHeroUrl();
  const catButtons = ['全部餐點'].concat(categoriesList).map(function (cat) {
    return {
      type: 'button',
      style: cat === '超值套餐' ? 'primary' : 'secondary',
      color: cat === '超值套餐' ? '#E63946' : undefined,
      margin: 'sm',
      height: 'sm',
      action: {
        type: 'postback',
        label: formatCategoryName(cat, lang),
        data: 'action=menu_page&cat=' + encodeURIComponent(cat) + '&page=1',
      },
    };
  });

  return activeClient.replyMessage(replyToken, {
    type: 'flex',
    altText: t(userId, 'menuTitle', { count: menuDB.length }),
    contents: {
      type: 'bubble',
      hero: {
        type: 'image',
        url: heroUrl,
        size: 'full',
        aspectRatio: '20:13',
        aspectMode: 'cover',
      },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: 'MWD BREAKFAST',
            weight: 'bold',
            size: 'xs',
            color: '#1DB446',
          },
          {
            type: 'text',
            text: t(userId, 'menuTitle', { count: menuDB.length }),
            weight: 'bold',
            size: 'md',
            color: '#1E293B',
            margin: 'xs',
            wrap: true,
          },
          {
            type: 'text',
            text: t(userId, 'menuHint'),
            size: 'xs',
            color: '#64748B',
            margin: 'xs',
            wrap: true,
          },
          { type: 'separator', margin: 'md' },
        ].concat(catButtons),
      },
    },
  });
}

function sendMenuPageFlex(replyToken, userId, category, page, activeClient) {
  const lang = getUserLang(userId);
  const heroUrl = getMenuHeroUrl();
  const cat = category || '全部餐點';
  const filtered =
    cat === '全部餐點'
      ? menuDB
      : menuDB.filter(function (m) {
          return m.category === cat;
        });
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const pageItems = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const itemBoxes = pageItems.map(function (m) {
    const itemLabel = formatItemName(m, lang);
    const catLabel = formatCategoryName(m.category, lang);
   const btnLabel = m.is_sold_out ? t(userId, 'soldOutBtn') : (lang === 'vi' ? '+' : t(userId, 'addBtn'));
    const btnFlex = btnLabel === '+' ? 0 : 1;

    return {
      type: 'box',
      layout: 'horizontal',
      alignItems: 'center',
      spacing: 'sm',
      margin: 'md',
      contents: [
        {
          type: 'box',
          layout: 'vertical',
          flex: 3,
          contents: [
            {
              type: 'text',
              text: '#' + m.item_id + ' ' + itemLabel,
              weight: 'bold',
              size: 'xs',
              color: '#1E293B',
              wrap: true,
            },
            {
              type: 'text',
              text: m.is_sold_out ? t(userId, 'soldOutText') : '$' + m.price + ' · ' + catLabel,
              size: 'xs',
              color: m.is_sold_out ? '#E63946' : '#64748B',
              margin: 'xs',
              wrap: true,
            },
          ],
        },
        {
          type: 'button',
          style: m.is_sold_out ? 'secondary' : 'primary',
          color: m.is_sold_out ? '#CBD5E1' : '#1DB446',
          height: 'sm',
          flex: btnFlex,
          action: {
            type: 'postback',
            label: btnLabel,
            data:
              'action=add_item&item_id=' +
              encodeURIComponent(m.item_id) +
              '&cat=' +
              encodeURIComponent(cat) +
              '&page=' +
              safePage,
          },
        },
      ],
    };
  });

  const navButtons = [];
  if (safePage > 1) {
    navButtons.push({
      type: 'button',
      style: 'secondary',
      height: 'sm',
      flex: 1,
      action: {
        type: 'postback',
        label: t(userId, 'prevPage'),
        data: 'action=menu_page&cat=' + encodeURIComponent(cat) + '&page=' + (safePage - 1),
      },
    });
  }
  if (safePage < totalPages) {
    navButtons.push({
      type: 'button',
      style: 'secondary',
      height: 'sm',
      flex: 1,
      action: {
        type: 'postback',
        label: t(userId, 'nextPage'),
        data: 'action=menu_page&cat=' + encodeURIComponent(cat) + '&page=' + (safePage + 1),
      },
    });
  }

  const footerContents = [];
  if (navButtons.length > 0) {
    footerContents.push({
      type: 'box',
      layout: 'horizontal',
      spacing: 'sm',
      margin: 'md',
      contents: navButtons,
    });
  }
  footerContents.push({
    type: 'button',
    style: 'secondary',
    margin: 'sm',
    height: 'sm',
    action: { type: 'postback', label: t(userId, 'switchCat'), data: 'action=open_menu' },
  });
  footerContents.push({
    type: 'button',
    style: 'primary',
    color: '#1DB446',
    margin: 'sm',
    height: 'sm',
    action: { type: 'postback', label: t(userId, 'goCheckout'), data: 'action=checkout_time' },
  });

  return activeClient.replyMessage(replyToken, {
    type: 'flex',
    altText: formatCategoryName(cat, lang) + ' (' + safePage + '/' + totalPages + ')',
    contents: {
      type: 'bubble',
      hero: {
        type: 'image',
        url: heroUrl,
        size: 'full',
        aspectRatio: '20:13',
        aspectMode: 'cover',
      },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: 'MWD BREAKFAST',
            weight: 'bold',
            size: 'xs',
            color: '#1DB446',
          },
          {
            type: 'text',
            text: formatCategoryName(cat, lang) + ' (' + safePage + '/' + totalPages + ')',
            weight: 'bold',
            size: 'md',
            color: '#1E293B',
            margin: 'xs',
            wrap: true,
          },
          { type: 'separator', margin: 'md' },
        ]
          .concat(itemBoxes)
          .concat(footerContents),
      },
    },
  });
}
function sendMenuPageFlex(replyToken, userId, category, page, activeClient) {
  const lang = getUserLang(userId);
  const cat = category || '全部餐點';
  const filtered = cat === '全部餐點'
    ? menuDB
    : menuDB.filter(function (m) {
        return m.category === cat;
      });
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const pageItems = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const itemBoxes = pageItems.map(function (m) {
    const itemLabel = formatItemName(m, lang);
    const catLabel = formatCategoryName(m.category, lang);
    return {
      type: 'box',
      layout: 'horizontal',
      margin: 'md',
      contents: [
        {
          type: 'box',
          layout: 'vertical',
          flex: 3,
          contents: [
            { type: 'text', text: '#' + m.item_id + ' ' + itemLabel, weight: 'bold', size: 'xs', wrap: true },
            {
              type: 'text',
              text: m.is_sold_out ? t(userId, 'soldOutText') : '$' + m.price + ' · ' + catLabel,
              size: 'xs',
              color: m.is_sold_out ? '#E63946' : '#666666',
              margin: 'xs',
            },
          ],
        },
        {
          type: 'button',
          style: m.is_sold_out ? 'secondary' : 'primary',
          color: m.is_sold_out ? '#CCCCCC' : '#1DB446',
          height: 'sm',
          flex: 1,
          action: {
            type: 'postback',
          label: m.is_sold_out ? t(userId, 'soldOutBtn') : (lang === 'vi' ? '+' : t(userId, 'addBtn')),
            data:
              'action=add_item&item_id=' +
              encodeURIComponent(m.item_id) +
              '&cat=' +
              encodeURIComponent(cat) +
              '&page=' +
              safePage,
          },
        },
      ],
    };
  });

  const navButtons = [];
  if (safePage > 1) {
    navButtons.push({
      type: 'button',
      style: 'secondary',
      height: 'sm',
      flex: 1,
      action: { type: 'postback', label: t(userId, 'prevPage'), data: 'action=menu_page&cat=' + encodeURIComponent(cat) + '&page=' + (safePage - 1) },
    });
  }
  if (safePage < totalPages) {
    navButtons.push({
      type: 'button',
      style: 'secondary',
      height: 'sm',
      flex: 1,
      action: { type: 'postback', label: t(userId, 'nextPage'), data: 'action=menu_page&cat=' + encodeURIComponent(cat) + '&page=' + (safePage + 1) },
    });
  }

  const footerContents = [];
  if (navButtons.length > 0) {
    footerContents.push({ type: 'box', layout: 'horizontal', spacing: 'sm', margin: 'md', contents: navButtons });
  }
  footerContents.push({
    type: 'button',
    style: 'secondary',
    margin: 'sm',
    height: 'sm',
    action: { type: 'postback', label: t(userId, 'switchCat'), data: 'action=open_menu' },
  });
  footerContents.push({
    type: 'button',
    style: 'primary',
    color: '#2A9D8F',
    margin: 'sm',
    height: 'sm',
    action: { type: 'postback', label: t(userId, 'goCheckout'), data: 'action=checkout_time' },
  });

  return activeClient.replyMessage(replyToken, {
    type: 'flex',
    altText: formatCategoryName(cat, lang) + ' (' + safePage + '/' + totalPages + ')',
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          { type: 'text', text: formatCategoryName(cat, lang) + ' (' + safePage + '/' + totalPages + ')', weight: 'bold', size: 'md', color: '#1DB446' },
          { type: 'separator', margin: 'md' },
        ]
          .concat(itemBoxes)
          .concat(footerContents),
      },
    },
  });
}

function sendSearchResultsFlex(replyToken, userId, keyword, activeClient) {
  const lang = getUserLang(userId);
  const kw = String(keyword || '').trim().toLowerCase();
  if (!kw) {
    return activeClient.replyMessage(replyToken, { type: 'text', text: t(userId, 'searchHint') });
  }
  const matched = menuDB
    .filter(function (m) {
      const zhName = String(m.name || '').toLowerCase();
      const enName = String(m.name_en || '').toLowerCase();
      const viName = String(m.name_vi || '').toLowerCase();
      const catName = String(m.category || '').toLowerCase();
      const catVi = String(formatCategoryName(m.category, 'vi') || '').toLowerCase();
      return (
        zhName.indexOf(kw) !== -1 ||
        enName.indexOf(kw) !== -1 ||
        viName.indexOf(kw) !== -1 ||
        catName.indexOf(kw) !== -1 ||
        catVi.indexOf(kw) !== -1 ||
        String(m.item_id) === kw
      );
    })
    .slice(0, 10);

  if (matched.length === 0) {
    return activeClient.replyMessage(replyToken, { type: 'text', text: t(userId, 'searchNoResult', { keyword: keyword }) });
  }

  const resultBoxes = matched.map(function (m) {
    const itemLabel = formatItemName(m, lang);
    return {
      type: 'box',
      layout: 'horizontal',
      margin: 'md',
      contents: [
        {
          type: 'box',
          layout: 'vertical',
          flex: 3,
          contents: [
            { type: 'text', text: '#' + m.item_id + ' ' + itemLabel, weight: 'bold', size: 'xs', wrap: true },
            {
              type: 'text',
              text: m.is_sold_out ? t(userId, 'soldOutText') : '$' + m.price,
              size: 'xs',
              color: m.is_sold_out ? '#E63946' : '#666666',
              margin: 'xs',
            },
          ],
        },
        {
          type: 'button',
          style: m.is_sold_out ? 'secondary' : 'primary',
          color: m.is_sold_out ? '#CCCCCC' : '#1DB446',
          height: 'sm',
          flex: 1,
          action: {
            type: 'postback',
           label: m.is_sold_out ? t(userId, 'soldOutBtn') : (lang === 'vi' ? '+' : t(userId, 'addBtn')),
            data: 'action=add_item&item_id=' + encodeURIComponent(m.item_id) + '&cat=' + encodeURIComponent(m.category) + '&page=1',
          },
        },
      ],
    };
  });

  return activeClient.replyMessage(replyToken, {
    type: 'flex',
    altText: t(userId, 'searchResultTitle', { keyword: keyword, count: matched.length }),
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          { type: 'text', text: t(userId, 'searchResultTitle', { keyword: keyword, count: matched.length }), weight: 'bold', size: 'md', color: '#1DB446', wrap: true },
          { type: 'separator', margin: 'md' },
        ].concat(resultBoxes),
      },
    },
  });
}
function sendCartFlex(replyToken, userId, headerTitle, activeClient) {
  const title = headerTitle || t(userId, 'cartTitle');
  const summary = getCartSummary(userId);
  return activeClient.replyMessage(replyToken, {
    type: 'flex',
    altText: title,
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          { type: 'text', text: title, weight: 'bold', size: 'lg', color: '#2A9D8F' },
          { type: 'separator', margin: 'md' },
          { type: 'text', text: summary.summaryText, size: 'sm', margin: 'md', wrap: true },
          { type: 'text', text: t(userId, 'totalLabel', { total: summary.totalAmount }), weight: 'bold', size: 'md', margin: 'md' },
          {
            type: 'button',
            style: 'primary',
            color: '#1DB446',
            margin: 'lg',
            height: 'sm',
            action: { type: 'postback', label: t(userId, 'goCheckout'), data: 'action=checkout_time' },
          },
          {
            type: 'button',
            style: 'secondary',
            margin: 'sm',
            height: 'sm',
            action: { type: 'postback', label: t(userId, 'clearCartBtn'), data: 'action=clear_cart' },
          },
        ],
      },
    },
  });
}

function sendPickupTimeFlex(replyToken, userId, activeClient) {
  const lang = getUserLang(userId);
  const summary = getCartSummary(userId);
  if (!summary.list.length || summary.totalAmount <= 0) {
    return activeClient.replyMessage(replyToken, { type: 'text', text: t(userId, 'cartEmpty') });
  }
  const times = ['15分鐘後', '30分鐘後', '45分鐘後', '1小時後'];
  const buttons = times.map(function (timeZh) {
    return {
      type: 'button',
      style: 'primary',
      color: '#2A9D8F',
      margin: 'sm',
      height: 'sm',
      action: {
        type: 'postback',
        label: formatPickupTime(timeZh, lang),
        data: 'action=select_pickup&time=' + encodeURIComponent(timeZh),
      },
    };
  });

  return activeClient.replyMessage(replyToken, {
    type: 'flex',
    altText: t(userId, 'pickupTitle'),
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          { type: 'text', text: t(userId, 'pickupTitle'), weight: 'bold', size: 'lg', color: '#2A9D8F', wrap: true },
          { type: 'text', text: t(userId, 'orderAmount', { total: summary.totalAmount }), size: 'sm', margin: 'sm' },
        ].concat(buttons),
      },
    },
  });
}

function sendPaymentMethodFlex(replyToken, userId, pickupTime, totalAmount, isOver500, activeClient) {
  const lang = getUserLang(userId);
  const overFlag = isOver500 ? '1' : '0';
  const noteText = isOver500 ? t(userId, 'over500Note') : t(userId, 'normalPayNote');
  return activeClient.replyMessage(replyToken, {
    type: 'flex',
    altText: t(userId, 'payMethodTitle'),
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          { type: 'text', text: t(userId, 'payMethodTitle'), weight: 'bold', size: 'lg', color: '#E63946' },
          {
            type: 'text',
            text: t(userId, 'pickupAndTotal', {
              time: formatPickupTime(pickupTime, lang),
              total: totalAmount,
            }),
            size: 'sm',
            margin: 'sm',
            wrap: true,
          },
          { type: 'text', text: noteText, size: 'xs', color: '#666666', margin: 'xs', wrap: true },
          {
            type: 'button',
            style: 'primary',
            color: '#2A9D8F',
            margin: 'md',
            height: 'sm',
            action: {
              type: 'postback',
              label: t(userId, 'payBank'),
              data: 'action=pay_method&time=' + encodeURIComponent(pickupTime) + '&method=bank&over500=' + overFlag,
            },
          },
          {
            type: 'button',
            style: 'primary',
            color: '#06C755',
            margin: 'sm',
            height: 'sm',
            action: {
              type: 'postback',
              label: t(userId, 'payLinePay'),
              data: 'action=pay_method&time=' + encodeURIComponent(pickupTime) + '&method=linepay&over500=' + overFlag,
            },
          },
          {
            type: 'button',
            style: 'secondary',
            margin: 'sm',
            height: 'sm',
            action: {
              type: 'postback',
              label: t(userId, 'payCash'),
              data: 'action=pay_cash&time=' + encodeURIComponent(pickupTime),
            },
          },
        ],
      },
    },
  });
}
function sendTransferOptionsFlex(replyToken, userId, pickupTime, totalAmount, method, isOver500, activeClient) {
  const deposit = Math.ceil(totalAmount * 0.5);
  const bankInfo = BANK_INFO || '';
  const twqrInfo = TWQR_INFO || '';
  const payInfo = LINEPAY_PERSONAL_INFO || '';
  const methodLabel = method === 'linepay' ? t(userId, 'payLinePay') : t(userId, 'payBank');
  const infoText = method === 'linepay' ? payInfo : [bankInfo, twqrInfo].filter(Boolean).join('\n');
  const amountText = isOver500
    ? t(userId, 'transferHalfLabel') + ' $' + deposit + '\n' + t(userId, 'transferFullLabel') + ' $' + totalAmount
    : t(userId, 'transferFullLabel') + ' $' + totalAmount;

  const buttons = isOver500
    ? [
        {
          type: 'button',
          style: 'primary',
          color: '#FF6B6B',
          margin: 'md',
          height: 'sm',
          action: {
            type: 'postback',
            label: t(userId, 'transferHalfLabel') + ' $' + deposit,
            data:
              'action=ask_last5&time=' +
              encodeURIComponent(pickupTime) +
              '&label=' +
              encodeURIComponent(methodLabel + ' - ' + t(userId, 'transferHalfLabel') + ' $' + deposit),
          },
        },
        {
          type: 'button',
          style: 'primary',
          color: '#2A9D8F',
          margin: 'sm',
          height: 'sm',
          action: {
            type: 'postback',
            label: t(userId, 'transferFullLabel') + ' $' + totalAmount,
            data:
              'action=ask_last5&time=' +
              encodeURIComponent(pickupTime) +
              '&label=' +
              encodeURIComponent(methodLabel + ' - ' + t(userId, 'transferFullLabel') + ' $' + totalAmount),
          },
        },
      ]
    : [
        {
          type: 'button',
          style: 'primary',
          color: '#2A9D8F',
          margin: 'md',
          height: 'sm',
          action: {
            type: 'postback',
            label: t(userId, 'transferFullLabel') + ' $' + totalAmount,
            data:
              'action=ask_last5&time=' +
              encodeURIComponent(pickupTime) +
              '&label=' +
              encodeURIComponent(methodLabel + ' - ' + t(userId, 'transferPaidLabel') + ' $' + totalAmount),
          },
        },
      ];

  const contents = [
    { type: 'text', text: methodLabel, weight: 'bold', size: 'lg', color: '#E63946', wrap: true },
    { type: 'text', text: '$' + totalAmount + '\n' + amountText, size: 'sm', margin: 'md', wrap: true },
  ];
  if (infoText) {
    contents.push({ type: 'text', text: infoText, size: 'xs', color: '#666666', margin: 'md', wrap: true });
  }

  return activeClient.replyMessage(replyToken, {
    type: 'flex',
    altText: methodLabel,
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: contents.concat(buttons),
      },
    },
  });
}

function handleDepositCheck(event, userId, pickupTime, activeClient) {
  const summary = getCartSummary(userId);
  if (!summary.list.length || summary.totalAmount <= 0) {
    return activeClient.replyMessage(event.replyToken, { type: 'text', text: t(userId, 'cartEmpty') });
  }
  return sendPaymentMethodFlex(
    event.replyToken,
    userId,
    pickupTime,
    summary.totalAmount,
    summary.totalAmount >= 500,
    activeClient
  );
}

async function finalizeOrder(event, userId, pickupTime, paymentStatus, activeClient) {
  const lang = getUserLang(userId);
  const summary = getCartSummary(userId);
  if (!summary.list.length || summary.totalAmount <= 0) {
    return activeClient.replyMessage(event.replyToken, { type: 'text', text: t(userId, 'cartEmpty') });
  }

  let userName = 'LINE 顧客';
  try {
    const profile = await activeClient.getProfile(userId);
    if (profile && profile.displayName) {
      userName = profile.displayName;
    }
  } catch (e) {}

  const now = new Date();
  const orderId =
    'MWD' +
    now.getFullYear() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') +
    '-' +
    String(ordersDB.length + 1).padStart(3, '0');

  linePickupSeq += 1;
  const pickupCode = 'L' + String(linePickupSeq).padStart(3, '0');
  registerPickupCode(pickupCode, 'line_pickup', orderId);

  const summaryLines = summary.list.map(function (item) {
    const subtotal = item.price * item.qty;
    const optText = item.options ? '(' + item.options + ')' : '';
    return '· [' + item.item_id + '] ' + formatItemName(item, lang) + optText + ' x' + item.qty + ' - $' + subtotal;
  });

  ordersDB.push({
    order_id: orderId,
    pickup_code: pickupCode,
    created_at: now.toISOString(),
    pickup_time: pickupTime,
    user_id: userId,
    user_name: userName,
    items_detail: summary.list,
    total_amount: summary.totalAmount,
    payment_status: paymentStatus,
  });

  cartDB.delete(userId);
  pendingDepositDB.delete(userId);

  await sendBossWarning(
    orderId,
    userName + '｜Code:' + pickupCode + '｜Time:' + pickupTime + '｜Pay:' + paymentStatus + '｜$' + summary.totalAmount
  );

  return activeClient.replyMessage(event.replyToken, {
    type: 'flex',
    altText: t(userId, 'orderCreated'),
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [
          { type: 'text', text: t(userId, 'orderCreated'), weight: 'bold', size: 'lg', color: '#1DB446' },
          { type: 'text', text: t(userId, 'pickupCodeLabel', { code: pickupCode }), size: 'md', margin: 'md', weight: 'bold', color: '#E63946' },
          { type: 'text', text: t(userId, 'orderIdLabel', { id: orderId }), size: 'xs', color: '#666666', margin: 'xs' },
          { type: 'text', text: t(userId, 'pickupTimeLabel', { time: formatPickupTime(pickupTime, lang) }), size: 'sm', margin: 'xs', wrap: true },
          { type: 'text', text: t(userId, 'payStatusLabel', { status: paymentStatus }), size: 'sm', margin: 'xs', wrap: true },
          { type: 'separator', margin: 'md' },
          { type: 'text', text: summaryLines.join('\n'), size: 'sm', margin: 'md', wrap: true },
          { type: 'text', text: t(userId, 'totalLabel', { total: summary.totalAmount }), weight: 'bold', size: 'md', margin: 'md' },
          {
            type: 'button',
            style: 'secondary',
            margin: 'lg',
            height: 'sm',
            action: { type: 'postback', label: t(userId, 'cancelOrderBtn'), data: 'action=cancel_order&orderId=' + encodeURIComponent(orderId) },
          },
        ],
      },
    },
  });
}
async function handleEvent(event, activeClient) {
  if (!event || !event.source) {
    return Promise.resolve(null);
  }
  const userId = event.source.userId;

  if (event.type === 'postback') {
    const params = new URLSearchParams(event.postback.data);
    const action = params.get('action');

    if (action === 'open_lang') {
      return sendLanguagePickerFlex(event.replyToken, activeClient);
    }
    if (action === 'set_lang') {
      const rawLang = params.get('lang');
      const nextLang = ['zh', 'en', 'vi'].includes(rawLang) ? rawLang : 'zh';
      userLangDB.set(userId, nextLang);
      return activeClient.replyMessage(event.replyToken, {
        type: 'text',
        text: t(userId, 'langSwitched'),
      });
    }
    if (action === 'open_menu') {
      return sendCategoryPickerFlex(event.replyToken, userId, activeClient);
    }
    if (action === 'menu_page') {
      const cat = params.get('cat') || '全部餐點';
      const page = Number(params.get('page')) || 1;
      return sendMenuPageFlex(event.replyToken, userId, cat, page, activeClient);
    }
    if (action === 'add_item') {
      const lang = getUserLang(userId);
      const itemId = params.get('item_id');
      const cat = params.get('cat') || '全部餐點';
      const page = Number(params.get('page')) || 1;
      const item = menuDB.find(function (m) {
        return m.item_id === itemId && !m.is_sold_out;
      });
      if (!item) {
        return activeClient.replyMessage(event.replyToken, {
          type: 'text',
          text: '#' + itemId + ' - ' + t(userId, 'soldOutText'),
        });
      }
      addToCart(userId, item, '');
      const summary = getCartSummary(userId);
      return activeClient.replyMessage(event.replyToken, {
        type: 'text',
        text:
          t(userId, 'addedTitle', { id: item.item_id, name: formatItemName(item, lang) }) +
          '\n' +
          t(userId, 'currentTotal', { total: summary.totalAmount }),
        quickReply: {
          items: [
            {
              type: 'action',
              action: {
                type: 'postback',
                label: lang === 'vi' ? 'Xem thực đơn' : lang === 'en' ? 'Menu' : '繼續看菜單',
                data: 'action=menu_page&cat=' + encodeURIComponent(cat) + '&page=' + page,
              },
            },
            {
              type: 'action',
              action: {
                type: 'postback',
                label: lang === 'vi' ? 'Thanh toán' : lang === 'en' ? 'Checkout' : '去結帳',
                data: 'action=checkout_time',
              },
            },
          ],
        },
      });
    }
    if (action === 'clear_cart') {
      cartDB.delete(userId);
      pendingDepositDB.delete(userId);
      return activeClient.replyMessage(event.replyToken, { type: 'text', text: t(userId, 'cartCleared') });
    }
    if (action === 'checkout_time') {
      return sendPickupTimeFlex(event.replyToken, userId, activeClient);
    }
    if (action === 'select_pickup') {
      const pickupTime = params.get('time') || '15分鐘後';
      return handleDepositCheck(event, userId, pickupTime, activeClient);
    }
        if (action === 'pay_cash') {
      const pickupTime = params.get('time') || '15分鐘後';
      const confirmedDeposit = params.get('cash_deposit_ok') === '1';
      const summary = getCartSummary(userId);
      if (!summary.list.length || summary.totalAmount <= 0) {
        return activeClient.replyMessage(event.replyToken, { type: 'text', text: t(userId, 'cartEmpty') });
      }
      if (summary.totalAmount >= 500 && !confirmedDeposit) {
        const halfDeposit = Math.ceil(summary.totalAmount * 0.5);
        return activeClient.replyMessage(event.replyToken, {
          type: 'flex',
          altText: t(userId, 'cashOver500Title'),
          contents: {
            type: 'bubble',
            body: {
              type: 'box',
              layout: 'vertical',
              contents: [
                { type: 'text', text: t(userId, 'cashOver500Title'), weight: 'bold', size: 'md', color: '#E63946', wrap: true },
                { type: 'text', text: t(userId, 'cashOver500Msg', { total: summary.totalAmount, deposit: halfDeposit }), size: 'sm', margin: 'md', wrap: true },
                {
                  type: 'button',
                  style: 'primary',
                  color: '#1DB446',
                  margin: 'lg',
                  height: 'sm',
                  action: {
                    type: 'postback',
                    label: t(userId, 'cashOver500Btn', { deposit: halfDeposit }),
                    data: 'action=pay_cash&time=' + encodeURIComponent(pickupTime) + '&cash_deposit_ok=1',
                  },
                },
                {
                  type: 'button',
                  style: 'secondary',
                  margin: 'sm',
                  height: 'sm',
                  action: {
                    type: 'postback',
                    label: t(userId, 'payMethodTitle'),
                    data: 'action=select_pickup&time=' + encodeURIComponent(pickupTime),
                  },
                },
              ],
            },
          },
        });
      }
      const finalPayLabel =
        summary.totalAmount >= 500
          ? t(userId, 'cashOver500Confirmed', { deposit: Math.ceil(summary.totalAmount * 0.5) })
          : t(userId, 'cashPayLabel');
      return finalizeOrder(event, userId, pickupTime, finalPayLabel, activeClient);
    }
    if (action === 'pay_method') {
      const pickupTime = params.get('time') || '15分鐘後';
      const method = params.get('method') || 'bank';
      const isOver500 = params.get('over500') === '1';
      const summary = getCartSummary(userId);
      if (!summary.list.length || summary.totalAmount <= 0) {
        return activeClient.replyMessage(event.replyToken, { type: 'text', text: t(userId, 'cartEmpty') });
      }
      return sendTransferOptionsFlex(
        event.replyToken,
        userId,
        pickupTime,
        summary.totalAmount,
        method,
        isOver500,
        activeClient
      );
    }
    if (action === 'ask_last5') {
      const pickupTime = params.get('time') || '15分鐘後';
      const payLabel = params.get('label') || t(userId, 'transferPaidLabel');
      pendingDepositDB.set(userId, { pickupTime: pickupTime, payLabel: payLabel });
      return activeClient.replyMessage(event.replyToken, {
        type: 'text',
        text: t(userId, 'askLast5', { label: payLabel }),
      });
    }
    if (action === 'cancel_order') {
      const cancelId = params.get('orderId') || '';
      const idx = ordersDB.findIndex(function (o) {
        return o.order_id === cancelId && o.user_id === userId;
      });
      if (idx !== -1) {
        ordersDB.splice(idx, 1);
      }
      return activeClient.replyMessage(event.replyToken, {
        type: 'text',
        text: t(userId, 'orderCanceled', { id: cancelId }),
      });
    }
    return Promise.resolve(null);
  }
    if (event.type === 'message' && event.message.type === 'text') {
    const userText = event.message.text.trim();
    const lowerText = userText.toLowerCase();

    if (userText === '語言' || userText === '切換語言' || lowerText === 'language' || lowerText === 'ngôn ngữ') {
      return sendLanguagePickerFlex(event.replyToken, activeClient);
    }
    if (userText === '中文' || lowerText === 'vi' || lowerText === 'tiếng việt') {
      userLangDB.set(userId, userText === '中文' ? 'zh' : 'vi');
      return activeClient.replyMessage(event.replyToken, { type: 'text', text: t(userId, 'langSwitched') });
    }
    if (pendingDepositDB.has(userId)) {
      if (!/^\d{5}$/.test(userText)) {
        return activeClient.replyMessage(event.replyToken, { type: 'text', text: t(userId, 'invalidLast5') });
      }
      const pending = pendingDepositDB.get(userId);
      pendingDepositDB.delete(userId);
      return finalizeOrder(
        event,
        userId,
        pending.pickupTime,
        pending.payLabel + ' (' + t(userId, 'transferLast5Suffix') + ': ' + userText + ')',
        activeClient
      );
    }
    if (userText === '搜尋' || userText === '找餐點' || lowerText === 'search' || lowerText === 'tìm món') {
      return activeClient.replyMessage(event.replyToken, { type: 'text', text: t(userId, 'searchHint') });
    }
    const searchMatch = userText.match(/^(?:搜尋|找|查|tìm)\s+(.+)$/i);
    if (searchMatch) {
      return sendSearchResultsFlex(event.replyToken, userId, searchMatch[1].trim(), activeClient);
    }
    const orderMatch = userText.match(/^(?:點餐|đặt món)\s*#?\s*(\d+)$/i);
    if (orderMatch) {
      const lang = getUserLang(userId);
      const codeNum = orderMatch[1];
      const item = menuDB.find(function (m) {
        return m.item_id === codeNum && !m.is_sold_out;
      });
      if (!item) {
        return activeClient.replyMessage(event.replyToken, {
          type: 'text',
          text: '#' + codeNum + ' - ' + t(userId, 'soldOutText') + ' (1-' + menuDB.length + ')',
        });
      }
      addToCart(userId, item, '');
      const summary = getCartSummary(userId);
      return activeClient.replyMessage(event.replyToken, {
        type: 'text',
        text:
          t(userId, 'addedTitle', { id: item.item_id, name: formatItemName(item, lang) }) +
          '\n' +
          t(userId, 'currentTotal', { total: summary.totalAmount }),
      });
    }
    const verifyMatch = userText.match(/^(?:核銷|掃碼|xác nhận)\s+([A-Za-z0-9-]+)$/i);
    if (verifyMatch) {
      const checkRes = verifyPickupCode(verifyMatch[1], 'manual_test');
      if (checkRes.duplicate) {
        return activeClient.replyMessage(event.replyToken, { type: 'text', text: '⚠️ 嗶嗶！重複取餐警告！\n' + checkRes.message });
      }
      return activeClient.replyMessage(event.replyToken, { type: 'text', text: '✅ ' + checkRes.message });
    }
    if (userText === '我要點餐' || userText === '菜單' || lowerText === 'menu' || lowerText === 'đặt món') {
      return sendCategoryPickerFlex(event.replyToken, userId, activeClient);
    }
    if (userText === '購物車' || lowerText === 'cart' || lowerText === 'giỏ hàng') {
      return sendCartFlex(event.replyToken, userId, t(userId, 'cartTitle'), activeClient);
    }
    if (
      userText === '去結帳' ||
      userText === '結帳' ||
      userText === '送出訂單' ||
      lowerText === 'checkout' ||
      lowerText === 'thanh toán'
    ) {
      return sendPickupTimeFlex(event.replyToken, userId, activeClient);
    }
    if (
      userText === '查詢訂單' ||
      lowerText === 'order status' ||
      lowerText === 'my order' ||
      lowerText === 'orders' ||
      lowerText === 'xem đơn'
    ) {
      const myOrders = ordersDB.filter(function (o) {
        return o.user_id === userId;
      });
      if (myOrders.length === 0) {
        return activeClient.replyMessage(event.replyToken, { type: 'text', text: t(userId, 'noOrderYet') });
      }
      const latest = myOrders[myOrders.length - 1];
      const lang = getUserLang(userId);
      const itemsList = Array.isArray(latest.items_detail) ? latest.items_detail : [];
      const itemsText = itemsList
        .map(function (item) {
          const opt = item.options ? '(' + item.options + ')' : '';
          return '· ' + formatItemName(item, lang) + opt + ' x' + item.qty + ' - $' + item.price * item.qty;
        })
        .join('\n');
      return activeClient.replyMessage(event.replyToken, {
        type: 'flex',
        altText: t(userId, 'latestOrderTitle'),
        contents: {
          type: 'bubble',
          body: {
            type: 'box',
            layout: 'vertical',
            contents: [
              { type: 'text', text: t(userId, 'latestOrderTitle'), weight: 'bold', size: 'lg', color: '#1DB446' },
              { type: 'text', text: t(userId, 'pickupCodeLabel', { code: latest.pickup_code || latest.order_id }), size: 'md', margin: 'md', weight: 'bold', color: '#E63946' },
              { type: 'text', text: t(userId, 'orderIdLabel', { id: latest.order_id }), size: 'xs', color: '#666666', margin: 'xs' },
              { type: 'text', text: t(userId, 'pickupTimeLabel', { time: formatPickupTime(latest.pickup_time, lang) }), size: 'sm', margin: 'xs', wrap: true },
              { type: 'text', text: t(userId, 'payStatusLabel', { status: latest.payment_status }), size: 'sm', margin: 'xs', wrap: true },
              { type: 'separator', margin: 'md' },
              { type: 'text', text: itemsText, size: 'sm', margin: 'md', wrap: true },
              { type: 'text', text: t(userId, 'totalLabel', { total: latest.total_amount }), weight: 'bold', size: 'md', margin: 'md' },
              {
                type: 'button',
                style: 'secondary',
                margin: 'lg',
                height: 'sm',
                action: { type: 'postback', label: t(userId, 'cancelOrderBtn'), data: 'action=cancel_order&orderId=' + encodeURIComponent(latest.order_id) },
              },
            ],
          },
        },
      });
    }
  }

  return Promise.resolve(null);
}

app.post('/callback', express.raw({ type: 'application/json' }), function (req, res) {
  const signature = req.headers['x-line-signature'];
  const rawBody = req.body;
  const channelKey = detectChannelKey(rawBody, signature);

  if (!channelKey) {
    console.error('Signature validation failed for all configured channels');
    return res.status(401).send('Signature validation failed');
  }

  let body;
  try {
    body = JSON.parse(rawBody.toString('utf8'));
  } catch (e) {
    return res.status(400).send('Invalid JSON');
  }

  const activeClient = channels[channelKey].client;
  const events = Array.isArray(body.events) ? body.events : [];

  Promise.all(events.map((ev) => handleEvent(ev, activeClient)))
    .then((result) => {
      res.json(result);
    })
    .catch((err) => {
      console.error(err);
      res.status(500).end();
    });
});

const port = process.env.PORT || 3000;
app.listen(port, function () {
  console.log('Server is running on port ' + port);
});
