const find = (id) => document.getElementById(id);
let billingEnabled = false;
const actions = {create:'Создана компания',archive:'Архивировать',grace:'Добавить льготный период',extend:'Продлить',suspend:'Приостановить',resume:'Восстановить доступ'};
const statuses = {free:'Бесплатная',active:'Активна',suspended:'Приостановлена',expired:'Истекла', trial:'Пробная', grace:'Льготный период', archived:'Архивирована'};
const messages = {
  invalid_grace_expiry:'Укажите дату в пределах 30 дней после окончания лицензии.',
  organization_confirmation_required:'Введите точное название компании.',
  invalid_mfa:'Проверьте код. Уже использованный код нельзя повторить.',
  login_required:'Войдите через рабочее пространство.',
  permission_denied:'У вашей учётной записи нет прав владельца платформы.',
  future_expiry_required:'Укажите будущую дату.',
  extension_must_increase:'Новая дата должна быть позже действующего срока.',
  too_many_attempts:'Слишком много попыток. Повторите через несколько минут.'
};
let activeChange;
const message = (text) => {
  find('admin-message').textContent = text;
  find('admin-message').hidden = !text;
};
async function api(path, body) {
  const response = await fetch('/api/v1/admin' + path, body ? {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  } : {});
  const data = await response.json();
  if (!response.ok) throw Error(data.code);
  return data;
}
function table(target, headings, rows) {
  const table = document.createElement('table');
  const header = table.createTHead().insertRow();
  for (const key of headings) {
    const cell = document.createElement('th');
    cell.textContent = key;
    header.append(cell);
  }
  const body = table.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) {
      const cell = row.insertCell();
      if (value instanceof HTMLElement) cell.append(value);
      else cell.textContent = value;
    }
  }
  target.replaceChildren(table);
}
const date = (value) => new Intl.DateTimeFormat('ru',{
  dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tashkent'
}).format(new Date(value));

function controls(org) {
  const wrapper = document.createElement('div');
  wrapper.className = 'actions';
  if (org.status === 'archived') return wrapper;
  for (const operation of [...(billingEnabled ? ['extend','grace'] : []), org.suspended ? 'resume' : 'suspend', 'archive']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = actions[operation];
    button.addEventListener('click', () => {
      activeChange = {operation,id:org.id};
      find('change-license').reset();
      find('action-title').textContent = actions[operation] + ' · ' + org.name;
      const dated = ['extend','grace'].includes(operation);
      find('expiry').hidden = !dated;
      find('expiry').querySelector('input').required = dated;
      find('archive-name').hidden = operation !== 'archive';
      find('archive-name').querySelector('input').required = operation === 'archive';
      find('change-dialog').showModal();
    });
    wrapper.append(button);
  }
  return wrapper;
}
async function load() {
  try {
    const [orgs,log] = await Promise.all([api('/organizations'),api('/audit')]);
    const license = await fetch('/api/v1/license').then(response => response.json());
    billingEnabled = Boolean(license.billing_enabled);
    const payments = billingEnabled ? await api('/payment-events') : [];
    find('billing-reminder').hidden = billingEnabled;
    find('payments').hidden = !billingEnabled;
    find('mfa').hidden = true;
    find('admin-content').hidden = false;
    table(find('organizations'),['Компания','Статус','Доступ до','Пользователи','Действия'],
      orgs.map((org) => [org.name,statuses[org.status],billingEnabled ? date(org.expires) : '—',org.users,controls(org)]));
    table(find('audit'),['Время','Компания','Действие','Причина'],
      log.map((entry) => [date(entry.created),entry.org,actions[entry.operation],entry.reason]));
    const paymentActions = {paid:'Оплата',cancelled:'Отмена',refunded:'Возврат'};
    table(find('payments'),['Время','Компания','Транзакция','Событие'],
      payments.map((entry) => [date(entry.created),entry.org,entry.transaction_id,paymentActions[entry.action]]));
  } catch (error) {
    find('admin-content').hidden = true;
    find('mfa').hidden = error.message !== 'mfa_required';
    if (error.message !== 'mfa_required') message(messages[error.message] ?? 'Не удалось загрузить данные.');
  }
}
find('mfa').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await api('/mfa',Object.fromEntries(new FormData(event.target)));
    event.target.reset();
    message('');
    await load();
  } catch (error) { message(messages[error.message] ?? 'Не удалось подтвердить код.'); }
});
find('change-license').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData(event.target);
  const {id,operation} = activeChange;
  const payload = {reason:form.get('reason')};
  if (['extend','grace'].includes(operation)) payload.expires = new Date(form.get('expires')).toISOString();
  if (operation === 'archive') payload.name = form.get('name');
  try {
    await api((operation === 'archive' ? '/organizations/' : '/licenses/') + encodeURIComponent(id) + '/' + operation,payload);
    find('change-dialog').close();
    message('');
    await load();
  } catch (error) {
    find('change-dialog').close();
    message(messages[error.message] ?? 'Не удалось изменить лицензию.');
    if (error.message === 'mfa_required') await load();
  }
});
find('cancel-change').addEventListener('click', () => find('change-dialog').close());
find('add-organization').addEventListener('click', () => {
  find('create-organization').reset();
  find('organization-dialog').showModal();
});
find('cancel-organization').addEventListener('click', () => find('organization-dialog').close());
find('create-organization').addEventListener('submit', async (event) => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  fields.expires = new Date(fields.expires).toISOString();
  fields.trial = fields.trial === 'on';
  try {
    await api('/organizations',fields);
    find('organization-dialog').close();
    event.target.reset();
    message('');
    await load();
  } catch (error) {
    find('organization-dialog').close();
    event.target.reset();
    message(messages[error.message] ?? 'Не удалось создать компанию.');
    if (error.message === 'mfa_required') await load();
  }
});
find('reload').addEventListener('click',load);
load();
