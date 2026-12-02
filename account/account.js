const $ = id => document.getElementById(id);
const kinds = {
  room: ['إنشاء غرفة', 'اطلب غرفة جديدة مرتبطة بحسابك.', 'اسم الغرفة'],
  protected: ['ملف محمي', 'سجّل اسمًا محميًا للاستخدام داخل ويرو.', 'الاسم المطلوب'],
  royal: ['ملف ملكي', 'اطلب تفعيل ملف ملكي للاسم اللي تختاره.', 'الاسم المطلوب'],
  featured: ['ترقية غرفة للمميزة', 'اختَر غرفة من حسابك لطلب تمييزها.'],
  master: ['تجديد الماستر العام', 'اطلب إعادة توليد كلمة سر الماستر العام وكود غرفتك.'],
  'root-name': ['إضافة اسم روت', 'أضف اسم روت عادي لإحدى غرفك.', 'اسم الروت'],
  'root-panel': ['إضافة لوحة روت', 'اطلب لوحة روت لإدارة إحدى غرفك.', 'اسم مستخدم اللوحة'],
  gems: ['طلب جواهر', 'اشترِ حزمة جواهر من رصيد حسابك.', 'اسم ملف ويرو المستلِم'],
  bundle: ['باقات التوفير', 'اختَر باقة تجمع اشتراك الغرفة والروت والأسماء المحمية والملكية.'],
};
const needsRoom = new Set(['featured', 'master', 'root-name', 'root-panel']);
const errors = { 'not-registered': 'هالبريد مالو حساب مسجّل لدى إدارة ويرو.', 'sign-in': 'تعذّر تسجيل الدخول. جرّب مرة ثانية.',
  'account-unavailable': 'لوحة حسابي غير متاحة حاليًا. جرّب مرة ثانية.', 'sign-in-required': 'انتهت الجلسة. سجّل دخول من جديد.',
  'insufficient-credit': 'رصيدك الحالي غير كافٍ لهالطلب.', 'price-changed': 'تغيّر السعر. حدّث الصفحة وشوف السعر الجديد.',
  'room-not-owned': 'هالغرفة غير مرتبطة بحسابك.', 'already-pending': 'عندك طلب قيد التنفيذ لهالخدمة.',
  'gift-link-expired': 'تعذّر ربط الهدية. ارجع للتطبيق وافتح رابط جديد من الهدية.',
  'below-withdrawal-minimum': 'عذرًا، العملية لم تنجح. رصيدك أقل من الحد الأدنى المسموح به للسحب.',
  'invalid-withdrawal': 'تأكد من الاسم الكامل والدولة ورقم الهاتف مع مفتاح الدولة، مثل ‎+905001234567.',
  'withdrawal-unavailable': 'تقديم طلبات السحب غير متاح حاليًا. جرّب مرة ثانية.',
  'no-gift-balance': 'ما في رصيد هدايا متاح للتحويل.',
  'no-gems': 'ما في جواهر متاحة للتحويل.',
  'profile-not-owned': 'هالملف ما عاد مرتبط بحسابك.',
  'wallet-balance-changed': 'تغيّر الرصيد. حدّث الصفحة وشوف المبلغ الجديد قبل ما تعيد التحويل.' };
const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const date = value => new Intl.DateTimeFormat('ar', { dateStyle: 'medium' }).format(new Date(value));
let account, selection, operationId, offers;
let withdrawalOperation, portal;
let walletActionBusy = false, conversionOperation, depositOperation;
const quantity = value => new Intl.NumberFormat('en-US').format(value);
const page = new URLSearchParams(location.search);
const giftTicket = new URLSearchParams(location.hash.slice(1)).get('gift');
if (location.hash && giftTicket !== null) history.replaceState(null, '', location.pathname + location.search);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function message(node, text) { node.textContent = text ?? ''; node.hidden = !text; }

async function api(endpoint, body) {
  const response = await fetch('/account-api/' + endpoint, body === undefined ? {} : { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Wero-CSRF': account.csrf }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok || !result.ok) throw Error(result.error ?? 'account-unavailable');
  return result;
}

function show(view) {
  for (const id of ['services', 'rooms', 'activity']) $(id).hidden = id !== view;
  for (const tab of document.querySelectorAll('.tabs [data-view]')) {
    if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function drawList(id, items, describe, empty) {
  $(id).replaceChildren(...(items.length ? items.map(item => {
    const [title, chip, detail] = describe(item);
    const row = element('div', undefined, 'record');
    row.append(element('strong', title), element('span', chip, 'status'), element('small', detail));
    return row;
  }) : [element('p', empty, 'empty')]));
}

const term = months => ({ 3: '3 أشهر', 6: '6 أشهر', 12: 'سنة' })[months] ?? '';
const productNeedsRoom = product => product.needsRoom ?? needsRoom.has(product.service);
function selectOffer(product) {
  selection = product;
  operationId = crypto.randomUUID();
  const [title, description, label] = kinds[product.service];
  $('service-title').textContent = title;
  $('service-desc').textContent = description + (product.service === 'gems' ? ` الحزمة فيها ${product.units} جوهرة.` : '');
  $('room-field').hidden = !productNeedsRoom(product);
  $('room-select').required = !$('room-field').hidden;
  $('room-select').replaceChildren(...account.rooms.map(room => new Option(room.name, room.key)));
  $('name-field').hidden = !!product.plan || !label;
  $('name-label').textContent = label ?? '';
  $('order-name').required = !$('name-field').hidden;
  const fields = (product.fields ?? []).map(title => {
    const label = element('label', title);
    const input = element('input');
    input.required = true;
    input.maxLength = 80;
    input.autocomplete = 'off';
    label.append(input);
    return label;
  });
  $('plan-inputs').replaceChildren(...fields);
  const details = [term(product.months), ...(product.details ?? [])].filter(Boolean);
  $('plan-details').replaceChildren(...details.map(text => element('li', text)));
  $('plan-details').hidden = !details.length;
  $('total').textContent = money(product.cents);
  $('submit-order').disabled = product.cents > account.balance || (productNeedsRoom(product) && !account.rooms.length);
  message($('order-error'), product.cents > account.balance ? errors['insufficient-credit'] :
    productNeedsRoom(product) && !account.rooms.length ? 'بتحتاج غرفة مرتبطة بحسابك أول.' : '');
}

function openOrder(products) {
  offers = products;
  $('order-form').reset();
  $('plan-field').hidden = products.length < 2;
  $('plan-select').replaceChildren(...products.map((product, index) => new Option(
    [product.label, term(product.months), money(product.cents)].filter(Boolean).join(' · '), String(index))));
  selectOffer(products[0]);
  $('order-dialog').showModal();
}

function render() {
  $('signin').hidden = true;
  $('dashboard').hidden = false;
  $('exit').textContent = 'تسجيل الخروج';
  $('portal-account').disabled = !account.services;
  $('portal-account').title = account.services ? '' : 'لوحة حسابي متاحة لمن لديه حساب خدمات لدى إدارة ويرو';
  $('gift-email').textContent = account.email;
  const gifts = account.gifts;
  $('gift-balance').textContent = Number.isSafeInteger(gifts?.balance) ? money(gifts.balance) : 'غير متاح';
  $('withdrawal-minimum').textContent = money(gifts?.minimum ?? 10000);
  $('start-withdrawal').disabled = !Number.isSafeInteger(gifts?.balance);
  const canConvert = Boolean(account.services && gifts?.balance > 0 && !walletActionBusy);
  $('convert-gems').disabled = !canConvert;
  $('convert-points').disabled = !canConvert;
  $('gift-account-balances').hidden = !account.services;
  $('gift-gems').textContent = 'جواهر · ' + quantity(gifts?.gems ?? 0);
  $('gift-points').textContent = 'نقاط الشراء · ' + quantity(account.balance ?? 0);
  $('gift-gems').disabled = !(gifts?.gems > 0);
  $('gem-deposit-history').hidden = !gifts?.gemDeposits?.length;
  const deposits = { pending: 'قيد التحويل', sent: 'تم التحويل', rejected: 'تم ردّ الجواهر للمحفظة' };
  drawList('gem-deposit-list', gifts?.gemDeposits ?? [], item => [item.username + ' · ' + quantity(item.gems), deposits[item.status], date(item.created)], '');
  const withdrawalStates = { pending: 'قيد المتابعة', paid: 'تم التحويل', rejected: 'مرفوض / تم ردّ الرصيد' };
  drawList('withdrawal-list', gifts?.withdrawals ?? [], item => [money(item.cents), withdrawalStates[item.status], date(item.created)], 'ما في طلبات سحب بعد.');
  showPortal(portal ?? (page.get('view') === 'gifts' || !account.services ? 'gifts' : 'account'));
  if (!account.services) return;
  $('greeting').textContent = account.name ? `أهلًا، ${account.name}` : 'إدارة خدمات ويرو واشتراكاتك';
  $('email').textContent = account.email;
  $('balance').textContent = money(account.balance);
  $('service-grid').replaceChildren(...Object.entries(kinds).map(([service, [title, description]]) => {
    const products = account.catalog.filter(item => item.service === service);
    const product = products[0];
    const tile = element('article', undefined, 'tile');
    const button = element('button', product ? 'التفاصيل والطلب' : 'غير متاحة');
    button.disabled = !product;
    if (product) button.addEventListener('click', () => openOrder(products));
    tile.append(element('h3', title), element('p', description));
    if (product) tile.append(element('strong', (products.length > 1 ? 'من ' : '') + money(Math.min(...products.map(item => item.cents)))));
    tile.append(button);
    return tile;
  }));
  drawList('room-list', account.rooms, room => [room.name, room.featured ? 'مميزة' : 'غرفة', room.expiresAt ? `الانتهاء ${date(room.expiresAt)}` : 'مرتبطة بحسابك'], 'ما عندك غرف مرتبطة بالحساب بعد.');
  const statuses = { pending: 'قيد التنفيذ', completed: 'مكتمل', refunded: 'تم ردّ الرصيد' };
  drawList('order-list', account.orders, order => [[order.planLabel ?? kinds[order.service][0], term(order.months), order.name].filter(Boolean).join(' · '), statuses[order.status], `${date(order.created)} · ${money(order.cents)}${order.reference ? ` · ${order.reference}` : ''}`], 'ما عندك طلبات بعد.');
  const entries = { credit: 'إضافة رصيد', purchase: 'طلب خدمة', refund: 'استرجاع رصيد', 'gift-points': 'تحويل من محفظة الهدايا' };
  drawList('ledger-list', account.ledger, item => [entries[item.action], money(item.cents), date(item.created)], 'ما في حركات رصيد بعد.');
}

function showPortal(which) {
  portal = which === 'account' && account?.services ? 'account' : 'gifts';
  $('account-services').hidden = portal !== 'account';
  $('gift-wallet').hidden = portal !== 'gifts';
  for (const id of ['account', 'gifts']) {
    const tab = $('portal-' + id);
    if (portal === id) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

$('portal-account').addEventListener('click', () => showPortal('account'));
$('portal-gifts').addEventListener('click', () => showPortal('gifts'));
$('gift-points').addEventListener('click', () => { showPortal('account'); show('services'); });
async function convertWallet(mode) {
  if (walletActionBusy || !account?.services) return;
  const amount = account.gifts.balance;
  const destination = mode === 'gems' ? quantity(Math.floor(amount / 10)) + ' جوهرة' : quantity(amount) + ' نقطة شراء';
  if (!window.confirm('تحويل ' + money(amount) + ' إلى ' + destination + '؟')) return;
  walletActionBusy = true;
  render();
  message($('gift-notice'), '');
  try {
    if (conversionOperation?.mode !== mode) conversionOperation = { mode, id: crypto.randomUUID() };
    const result = await api('wallet-convert', { mode, operationId: conversionOperation.id, expectedCents: amount });
    conversionOperation = undefined;
    message($('gift-notice'), 'تم تحويل الرصيد إلى ' + (mode === 'gems' ? quantity(result.gems) + ' جوهرة.' : quantity(result.cents) + ' نقطة شراء.'));
    account = await api('session');
  } catch (error) { message($('gift-notice'), errors[error.message] ?? errors['account-unavailable']); }
  finally { walletActionBusy = false; render(); }
}
$('convert-gems').addEventListener('click', () => void convertWallet('gems'));
$('convert-points').addEventListener('click', () => void convertWallet('points'));
const gemDialog = $('gem-deposit-dialog');
$('gift-gems').addEventListener('click', () => {
  const { profiles, gems } = account.gifts;
  $('gem-deposit-amount').textContent = 'الجواهر المتاحة للتحويل · ' + quantity(gems);
  $('gem-profile').replaceChildren(...profiles.map(profile => new Option(profile.name + (profile.kind === 'premium' ? ' · ملكي' : ' · محمي'), profile.id)));
  $('submit-gem-deposit').disabled = !profiles.length;
  message($('gem-deposit-error'), profiles.length ? '' : 'ما في ملفات محمية أو ملكية مرتبطة بحسابك. تواصل مع دعم ويرو لربط ملفك.');
  gemDialog.showModal();
});
$('cancel-gem-deposit').addEventListener('click', () => { if (!$('submit-gem-deposit').dataset.busy) gemDialog.close(); });
gemDialog.addEventListener('cancel', event => { if ($('submit-gem-deposit').dataset.busy) event.preventDefault(); });
$('gem-deposit-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('submit-gem-deposit');
  if (button.disabled) return;
  const profileId = $('gem-profile').value;
  button.disabled = true;
  button.dataset.busy = 'true';
  $('gem-profile').disabled = true;
  message($('gem-deposit-error'), '');
  try {
    if (depositOperation?.profileId !== profileId) depositOperation = { profileId, id: crypto.randomUUID() };
    const result = await api('gem-deposit', { profileId, operationId: depositOperation.id, expectedGems: account.gifts.gems });
    depositOperation = undefined;
    gemDialog.close();
    let status = result.status;
    try {
      account = await api('session');
      status = account.gifts.gemDeposits.find(item => item.id === result.id)?.status ?? status;
    } catch {
      account.gifts.gems = 0;
    }
    render();
    message($('gift-notice'), status === 'sent' ? 'تم تحويل الجواهر إلى ملفك.' : status === 'rejected' ?
      'تعذّر تحويل الجواهر وتم ردّها إلى محفظتك.' : 'تم تسجيل التحويل. تابع حالته ضمن تحويلات الجواهر.');
  } catch (error) { message($('gem-deposit-error'), errors[error.message] ?? errors['account-unavailable']); }
  finally { delete button.dataset.busy; button.disabled = false; $('gem-profile').disabled = false; }
});
$('start-withdrawal').addEventListener('click', () => {
  $('withdrawal-form').hidden = false;
  $('start-withdrawal').setAttribute('aria-expanded', 'true');
  $('withdrawal-name').focus();
});
$('withdrawal-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('submit-withdrawal');
  if (button.disabled) return;
  button.disabled = true;
  message($('withdrawal-error'), '');
  message($('gift-notice'), '');
  const body = Object.fromEntries(new FormData(event.currentTarget));
  body.phone = body.phone.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/[\s()-]/g, '').replace(/^00/, '+');
  const form = event.currentTarget;
  try {
    await api('withdraw', { ...body, operationId: withdrawalOperation ??= crypto.randomUUID() });
    withdrawalOperation = undefined;
    form.reset();
    form.hidden = true;
    $('start-withdrawal').setAttribute('aria-expanded', 'false');
    message($('gift-notice'), 'تم تقديم الطلب بنجاح. سيتواصل معك ممثلو خدمة العملاء في غضون 24 ساعة.');
    try { account = await api('session'); render(); }
    catch { $('gift-balance').textContent = 'حدّث الصفحة لعرض الرصيد'; }
  } catch (error) { message($('withdrawal-error'), errors[error.message] ?? errors['withdrawal-unavailable']); }
  finally { button.disabled = false; }
});

for (const control of document.querySelectorAll('[data-view]')) control.addEventListener('click', () => show(control.dataset.view));
$('plan-select').addEventListener('change', () => selectOffer(offers[Number($('plan-select').value)]));
$('cancel-order').addEventListener('click', () => { if (!$('submit-order').dataset.busy) $('order-dialog').close(); });
$('order-dialog').addEventListener('cancel', event => { if ($('submit-order').dataset.busy) event.preventDefault(); });
$('order-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('submit-order');
  button.disabled = true;
  button.dataset.busy = 'true';
  $('plan-select').disabled = true;
  message($('order-error'), '');
  try {
    await api('order', { operationId, service: selection.service, cents: selection.cents, units: selection.units,
      plan: selection.plan, answers: [...$('plan-inputs').querySelectorAll('input')].map(input => input.value),
      room: productNeedsRoom(selection) ? $('room-select').value : '', name: $('order-name').value });
    account = await api('session');
    render();
    $('order-dialog').close();
    show('activity');
  } catch (error) { message($('order-error'), errors[error.message] ?? errors['account-unavailable']); }
  finally { delete button.dataset.busy; button.disabled = false; $('plan-select').disabled = false; }
});
$('exit').addEventListener('click', async event => {
  if (!account) return;
  event.preventDefault();
  try { await api('logout', {}); location.replace('/account/'); }
  catch { message($('notice'), 'تعذّر تسجيل الخروج. جرّب مرة ثانية.'); }
});

if (giftTicket !== null) {
  $('sign-in-guide').textContent = 'اختَر حساب Google اللي بدك تنضاف الهدية لمحفظته.';
  const signIn = $('google-sign-in');
  let starting = false;
  signIn.addEventListener('click', async event => {
    event.preventDefault();
    if (starting) return;
    starting = true;
    try {
      const response = await fetch('/account-api/google-gift', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: giftTicket }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      const target = new URL(result.location);
      if (target.origin !== 'https://accounts.google.com' || target.pathname !== '/o/oauth2/v2/auth') throw Error('sign-in');
      location.assign(target.href);
    } catch (error) { starting = false; message($('notice'), errors[error.message] ?? errors['sign-in']); }
  });
} else {
  const error = page.get('error');
  if (error || page.has('linked')) history.replaceState(null, '', '/account/');
  if (error) message($('notice'), errors[error] ?? errors['sign-in']);
  try {
    account = await api('session');
    render();
    if (page.get('linked') === '1') message($('gift-notice'), 'تم ربط الهدية وإضافة قيمتها إلى محفظة الهدايا.');
  } catch (error) { if (error.message !== 'sign-in-required') message($('notice'), errors['account-unavailable']); }
}
