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
  'room-not-owned': 'هالغرفة غير مرتبطة بحسابك.', 'already-pending': 'عندك طلب قيد التنفيذ لهالخدمة.' };
const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const date = value => new Intl.DateTimeFormat('ar', { dateStyle: 'medium' }).format(new Date(value));
let account, selection, operationId, offers;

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
  for (const tab of document.querySelectorAll('.tabs button')) {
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
  $('greeting').textContent = account.name ? `أهلًا، ${account.name}` : 'إدارة خدمات ويرو واشتراكاتك';
  $('email').textContent = account.email;
  $('balance').textContent = money(account.balance);
  $('exit').textContent = 'تسجيل الخروج';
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
  const entries = { credit: 'إضافة رصيد', purchase: 'طلب خدمة', refund: 'استرجاع رصيد' };
  drawList('ledger-list', account.ledger, item => [entries[item.action], money(item.cents), date(item.created)], 'ما في حركات رصيد بعد.');
}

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

const error = new URLSearchParams(location.search).get('error');
if (error) {
  message($('notice'), errors[error] ?? errors['sign-in']);
  history.replaceState(null, '', '/account/');
}
try { account = await api('session'); message($('notice'), ''); render(); }
catch (error) { if (error.message !== 'sign-in-required') message($('notice'), errors['account-unavailable']); }
