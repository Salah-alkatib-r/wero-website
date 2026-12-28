const $ = id => document.getElementById(id);
const kinds = {
  room: ['إنشاء غرفة', 'اطلب غرفة جديدة مرتبطة بحسابك.', 'اسم الغرفة'],
  protected: ['ملف محمي', 'سجّل اسمًا محميًا للاستخدام داخل ويرو.', 'الاسم المطلوب'],
  royal: ['ملف ملكي', 'اطلب تفعيل ملف ملكي للاسم اللي تختاره.', 'الاسم المطلوب'],
  featured: ['ترقية غرفة للمميزة', 'اختَر غرفة من حسابك لطلب تمييزها.'],
  master: ['تغيير كلمة مرور الماستر وكود الغرفة', 'اختَر الغرفة اللي بدك تولّد إلها كلمة مرور ماستر وكودًا جديدين.'],
  'root-name': ['إضافة اسم روت', 'أضف اسم روت عادي لإحدى غرفك.', 'اسم الروت'],
  'root-panel': ['إضافة لوحة روت', 'اطلب لوحة روت لإدارة إحدى غرفك.', 'اسم مستخدم اللوحة'],
  bundle: ['باقات التوفير', 'اختَر باقة تجمع اشتراك الغرفة والروت والأسماء المحمية والملكية.'],
};
const subscriptionOrderLabels = {
  renewal: 'تجديد اشتراك',
  'root-slots': 'إضافة خانات أسماء للوحة الروت',
};
const needsRoom = new Set(['featured', 'master', 'root-name', 'root-panel']);
const restrictedCreditLabels = Object.freeze({royal:'ملفات ملكي',protected:'ملفات محمي',room:'غرف','root-panel':'لوحة روت','root-name':'اسم روت'});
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
  'invalid-conversion-amount': 'أدخل مبلغًا صالحًا ضمن الرصيد المتاح.',
  'renewal-term-pending': 'في تجديد قيد التنفيذ لمدة مختلفة. اختَر نفس المدة لمتابعته.',
  'profile-not-owned': 'هالملف ما عاد مرتبط بحسابك.',
  'profile-not-found': 'ما لقينا ملفًا محميًا أو ملكيًا مطابقًا. تأكد من الاسم المكتوب.',
  'invalid-gem-deposit': 'تأكد من اسم الملف ومبلغ التحويل.',
  'wallet-balance-changed': 'تغيّر الرصيد. حدّث الصفحة وشوف المبلغ الجديد قبل ما تعيد التحويل.',
  'checkout-room-taken': 'عذرًا، اسم الغرفة غير متاح لأن في غرفة مسجّلة بنفس الاسم أو باسم مشابه.',
  'checkout-country-required': 'اختَر دولة من قائمة الدول المتاحة.',
  'invalid-checkout-room': 'تأكد من اسم الغرفة واسم مالكها.',
  'invalid-checkout-username': 'الاسم غير صالح. استخدم حرفين على الأقل و30 حرفًا كحد أقصى من الأحرف المسموحة في ويرو.',
  'checkout-room-has-panel': 'في لوحة روت مرتبطة بهالغرفة أصلًا.',
  'fulfillment-retry': 'الطلب محفوظ. صار عطل أثناء التجهيز. اضغط تأكيد مرة ثانية لمتابعة نفس الطلب، أو افتح «طلباتي».'
};
const errorText = message => {
  const separator = message.indexOf('|');
  const key = separator < 0 ? message : message.slice(0, separator);
  const name = separator < 0 ? '' : message.slice(separator + 1);
  const kinds = { 'checkout-protected-taken': 'الاسم المحمي', 'checkout-royal-taken': 'الاسم الملكي',
    'checkout-root-taken': 'اسم الروت', 'checkout-panel-taken': 'اسم مالك لوحة الروت' };
  return Object.hasOwn(kinds, key) ? `عذرًا، ${kinds[key]} «${name}» غير متاح.` : errors[key] ?? errors['account-unavailable'];
};
const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const date = value => new Intl.DateTimeFormat('ar', { dateStyle: 'medium' }).format(new Date(value));
let account, selection, operationId, offers;
let withdrawalOperation, portal;
let receiptText = '';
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
  const response = await fetch('/account-api/' + endpoint, body === undefined ? {cache:'no-store'} : { method: 'POST',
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
const roleNames = { master: 'عدد الماستر', superadmin: 'عدد السوبر أدمن', admin: 'عدد الأدمن', member: 'عدد الممبر' };
const roomPreviewLimits = {
  5: [25,5,5,5], 10: [25,10,10,10], 15: [100,25,30,50],
  25: [100,35,40,75], 35: [100,45,50,100], 50: [100,60,75,150],
};
const checkoutReady = () => Array.isArray(account.countries) && account.countries.length > 0;
const offerReady = product => checkoutReady() && (product.service!=='master'||product.rotatesMasterCredentials===true);
function roomPreview(product) {
  if (product.service !== 'room' || product.roleLimits) return product;
  const masters = Number(/^room-(\d+)-/.exec(product.plan ?? '')?.[1]);
  if (!roomPreviewLimits[masters]) return product;
  const [capacity, superadmin, admin, member] = roomPreviewLimits[masters];
  return {...product, capacity, roleLimits:{master:masters,superadmin,admin,member},
    fields:['اسم الغرفة','اسم مالك الغرفة','الدولة']};
}
function drawSubscriptions() {
  const labels = { room:'غرفة', featured:'مميزة', protected:'ملف محمي', royal:'ملف ملكي',
    'root-panel':'لوحة روت', 'root-name':'اسم روت' };
  const fallback = account.rooms.flatMap(room => [
    {...room, kind:'room'}, ...(room.featured ? [{name:room.name, kind:'featured'}] : []),
  ]);
  const timestamp = value => typeof value === 'number' ? value : Date.parse(value);
  const dateText = value => Number.isFinite(value) && value > 0 ? date(value) : 'غير مسجّل';
  const items = account.subscriptions ?? fallback;
  drawList('room-list', items, item => {
    const title = item.roomName ? item.name + ' · ' + item.roomName : item.name;
    const chip = (labels[item.kind] ?? 'اشتراك') + (item.enabled === false ? ' · موقوف' : '');
    return [title, chip, ''];
  }, 'ما في اشتراكات مرتبطة بحسابك بعد.');
  const list = $('room-list');
  for (const [index, item] of items.entries()) {
    const row = list.children[index];
    row.dataset.kind = item.kind;
    const dates = element('dl',undefined,'subscription-dates');
    const refreshDates = expiresAt => {
      const ends = timestamp(expiresAt);
      const left = Number.isFinite(ends) && ends>0 ?
        (ends<=Date.now()?'منتهي':quantity(Math.ceil((ends-Date.now())/86400000))+' يوم') : 'غير متاح';
      dates.replaceChildren(...[
        ['بداية الاشتراك', dateText(timestamp(item.startedAt))],
        ['انتهاء الاشتراك', dateText(ends)],
        ['المدة المتبقية', left],
      ].map(([key,value])=>{
        const part=element('div');
        part.append(element('dt',key),element('dd',value));
        return part;
      }));
    };
    refreshDates(item.expiresAt);
    row.querySelector('small').replaceWith(dates);
    const imageName = item.kind==='protected'?'reg.png':item.kind==='royal'?'prem.png':null;
    const iconName = imageName ?? ({room:'room.png',featured:'featured.png'})[item.kind];
    const title = row.querySelector('strong');
    const isolated = element('bdi',item.name);
    isolated.dir='auto';
    title.replaceChildren(isolated);
    if (item.roomName) {
      const roomName=element('bdi',item.roomName);
      roomName.dir='auto';
      title.append(' · ',roomName);
    }
    if (iconName) {
      const icon = element('img');
      icon.src='/account/badges/'+iconName;
      icon.alt='';
      icon.className='subscription-badge';
      title.prepend(icon);
    }
    if (!item.reference || item.enabled===false) continue;
    const detail = element('details',undefined,'subscription-record');
    const summary = element('summary');
    const controls = element('div',undefined,'subscription-tools');
    const output = element('div');
    const status = element('p',undefined,'muted');
    status.setAttribute('role','status');
    const request = (action, extra={}) => api('subscription',{kind:item.kind,reference:item.reference,action,...extra});
    const credentials = element('div',undefined,'subscription-credentials');
    const hasCredentials = Boolean(imageName || item.kind==='room');
    detail.dataset.kind = item.kind;
    credentials.hidden = true;
    let credentialsGeneration = 0;
    async function loadCredentials() {
      const generation = ++credentialsGeneration;
      credentials.replaceChildren();
      credentials.hidden = !detail.open || !hasCredentials;
      if (credentials.hidden) return;
      credentials.append(element('p','جارٍ تحميل بيانات الدخول…','muted'));
      let data;
      try { data = await request('credentials'); }
      catch (error) {
        if (generation === credentialsGeneration)
          credentials.replaceChildren(element('p',errorText(error.message),'muted'));
        return;
      }
      if (generation !== credentialsGeneration || !detail.open) return;
      const feedback = element('p',undefined,'muted');
      feedback.setAttribute('role','status');
      const forRoom = item.kind==='room';
      const pairs = [
        ['اسم المستخدم',forRoom ? 'master' : item.name],
        [forRoom ? 'كلمة مرور الماستر' : 'كلمة مرور الملف',data.password],
        [forRoom ? 'كود الغرفة' : 'كود الملف',data.code],
      ];
      function copyButton(label,value,caption='نسخ') {
        const copy = element('button',caption,'quiet');
        copy.type = 'button';
        copy.setAttribute('aria-label','نسخ '+label);
        copy.addEventListener('click',async () => {
          try { await navigator.clipboard.writeText(value); feedback.textContent='تم نسخ '+label+'.'; }
          catch { feedback.textContent='تعذّر النسخ التلقائي. تقدر تحدد القيمة وتنسخها يدويًا.'; }
        });
        return copy;
      }
      const lines = pairs.map(([label,value]) => {
        const line = element('div',undefined,'subscription-credential');
        const shown = element('bdi',value ?? 'غير متاح للاسترجاع');
        shown.dir = 'auto';
        line.append(element('strong',label),shown);
        if (value !== null && value !== undefined) line.append(copyButton(label,value));
        return line;
      });
      if (forRoom && data.password && data.code) {
        const label = 'كلمة مرور الماستر والكود';
        lines.push(copyButton(label, pairs.map(([key,value]) => key+' · '+value).join('\n'),'نسخ '+label));
      }
      credentials.replaceChildren(...lines,feedback);
    }
    detail.addEventListener('toggle',() => { void loadCredentials(); });
    const run = async (button, handler) => {
      button.disabled=true;
      status.textContent='';
      try { await handler(); }
      catch(error) {
        const labels = {'renewal-unavailable':'معلومات الباقة أو تاريخ انتهائها غير متوفرين للتجديد التلقائي.',
          'subscription-date-changed':'تغيّر تاريخ الاشتراك. تواصل مع الدعم لمراجعة الطلب.',
          'subscription-unavailable':'الاشتراك غير متاح لهالإجراء.',
          'root-slot-order-pending':'في طلب إضافة خانات قيد التنفيذ. افتح الخدمة مجددًا لمتابعته.',
          'root-slot-limit':'تغيّر الحد المتاح للوحة. حدّث بيانات حسابي وجرّب مرة ثانية.',
          'new-password-too-short':'كلمة المرور لازم تكون 6 خانات على الأقل.',
          'strong-password-required':'كلمة مرور لوحة الروت لازم تكون 14 خانة على الأقل وتتضمن حروفًا وأرقامًا أو رموزًا.',
          'invalid-password-character':'في رموز بكلمة المرور ما بيدعمها التطبيق.',
          'root-linked-account-use-profile':'هالروت مرتبط بملف. غيّر كلمة مروره من الملف المرتبط.'};
        status.textContent=labels[error.message]??errorText(error.message);
      } finally { button.disabled=false; }
    };
    const action = (label, handler) => {
      const button=element('button',label,'quiet');
      button.type='button';
      button.addEventListener('click',()=>{output.replaceChildren();status.textContent='';handler(button);});
      controls.append(button);
    };
    if (imageName) action('البحث عن الملف في الغرف',button=>run(button,async()=>{
      const result=await request('locate');
      if (!result.rooms.length) status.textContent='الملف غير متصل حاليًا.';
      else {
        status.textContent='الغرف المفتوحة على الملف الآن';
        const places=element('ul');
        places.append(...result.rooms.map(room=>element('li',room)));
        output.replaceChildren(places);
      }
    }));
    if (item.kind!=='featured') action('تغيير كلمة المرور',()=>{
      const form=element('form');
      const label=element('label','كلمة المرور الجديدة');
      const input=element('input');
      input.type='password';
      input.autocomplete='new-password';
      input.required=true;
      input.minLength=item.kind==='root-panel'?14:6;
      input.maxLength=256;
      label.append(input);
      const button=element('button','موافق','primary');
      button.type='submit';
      form.append(label,button);
      if(hasCredentials) form.append(element('p',imageName?'تغيير كلمة المرور لا يغيّر كود الملف.':'تغيير كلمة مرور الماستر لا يغيّر كود الغرفة.','muted'));
      form.addEventListener('submit',event=>{
        event.preventDefault();
        run(button,async()=>{await request('password',{password:input.value});input.value='';output.replaceChildren();status.textContent='تم تغيير كلمة المرور.';await loadCredentials();});
      });
      output.replaceChildren(form);
      input.focus();
    });
    if (item.kind==='root-panel' && Number.isInteger(item.maxNames)) action('إضافة اسم للوحة الروت',button=>run(button,async()=>{
      const roomKey=item.roomKey;
      const quote=await request('quote-slots',{roomKey});
      const counter=element('div',undefined,'slot-counter');
      counter.dir='ltr';
      const minus=element('button','−','quiet'), plus=element('button','+','quiet');
      minus.type=plus.type='button';
      minus.setAttribute('aria-label','تقليل العدد');
      plus.setAttribute('aria-label','زيادة العدد');
      const count=element('output','0');
      count.setAttribute('aria-label','عدد الخانات الإضافية');
      const capacity=element('p');
      const total=element('strong');
      total.dir='ltr';
      const confirm=element('button',quote.pendingQuantity?'متابعة إضافة الخانات':'تأكيد الشراء','primary');
      confirm.type='button';
      const operationId=crypto.randomUUID();
      const busyTarget=quote.pendingQuantity>0;
      let quantity=quote.pendingQuantity;
      const update=()=>{
        count.textContent=String(quantity);
        total.textContent=money(quantity*quote.pricePerSlot);
        capacity.textContent=busyTarget?'بعد اكتمال الطلب ستظهر السعة في لوحة الروت.':
          'سعة اللوحة حاليًا '+quote.maxNames+' · بعد الإضافة '+(quote.maxNames+quantity);
        minus.disabled=busyTarget||quantity===0;
        plus.disabled=busyTarget||quantity>=quote.maxAdditional;
        confirm.disabled=quantity===0||(!busyTarget&&quantity*quote.pricePerSlot>quote.balance);
      };
      minus.addEventListener('click',()=>{quantity--;update();});
      plus.addEventListener('click',()=>{quantity++;update();});
      confirm.addEventListener('click',()=>run(confirm,async()=>{
        minus.disabled=plus.disabled=true;
        try {
          const result=await request('buy-slots',{roomKey,quantity,cents:quantity*quote.pricePerSlot,expectedMaxNames:quote.maxNames,operationId});
          $('balance').textContent=money(result.balance);
          account.balance=result.balance;
          item.maxNames=result.maxNames;
          const link=element('a','افتح لوحة الروت');
          link.href='/root_panel/';
          output.replaceChildren(element('p','صار بإمكانك إضافة '+result.maxNames+' أسماء في هذه اللوحة.'),link);
          status.textContent='تمت إضافة الخانات.';
          try {
            account=await api('session');render();show('rooms');
            message($('notice'),'تمت إضافة الخانات. السعة الجديدة للوحة '+result.maxNames+' أسماء.');
          } catch {}
        } catch(error) { update();throw error; }
      }));
      counter.append(minus,count,plus);
      const totalRow=element('p',undefined,'total');
      totalRow.append(element('span','الإجمالي'),total);
      const room=element('bdi',item.roomName??roomKey), panel=element('bdi',item.name);
      room.dir=panel.dir='auto';
      const summary=element('p');
      summary.append('الغرفة ',room,' · لوحة الروت ',panel);
      output.replaceChildren(summary,element('p','سعر الخانة '+money(quote.pricePerSlot)),counter,capacity,totalRow,confirm);
      update();
    }));
    if (item.renewalOffer) action(imageName && ['protected','royal'].includes(item.kind)?'تجديد الملف':'تجديد الاشتراك',button=>{
      const terms = item.kind === 'room' ? (item.renewalMonths ?? [12]) : [12];
      const duration = element('select');
      duration.replaceChildren(...terms.map(months => new Option(term(months), months)));
      const label = element('label','مدة التجديد');
      label.append(duration);
      const offer = element('div');
      const load = () => run(button, async () => {
      const months = Number(duration.value);
      offer.replaceChildren();
      duration.disabled = true;
      let quote;
      try { quote = await request('quote',{months}); }
      finally { duration.disabled = terms.length === 1; }
      const confirm=element('button',quote.pending?'متابعة التجديد':'تأكيد التجديد','primary');
      confirm.type='button';
      const information=element('p','التجديد لمدة '+term(months)+' · '+money(quote.cents)+' · ينتهي في '+date(quote.expiresAt));
      const operationId=crypto.randomUUID();
      confirm.addEventListener('click',()=>run(confirm,async()=>{
        duration.disabled = true;
        let result;
        try { result=await request('renew',{operationId,months,cents:quote.cents,expiresAt:quote.expiresAt}); }
        finally { duration.disabled = terms.length === 1; }
        refreshDates(result.expiresAt);
        account.balance=result.balance;
        $('balance').textContent=money(result.balance);
        status.textContent='تم تجديد الاشتراك.';
        output.replaceChildren();
        try {
          account=await api('session'); render(); show('rooms');
          message($('notice'),'تم تجديد الاشتراك لمدة '+term(months)+'.');
        }
        catch {}
      }));
      offer.replaceChildren(information,confirm);
      });
      output.replaceChildren(label,offer);
      duration.addEventListener('change',load);
      load();
    });
    if (!controls.childElementCount) continue;
    row.replaceWith(detail);
    summary.append(row);
    detail.append(summary,credentials,controls,output,status);
  }
}
const regions = new Intl.DisplayNames(['ar'], { type: 'region' });
const countryIso = country => country.iso || (/^(China|الصين)$/i.test(country.name.trim()) ? 'CN' : '');
const countryName = country => countryIso(country) ? regions.of(countryIso(country)) : country.name;
const embeddedPickerIcons = {"cn":"iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAABI1BMVEUAAADoHCfUGybYHCfoHCfrHyroHCfXGifnHCfjICDZHx/XGyjcFSvWHSfoHCfVHCfUHCfoHCfUGyboHCfWHCfoHCjWHSfWHCboHCbWHCbWGifVGijoGyjWGyfpHSbXHCjnGyfYHynpHSjZHCbXGyfnHSfoHCfcHyroFy7WGyfnGyfoHCfUGyf/4SzvX2fYHCfbGyflGyfiHCf90Sv0hSrxbCn8ySv1iSrzeinpHyjpJjH+2CvsOijvXGTuWGDqLznycCnxZSnpIin7wiv7uivuTCjtSCjtRCjeHCftSFHsQEn6tCv5qivwXynvVCjsPSfqJyfrNkD4pir0fynqLif/5mP/4Cz/3yz5rir1jyrydmfxbFvtUVr2m1j/5EL3nCvvWCg+B6d5AAAAK3RSTlMA+/vGwxikQz8PCNMMGvHx7u3i4MvIxLizppx/endyWlZKRxuql9EYC6mW55BWQwAAAzVJREFUWMPNltdW6kAUhiFEFAEbIooggvWcvWMChA6CgKhYsJfT3/8pTohxJpNJMXd+FywWi//PbjPZga/LYSETTiaWg8HlRDKcKRz6U89siUFgCIpbM5+Wz60TNeOxPvc5uQiOiN4WM2FwJeyRyPYCQL87/nXcOe6CLQvbLvL5PYDmuHM05bgJDnyfd9JHRGheaFqrvgIsoYhD+vtw13mX//jZB8qlWmM8itG47fP3YXxk8FsFwm2vLA0bYKYUjdjkL8Ldh/5iMADCqVqWWm1gUNb4OuxBs2PoxxNJOgPKVeX0GhiKmOb6B/BRvzt4kKQaUE6AQ8GcpYAL0HgPoNMFGEhSFVwp4uIOYxAGaOr66fxMJI0RuCLjLjP/ANAl7X+QNN7ATOWxz5ahhDgboIiGwYXe/oGkUWY6d1Id9Cw5YIgNAE6env5INrSmNaxLUt2SgzmEdZjSHtrph+2p+X25fFmx9AFTpAVB0GnUnq3y55qRSZ0EQIsgfEz0Fvn1pszqyzdgMGlzjUTMkhISHl/N+tdHcAZJGWPMDVin+rrHJKAQ0w0KYGZEDUZeBpjXDTJgpkYN6Hno38DkH3ccEDeNMTZTpQZVINzft0Y2Bhu6QRJMnOnSqyvtg55pfbp7NgarukHCmkFL+2+vpX1RyVGotsp/r/karOgGy5YMhm1jLs05VN7sirikGwSZDF7UhjGX6ot0Zi6jBdQQOAO1aqrVaVUFR4rEgEmhfgsmbuv8lUbPAkkhAS7QS5VrAiliEpyh1zpfQ9LGMDhAXyyXDZsSkEHKgAf01UY5RySjXAAPiNqaAebJcfaG7wE5zgERfEEDCDFXmv8AMMtcqv4DEA7ote6Pc9RJMS8WD/gZYN5tou8EaAn9h6DQAChh//pdy4Lhs4DGgkHZ9vl8zHFLlj99ml/zQkXv/sloQNc8SiRa8k7fgCyaDPGo4hZESab6uMOyvYa8BS/HtYjjup9GlEu8R/FcRkqa5s+TW0TNQzGZFEuKWY2LuYArO7vGH2VZURRZRgvfdgJezIbQkRCZf3eLlGCnFlJE7kk8GxIs6lD2IOCLWH5zY3VlSRCWVlY3NvOxwJflP1Jk69EBTy8NAAAAAElFTkSuQmCC","religious":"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"};
const pickerBitmaps = new Map();
function catalogPickerIcon(code) {
  if (!Object.hasOwn(embeddedPickerIcons, code)) {
    const flag = element('img');
    flag.src = '/account/flags/' + code + '.png';
    flag.alt = '';
    flag.width = 22;
    flag.height = 15;
    return flag;
  }
  if (!pickerBitmaps.has(code)) {
    const bytes = Uint8Array.from(atob(embeddedPickerIcons[code]), value => value.charCodeAt(0));
    pickerBitmaps.set(code, createImageBitmap(new Blob([bytes], {type:'image/png'})));
  }
  const icon = element('canvas');
  icon.width = 22;
  icon.height = 22;
  icon.setAttribute('aria-hidden', 'true');
  pickerBitmaps.get(code).then(bitmap => icon.getContext('2d').drawImage(bitmap,0,0,22,22)).catch(() => {});
  return icon;
}
function countryField() {
  const field = element('fieldset', undefined, 'country-field');
  field.append(element('legend', 'الدولة أو التصنيف'));
  const picker = element('details', undefined, 'country-picker');
  const current = element('summary', 'اختَر الدولة');
  const list = element('div', undefined, 'country-list');
  const input = element('input');
  input.type = 'hidden';
  input.dataset.answer = 'country';
  const choiceContent = (node, country) => {
    node.replaceChildren();
    const icon = country.kind === 'category' && country.id === 'religious' ? 'religious' : countryIso(country).toLowerCase();
    if (icon) node.append(catalogPickerIcon(icon));
    node.append(element('span', countryName(country)));
  };
  for (const country of account.countries ?? []) {
    const option = element('button');
    option.type = 'button';
    choiceContent(option, country);
    option.addEventListener('click', () => {
      input.value = country.id;
      choiceContent(current, country);
      picker.open = false;
      current.focus();
    });
    list.append(option);
  }
  picker.append(current, list);
  field.append(picker, input);
  return field;
}
function selectOffer(product) {
  selection = roomPreview(product);
  product = selection;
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
    if (title === 'الدولة') return countryField();
    const label = element('label', title);
    const input = element('input');
    input.dataset.answer = 'text';
    input.required = true;
    input.maxLength = 80;
    input.autocomplete = 'off';
    label.append(input);
    return label;
  });
  $('plan-inputs').replaceChildren(...fields);
  const duration = term(product.months) || (product.masters ? 'سنة' : '');
  const details = [...(product.details ?? [])];
  if (duration) details.unshift('المدة · ' + duration);
  if (product.roleLimits) details.splice(duration ? 1 : 0, 0, 'سعة الغرفة · ' + product.capacity,
    ...Object.entries(roleNames).map(([key, label]) => label + ' · ' + product.roleLimits[key]));
  $('plan-details').replaceChildren(...details.map(text => element('li', text)));
  $('plan-details').hidden = !details.length;
  const extra = $('order-extras');
  extra.replaceChildren();
  const updateTotal = () => {
    const dedicated = Math.min(selection.cents, account.restrictedBalances?.[product.service] ?? 0);
    const general = account.balance - (product.service==='gems' ? account.serviceOnlyBalance||0 : 0);
    const insufficient = selection.cents - dedicated > general;
    $('total').textContent = money(selection.cents);
    $('submit-order').disabled = !offerReady(product) || insufficient || (productNeedsRoom(product) && !account.rooms.length);
    message($('order-error'), !offerReady(product) ? 'جارٍ تحديث نظام الطلبات. التفاصيل ظاهرة، والتأكيد بيتاح بعد اكتمال التحديث.' :
      insufficient ? errors['insufficient-credit']+' المتاح لهذا الطلب '+money(general+dedicated)+' · الناقص '+money(selection.cents-dedicated-general) :
      productNeedsRoom(product) && !account.rooms.length ? 'بتحتاج غرفة مرتبطة بحسابك أول.' : '');
  };
  if (product.service === 'root-panel' && account.walletAmounts) {
    let extraSlots = 0;
    const counter = element('div',undefined,'slot-counter');
    counter.dir = 'ltr';
    const plus = element('button','+','quiet'), count = element('output','3');
    plus.type = 'button';
    plus.setAttribute('aria-label','زيادة عدد الأسماء');
    const increment = () => {
      if ($('submit-order').dataset.busy) return;
      extraSlots++;
      selection = { ...product, extraSlots, cents: product.cents + extraSlots * 2500 };
      operationId = crypto.randomUUID();
      count.textContent = String(3 + extraSlots);
      plus.disabled = extraSlots >= 997;
      updateTotal();
    };
    plus.addEventListener('click',increment);
    counter.append(count,plus);
    extra.append(element('p','عدد الأسماء · كل خانة إضافية بـ '+money(2500)),counter);
  }
  updateTotal();
}

function openOrder(products) {
  offers = products;
  $('order-form').reset();
  $('plan-field').hidden = false;
  $('plan-select').replaceChildren(new Option('اختَر نوع الاشتراك', ''), ...products.map((product, index) => new Option(
    [product.label, term(product.months)].filter(Boolean).join(' · '), String(index))));
  if (products.length === 1) {
    $('plan-select').value = '0';
    selectOffer(products[0]);
  } else clearOffer();
  $('order-dialog').showModal();
}
function clearOffer() {
  selection = undefined;
  $('service-title').textContent = kinds[offers[0].service][0];
  $('service-desc').textContent = kinds[offers[0].service][1];
  for (const id of ['plan-details','room-field','name-field']) $(id).hidden = true;
  $('room-select').required = false;
  $('order-name').required = false;
  $('plan-inputs').replaceChildren();
  $('order-extras').replaceChildren();
  $('total').textContent = '—';
  $('submit-order').disabled = true;
  message($('order-error'), '');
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
  const canConvert = Boolean(account.services && account.walletAmounts && gifts?.balance > 0 && !walletActionBusy);
  $('convert-gems').disabled = !canConvert &&
    !(account.giftRecipientConversion && gifts?.balance >= 10 && !walletActionBusy);
  $('convert-points').disabled = !canConvert;
  $('gift-account-balances').hidden = !account.services;
  $('gift-gems').textContent = 'جواهر · ' + quantity(gifts?.gems ?? 0);
  $('gift-points').textContent = 'نقاط الشراء · ' + money(account.balance ?? 0);
  $('gift-gems').disabled = !(gifts?.gems > 0);
  $('gem-deposit-history').hidden = !gifts?.gemDeposits?.length;
  const deposits = { pending: 'قيد التحويل', sent: 'تم التحويل', rejected: 'تم ردّ الجواهر للمحفظة' };
  drawList('gem-deposit-list', gifts?.gemDeposits ?? [], item => [item.username + ' · ' + quantity(item.gems), item.status==='rejected'?'تم ردّ القيمة إلى مصدرها':deposits[item.status], date(item.created)], '');
  const withdrawalStates = { pending: 'قيد المتابعة', paid: 'تم التحويل', rejected: 'مرفوض / تم ردّ الرصيد' };
  drawList('withdrawal-list', gifts?.withdrawals ?? [], item => [money(item.cents), withdrawalStates[item.status], date(item.created)], 'ما في طلبات سحب بعد.');
  showPortal(portal ?? (page.get('view') === 'gifts' || !account.services ? 'gifts' : 'account'));
  if (!account.services) return;
  $('greeting').textContent = account.name ? `أهلًا، ${account.name}` : 'إدارة خدمات ويرو واشتراكاتك';
  $('email').textContent = account.email;
  $('balance').textContent = money(account.balance);
  const restricted = Object.entries(account.restrictedBalances ?? {})
    .filter(([service,cents])=>restrictedCreditLabels[service] && cents>0);
  $('restricted-balances').replaceChildren(...restricted.map(([service,cents])=>{
    const amount = element('bdi',money(cents));
    amount.dir = 'ltr';
    const item = element('li', restrictedCreditLabels[service]+' · ');
    item.append(amount);
    return item;
  }));
  $('restricted-credit').hidden = restricted.length === 0;
  $('service-grid').replaceChildren(...Object.entries(kinds).map(([service, [title, description]]) => {
    const products = account.catalog.filter(item => item.service === service);
    const product = products[0];
    const tile = element('article', undefined, 'tile');
    const button = element('button', product ? 'التفاصيل والطلب' : 'غير متاحة');
    button.disabled = !product;
    if (product) button.addEventListener('click', async () => {
      button.disabled=true;
      try {
        const fresh=await api('session');
        if(!button.isConnected)return;
        if(fresh.email!==account.email||!fresh.services)return location.reload();
        const options=fresh.catalog.filter(item=>item.service===service);
        if(!options.length)throw Error('price-changed');
        account=fresh;
        render();
        openOrder(options);
      } catch(error) {message($('notice'),errorText(error.message));}
      finally {button.disabled=false;}
    });
    tile.append(element('h3', title), element('p', description));
    tile.append(button);
    return tile;
  }));
  if (account.walletAmounts) {
    const tile = element('article', undefined, 'tile');
    const convert = element('button','تفاصيل التحويل');
    convert.type = 'button';
    convert.addEventListener('click', () => openConversion('purchase'));
    tile.append(element('h3','تحويل الرصيد إلى جواهر'),element('p','حوّل جزءًا من رصيدك الشرائي إلى جواهر في ملف تختاره.'),convert);
    $('service-grid').append(tile);
  }
  drawSubscriptions();
  const statuses = { pending: 'قيد التنفيذ', completed: 'مكتمل', refunded: 'تم ردّ الرصيد' };
  drawList('order-list', account.orders, order => [[order.planLabel ?? subscriptionOrderLabels[order.service] ?? kinds[order.service]?.[0] ?? 'طلب سابق', term(order.months), order.name].filter(Boolean).join(' · '), statuses[order.status], `${date(order.created)} · ${money(order.cents)}${order.reference ? ` · ${order.reference}` : ''}`], 'ما عندك طلبات بعد.');
  account.orders.forEach((order, index) => {
    if (!order.automatic || order.status !== 'pending') return;
    const retry = element('button','متابعة تنفيذ الطلب','quiet');
    retry.type = 'button';
    retry.addEventListener('click', async () => {
      retry.disabled = true;
      try { await finishOrder(await api('order-retry', {id: order.id})); }
      catch (error) { message($('notice'), errorText(error.message)); }
      finally { retry.disabled = false; }
    });
    $('order-list').children[index].append(retry);
  });
  const entries = { credit: 'إضافة رصيد', 'reverse-credit':'تصحيح شحنة', purchase: 'طلب خدمة', refund: 'استرجاع رصيد', 'gift-points': 'تحويل من محفظة الهدايا' };
  drawList('ledger-list', account.ledger, item => [
    item.reference==='profile-gems' && item.action==='purchase' ? 'تحويل الرصيد إلى جواهر' : entries[item.action],
    [money(item.cents),restrictedCreditLabels[item.service]].filter(Boolean).join(' · '), date(item.created)
  ], 'ما في حركات رصيد بعد.');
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
const conversionDialog = $('conversion-dialog');
let conversionMode;
function conversionValues() {
  const value = $('conversion-amount').value;
  const points = conversionMode === 'points';
  const dollars = points || conversionMode === 'recipient';
  const cents = dollars && /^\d+(\.\d{1,2})?$/.test(value) ? Math.round(Number(value)*100) :
    !dollars && /^\d+$/.test(value) ? Number(value)*10 : 0;
  const balance = conversionMode==='purchase' ? account.balance : account.gifts.balance;
  return { cents, balance, valid:Number.isSafeInteger(cents) && cents>0 && cents<=balance &&
    (points || (cents%10===0 && cents<=10_000_000)) };
}
function updateConversion() {
  const {cents,valid} = conversionValues();
  const profile = $('conversion-profile').value;
  const recipient = $('conversion-recipient').value.trim();
  $('submit-conversion').disabled = walletActionBusy || !valid || (conversionMode==='purchase' && !profile) ||
    (conversionMode==='recipient' && !recipient);
  $('conversion-preview').textContent = valid ? 'سيتم تحويل '+money(cents)+' إلى '+
    (conversionMode==='points' ? money(cents)+' رصيد شرائي.' : quantity(cents/10)+' جوهرة.') : '';
}
function openConversion(mode) {
  const direct = mode === 'recipient';
  if (walletActionBusy || !account ||
      (direct ? !account.giftRecipientConversion : !account.services || !account.walletAmounts)) return;
  conversionMode = mode;
  const purchase = mode === 'purchase', points = mode === 'points';
  const giftProfile = mode==='gems' && account.giftProfileConversion && account.gifts.profiles?.length;
  $('conversion-form').reset();
  $('conversion-title').textContent = points ? 'تحويل الرصيد إلى نقاط شراء' : 'تحويل الرصيد إلى جواهر';
  $('conversion-balance').textContent = 'رصيدك المتاح '+money(purchase ? account.balance : account.gifts.balance);
  $('conversion-unit').textContent = points || direct ? 'المبلغ المراد تحويله بالدولار' : 'عدد الجواهر';
  const input = $('conversion-amount');
  input.min = input.step = points ? '0.01' : direct ? '0.10' : '1';
  input.inputMode = points || direct ? 'decimal' : 'numeric';
  $('conversion-profile-field').hidden = !purchase && !giftProfile;
  $('conversion-recipient-field').hidden = !direct;
  $('conversion-recipient').required = direct;
  const profile = $('conversion-profile');
  profile.required = purchase;
  profile.replaceChildren(new Option(giftProfile?'احتفظ بالجواهر في المحفظة':'اختَر الملف',''),...(account.gifts.profiles ?? []).map(item =>
    new Option(item.name+(item.kind==='premium'?' · ملكي':' · محمي'),item.id)));
  message($('conversion-error'),purchase && !account.gifts.profiles?.length ? 'ما في ملف محمي أو ملكي مرتبط بحسابك.' : '');
  updateConversion();
  conversionDialog.showModal();
}
$('conversion-form').addEventListener('input',updateConversion);
$('cancel-conversion').addEventListener('click',() => { if (!walletActionBusy) conversionDialog.close(); });
conversionDialog.addEventListener('cancel',event => { if (walletActionBusy) event.preventDefault(); });
$('conversion-form').addEventListener('submit',async event => {
  event.preventDefault();
  if ($('submit-conversion').disabled) return;
  const mode = conversionMode;
  const {cents,balance} = conversionValues();
  const profileId = $('conversion-profile-field').hidden ? '' : $('conversion-profile').value;
  const recipientName = mode==='recipient' ? $('conversion-recipient').value.trim() : undefined;
  const signature = JSON.stringify([mode,cents,profileId,recipientName]);
  if (conversionOperation?.signature !== signature)
    conversionOperation = { signature, id: crypto.randomUUID() };
  const operationId = conversionOperation.id;
  walletActionBusy = true;
  updateConversion();
  message($('conversion-error'),'');
  try {
    const result = mode==='purchase' ?
      await api('gem-deposit',{fromPurchase:true,quantity:cents/10,profileId,operationId}) :
      await api('wallet-convert',{mode:recipientName?'gems':mode,operationId,amountCents:cents,
        expectedCents:balance,profileId:profileId || undefined,recipientName});
    conversionOperation = undefined;
    conversionDialog.close();
    try { account = await api('session'); } catch {}
    const delivered = account.gifts.gemDeposits?.find(item => item.id===result.id)?.status ?? result.status;
    const feedback = profileId || recipientName ?
      delivered==='sent' ? 'تم تأكيد التحويل وإضافة الجواهر للملف.' :
      delivered==='rejected' ? (mode==='purchase'?'تعذّر التحويل وتم ردّ المبلغ لرصيدك الشرائي.':'تعذّر التحويل وتم ردّ المبلغ لمحفظة الهدايا.') :
      'تم تسجيل التحويل. تابع حالته في محفظة الهدايا ضمن تحويلات الجواهر.' :
      'تم تحويل الرصيد إلى '+(mode==='gems' ? quantity(result.gems)+' جوهرة.' : 'رصيد شرائي بقيمة '+money(result.cents)+'.');
    message($(mode==='purchase'?'notice':'gift-notice'),feedback);
  } catch (error) { message($('conversion-error'),errorText(error.message)); }
  finally {
    walletActionBusy = false;
    if (conversionDialog.open) updateConversion();
    else render();
  }
});
$('convert-gems').addEventListener('click', () => openConversion(account?.services?'gems':'recipient'));
$('convert-points').addEventListener('click', () => openConversion('points'));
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

function showReceipt(receipt) {
  const groups = [];
  const dialog = $('order-receipt');
  const append = (title, rows, note, url) => groups.push({title, rows, note, url});
  if (receipt.room) {
    const room = receipt.room;
    const country = (account.countries ?? []).find(item => item.name === room.countryLabel);
    append('تم إضافة الغرفة بنجاح', [['اسم الغرفة',room.name],['مالك الغرفة',room.owner],
      [country?.kind === 'category' ? 'التصنيف' : 'الدولة',country ? countryName(country) : room.countryLabel],['سعة الغرفة',room.capacity],
      ...Object.entries(roleNames).map(([key,label])=>[label,room.limits[key]]),
      ['اسم المستخدم',room.username],['كلمة مرور الماستر العام',room.password],['كود الغرفة',room.code]],
      'كود الغرفة يُستخدم لتغيير كلمة مرور الماستر العام من داخل الغرفة. احتفظ به ولا تشاركه. عند فقدانه، تُصدر كودًا جديدًا عبر خدمة تغيير الكود المدفوعة.');
  }
  if (receipt.panel) append('تم إضافة لوحة الروت بنجاح', [['اسم مالك اللوحة',receipt.panel.name],['كلمة مرور لوحة الروت',receipt.panel.password],['عدد الأسماء',receipt.panel.maxNames]],
    'افتح رابط لوحة الروت وسجّل الدخول بالبيانات، وبعدها أضف الأسماء اللي بدك ياها لغرفتك.', receipt.panel.url);
  if (receipt.root) append('تم إضافة اسم الروت بنجاح', [['اسم الروت',receipt.root.name],['كلمة المرور',receipt.root.password]], 'احتفظ ببيانات الدخول.');
  if (receipt.master) {
    const data=receipt.master, credentials=data.password?[['اسم المستخدم',data.username],['كلمة مرور الماستر الجديدة',data.password]]:[];
    append(data.password?'تم تغيير بيانات الماستر العام':'تم تغيير كود الماستر العام',
      [['اسم الغرفة',data.roomName],...credentials,['كود الغرفة الجديد',data.code]],'احتفظ بالبيانات الجديدة بمكان آمن.');
  }
  if (receipt.featured) append('تم تمييز الغرفة', [['اسم الغرفة',receipt.featured.roomName],['صالح حتى',date(receipt.featured.expiresAt)]]);
  for (const profile of receipt.profiles ?? []) append(profile.kind === 'premium' ? 'تم إضافة ملف ملكي' : 'تم إضافة ملف محمي',
    [['اسم المستخدم',profile.name],['كلمة المرور',profile.password],['كود الاسم',profile.code],['صالح حتى',date(profile.expiresAt)]],
    'احتفظ بكلمة المرور وكود الاسم. كود الاسم يُستخدم لتغيير كلمة المرور.');
  $('receipt-title').textContent = groups.length === 1 ? groups[0].title : 'تم تنفيذ الطلب بنجاح';
  $('receipt-content').replaceChildren(...groups.map(group => {
    const section = element('section',undefined,'receipt-block');
    if(groups.length>1) section.append(element('h3',group.title));
    const details = element('dl');
    for (const [label,value] of group.rows) {
      const description = element('dd',value);
      description.dir = 'auto';
      details.append(element('dt',label),description);
    }
    section.append(details);
    if(group.url === 'https://werochat.app/root_panel/') {
      const link = element('a','رابط لوحة الروت','support');
      link.href = group.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      section.append(link);
    }
    if(group.note) section.append(element('p',group.note,'muted'));
    return section;
  }));
  receiptText = groups.map(group => [group.title,...group.rows.map(([label,value])=>label+' · '+value),group.url,group.note].filter(Boolean).join('\n')).join('\n\n');
  $('receipt-copy-status').textContent = '';
  dialog.showModal();
}
async function finishOrder(result) {
  if ($('order-dialog').open) $('order-dialog').close();
  if (result.receipt) showReceipt(result.receipt);
  try { account = await api('session'); render(); show('activity'); }
  catch { message($('notice'),'حدّث الصفحة لعرض الرصيد والطلبات.'); }
}
$('close-receipt').addEventListener('click', () => $('order-receipt').close());
$('order-receipt').addEventListener('close', () => {
  receiptText = '';
  $('receipt-content').replaceChildren();
});
$('copy-receipt').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(receiptText); $('receipt-copy-status').textContent = 'تم نسخ البيانات. احتفظ بها بمكان آمن.'; }
  catch { $('receipt-copy-status').textContent = 'تعذّر النسخ تلقائيًا. انسخ البيانات يدويًا.'; }
});
for (const control of document.querySelectorAll('[data-view]')) control.addEventListener('click', () => show(control.dataset.view));
$('plan-select').addEventListener('change', () => {
  const selected = $('plan-select').value;
  if (selected === '') clearOffer();
  else selectOffer(offers[Number(selected)]);
});
$('cancel-order').addEventListener('click', () => { if (!$('submit-order').dataset.busy) $('order-dialog').close(); });
$('order-dialog').addEventListener('cancel', event => { if ($('submit-order').dataset.busy) event.preventDefault(); });
$('order-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('submit-order');
  if (!selection || button.disabled || !offerReady(selection)) return;
  const fields = [...$('plan-inputs').querySelectorAll('[data-answer]')];
  if (fields.some(field => field.dataset.answer === 'country' && !field.value)) {
    message($('order-error'), errors['checkout-country-required']);
    $('plan-inputs').querySelector('.country-picker summary')?.focus();
    return;
  }
  button.disabled = true;
  button.dataset.busy = 'true';
  $('plan-select').disabled = true;
  message($('order-error'), '');
  try {
    const result = await api('order', { operationId, service: selection.service, cents: selection.cents, units: selection.units, extraSlots: selection.extraSlots,
      plan: selection.plan, answers: fields.map(input => input.value),
      room: productNeedsRoom(selection) ? $('room-select').value : '', name: $('order-name').value });
    await finishOrder(result);
  } catch (error) { message($('order-error'), errorText(error.message)); }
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
