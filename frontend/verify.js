const view = document.querySelector('#verification');
const token = new URLSearchParams(location.search).get('t');
fetch('/api/v1/verify/' + encodeURIComponent(token ?? ''))
  .then(async (response) => {
    if (response.status === 404) {
      view.textContent = 'Запись не найдена.';
      return;
    }
    if (!response.ok) throw Error();
    const row = await response.json();
    const fields = [
      ['Статус', row.status === 'revoked' ? 'Документ отозван' : 'Документ действителен'],
      ['Организация', row.issuer],
      ['Тип', ({certificate:'Сертификат',contract:'Договор',order:'Приказ',reference:'Справка',invoice:'Счёт',other:'Документ'})[row.category]],
      ['Номер', row.number],
      ['Дата', row.issued.slice(0, 10)]
    ];
    const list = document.createElement('dl');
    for (const [name, value] of fields) {
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = name;
      detail.textContent = value;
      list.append(term, detail);
    }
    view.replaceChildren(list);
  })
  .catch(() => { view.textContent = 'Не удалось проверить запись. Обновите страницу.'; });
