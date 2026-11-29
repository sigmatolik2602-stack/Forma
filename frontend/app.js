const words = {
  ru: {
    home:'Главная', documents:'Документы', people:'База людей', templates:'Шаблоны', archive:'Архив',
    license:'Подписка', settings:'Настройки', create:'Создать', welcome:'Добро пожаловать',
    description:'Рабочее пространство для ваших документов и команд.', monthly:'Создано за месяц',
    recent:'Последние документы', quick:'Быстрые действия', all:'Все документы', empty:'Пока здесь ничего нет',
    contract:'Договор', certificate:'Сертификат', order:'Приказ', reference:'Справка', invoice:'Счёт', other:'Другой документ',
    search:'Поиск', name:'ФИО', group:'Группа', email:'Электронная почта', add:'Добавить', import:'Импорт CSV / XLSX',
    login:'Войти', logout:'Выйти', password:'Пароль', title:'Название', language:'Язык', mode:'Формат',
    flow:'Потоковый', canvas:'Альбомный', body:'Содержимое', person:'Получатель', none:'Без получателя',
    save:'Сохранить', issue:'Выпустить', revoke:'Отозвать', pdf:'Скачать PDF', versions:'История версий',
    version:'Версия', confirmIssue:'Выпустить документ этой версии?', confirmRevoke:'Отозвать этот документ?',
    preview:'Предпросмотр', draft:'Черновик', issued:'Выпущен', revoked:'Отозван', status:'Статус', expires:'Доступ до',
    active:'Активна', expired:'Истекла', suspended:'Приостановлена', light:'Светлая', dark:'Тёмная', system:'Системная',
    theme:'Тема', loading:'Загрузка…', retry:'Повторить', error:'Не удалось выполнить запрос', saved:'Сохранено',
    cancel:'Отмена', importHelp:'Поместите заголовки в первую строку и сопоставьте нужные столбцы.',
    importReady:'Готово к импорту', errors:'Ошибки', imported:'Импортировано', back:'Назад', next:'Далее',
    workspace:'Рабочее пространство', menu:'Меню', close:'Закрыть', unsaved:'Есть несохранённые изменения. Продолжить?',
    restore:'Восстановить в редакторе', bad_credentials:'Проверьте адрес и пароль.',
    license_inactive:'Лицензия приостановлена или истекла.', permission_denied:'Недостаточно прав.',
    unfilled_variable:'Заполните переменные перед выпуском.', layout_overflow:'Увеличьте текстовое поле или уменьшите кегль.', version_conflict_or_locked:'Версия изменилась или документ заблокирован.',
    missing_full_name_column:'Столбец full_name отсутствует.', invalid_file:'Не удалось прочитать файл.'
  },
  en: {
    home:'Home', documents:'Documents', people:'People', templates:'Templates', archive:'Archive',
    license:'Subscription', settings:'Settings', create:'Create', welcome:'Welcome',
    description:'A workspace for your documents and teams.', monthly:'Created this month', recent:'Recent documents',
    quick:'Quick actions', all:'All documents', empty:'Nothing here yet', contract:'Contract', certificate:'Certificate',
    order:'Order', reference:'Reference', invoice:'Invoice', other:'Other document', search:'Search', name:'Full name',
    group:'Group', email:'Email', add:'Add', import:'Import CSV / XLSX', login:'Sign in', logout:'Sign out',
    password:'Password', title:'Title', language:'Language', mode:'Format', flow:'Flow', canvas:'Landscape',
    body:'Content', person:'Recipient', none:'No recipient', save:'Save', issue:'Issue', revoke:'Revoke', pdf:'Download PDF',
    versions:'Version history', version:'Version', confirmIssue:'Issue this document version?', confirmRevoke:'Revoke this document?',
    preview:'Preview', draft:'Draft', issued:'Issued', revoked:'Revoked', status:'Status', expires:'Access until', active:'Active',
    expired:'Expired', suspended:'Suspended', light:'Light', dark:'Dark', system:'System', theme:'Theme', loading:'Loading…',
    retry:'Retry', error:'The request failed', saved:'Saved', cancel:'Cancel', importHelp:'Put headers in the first row and map the columns you need.',
    importReady:'Ready to import', errors:'Errors', imported:'Imported', back:'Back', next:'Next', workspace:'Workspace',
    menu:'Menu', close:'Close', unsaved:'Discard your unsaved changes?', restore:'Restore in editor',
    bad_credentials:'Check your email and password.', license_inactive:'Your license has expired or is suspended.',
    permission_denied:'Permission denied.', unfilled_variable:'Fill the variables before issuance.',
    layout_overflow:'Enlarge the text box or reduce the font size.', version_conflict_or_locked:'The version changed or the document is locked.', missing_full_name_column:'The full_name column is missing.',
    invalid_file:'The file could not be read.'
  },
  uz: {
    home:'Bosh sahifa', documents:'Hujjatlar', people:'Odamlar', templates:'Andozalar', archive:'Arxiv',
    license:'Obuna', settings:'Sozlamalar', create:'Yaratish', welcome:'Xush kelibsiz',
    description:'Hujjatlaringiz va jamoangiz uchun ish maydoni.', monthly:'Shu oyda yaratilgan', recent:'So‘nggi hujjatlar',
    quick:'Tezkor amallar', all:'Barcha hujjatlar', empty:'Hozircha bo‘sh', contract:'Shartnoma', certificate:'Sertifikat',
    order:'Buyruq', reference:'Maʼlumotnoma', invoice:'Hisob', other:'Boshqa hujjat', search:'Qidirish', name:'To‘liq ism',
    group:'Guruh', email:'Elektron pochta', add:'Qo‘shish', import:'CSV / XLSX importi', login:'Kirish', logout:'Chiqish',
    password:'Parol', title:'Nomi', language:'Til', mode:'Format', flow:'Oqimli', canvas:'Albom', body:'Mazmun',
    person:'Oluvchi', none:'Oluvchisiz', save:'Saqlash', issue:'Chiqarish', revoke:'Bekor qilish', pdf:'PDF yuklab olish',
    versions:'Versiyalar tarixi', version:'Versiya', confirmIssue:'Hujjatning ushbu versiyasi chiqarilsinmi?',
    confirmRevoke:'Hujjat bekor qilinsinmi?', preview:'Ko‘rib chiqish', draft:'Qoralama', issued:'Chiqarilgan', revoked:'Bekor qilingan',
    status:'Holat', expires:'Amal qilish muddati', active:'Faol', expired:'Muddati tugagan', suspended:'To‘xtatilgan',
    light:'Yorug‘', dark:'Qorong‘i', system:'Tizim', theme:'Mavzu', loading:'Yuklanmoqda…', retry:'Qayta urinish',
    error:'So‘rov bajarilmadi', saved:'Saqlandi', cancel:'Bekor qilish',
    importHelp:'Sarlavhalarni birinchi qatorga yozing va ustunlarni moslang.',
    importReady:'Importga tayyor', errors:'Xatolar', imported:'Import qilindi', back:'Orqaga', next:'Keyingi', workspace:'Ish maydoni',
    menu:'Menyu', close:'Yopish', unsaved:'Saqlanmagan o‘zgarishlar bor. Davom etasizmi?', restore:'Muharrirda tiklash',
    bad_credentials:'Pochta manzili va parolni tekshiring.', license_inactive:'Litsenziya tugagan yoki to‘xtatilgan.',
    permission_denied:'Ruxsat yetarli emas.', unfilled_variable:'Hujjatni chiqarishdan oldin o‘zgaruvchilarni to‘ldiring.',
    layout_overflow:'Matn maydonini kengaytiring yoki shriftni kichraytiring.', version_conflict_or_locked:'Versiya o‘zgargan yoki hujjat qulflangan.',
    missing_full_name_column:'full_name ustuni topilmadi.', invalid_file:'Faylni o‘qib bo‘lmadi.'
  }
};

const workflowWords = {
  ru:{editorHome:'К документам', editorSettings:'Параметры документа', canvasMode:'Холст с точным расположением', flowMode:'Текстовый документ', previewPdf:'Предпросмотр PDF', openedPreview:'Открыть PDF', changeMode:'При смене режима документ будет преобразован. Декоративные элементы могут исчезнуть, а расположение и оформление измениться. Продолжить?', checkAi:'Проверить AI', aiReady:'Модель ответила', ai_unexpected_response:'Модель ответила в неожиданном формате. Попробуйте другую модель.', newTemplate:'Пустой шаблон', applyTemplate:'Применить шаблон', templateChanges:'Шаблон заменит макет целиком. Изменения можно отменить.', create_template:'Сохранить новый шаблон', aiAuto:'По команде', aiCanvas:'Редактируемый макет', aiOutput:'Что создать', aiPromptExample:'Например: создай сертификат Atlas с синей рамкой, полем имени и подписью', openrouterSettings:'Подключение OpenRouter', ai_connection_failed:'Сервер не смог подключиться к провайдеру.', ai_key_format:'Проверьте формат ключа.', ai_key_rejected:'Провайдер не авторизовал этот ключ.', ai_provider_forbidden:'Провайдер запретил доступ. Проверьте настройки аккаунта и доступ к модели.', ai_model_unavailable:'Модель недоступна. Проверьте её название.', ai_rate_limited:'Провайдер ограничил запросы. Повторите позже.', ai_credit_required:'Провайдер требует пополнения баланса или бесплатную модель.', ai_request_rejected:'Модель отклонила параметры запроса.', firstSetup:'Создать владельца Atlas', setupHint:'Это первый запуск. Установите свой email и пароль от 12 символов.', invalid_account:'Проверьте адрес и используйте пароль от 12 символов.', studioAi:'AI в редакторе', studioAsk:'Например: сделай заголовок крупнее и измени цвет фона', applyChanges:'Применить изменения', ai_layout_invalid:'Модель предложила изменения за границами страницы. Уточните команду.', studioChanged:'Макет изменился. Отправьте команду повторно.', nvidiaSettings:'Подключение NVIDIA', aiProvider:'Модель для команды', aiConnected:'Подключено', aiMissing:'Нужен ключ API выбранного провайдера.', ai_key_or_model_rejected:'Провайдер отклонил ключ или модель.', geminiSettings:'Подключение Gemini', geminiKey:'Ключ Gemini API', geminiModel:'Модель', geminiReady:'Gemini подключён', geminiMissing:'Для команд нужен ключ Gemini API.', gemini_key_or_model_rejected:'Gemini отклонил ключ или модель.', ai_credentials_unavailable:'Не удалось получить сохранённый ключ Gemini.', exportFolder:'Папка сохранения', chooseFolder:'Выбрать папку', resetFolder:'Сбросить папку', browserDownloads:'Используется папка загрузок браузера.', folder_permission:'Разрешите запись в папку сохранения.', find_documents:'Найденные документы', find_people:'Найденные люди', add_person:'Добавить человека', export:'Сохранить файл', needsExact:'Укажите точное название или номер документа.', commandSaved:'Действие выполнено', illustration:'AI-иллюстрация', decorative_image_required:'Опишите декоративную иллюстрацию без подписи или печати.', preserveLayout:'Сохранить вёрстку', importText:'Извлечь редактируемый текст', layoutNotice:'Страницы сохраняются как фон. Поверх них можно добавлять таблицы, текст и QR.', layout_import_failed:'Не удалось восстановить вёрстку файла.', layout_converter_unavailable:'Конвертер DOCX недоступен.', pages:'Страницы', free:'Бесплатный доступ', editPerson:'Открыть карточку', sorting:'Сортировка', newest:'Сначала новые', byName:'По имени', byGroup:'По группе', manageTemplate:'Открыть шаблон', duplicate:'Дублировать', approveTemplate:'Утвердить шаблон', approved:'Утверждён', trial:'Пробная', grace:'Льготный период', archived:'Архивирована', organization:'Организация', director:'Руководитель', address:'Адрес', contacts:'Контакты', prefix:'Префикс номера', logo:'Логотип', users:'Пользователи', role:'Роль', owner:'Владелец', adminRole:'Администратор', editor:'Редактор', approver:'Согласующий', viewer:'Наблюдатель', revokeSessions:'Завершить сеансы', batchGroups:'Группы, по одной на строку', batchOverrides:'Даты по группам (Группа=ГГГГ-ММ-ДД)', batchDate:'Общая дата документа', batchAmount:'Сумма договора', resumeBatch:'Возобновить', formatText:'Форматирование', heading1:'Заголовок', heading2:'Подзаголовок', bullets:'Список', quote:'Цитата', pageBreak:'Разрыв страницы', design:'Варианты дизайна', variation:'Вариант', favorites:'Избранные шаблоны', favorite:'В избранное', unfavorite:'Убрать из избранного', filter:'Применить', category:'Категория', sheet:'Лист', importSkip:'Пропускать дубликаты', downloadErrors:'Скачать ошибки', aiHistory:'История AI', aiEdit:'Доработать через AI', aiContext:'Текст черновика будет передан настроенному AI-провайдеру.', telegramLink:'Привязать Telegram', telegramUnlink:'Отвязать Telegram', telegramOpen:'Открыть Telegram', automation:'Автоматизация', ruleTest:'Проверить правило', enable:'Включить', disable:'Выключить', runs:'Журнал запусков', onPerson:'При добавлении человека подготовить черновик из шаблона', allGroups:'Все группы', admin:'Панель владельца', docx:'Скачать DOCX', importDocx:'Импорт DOCX / HTML / PDF', docxNotice:'Будет импортирован текст. Макет и изображения не переносятся.', ai:'Forma AI', saveTemplate:'В шаблоны', batch:'Массовый выпуск', batches:'Партии', message:'Команда', send:'Подготовить', confirm:'Подтвердить',
      ai_unavailable:'Проверьте ключ и модель выбранного провайдера в настройках AI.', empty_group:'В этой группе нет людей.',
      group_required:'Укажите группу.', queued:'В очереди', completed:'Завершена', cancelled:'Отменена', blocked:'Заблокирована',
      pending:'Ожидают', zip:'Скачать ZIP', refresh:'Обновить'},
  en:{editorHome:'Back to documents', editorSettings:'Document settings', canvasMode:'Fixed layout canvas', flowMode:'Text document', previewPdf:'Preview PDF', openedPreview:'Open PDF', changeMode:'The document will be converted. Decorative elements may be removed and formatting and placement may change. Continue?', checkAi:'Test AI', aiReady:'Model responded', ai_unexpected_response:'The model returned an unexpected format. Try another model.', newTemplate:'Blank template', applyTemplate:'Apply template', templateChanges:'The template replaces the layout. You can undo this change.', create_template:'Save new template', aiAuto:'From the command', aiCanvas:'Editable layout', aiOutput:'Output', aiPromptExample:'For example: create an Atlas certificate with a blue frame, a name field and a signature line', openrouterSettings:'OpenRouter connection', ai_connection_failed:'The server could not connect to the provider.', ai_key_format:'Check the key format.', ai_key_rejected:'The provider rejected this key.', ai_provider_forbidden:'The provider denied access. Check account and model permissions.', ai_model_unavailable:'The model is unavailable. Check its name.', ai_rate_limited:'Provider rate limit. Try again later.', ai_credit_required:'The provider requires credits or a free model.', ai_request_rejected:'The model rejected the request parameters.', firstSetup:'Create the Atlas owner', setupHint:'First run. Set your email and a password of at least 12 characters.', invalid_account:'Use a valid email and at least 12 password characters.', studioAi:'AI in the editor', studioAsk:'For example: enlarge the heading and change the background color', applyChanges:'Apply changes', ai_layout_invalid:'Some changes are outside the page. Refine the request.', studioChanged:'The layout changed. Submit the request again.', nvidiaSettings:'NVIDIA connection', aiProvider:'Model for this command', aiConnected:'Connected', aiMissing:'The selected provider needs an API key.', ai_key_or_model_rejected:'The provider rejected the key or model.', geminiSettings:'Gemini connection', geminiKey:'Gemini API key', geminiModel:'Model', geminiReady:'Gemini is connected', geminiMissing:'Gemini API key required to run commands.', gemini_key_or_model_rejected:'Gemini rejected the key or model.', ai_credentials_unavailable:'The saved Gemini key is unavailable.', exportFolder:'Save folder', chooseFolder:'Choose folder', resetFolder:'Clear folder', browserDownloads:'Files use the browser download folder.', folder_permission:'Allow write access to the save folder.', find_documents:'Matching documents', find_people:'Matching people', add_person:'Add person', export:'Save file', needsExact:'Provide the exact title or document number.', commandSaved:'Action completed', illustration:'AI illustration', decorative_image_required:'Describe a decorative image without a signature or seal.', preserveLayout:'Preserve page layout', importText:'Extract editable text', layoutNotice:'Imported pages become backgrounds. Add editable tables, text and QR codes over them.', layout_import_failed:'The page layout could not be imported.', layout_converter_unavailable:'DOCX converter unavailable.', pages:'Pages', free:'Free access', editPerson:'Open profile', sorting:'Sort', newest:'Newest first', byName:'By name', byGroup:'By group', manageTemplate:'Open template', duplicate:'Duplicate', approveTemplate:'Approve template', approved:'Approved', trial:'Trial', grace:'Grace period', archived:'Archived', organization:'Organization', director:'Director', address:'Address', contacts:'Contacts', prefix:'Number prefix', logo:'Logo', users:'Users', role:'Role', owner:'Owner', adminRole:'Administrator', editor:'Editor', approver:'Approver', viewer:'Viewer', revokeSessions:'Sign out sessions', batchGroups:'Groups, one per line', batchOverrides:'Group dates (Group=YYYY-MM-DD)', batchDate:'Default document date', batchAmount:'Contract amount', resumeBatch:'Resume', formatText:'Formatting', heading1:'Heading', heading2:'Subheading', bullets:'List', quote:'Quote', pageBreak:'Page break', design:'Design variants', variation:'Variant', favorites:'Favorite templates', favorite:'Add to favorites', unfavorite:'Remove from favorites', filter:'Apply', category:'Category', sheet:'Sheet', importSkip:'Skip duplicates', downloadErrors:'Download errors', aiHistory:'AI history', aiEdit:'Revise with AI', aiContext:'The draft text will be sent to the configured AI provider.', telegramLink:'Link Telegram', telegramUnlink:'Unlink Telegram', telegramOpen:'Open Telegram', automation:'Automation', ruleTest:'Test rule', enable:'Enable', disable:'Disable', runs:'Run history', onPerson:'Create a draft from a template when a person is added', allGroups:'All groups', admin:'Platform administration', docx:'Download DOCX', importDocx:'Import DOCX / HTML / PDF', docxNotice:'Imports text. Layout and images are omitted.', ai:'Forma AI', saveTemplate:'Save as template', batch:'Batch issuance', batches:'Batches', message:'Prompt', send:'Prepare', confirm:'Confirm',
      ai_unavailable:'Check the selected provider’s key and model in AI settings.', empty_group:'This group is empty.',
      group_required:'Enter a group.', queued:'Queued', completed:'Completed', cancelled:'Cancelled', blocked:'Blocked',
      pending:'Pending', zip:'Download ZIP', refresh:'Refresh'},
  uz:{editorHome:'Hujjatlarga qaytish', editorSettings:'Hujjat sozlamalari', canvasMode:'Aniq joylashuvli kanvas', flowMode:'Matnli hujjat', previewPdf:'PDF ko‘rinishi', openedPreview:'PDF ochish', changeMode:'Rejim almashganda matn saqlanadi. Format va joylashuv o‘zgarishi mumkin. Davom etasizmi?', checkAi:'AI ni tekshirish', aiReady:'Model javob berdi', ai_unexpected_response:'Model kutilmagan shaklda javob berdi.', newTemplate:'Bo‘sh andoza', applyTemplate:'Andozani qo‘llash', templateChanges:'Andoza maketni almashtiradi. O‘zgarishni bekor qilish mumkin.', create_template:'Yangi andozani saqlash', aiAuto:'Buyruq bo‘yicha', aiCanvas:'Tahrirlanadigan maket', aiOutput:'Natija', aiPromptExample:'Masalan: ko‘k ramka, ism maydoni va imzo chizig‘i bilan Atlas sertifikatini yarat', openrouterSettings:'OpenRouter ulanishi', ai_connection_failed:'Server provayderga ulana olmadi.', ai_key_format:'Kalit formatini tekshiring.', ai_key_rejected:'Provayder kalitni rad etdi.', ai_provider_forbidden:'Provayder kirishni taqiqladi.', ai_model_unavailable:'Model mavjud emas.', ai_rate_limited:'So‘rovlar chegarasiga yetildi.', ai_credit_required:'Hisobni to‘ldiring yoki bepul modelni tanlang.', ai_request_rejected:'Model so‘rov parametrlarini rad etdi.', firstSetup:'Atlas egasini yaratish', setupHint:'Birinchi ishga tushirish. Email va kamida 12 belgili parol kiriting.', invalid_account:'Email va parolni tekshiring.', studioAi:'Muharrirdagi AI', studioAsk:'Masalan: sarlavhani kattalashtir va fon rangini o‘zgartir', applyChanges:'O‘zgarishlarni qo‘llash', ai_layout_invalid:'O‘zgarishlar sahifa chegarasidan tashqarida.', studioChanged:'Maket o‘zgardi. Buyruqni qayta yuboring.', nvidiaSettings:'NVIDIA ulanishi', aiProvider:'Buyruq modeli', aiConnected:'Ulangan', aiMissing:'Tanlangan provayder uchun API kaliti kerak.', ai_key_or_model_rejected:'Provayder kalit yoki modelni rad etdi.', geminiSettings:'Gemini ulanishi', geminiKey:'Gemini API kaliti', geminiModel:'Model', geminiReady:'Gemini ulangan', geminiMissing:'Buyruqlar uchun Gemini API kaliti kerak.', gemini_key_or_model_rejected:'Gemini kalit yoki modelni rad etdi.', ai_credentials_unavailable:'Gemini kalitini olishning iloji bo‘lmadi.', exportFolder:'Saqlash papkasi', chooseFolder:'Papkani tanlash', resetFolder:'Papkani tozalash', browserDownloads:'Fayllar brauzer yuklamalariga saqlanadi.', folder_permission:'Papkaga yozishga ruxsat bering.', find_documents:'Topilgan hujjatlar', find_people:'Topilgan odamlar', add_person:'Odam qo‘shish', export:'Faylni saqlash', needsExact:'Aniq nom yoki hujjat raqamini kiriting.', commandSaved:'Amal bajarildi', illustration:'AI rasmi', decorative_image_required:'Imzo yoki muhrsiz dekorativ rasmni tasvirlang.', preserveLayout:'Maketni saqlash', importText:'Tahrirlanadigan matnni olish', layoutNotice:'Sahifalar fon sifatida saqlanadi. Ustiga jadval, matn va QR qo‘shish mumkin.', layout_import_failed:'Hujjat maketini import qilib bo‘lmadi.', layout_converter_unavailable:'DOCX konverteri mavjud emas.', pages:'Sahifalar', free:'Bepul foydalanish', editPerson:'Kartani ochish', sorting:'Saralash', newest:'Yangilari avval', byName:'Ism bo‘yicha', byGroup:'Guruh bo‘yicha', manageTemplate:'Andozani ochish', duplicate:'Nusxalash', approveTemplate:'Andozani tasdiqlash', approved:'Tasdiqlangan', trial:'Sinov', grace:'Imtiyozli davr', archived:'Arxivlangan', organization:'Tashkilot', director:'Rahbar', address:'Manzil', contacts:'Aloqa', prefix:'Raqam prefiksi', logo:'Logotip', users:'Foydalanuvchilar', role:'Rol', owner:'Egasi', adminRole:'Administrator', editor:'Muharrir', approver:'Tasdiqlovchi', viewer:'Kuzatuvchi', revokeSessions:'Seanslarni tugatish', batchGroups:'Guruhlar, har qatorda bittadan', batchOverrides:'Guruh sanalari (Guruh=YYYY-MM-DD)', batchDate:'Hujjatning umumiy sanasi', batchAmount:'Shartnoma summasi', resumeBatch:'Davom ettirish', formatText:'Formatlash', heading1:'Sarlavha', heading2:'Kichik sarlavha', bullets:'Ro‘yxat', quote:'Iqtibos', pageBreak:'Sahifa uzilishi', design:'Dizayn variantlari', variation:'Variant', favorites:'Sevimli andozalar', favorite:'Sevimlilarga qo‘shish', unfavorite:'Sevimlilardan olib tashlash', filter:'Qo‘llash', category:'Toifa', sheet:'Varaq', importSkip:'Takrorlarni o‘tkazib yuborish', downloadErrors:'Xatolarni yuklab olish', aiHistory:'AI tarixi', aiEdit:'AI orqali tahrirlash', aiContext:'Qoralama matni sozlangan AI xizmatiga yuboriladi.', telegramLink:'Telegramni bog‘lash', telegramUnlink:'Telegramni uzish', telegramOpen:'Telegramni ochish', automation:'Avtomatlashtirish', ruleTest:'Qoidani tekshirish', enable:'Yoqish', disable:'O‘chirish', runs:'Ishga tushirish tarixi', onPerson:'Odam qo‘shilganda andozadan qoralama yaratish', allGroups:'Barcha guruhlar', admin:'Platforma boshqaruvi', docx:'DOCX yuklab olish', importDocx:'DOCX / HTML / PDF importi', docxNotice:'Matn import qilinadi. Maket va rasmlar saqlanmaydi.', ai:'Forma AI', saveTemplate:'Andoza sifatida saqlash', batch:'Ommaviy chiqarish', batches:'To‘plamlar', message:'Buyruq', send:'Tayyorlash', confirm:'Tasdiqlash',
      ai_unavailable:'AI sozlamalarida tanlangan provayder kaliti va modelini tekshiring.', empty_group:'Bu guruh bo‘sh.',
      group_required:'Guruhni kiriting.', queued:'Navbatda', completed:'Yakunlandi', cancelled:'Bekor qilindi', blocked:'Bloklandi',
      pending:'Kutilmoqda', zip:'ZIP yuklab olish', refresh:'Yangilash'}
};
for (const language of Object.keys(words)) Object.assign(words[language], workflowWords[language]);

words.ru.conversionLimit = 'Макет превышает лимиты холста. Разбейте крупный блок или таблицу и повторите.';
words.en.conversionLimit = 'The layout exceeds canvas limits. Split large blocks or tables and retry.';
words.uz.conversionLimit = 'Maket kanvas chegaralaridan oshdi. Yirik blok yoki jadvalni bo‘lib qayta urining.';

for (const [lang, labels] of Object.entries({ru:['До','После','Отклонить'],en:['Before','After','Discard'],uz:['Oldin','Keyin','Bekor qilish']})) {
  [words[lang].beforeEdit,words[lang].afterEdit,words[lang].discardEdit] = labels;
}

for (const lang of Object.keys(words)) words[lang].png = 'PNG · 300 DPI';

for (const [lang, labels] of Object.entries({
  ru:['На согласовании','На согласование','Утвердить документ','Вернуть в черновик'],
  en:['In review','Submit for review','Approve document','Return to draft'],
  uz:['Ko‘rib chiqilmoqda','Ko‘rib chiqishga yuborish','Hujjatni tasdiqlash','Qoralamaga qaytarish']
})) {
  [words[lang].review,words[lang].submitReview,words[lang].approveDocument,words[lang].returnDraft]=labels;
}

const extraCategories = {
  diploma:['Диплом','Diploma','Diplom'], directive:['Распоряжение','Directive','Farmoyish'],
  decision:['Решение','Decision','Qaror'], minutes:['Протокол','Minutes','Bayonnoma'],
  act:['Акт','Act','Dalolatnoma'], recommendation:['Рекомендация','Recommendation','Tavsiyanoma'],
  letter:['Официальное письмо','Official letter','Rasmiy xat'], application:['Заявление','Application','Ariza'],
  notification:['Уведомление','Notice','Bildirishnoma'], policy:['Положение','Policy','Nizom'],
  instruction:['Инструкция','Instruction','Yo‘riqnoma'], power_of_attorney:['Доверенность','Power of attorney','Ishonchnoma'],
  proposal:['Коммерческое предложение','Business proposal','Tijorat taklifi'], specification:['Техническое задание','Specification','Texnik topshiriq']
};
for (const [key, titles] of Object.entries(extraCategories)) {
  ['ru','en','uz'].forEach((lang,index) => { words[lang][key] = titles[index]; });
}

const icons = {
  home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  documents:'M6 2h8l4 4v16H6z M14 2v5h5 M9 12h6 M9 16h6',
  people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M22 21v-2a4 4 0 0 0-3-4 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 3a4 4 0 0 1 0 8',
  templates:'M3 3h18v18H3z M3 9h18 M9 9v12',
  archive:'M3 4h18v5H3z M5 9v11h14V9 M10 13h4',
  license:'M3 5h18v14H3z M3 10h18 M7 15h4',
  settings:'M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2 M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  create:'M12 5v14 M5 12h14', arrow:'M5 12h14 M13 6l6 6-6 6', menu:'M4 6h16 M4 12h16 M4 18h16',
  search:'M21 21l-4.5-4.5 M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  certificate:'M3 4h18v14H3z M7 8h10 M7 12h5 M14 18l2 3 2-3', monthly:'M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18'
};

const root = document.querySelector('#root');
let autosaveTimer;
let conflictForm;
let pendingCheckpoint;
const saveLabels = {
  ru:['Изменения не сохранены','Сохранение…','Ошибка сохранения','Конфликт версий','Повторить','Загрузить новую версию','Сохранить мои правки как копию'],
  en:['Unsaved changes','Saving…','Save failed','Version conflict','Retry','Load latest version','Save my changes as a copy'],
  uz:['Saqlanmagan o‘zgarishlar','Saqlanmoqda…','Saqlash xatosi','Versiyalar ziddiyati','Qayta urinish','Yangi versiyani yuklash','Nusxa sifatida saqlash'],
};
let editSequence = 0;
let saveRequest = null;
const state = {lang: localStorage.getItem('forma-lang') || 'ru', route:'home', user:null, dirty:false, offset:0};
const tr = (key) => words[state.lang]?.[key] ?? words.ru[key] ?? key;
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const svg = (key) => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key] ?? icons.documents}"/></svg>`;
const button = (key, action, className = '') => `<button type="button" class="${className}" data-action="${action}">${escape(tr(key))}</button>`;
const options = (list, selected, label = tr) => list.map((key) => `<option value="${escape(key)}" ${key === selected ? 'selected' : ''}>${escape(label(key))}</option>`).join('');
const languageNames = {ru:'Русский',uz:'O‘zbekcha',en:'English'};
const categories = ['reference','contract','certificate','order','invoice','other'];
const allCategories = [...categories,...Object.keys(extraCategories)];
const editable = () => ['owner','admin','editor'].includes(state.user.role) && ['active','trial','grace','free'].includes(state.user.license);
const issuable = () => ['owner','admin','approver'].includes(state.user.role) && ['active','trial','grace','free'].includes(state.user.license);
const number = (value) => new Intl.NumberFormat(state.lang).format(value);

async function api(path, method = 'GET', body) {
  const file = body instanceof File;
  const response = await fetch('/api/v1' + path, {method, body: file ? body : JSON.stringify(body),
    headers: body && !file ? {'Content-Type':'application/json'} : {}});
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const error = new Error(payload.code ?? payload.detail ?? 'error');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function notice(error) {
  const el = document.querySelector('#notice');
  if (!el) return;
  el.textContent = words[state.lang]?.[error.message] ?? tr('error');
  el.hidden = false;
}

function theme(value) {
  localStorage.setItem('forma-theme', value);
  document.documentElement.dataset.theme = value;
}

const providerLabels = {openrouter:'OpenRouter',gemini:'Gemini',nvidia:'NVIDIA'};
const providerOrder = Object.keys(providerLabels);
function selectedProvider(settings) {
  const saved = localStorage.getItem('forma-ai-provider');
  if (settings.providers[saved]?.configured) return saved;
  if (settings.providers[settings.default_provider]?.configured) return settings.default_provider;
  return providerOrder.find(key=>settings.providers[key]?.configured) ?? settings.default_provider;
}
const providerButtons = () => providerOrder.map(key => button(key+'Settings','gemini-settings:'+key)).join('');

function shell() {
  document.documentElement.lang = state.lang;
  if (!state.user) {
    root.innerHTML = `<main class="auth"><div class="brand">Forma<span>.</span></div><h1>${tr(state.firstSetup ? 'firstSetup' : 'login')}</h1>
      <p class="muted">${tr(state.firstSetup ? 'setupHint' : 'description')}</p><form id="login">
      <label>${tr('email')}<input required name="email" type="email" autocomplete="username"></label>
      <label>${tr('password')}<input required name="password" type="password" autocomplete="${state.firstSetup ? 'new-password' : 'current-password'}" ${state.firstSetup ? 'minlength="12" maxlength="256"' : ''}></label>
      <button class="primary">${tr(state.firstSetup ? 'firstSetup' : 'login')}</button></form><div id="notice" class="notice" role="alert" hidden></div>
      <label>${tr('language')}<select id="ui-language">${options(Object.keys(languageNames), state.lang, (key) => languageNames[key])}</select></label></main>`;
    return;
  }
  if (state.route === 'editor') {
    root.innerHTML = `<div class="editor-shell"><header class="editor-shell-header">
      ${button('editorHome','route:documents')}<div class="brand">Forma<span>.</span></div>
      <span class="muted">${escape(state.user.name)}</span>
      </header><main class="workspace editor-page"><div id="notice" class="notice" role="alert" hidden></div><div id="page"></div></main></div>`;
    return;
  }
  const nav = (key) => `<button class="nav-item ${state.route === key ? 'active' : ''}" data-action="route:${key}"
    ${state.route === key ? 'aria-current="page"' : ''}>${svg(key)}<span>${tr(key)}</span></button>`;
  root.innerHTML = `<div class="layout">
    <aside id="sidebar"><div class="brand">Forma<span>.</span></div>
      <div class="organization"><div class="org-mark">${state.logo ? `<img src="/api/v1/assets/${escape(state.logo)}" alt="">` : escape(state.user.name.slice(0, 1).toUpperCase())}</div>
      <div><strong>${escape(state.user.name)}</strong><small>${tr('workspace')}</small></div></div>
      <nav>${['home', ...(editable() ? ['ai'] : []), 'documents','templates','people','archive','batches','automation'].map(nav).join('')}</nav>
      <nav class="bottom-nav">${['organization','license','settings'].map(nav).join('')}${state.user.platform_admin ? `<a class="nav-item admin-link" href="/admin.html">${svg('settings')}<span>${tr('admin')}</span></a>` : ''}</nav></aside>
    <div class="content"><header><button class="icon-button menu" data-action="menu" aria-label="${tr('menu')}">${svg('menu')}</button>
      <form id="global-search">${svg('search')}<input name="q" type="search" aria-label="${tr('search')}" placeholder="${tr('search')}" value="${escape(state.q ?? '')}"></form>
      <button type="button" class="profile" data-action="route:settings" title="${escape(state.user.email)}">${escape(state.user.email.slice(0, 2).toUpperCase())}</button>
    </header><main class="workspace"><div id="notice" class="notice" role="alert" hidden></div><div id="page" aria-live="polite"></div></main></div>
  </div>`;
}

function heading(title, actions = '', description = '') {
  return `<div class="heading"><div><h1>${escape(title)}</h1>${description ? `<p class="muted">${escape(description)}</p>` : ''}</div><div class="actions">${actions}</div></div>`;
}

function documentList(rows) {
  if (!rows.length) return `<div class="empty">${tr('empty')}</div>`;
  return `<div class="rows">${rows.map((doc) => `<button class="document-row" data-action="open:${doc.id}">
    <span class="tile-icon">${svg(doc.category)}</span><span class="row-title"><strong>${escape(doc.title)}</strong><small>${escape(doc.number ?? tr(doc.category))}</small></span>
    <span class="status ${doc.status}">${tr(doc.status)}</span>${svg('arrow')}</button>`).join('')}</div>`;
}

const uploadDesignAsset=(file,format)=>api('/assets?format='+format,'POST',file);
const documentPayload=form=>{
  const fields=Object.fromEntries(new FormData(form));
  const rich = fields.mode==='flow' ? state.flow?.json()??null : null;
  const layout = fields.mode==='canvas' ? state.canvas?.()??null : null;
  return {...fields,person_id:fields.person_id||null,version:state.doc.version,
    body:fields.mode==='flow'?state.flow?.text()??state.doc.body??'':'',
    formatted:false,content:rich||layout ? FormaPatch.canonical(fields.mode,rich??layout) : null};
};

function templateGrid(templates) {
  if (!templates.length) return `<div class="empty">${tr('empty')}</div>`;
  return `<div class="template-grid">${templates.map((template) => `
    <article class="card"><div class="template-sheet ${template.mode}"><span></span><strong>${escape(template.titles[state.lang])}</strong><span></span></div>
    <div class="template-meta"><div><strong>${escape(template.titles[state.lang])}</strong><small>${tr(template.category)}</small></div>
    <div class="actions">${button(template.favorite ? 'unfavorite' : 'favorite',(template.favorite ? 'unfavorite:' : 'favorite:') + template.id)}
    ${template.version ? button('manageTemplate','manage-template:' + template.id) : ''}
    ${editable() ? button('duplicate','duplicate-template:' + template.id) + button('create','template:' + template.id) : ''}</div></div></article>`).join('')}</div>`;
}

function pagination(length) {
  return `<div class="actions">${state.offset > 0 ? button('back','prev') : ''}${length === 50 ? button('next','next') : ''}</div>`;
}

async function render(preserveEditorHistory = false) {
  clearTimeout(autosaveTimer);
  conflictForm = null;
  pendingCheckpoint=null;
  state.flow?.destroy();
  state.flow=null;
  shell();
  if (!state.user) return;
  const page = document.querySelector('#page');
  page.textContent = tr('loading');
  try {
    if (state.route === 'home') {
      const data = await api('/dashboard');
      state.templates = data.favorites;
      page.innerHTML = heading(tr('welcome'), editable() ? button('ai','route:ai') + button('create','new:other','primary') : '', tr('description')) +
        `<div class="stats">${['documents','people','templates','monthly'].map((key) => `<div class="card stat">
          <div class="stat-label">${svg(key)}${tr(key)}</div><strong>${number(data[key])}</strong></div>`).join('')}</div>
          ${editable() ? `<section><h2>${tr('quick')}</h2><div class="quick">${categories.map((key) => `<button class="card quick-item" data-action="new:${key}"><span class="tile-icon">${svg(key)}</span>${tr(key)}${svg('arrow')}</button>`).join('')}</div></section>` : ''}
          <section><div class="section-title"><h2>${tr('recent')}</h2>${button('all','route:documents')}</div>${documentList(data.recent)}</section>
          ${data.favorites.length ? `<section><h2>${tr('favorites')}</h2>${templateGrid(data.favorites)}</section>` : ''}`;
    } else if (['documents','archive'].includes(state.route)) {
      const rows = await api(`/documents?q=${encodeURIComponent(state.q ?? '')}&offset=${state.offset}${state.route === 'archive' ? '&archive=true' : ''}`);
      state.docs = rows;
      page.innerHTML = heading(tr(state.route), editable() ? button('create','new:other','primary') : '') + documentList(rows) + pagination(rows.length);
    } else if (state.route === 'people') {
      const filter = state.peopleFilter ?? {};
      const rows = await api('/people?' + new URLSearchParams({...filter,offset:state.offset}));
      page.innerHTML = heading(tr('people'), editable() ? button('import','import') + button('add','person','primary') : '') +
        `<form id="people-search" class="actions template-filter">
          <label>${tr('search')}<input name="q" type="search" value="${escape(filter.q)}"></label>
          <label>${tr('group')}<input name="group" value="${escape(filter.group)}"></label>
          <label>${tr('category')}<input name="category" value="${escape(filter.category)}"></label>
          <label>${tr('sorting')}<select name="order">${options(['recent','name','group'],filter.order ?? 'recent',key => tr({recent:'newest',name:'byName',group:'byGroup'}[key]))}</select></label>
          <button>${tr('filter')}</button></form>` +
        (rows.length ? `<div class="table-wrap"><table><thead><tr><th>${tr('name')}</th><th>${tr('group')}</th><th>${tr('email')}</th><th>${tr('category')}</th><th></th></tr></thead>
        <tbody>${rows.map((row) => `<tr><td>${escape(row.full_name)}</td><td>${escape(row.group_name)}</td><td>${escape(row.email)}</td><td>${escape(row.category)}</td>
        <td>${button('editPerson','edit-person:'+row.id)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${tr('empty')}</div>`) + pagination(rows.length);
    } else if (state.route === 'templates') {
      state.templates = await api('/templates');
      const filter = state.templateFilter ?? {};
      const visible = state.templates.filter((template) =>
        template.titles[state.lang].toLocaleLowerCase(state.lang).includes((filter.q ?? '').toLocaleLowerCase(state.lang)) &&
        (!filter.category || filter.category === template.category) && (!filter.mode || filter.mode === template.mode) &&
        (!filter.language || !template.language || filter.language === template.language));
      page.innerHTML = heading(tr('templates'), editable() ? button('newTemplate','new-template','primary') + button('importDocx','import-docx') : '') +
        `<form id="template-filter" class="actions template-filter">
          <label>${tr('search')}<input name="q" type="search" value="${escape(filter.q)}"></label>
          <label>${tr('category')}<select name="category"><option value="">—</option>${options(allCategories,filter.category)}</select></label>
          <label>${tr('mode')}<select name="mode"><option value="">—</option>${options(['flow','canvas'],filter.mode)}</select></label>
          <label>${tr('language')}<select name="language"><option value="">—</option>${options(Object.keys(languageNames),filter.language,key => languageNames[key])}</select></label>
          <button>${tr('filter')}</button></form>` + templateGrid(visible);
    } else if (state.route === 'editor') {
      const doc = state.doc;
      const [people,organization]=await Promise.all([
        doc.template?[]:api('/people?limit=100'),api('/organization').catch(()=>null)
      ]);
      state.editorLogo=organization?.logo??null;
      if (doc.person_id && !people.some((person) => person.id === doc.person_id)) people.push(await api('/people/' + doc.person_id));
      const locked = !editable() || doc.status !== 'draft';
      const disabled = locked ? 'disabled' : '';
      const fields = [`<label>${tr('title')}<input required maxlength="180" name="title" value="${escape(doc.title)}" ${disabled}></label>`,
        `<label>${tr('category')}<select name="category" ${disabled}>${options(allCategories,doc.category)}</select></label>`,
        `<label>${tr('language')}<select name="language" ${disabled}>${options(Object.keys(languageNames), doc.language, (key) => languageNames[key])}</select></label>`,
        `<label>${tr('mode')}<select name="mode" ${disabled}>${options(['flow','canvas'],doc.mode,key=>tr(key==='flow'?'flowMode':'canvasMode'))}</select></label>`,
        doc.template ? '' : `<label>${tr('person')}<select name="person_id" ${disabled}><option value="">${tr('none')}</option>${options(people.map((person) => person.id), doc.person_id, (id) => people.find((person) => person.id === id).full_name)}</select></label>`];
      page.innerHTML = heading(doc.title || tr('create'), [
        !locked ? button('previewPdf','preview-editor') : '',
        !locked ? `<span id="editor-png" ${doc.mode==='canvas'?'':'hidden'}>${button('png','export-png')}</span>` :
          doc.id && !doc.template && doc.mode==='canvas' ? `<a class="button" href="/api/v1/documents/${doc.id}/png">${tr('png')}</a>` : '',
        !doc.template && !locked ? button('saveTemplate','save-template') : '',
        !locked && doc.mode === 'canvas' ? button('applyTemplate','pick-template') : '',
        !doc.template && !locked && doc.id && doc.mode === 'canvas' && doc.layout ? button('design','design') + button('illustration','illustration') : '',
        doc.id ? (doc.template ? '' : `<a class="button" href="/api/v1/documents/${doc.id}/pdf">${tr('pdf')}</a>`) + button('versions','versions') : '',
        doc.template && issuable() && doc.status === 'draft' ? button('approveTemplate','approve-template') : '',
        !locked ? `<span id="editor-docx" ${doc.mode==='flow'?'':'hidden'}>${button('docx','export-docx')}</span>` :
          !doc.template && doc.id && doc.mode==='flow' ? `<a class="button" href="/api/v1/documents/${doc.id}/docx">${tr('docx')}</a>` : '',
        !doc.template && doc.id && editable() && doc.status==='draft' ? button('submitReview','document-status:review') : '',
        !doc.template && issuable() && doc.status==='review' ? button('approveDocument','document-status:approved') : '',
        !doc.template && issuable() && ['review','approved'].includes(doc.status) ? button('returnDraft','document-status:draft') : '',
        !doc.template && issuable() && doc.id && ['draft','approved'].includes(doc.status) ? button('issue','issue') : '',
        !doc.template && issuable() && editable() && doc.id && doc.status === 'draft' ? button('batch','batch') : '',
        issuable() && doc.status === 'issued' ? button('revoke','revoke') : '',
        locked ? '' : `<button class="primary" form="document-form">${tr('save')}</button>`
      ].join('')) + `<form id="document-form" class="editor">
        <div class="editor-meta"><span id="editor-version" class="status ${doc.status}">${tr(doc.status)}${doc.version ? ' · ' + tr('version') + ' ' + doc.version : ''}</span>
          <span id="editor-save-state" role="status"></span>${fields[3]}<div id="editor-save-actions" class="actions" hidden></div>
          <details class="editor-document-details"><summary>${tr('editorSettings')}</summary><div class="card editor-settings">${fields.filter((_,index)=>index!==3).join('')}</div></details></div>
        <div class="paper-zone"><div id="${doc.mode==='canvas'?'studio':'flow-studio'}"></div></div></form><div id="history"></div>`;
      if (state.dirty || doc.id) saveStatus(state.dirty ? 0 : 'saved');
      if (!preserveEditorHistory) state.editorHistory = null;
      let versioned=doc;
      if (doc.content_json) {
        const value=FormaPatch.legacy(FormaPatch.validate(JSON.parse(doc.content_json)));
        versioned={...doc,[doc.mode==='canvas'?'layout':'rich']:value};
      }
      mountDocumentEditor(page.querySelector('.paper-zone'),versioned,locked);
      if (!locked) {
        const ai = await api('/ai/settings').catch(() => null);
        if (page.isConnected && ai) {
          state.gemini = ai;
          const selected = selectedProvider(ai);
          page.querySelector('#document-form').insertAdjacentHTML('afterend',`<details class="editor-ai card"><summary>${tr('studioAi')}</summary><form id="canvas-ai-form" class="canvas-chat"><p class="muted">${tr('aiContext')}</p>
            <label>${tr('message')}<textarea name="message" rows="2" required maxlength="2000" placeholder="${tr('studioAsk')}"></textarea></label>
            <p class="muted" data-editor-ai-status>${tr(ai.providers[selected].configured?'aiConnected':'aiMissing')}</p>
            <div class="actions"><label>${tr('aiProvider')}<select name="provider">
              ${options(providerOrder,selected,key => providerLabels[key])}</select></label>
              <button class="primary">${tr('send')}</button>${button('checkAi','check-ai')}</div>
            ${ai.can_configure ? `<div class="actions">${providerButtons()}</div>` : ''}
          </form></details>`);
        }
      }
    } else if (state.route === 'ai') {
      const [history,gemini] = await Promise.all([api('/ai/history'),api('/ai/settings')]);
      const providers = gemini.providers;
      const selected = selectedProvider(gemini);
      const configure = gemini.can_configure ? providerButtons() : '';
      state.gemini = gemini;
      page.innerHTML = heading(tr('ai'),configure) + `<p class="muted" id="ai-connection-state">${tr(providers[selected].configured ? 'aiConnected' : 'aiMissing')}</p><form id="ai-form" class="card details">${state.aiTarget ? `<p>${escape(state.aiTarget.title)}</p>
        <p class="muted">${tr('aiContext')}</p>` : ''}<label>${tr('message')}
        <textarea name="message" rows="6" required maxlength="4000" placeholder="${tr('aiPromptExample')}"></textarea></label>
        <label>${tr('aiOutput')}<select name="output_mode"><option value="auto">${tr('aiAuto')}</option><option value="canvas">${tr('aiCanvas')}</option><option value="template">${tr('templates')}</option></select></label><label>${tr('language')}
        <select name="language">${options(Object.keys(languageNames), state.lang, (key) => languageNames[key])}</select></label>
        <label>${tr('aiProvider')}<select name="provider" id="ai-provider">${options(providerOrder,selected,key => {
          const display = providerLabels[key];
          return providers[key].model ? display + ' · ' + providers[key].model : display;
        })}</select></label>
        <div class="actions"><button class="primary" ${providers[selected].configured ? '' : 'disabled'}>${tr('send')}</button>${button('checkAi','check-ai')}</div></form>
        <section><h2>${tr('aiHistory')}</h2>${history.length ? `<div class="rows">${history.map((item) => `<div class="document-row">
          <div class="row-title"><strong>${escape(item.title)}</strong><small>${escape(item.prompt)}</small></div>
          ${item.document_id ? button('preview','open:'+item.document_id) : !item.expired && editable() ? button('preview','ai-history:'+item.id) : ''}
          </div>`).join('')}</div>` : `<div class="empty">${tr('empty')}</div>`}</section>`;
      state.aiHistory = history;
    } else if (state.route === 'batches') {
      const rows = await api('/batches?offset=' + state.offset);
      page.innerHTML = heading(tr('batches'), button('refresh','retry')) + (rows.length ? `<div class="rows">${rows.map((row) =>
        `<button class="document-row" data-action="batch-details:${row.id}"><span class="row-title">${escape(row.id)}</span>
        <span class="status">${tr(row.status)}</span>${svg('arrow')}</button>`).join('')}</div>` : `<div class="empty">${tr('empty')}</div>`) + pagination(rows.length);
    } else if (state.route === 'automation') {
      const rules = await api('/automations');
      page.innerHTML = heading(tr('automation'), editable() ? button('add','add-rule','primary') : '', tr('onPerson')) +
        (rules.length ? `<div class="rows">${rules.map((rule) => `<div class="document-row"><div class="row-title"><strong>${escape(rule.name)}</strong>
          <small>${escape(rule.group_name || tr('allGroups'))}</small></div><div class="actions">
          ${editable() ? button('ruleTest','test-rule:'+rule.id) : ''}
          ${editable() && rule.tested ? button(rule.enabled ? 'disable' : 'enable',(rule.enabled ? 'disable-rule:' : 'enable-rule:')+rule.id) : ''}
          ${button('runs','rule-runs:'+rule.id)}</div></div>`).join('')}</div>` : `<div class="empty">${tr('empty')}</div>`);
    } else if (state.route === 'organization') {
      const data = await api('/organization');
      const manager = ['owner','admin'].includes(state.user.role);
      const manage = manager && editable();
      const users = manager ? await api('/organization/users') : [];
      state.orgProfile = data;
      const roles = ['admin','editor','approver','viewer'];
      const roleName = (role) => tr(role === 'admin' ? 'adminRole' : role);
      page.innerHTML = heading(tr('organization')) + `<form class="card details" id="organization-form">
        ${[['name','title',120],['director','director',150],['address','address',250],['contacts','contacts',200],['number_prefix','prefix',16]].map(([key,label,max]) =>
          `<label>${tr(label)}<input name="${key}" value="${escape(data[key])}" maxlength="${max}" ${manage ? '' : 'disabled'} ${key === 'name' ? 'required' : ''}></label>`).join('')}
        ${data.logo ? `<img class="organization-logo" src="/api/v1/assets/${escape(data.logo)}" alt="${tr('logo')}">` : ''}
        ${manage ? `<label>${tr('logo')}<input name="logo" type="file" accept="image/png,image/jpeg"></label>
        <button class="primary">${tr('save')}</button>` : ''}</form>
        ${manager ? `<section><div class="section-title"><h2>${tr('users')}</h2>${manage ? button('add','org-add-user','primary') : ''}</div>
        <div class="rows">${users.map((entry) => `<div class="document-row"><span class="row-title"><strong>${escape(entry.email)}</strong>
          <small>${roleName(entry.role)}</small></span>
          ${manage && state.user.role === 'owner' && entry.role !== 'owner' ? `<select class="role-picker" data-org-role="${entry.id}"
            aria-label="${tr('role')} · ${escape(entry.email)}">${options(roles,entry.role,roleName)}</select>` : ''}
          ${entry.role !== 'owner' && (entry.role !== 'admin' || state.user.role === 'owner') ? button('revokeSessions','org-revoke:'+entry.id) : ''}
          </div>`).join('')}</div></section>` : ''}`;
    } else if (state.route === 'license') {
      const data = await api('/license');
      const billingNote={
        ru:'Сейчас Forma Atlas работает бесплатно. Подключение оплаты запланировано.',
        en:'Forma Atlas is currently free. Billing integration is planned.',
        uz:'Forma Atlas hozir bepul. To‘lov tizimini ulash rejalashtirilgan.',
      }[state.lang];
      page.innerHTML = heading(tr('license')) + `<dl class="card details"><dt>${tr('status')}</dt><dd>${tr(data.status)}</dd>
        ${data.billing_enabled ? `<dt>${tr('expires')}</dt><dd>${escape(new Intl.DateTimeFormat(state.lang,{dateStyle:'long',timeZone:'Asia/Tashkent'}).format(new Date(data.status === 'grace' ? data.grace_until : data.expires_at)))}</dd>` : ''}</dl>` + (!data.billing_enabled ? `<p class="muted">${escape(billingNote)}</p>` : '');
    } else {
      const telegram = await api('/telegram');
      await FormaFiles.ready;
      page.innerHTML = heading(tr('settings'), button('logout','logout')) + `<div class="card details"><p>${escape(state.user.email)}</p>
        <label>${tr('theme')}<select id="ui-theme">${options(['system','light','dark'], localStorage.getItem('forma-theme') || 'system')}</select></label>
        <label>${tr('language')}<select id="ui-language">${options(Object.keys(languageNames), state.lang, (key) => languageNames[key])}</select></label>
        <h2>${tr('exportFolder')}</h2><p>${escape(FormaFiles.name() || tr('browserDownloads'))}</p>
        ${FormaFiles.supported() ? button('chooseFolder','choose-folder') + (FormaFiles.name() ? button('resetFolder','clear-folder') : '') : ''}
        ${telegram.configured ? button(telegram.linked ? 'telegramUnlink' : 'telegramLink',telegram.linked ? 'telegram-unlink' : 'telegram-link') : ''}</div>`;
    }
  } catch (error) {
    if (page !== document.querySelector('#page')) return;
    if (error.status === 401) state.user = null;
    if (!state.user) return shell();
    page.innerHTML = button('retry','retry');
    notice(error);
  }
}

async function previewEditorPdf(payload, endpoint) {
  const response=endpoint?await fetch(endpoint):await fetch('/api/v1/documents/preview',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
  });
  if (!response.ok) throw Error((await response.json()).code??'error');
  const blob=await response.blob(),url=URL.createObjectURL(blob);
  showDialog(tr('previewPdf'),`<div class="document-preview pdf-pages" aria-label="${tr('previewPdf')}" aria-busy="true"></div>
    <a class="button" href="${url}" target="_blank" rel="noopener">${tr('openedPreview')}</a>`);
  const dialog=document.querySelector('dialog');
  dialog.classList.add('preview-dialog');
  let loading, observer;
  dialog.addEventListener('close',()=>{
    observer?.disconnect();
    loading?.destroy().catch(()=>{});
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  },{once:true});
  const viewer=dialog.querySelector('.pdf-pages');
  try {
    const {getDocument,GlobalWorkerOptions}=await import('/vendor/pdf.min.mjs');
    const data=await blob.arrayBuffer();
    if (!dialog.open || !dialog.isConnected) return;
    GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs';
    loading=getDocument({data,useSystemFonts:false,isEvalSupported:false});
    const pdf=await loading.promise;
    async function display(number, sheet) {
      const page=await pdf.getPage(number);
      const viewport=page.getViewport({scale:1});
      const width=Math.min(viewport.width,viewer.clientWidth-24)*Math.min(devicePixelRatio,2);
      const rendered=page.getViewport({scale:width/viewport.width});
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(rendered.width);
      canvas.height=Math.ceil(rendered.height);
      canvas.setAttribute('aria-label',tr('pages')+' '+number+' / '+pdf.numPages);
      await page.render({canvas,viewport:rendered}).promise;
      sheet.replaceChildren(canvas);
    }
    observer=new IntersectionObserver(entries=>{
      for (const entry of entries) if (entry.isIntersecting) {
        observer.unobserve(entry.target);
        display(Number(entry.target.dataset.page),entry.target).catch(()=>{
          if (dialog.open) entry.target.textContent=tr('error');
        });
      }
    },{root:viewer,rootMargin:'250px'});
    for (let number=1;number<=pdf.numPages;number++) {
      const sheet=document.createElement('div');
      sheet.className='pdf-sheet';
      sheet.dataset.page=number;
      viewer.append(sheet);
      observer.observe(sheet);
    }
    viewer.setAttribute('aria-busy','false');
  } catch {
    if (dialog.open) viewer.textContent=tr('error');
  }
}

function saveStatus(status) {
  const indicator = document.querySelector('#editor-save-state');
  const actions = document.querySelector('#editor-save-actions');
  if (!indicator || !actions) return;
  const labels = saveLabels[state.lang] ?? saveLabels.ru;
  indicator.textContent = status === 'saved' ? tr('saved') : labels[status];
  actions.innerHTML = status === 2
    ? `<button type="button" data-action="retry-save">${labels[4]}</button>`
    : status === 3 ? `<button type="button" data-action="reload-draft">${labels[5]}</button>
      <button type="button" data-action="copy-draft">${labels[6]}</button>` : '';
  actions.hidden = !actions.innerHTML;
}

function mountDocumentEditor(zone, doc, locked = false) {
  state.flow?.destroy();
  state.canvas=null;
  state.flow=null;
  const mount=document.createElement('div');
  zone.replaceChildren(mount);
  const restore = model => {
    const value=FormaPatch.legacy(model), form=zone.closest('form');
    form.elements.mode.value=model.mode;
    mountDocumentEditor(zone,{...state.doc,mode:model.mode,layout:model.mode==='canvas'?value:null,
      rich:model.mode==='flow'?value:null,rendered_layout:null,rendered_rich:null});
    markEdited();
  };
  const mode=doc.mode;
  const editor=mode==='canvas'?FormaStudio:FormaFlow;
  const handle=editor.mount(mount,{...doc,orgLogo:state.editorLogo},state.lang,locked,markEdited,uploadDesignAsset,notice,state.editorHistory,restore);
  if (mode==='canvas') state.canvas=handle;
  else state.flow=handle;
  state.editorHistory=handle.history;
  const png=document.querySelector('#editor-png');
  if (png) png.hidden=mode!=='canvas';
  const docx=document.querySelector('#editor-docx');
  if (docx) docx.hidden=mode!=='flow';
}

function markEdited(checkpoint) {
  pendingCheckpoint=checkpoint??pendingCheckpoint;
  state.dirty = true;
  editSequence++;
  const form = document.querySelector('#document-form');
  if (conflictForm && conflictForm === form) return;
  saveStatus(0);
  clearTimeout(autosaveTimer);
  if (!state.doc?.id || state.doc.status !== 'draft') return;
  autosaveTimer = setTimeout(() => {
    const form = document.querySelector('#document-form');
    if (!form || state.route !== 'editor' || !state.dirty || !form.checkValidity()) return;
    saveDocument(form, false).catch(notice);
  }, 1500);
}

async function saveDocument(form, manual, copy = false) {
  clearTimeout(autosaveTimer);
  if (saveRequest) {
    await saveRequest;
    return saveDocument(form, manual, copy);
  }
  if (!form.isConnected || (!manual && !state.dirty) || (conflictForm === form && !copy)) return;
  const current = state.doc;
  const sequence = editSequence;
  const payload = {...documentPayload(form),checkpoint:pendingCheckpoint??(manual?'manual':'autosave')};
  const key = copy ? null : current.id;
  saveStatus(1);
  const pending = api((current.template ? '/templates' : '/documents') + (key ? '/' + key : ''),key ? 'PATCH' : 'POST',payload);
  saveRequest = pending;
  try {
    const saved = await pending;
    if (form.isConnected && state.doc === current) {
      state.doc = current.template ? {...saved,template:true} : saved;
      state.dirty = editSequence !== sequence;
      if (!state.dirty) pendingCheckpoint=null;
      conflictForm = null;
      if (!state.dirty && manual && !key) await render(true);
      const heading=document.querySelector('.editor-page #page > .heading h1');
      if (heading) heading.textContent=saved.title;
      const badge = document.querySelector('#editor-version');
      if (badge) badge.textContent = tr(saved.status) + ' · ' + tr('version') + ' ' + saved.version;
      if (state.dirty) markEdited();
      else saveStatus('saved');
    }
  } catch (error) {
    if (form.isConnected && state.doc === current) {
      clearTimeout(autosaveTimer);
      if (error.status === 409 && key) conflictForm = form;
      saveStatus(conflictForm === form ? 3 : 2);
    }
    throw error;
  } finally {
    if (saveRequest === pending) saveRequest = null;
  }
}

function navigate(route) {
  if (state.dirty && !confirm(tr('unsaved'))) return false;
  clearTimeout(autosaveTimer);
  state.dirty = false;
  state.route = route;
  state.offset = 0;
  render();
  return true;
}

function openNew(category, template) {
  if (state.dirty && !confirm(tr('unsaved'))) return;
  state.doc = {title:template?.titles[state.lang] ?? tr(category), category, language:template?.language ?? state.lang,
    body:template?.bodies[state.lang] ?? '', layout:template?.layouts?.[state.lang] ?? template?.layout ?? null, rich:template?.rich??null, formatted:template?.formatted ?? false, mode:template?.mode ?? (category === 'certificate' ? 'canvas' : 'flow'), status:'draft'};
  state.dirty = false;
  navigate('editor');
}

function importMapping(active = 0) {
  const sheets = state.importSheets;
  const sheet = sheets[active];
  const fields = {full_name:'name',group_name:'group',email:'email',category:'category'};
  showDialog(tr('import'), `<form id="import-mapping">
    ${sheets.length > 1 ? `<label>${tr('sheet')}<select name="sheet" id="import-sheet">
      ${sheets.map((item,index) => `<option value="${index}" ${index === active ? 'selected' : ''}>${escape(item.name)}</option>`).join('')}</select></label>` : ''}
    ${Object.entries(fields).map(([field,key]) => `<label>${tr(key)}<select name="${field}" ${field === 'full_name' ? 'required' : ''}>
      <option value="">—</option>${sheet.columns.map((column,index) => column ? `<option value="${index}" ${column.toLowerCase().trim() === field ? 'selected' : ''}>${escape(column)}</option>` : '').join('')}
      </select></label>`).join('')}
    <p class="muted">${tr('importSkip')}</p><button class="primary">${tr('preview')}</button></form>`);
  state.importActive = active;
}

function showAiPreview(plan) {
  if (plan.action === 'batch') {
    return showDialog(tr('batch'),`<p>${tr('people')} · ${number(plan.count)}</p>
      <ul>${plan.sample.map(name => '<li>'+escape(name)+'</li>').join('')}</ul>
      ${plan.missing ? `<p>${tr('unfilled_variable')} · ${number(plan.missing)}</p>` : button('confirm','launch-batch:'+plan.id,'primary')}`);
  }
  if (plan.action === 'clarify') return showDialog(tr('ai'),`<p>${escape(plan.message)}</p>`);
  if (plan.results) {
    const rows = plan.results.map(item => `<div class="document-row"><div class="row-title">
      <strong>${escape(item.title)}</strong><small>${escape(item.detail)}</small></div>
      ${button('preview',(plan.action === 'find_people' ? 'edit-person:' : 'open:')+item.id)}</div>`).join('');
    return showDialog(tr(plan.action),(plan.needs_exact ? `<p>${tr('needsExact')}</p>` : '') + (rows || `<p>${tr('empty')}</p>`));
  }
  if (plan.action) return showDialog(tr(plan.action),`<p>${escape(plan.title)}</p>
    ${plan.action === 'export' ? `<p>${escape(plan.format.toUpperCase())}</p>` : ''}
    ${button('confirm','ai-confirm:'+plan.id,'primary')}`);
  showDialog(tr('preview'), `<h3>${escape(plan.document.title)}</h3>
    ${plan.document.layout ? '<div id="generated-canvas-preview"></div>' : `<pre>${escape(plan.document.body)}</pre>`}
    ${button(plan.destination==='template'?'create_template':'confirm','ai-confirm:' + plan.id,'primary')}`);
  if (plan.document.layout) FormaStudio.mount(document.querySelector('#generated-canvas-preview'),plan.document,state.lang,true,() => {});
}

function showEditorProposal(message, proposal) {
  showDialog(tr('studioAi'),`<p>${escape(message)}</p>
    <div class="actions">
      <button type="button" data-action="compare-ai:before" aria-pressed="false">${tr('beforeEdit')}</button>
      <button type="button" data-action="compare-ai:after" aria-pressed="true">${tr('afterEdit')}</button>
    </div><div id="ai-canvas-preview"></div>
    <div class="actions">${button('applyChanges','apply-canvas-ai','primary')}${button('discardEdit','discard-ai')}</div>`);
  proposal.preview=document.querySelector('#ai-canvas-preview');
  state.canvasProposal=proposal;
  renderProposal(proposal,false);
  proposal.preview.closest('dialog').addEventListener('close',()=>proposal.reader?.destroy(),{once:true});
}

function renderProposal(proposal, before) {
  proposal.reader?.destroy();
  if (proposal.flow) {
    const rich=before?JSON.parse(proposal.before):proposal.rich;
    proposal.reader=FormaFlow.mount(proposal.preview,{rich},state.lang,true,()=>{});
  } else {
    const layout=before?JSON.parse(proposal.before):proposal.layout;
    FormaStudio.mount(proposal.preview,{layout,preview_page:proposal.page},state.lang,true,()=>{});
  }
}

function showDialog(title, content) {
  document.querySelector('dialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<div class="section-title"><h2>${escape(title)}</h2>${button('close','close')}</div>
    <div class="dialog-notice notice" role="alert" hidden></div>${content}`;
  root.append(dialog);
  dialog.showModal();
}

root.addEventListener('click', async (event) => {
  const download = event.target.closest('a[href^="/api/v1/"]');
  if (download && /\/(pdf|docx|png|zip)(?:\?|$)/.test(download.getAttribute('href')) && FormaFiles.name()) {
    event.preventDefault();
    try {
      const name = await FormaFiles.save(download.getAttribute('href'));
      showDialog(tr('saved'),`<p>${escape(name)}</p>`);
    } catch (error) { notice(error); }
    return;
  }
  const control = event.target.closest('[data-action]');
  if (!control || control.disabled) return;
  const [action, key] = control.dataset.action.split(':');
  control.disabled = true;
  try {
    if (action === 'route') { state.q = ''; state.aiTarget = null; navigate(key); }
    if (action === 'menu') document.querySelector('#sidebar').classList.toggle('shown');
    if (action === 'retry') render();
    if (action === 'next' || action === 'prev') { state.offset += action === 'next' ? 50 : -50; render(); }
    if (action === 'new') {
      const template = key === 'reference' ? (await api('/templates')).find(item => item.id === 'atlas-reference') : null;
      openNew(key,template);
    }
    if (action === 'new-template') {
      state.doc = {title:tr('newTemplate'),template:true,category:'other',language:state.lang,body:'',
        mode:'canvas',layout:{width:210,height:297,background:'#ffffff',elements:[],pages:[]},status:'draft'};
      state.dirty=false;
      navigate('editor');
    }
    if (action === 'pick-template') {
      state.layoutTemplates = (await api('/templates')).filter(item=>item.mode==='canvas');
      showDialog(tr('applyTemplate'), `<form id="apply-template-form">
        <label>${tr('templates')}<select name="template_id" required>
          ${options(state.layoutTemplates.map(t=>t.id),'',id=>state.layoutTemplates.find(t=>t.id===id).titles[state.lang])}</select></label>
        <p>${tr('templateChanges')}</p><button class="primary">${tr('preview')}</button>
      </form>`);
    }
    if (action === 'favorite' || action === 'unfavorite') {
      await api('/templates/'+key+'/favorite','PUT',{favorite:action === 'favorite'});
      await render();
    }
    if (action === 'template') {
      const template = state.templates.find((item) => item.id === key);
      openNew(template.category, template);
    }
    if (action === 'open' || action === 'manage-template' || action === 'duplicate-template') {
      if (state.dirty && !confirm(tr('unsaved'))) return;
      const template = action !== 'open';
      const id = action === 'duplicate-template'
        ? (await api('/templates/'+key+'/duplicate?language='+state.lang,'POST')).id : key;
      const loaded = await api((template ? '/templates/' : '/documents/') + id);
      state.doc = template ? {...loaded,template:true} : loaded;
      state.dirty = false;
      navigate('editor');
    }
    if (action === 'org-add-user') {
      const roles = state.user.role === 'owner' ? ['viewer','approver','editor','admin'] : ['viewer','approver','editor'];
      showDialog(tr('users'), `<form id="organization-user">
        <label>${tr('email')}<input name="email" type="email" required></label>
        <label>${tr('password')}<input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="256" required></label>
        <label>${tr('role')}<select name="role">${options(roles,'viewer',role => tr(role === 'admin' ? 'adminRole' : role))}</select></label>
        <button class="primary">${tr('add')}</button></form>`);
    }
    if (action === 'org-revoke' && confirm(tr('revokeSessions') + '?')) {
      await api('/organization/users/'+key+'/revoke-sessions','POST');
      await render();
    }
    if (action === 'telegram-link') {
      const result = await api('/telegram/link','POST');
      showDialog(tr('telegramLink'), `<a class="button" href="${escape(result.url)}" target="_blank" rel="noopener noreferrer">${tr('telegramOpen')}</a>`);
    }
    if (action === 'telegram-unlink') { await api('/telegram/link','DELETE'); await render(); }
    if (action === 'logout') { await api('/auth/logout','POST'); state.user = null; state.route = 'home'; render(); }
    if (action === 'close') control.closest('dialog').close();
    if (action === 'person' || action === 'edit-person') {
      const person = action === 'edit-person' ? await api('/people/'+key) : null;
      const disabled = editable() ? '' : 'disabled';
      state.personId = person?.id;
      showDialog(person?.full_name ?? tr('add'), `<form id="person-form">
        <label>${tr('name')}<input name="full_name" value="${escape(person?.full_name)}" required maxlength="250" ${disabled}></label>
        <label>${tr('group')}<input name="group_name" value="${escape(person?.group_name)}" maxlength="120" ${disabled}></label>
        <label>${tr('email')}<input name="email" value="${escape(person?.email)}" type="email" ${disabled}></label>
        <label>${tr('category')}<input name="category" value="${escape(person?.category ?? 'student')}" maxlength="80" ${disabled}></label>
        ${editable() ? `<button class="primary">${tr('save')}</button>` : ''}</form>`);
    }
    if (action === 'import') showDialog(tr('import'), `<form id="import-form"><p class="muted">${tr('importHelp')}</p>
      <input type="file" name="file" accept=".csv,.xlsx" required aria-label="${tr('import')}"><button class="primary">${tr('preview')}</button></form>`);
    if (action === 'batch' && state.dirty) {
      const output = document.querySelector('#notice');
      output.textContent = tr('save');
      output.hidden = false;
    }
    if (action === 'batch' && !state.dirty) showDialog(tr('batch'), `<form id="batch-form">
      <label>${tr('batchGroups')}<textarea name="groups" required maxlength="2000"></textarea></label>
      <label>${tr('batchDate')}<input name="date" type="date"></label>
      <label>${tr('batchAmount')}<input name="amount" maxlength="120"></label>
      <label>${tr('batchOverrides')}<textarea name="overrides" maxlength="2400"></textarea></label>
      <button class="primary">${tr('preview')}</button></form>`);
    if (action === 'launch-batch') { await api('/batches','POST',{id:key}); navigate('batches'); }
    if (action === 'resume-batch') { await api('/batches/' + key + '/resume','POST'); await render(); }
    if (action === 'cancel-batch' && confirm(tr('cancel') + '?')) { await api('/batches/' + key + '/cancel','POST'); await render(); }
    if (action === 'batch-details') {
      const batch = await api('/batches/' + key);
      const links = Array.from({length:Math.ceil((batch.counts.issued ?? 0) / 100)}, (_, index) =>
        `<a class="button" href="/api/v1/batches/${key}/zip?offset=${index * 100}">${tr('zip')} ${index + 1}</a>`).join('');
      showDialog(tr('batch'), `<p>${tr(batch.status)}</p><dl>${Object.entries(batch.counts).map(([status, count]) =>
        `<dt>${tr(status)}</dt><dd>${number(count)}</dd>`).join('')}</dl><div class="actions">${links}
        ${batch.status === 'queued' && issuable() ? button('cancel','cancel-batch:' + key) : ''}
        ${batch.status === 'blocked' && issuable() ? button('resumeBatch','resume-batch:' + key) : ''}</div>
        ${Object.entries(batch.errors).map(([code,count]) => `<p>${escape(tr(code))} · ${number(count)}</p>`).join('')}`);
    }
    if (action === 'ai-edit') {
      const target = state.doc;
      if (!state.dirty) { state.aiTarget = target; navigate('ai'); }
      else {
        const output = document.querySelector('#notice');
        output.textContent = tr('save');
        output.hidden = false;
      }
    }
    if (action === 'design' || action === 'illustration') {
      if (state.dirty) {
        const output = document.querySelector('#notice');
        output.textContent = tr('save');
        output.hidden = false;
      } else showDialog(tr(action), `<form id="${action}-form">
        <label>${tr('message')}<textarea name="message" maxlength="2000" required></textarea></label>
        <button class="primary">${tr('send')}</button></form>`);
    }
    if (action === 'ai-history') {
      const plan = state.aiHistory.find((item) => item.id === key);
      showAiPreview(plan);
    }
    if (action === 'export-png' || action === 'export-docx') {
      const form=document.querySelector('#document-form');
      if (!form.reportValidity()) return;
      const destination=await FormaFiles.permittedFolder();
      const format=action.slice(7);
      const page=state.canvas?state.canvas.page()+1:1;
      const response=await fetch('/api/v1/documents/export-'+format+'?page='+page,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(documentPayload(form))
      });
      if (!response.ok) throw Error((await response.json()).code??'error');
      const filename=format==='png'?'forma-page-'+page+'.png':'forma.docx';
      const blob=await response.blob();
      if (destination) {
        const savedName=await FormaFiles.write(blob,filename,destination);
        showDialog(tr('saved'),`<p>${escape(savedName)}</p>`);
        return;
      }
      const link=document.createElement('a');
      link.download=filename;
      link.href=URL.createObjectURL(blob);
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    }
    if (action === 'preview-editor') {
      const form=document.querySelector('#document-form');
      if (!form.reportValidity()) return;
      await previewEditorPdf(documentPayload(form));
    }
    if (action === 'check-ai') {
      const form=control.closest('form');
      const result=await api('/ai/check','POST',{provider:form.elements.provider.value});
      showDialog(tr('aiReady'),`<p>${escape(result.model)}</p>`);
    }
    if (action === 'gemini-settings') {
      const provider = providerOrder.includes(key) ? key : 'openrouter';
      showDialog(tr(provider+'Settings'),`<form id="gemini-form">
        <input name="provider" type="hidden" value="${provider}">
        <label>${provider === 'gemini' ? tr('geminiKey') : providerLabels[provider]+' API key'}<input name="key" type="password" required autocomplete="off" maxlength="256"></label>
        <label>${tr('geminiModel')}<input name="model" required maxlength="120" value="${escape(state.gemini.providers[provider].model)}"
          ${provider !== 'gemini' ? 'placeholder="namespace/model"' : ''}></label>
        <button class="primary">${tr('save')}</button></form>`);
    }
    if (action === 'choose-folder') {
      try { await FormaFiles.choose(); await render(); }
      catch (error) { if (error.name !== 'AbortError') throw error; }
    }
    if (action === 'clear-folder') { await FormaFiles.clear(); await render(); }
    if (action === 'compare-ai' && state.canvasProposal?.preview) {
      renderProposal(state.canvasProposal,key==='before');
      control.parentElement.querySelectorAll('[data-action^="compare-ai:"]').forEach(button=>{
        button.setAttribute('aria-pressed',String(button===control));
      });
    }
    if (action === 'discard-ai') {
      state.canvasProposal = null;
      document.querySelector('dialog')?.close();
    }
    if (action === 'apply-canvas-ai') {
      const proposal = state.canvasProposal;
      if (proposal.flow) {
        if (proposal.flow!==state.flow || JSON.stringify(state.flow.json())!==proposal.before) throw Error('studioChanged');
        state.flow.replace(proposal.rich);
      } else {
        if (proposal.studio !== state.canvas || proposal.before !== JSON.stringify(state.canvas())) throw Error('studioChanged');
        state.canvas.replace(proposal.layout);
      }
      document.querySelector('dialog')?.close();
      state.canvasProposal = null;
      markEdited('ai');
    }
    if (action === 'ai-confirm') {
      const result = await api('/ai/plans/' + key + '/confirm','POST');
      if (result.action === 'add_person') {
        await render();
        showDialog(tr('commandSaved'),`<p>${escape(result.person.full_name)}</p>${button('preview','edit-person:'+result.person.id)}`);
      } else if (result.action === 'create_template') {
        state.doc = {...result.template,template:true};
        navigate('editor');
      } else if (result.action === 'export') {
        const url = '/api/v1/documents/'+result.document_id+'/'+result.format+'?version='+result.version;
        const filename = await FormaFiles.save(url,false);
        if (filename) showDialog(tr('saved'),`<p>${escape(filename)}</p>`);
        else showDialog(tr('export'),`<a class="button primary" href="${url}">${tr(result.format)}</a>`);
      } else {
        state.doc = result.document ?? result;
        navigate('editor');
      }
    }
    if (action === 'import-errors') {
      const csv = 'line,error\r\n' + state.importErrors.map((row) => row.line + ',' + row.error).join('\r\n');
      const url = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'forma-import-errors.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
    }
    if (action === 'commit') {
      const result = await api('/imports/' + key + '/commit','POST');
      await render();
      showDialog(tr('import'), `<p>${tr('imported')} · ${number(result.imported)}</p>`);
    }
    if (action==='document-status') {
      if (state.dirty) {
        const form=document.querySelector('#document-form');
        if (!form?.reportValidity()) return;
        await saveDocument(form,true);
        if (state.dirty) return;
      }
      const current=state.doc;
      const updated=await api('/documents/'+current.id+'/status','POST',{version:current.version,status:key});
      if (state.doc===current) {state.doc=updated;await render();}
    }
    if (action === 'issue' && !state.dirty) {
      const layout = typeof state.doc.layout === 'string' ? JSON.parse(state.doc.layout) : state.doc.layout;
      const content = [state.doc.body,...[layout,...(layout?.pages ?? [])].flatMap(page => (page?.elements ?? []).flatMap(item => [item.text,...(item.cells ?? []).flat()]))].join(' ');
      if (/\{\{\s*contract\.amount\s*\}\}/.test(content)) {
        showDialog(tr('confirmIssue'), `<form id="issue-parameters"><label>${tr('batchAmount')}
          <input name="amount" required maxlength="120"></label><button class="primary">${tr('issue')}</button></form>`);
      } else if (confirm(tr('confirmIssue'))) {
        state.doc = await api('/documents/' + state.doc.id + '/issue','POST',{version:state.doc.version});
        await render();
      }
    }
    if (action === 'issue' && state.dirty) {
      document.querySelector('#document-form').reportValidity();
      const noticeBox = document.querySelector('#notice');
      noticeBox.textContent = tr('save');
      noticeBox.hidden = false;
    }
    if (action === 'revoke' && confirm(tr('confirmRevoke'))) {
      state.doc = await api('/documents/' + state.doc.id + '/revoke','POST');
      await render();
    }
    if (action === 'import-docx') showDialog(tr('importDocx'), `<form id="docx-import">
      <p>${tr('layoutNotice')}</p><input type="file" accept=".docx,.html,.htm,.pdf" name="file" required aria-label="${tr('importDocx')}">
      <label>${tr('mode')}<select name="import_mode"><option value="layout">${tr('preserveLayout')}</option>
        <option value="text">${tr('importText')}</option></select></label>
      <button class="primary">${tr('preview')}</button></form>`);
    if (action === 'confirm-docx') {
      await api('/templates','POST',{...state.docxPreview,category:'other',language:state.lang});
      await render();
    }
    if (action === 'add-rule') {
      const templates = await api('/templates');
      showDialog(tr('automation'), `<form id="rule-form"><p>${tr('onPerson')}</p>
        <label>${tr('title')}<input name="name" maxlength="150" required></label>
        <label>${tr('group')}<input name="group_name" maxlength="120" placeholder="${tr('allGroups')}"></label>
        <label>${tr('templates')}<select name="template_id">${options(templates.map(item => item.id),'',id => templates.find(item => item.id === id).titles[state.lang])}</select></label>
        <button class="primary">${tr('save')}</button></form>`);
    }
    if (action === 'test-rule') {
      const result = await api('/automations/'+key+'/test','POST');
      await render();
      showDialog(tr('ruleTest'), `<p>${escape(result.title)} · ${escape(result.group_name || tr('allGroups'))}</p>`);
    }
    if (action === 'enable-rule' || action === 'disable-rule') {
      await api('/automations/'+key,'PATCH',{enabled:action === 'enable-rule'});
      await render();
    }
    if (action === 'rule-runs') {
      const runs = await api('/automations/'+key+'/runs');
      showDialog(tr('runs'), runs.length ? runs.map((run) => `<div class="document-row">
        <time class="row-title">${escape(run.created.slice(0,16).replace('T',' '))} UTC</time>
        ${button('preview','open:'+run.document_id)}</div>`).join('') : `<p>${tr('empty')}</p>`);
    }
    if (action === 'save-template') {
      const documentForm=document.querySelector('#document-form');
      if (!documentForm.reportValidity()) return;
      const fields=documentPayload(documentForm);
      state.templateSnapshot={...fields,person_id:null};
      showDialog(tr('saveTemplate'), `<form id="save-template-form">
        <label>${tr('title')}<input name="title" required maxlength="180" value="${escape(fields.title)}"></label>
        <button class="primary">${tr('save')}</button>
      </form>`);
    }
    if (action === 'approve-template') {
      if (!state.dirty && confirm(tr('approveTemplate') + '?')) {
        await api('/templates/'+state.doc.id+'/approve','POST',{version:state.doc.version});
        state.doc = {...await api('/templates/'+state.doc.id),template:true};
        await render();
      }
    }
    if (action === 'retry-save' || action === 'copy-draft') {
      const form = document.querySelector('#document-form');
      if (form.reportValidity()) await saveDocument(form, true, action === 'copy-draft');
    }
    if (action === 'reload-draft' && conflictForm?.isConnected && confirm(tr('unsaved'))) {
      const current = state.doc;
      const latest = await api((current.template ? '/templates/' : '/documents/') + current.id);
      if (state.doc !== current || !conflictForm?.isConnected) return;
      state.doc = current.template ? {...latest,template:true} : latest;
      state.dirty = false;
      await render();
    }
    if (action === 'versions') {
      state.history = await api((state.doc.template ? '/templates/' : '/documents/') + state.doc.id + '/versions');
      showDialog(tr('versions'), state.history.map((item) => `<div class="document-row"><span class="row-title">${tr('version')} ${item.version}<small>${escape(new Date(item.created).toLocaleString(state.lang))}${item.author?' · '+escape(item.author):''}${item.size?' · '+number(Math.ceil(item.size/1024))+' KB':''}</small></span>
        ${button('previewPdf','preview-version:' + item.version)}
        ${editable() && state.doc.status === 'draft' ? button('restore','restore:' + item.version) : ''}</div>`).join(''));
    }
    if (action === 'preview-version') {
      const snapshot = state.history.find(item => item.version === Number(key));
      const endpoint=state.doc.template?null:'/api/v1/documents/'+state.doc.id+'/versions/'+snapshot.version+'/pdf';
      await previewEditorPdf(snapshot.document,endpoint);
    }
    if (action === 'restore') {
      if (state.dirty && !confirm(tr('unsaved'))) return;
      clearTimeout(autosaveTimer);
      if (saveRequest) await saveRequest;
      clearTimeout(autosaveTimer);
      const snapshot = state.history.find(item => item.version === Number(key));
      const current = state.doc;
      const restored = await api((current.template ? '/templates/' : '/documents/') + current.id,
        'PATCH', {...snapshot.document, version:current.version,checkpoint:'restored'});
      if (state.doc !== current) return;
      state.doc = current.template ? {...restored,template:true} : restored;
      state.dirty = false;
      await render();
    }
  } catch (error) {
    const target = control.closest('dialog')?.querySelector('.dialog-notice');
    if (target) {
      target.textContent = words[state.lang]?.[error.message] ?? tr('error');
      target.hidden = false;
    } else notice(error);
  } finally { control.disabled = false; }
});

root.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const fields = Object.fromEntries(new FormData(form));
  const submit = form.querySelector('button[type="submit"], button:not([type])') ?? document.querySelector('button[form="document-form"]');
  if (submit) submit.disabled = true;
  try {
    if (form.id === 'login') {
      await api(state.firstSetup ? '/auth/setup' : '/auth/login','POST',fields);
      state.firstSetup = false;
      state.user = await api('/me');
      state.logo = (await api('/organization').catch(() => ({}))).logo;
      await openRequestedDocument();
      await render();
    }
    if (form.id === 'organization-form') {
      const {logo,...profile} = fields;
      profile.logo = state.orgProfile.logo ?? null;
      if (logo?.size) profile.logo = (await api('/assets','POST',logo)).id;
      const updated = await api('/organization','PUT',profile);
      state.logo = updated.logo;
      state.user.name = updated.name;
      await render();
    }
    if (form.id === 'organization-user') { await api('/organization/users','POST',fields); await render(); }
    if (form.id === 'template-filter') { state.templateFilter = fields; await render(); }
    if (form.id === 'global-search') { state.q = fields.q; navigate('documents'); }
    if (form.id === 'people-search') { state.peopleFilter = fields; navigate('people'); }
    if (form.id === 'person-form') {
      await api('/people' + (state.personId ? '/'+state.personId : ''),state.personId ? 'PUT' : 'POST',fields);
      await render();
    }
    if (form.id === 'import-form') {
      state.importFile = fields.file;
      state.importFormat = fields.file.name.toLowerCase().endsWith('.xlsx') ? 'xlsx' : 'csv';
      const metadata = await api('/people/import?inspect=true&format=' + state.importFormat,'POST',fields.file);
      state.importSheets = metadata.sheets;
      importMapping();
    }
    if (form.id === 'import-mapping') {
      const {sheet,...columns} = fields;
      const mapping = Object.fromEntries(Object.entries(columns).filter(([,value]) => value !== '').map(([key,value]) => [key,Number(value)]));
      const query = new URLSearchParams({format:state.importFormat,mapping:JSON.stringify(mapping)});
      if (state.importFormat === 'xlsx') query.set('sheet',state.importSheets[state.importActive].name);
      const data = await api('/people/import?' + query,'POST',state.importFile);
      state.importErrors = data.errors;
      showDialog(tr('preview'), `<p>${tr('importReady')} · ${number(data.count)} / ${tr('errors')} · ${number(data.errors.length)}</p>
        <ul>${data.sample.map((row) => '<li>' + escape(row.full_name) + '</li>').join('')}</ul>
        ${data.errors.length ? button('downloadErrors','import-errors') : ''}
        ${data.count ? button('import','commit:' + data.id,'primary') : ''}`);
    }
    if (form.id === 'batch-form') {
      const groups = fields.groups.split('\n').map(group => group.trim()).filter(Boolean);
      const group_overrides = Object.fromEntries(fields.overrides.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
        const [group,date,...extra] = line.split('=');
        if (!group?.trim() || !date?.trim() || extra.length) throw new Error('invalid_batch_parameters');
        return [group.trim(),{'document.date':date.trim()}];
      }));
      const parameters = {};
      if (fields.date) parameters['document.date'] = fields.date;
      if (fields.amount.trim()) parameters['contract.amount'] = fields.amount.trim();
      const draft = await api('/batches/preview','POST',{groups,group_overrides,parameters,document:state.doc});
      showDialog(tr('batch'), `<p>${tr('people')} · ${number(draft.count)}</p>
        <ul>${draft.sample.map((name) => '<li>' + escape(name) + '</li>').join('')}</ul>
        ${draft.missing ? `<p>${tr('unfilled_variable')} · ${number(draft.missing)}</p><ul>${draft.missing_sample.map(name => '<li>' + escape(name) + '</li>').join('')}</ul>` : button('confirm','launch-batch:' + draft.id,'primary')}`);
    }
    if (form.id === 'docx-import') {
      const suffix = fields.file.name.toLowerCase().split('.').pop();
      const format = suffix === 'htm' ? 'html' : suffix;
      if (!['docx','html','pdf'].includes(format)) throw new Error('invalid_file');
      if (fields.import_mode === 'layout' || format === 'pdf') {
        const result = await api('/assets/import-layout?format='+format,'POST',fields.file);
        const title = fields.file.name.replace(/\.[^.]+$/,'').trim().slice(0,180) || tr('templates');
        state.docxPreview = {title,body:'',mode:'canvas',layout:result.layout};
        showDialog(tr('preview'), `<h3>${escape(title)}</h3><p>${tr('pages')} · ${number(result.page_count)}</p>
          <div id="import-layout-preview"></div>${button('confirm','confirm-docx','primary')}`);
        FormaStudio.mount(document.querySelector('#import-layout-preview'),state.docxPreview,state.lang,true,() => {});
      } else {
        const result = await api('/templates/import-' + format,'POST',fields.file);
        state.docxPreview = {...result,mode:'flow'};
        showDialog(tr('preview'), `<h3>${escape(result.title)}</h3><pre>${escape(result.body)}</pre>
          ${button('confirm','confirm-docx','primary')}`);
      }
    }
    if (form.id === 'rule-form') { await api('/automations','POST',{...fields,language:state.lang}); await render(); }
    if (form.id === 'issue-parameters') {
      state.doc = await api('/documents/' + state.doc.id + '/issue','POST',{
        version:state.doc.version, parameters:{'contract.amount':fields.amount.trim()}
      });
      await render();
    }
    if (form.id === 'illustration-form') {
      const plan = await api('/ai/illustration','POST',{...fields,document_id:state.doc.id});
      showDialog(tr('illustration'), `<div id="illustration-preview"></div>${button('confirm','ai-confirm:'+plan.id,'primary')}`);
      FormaStudio.mount(document.querySelector('#illustration-preview'),plan.document,state.lang,true,() => {});
    }
    if (form.id === 'design-form') {
      const plans = await api('/ai/design','POST',{...fields,document_id:state.doc.id});
      showDialog(tr('design'), plans.map((plan,index) => `<section>
        <h3>${tr('variation')} ${index+1}</h3><div data-design-preview></div>
        ${button('confirm','ai-confirm:'+plan.id,'primary')}</section>`).join(''));
      document.querySelectorAll('[data-design-preview]').forEach((container,index) => {
        FormaStudio.mount(container,plans[index].document,state.lang,true,() => {});
      });
    }
    if (form.id === 'save-template-form') {
      await api('/templates','POST',{...state.templateSnapshot,title:fields.title});
      document.querySelector('dialog')?.close();
      const output=document.querySelector('#notice');
      output.textContent=tr('saved');
      output.hidden=false;
    }
    if (form.id === 'apply-template-form') {
      const selected=state.layoutTemplates.find(item=>item.id===fields.template_id);
      if (!selected||!state.canvas) return;
      const studio=state.canvas;
      const layout=selected.layouts?.[state.lang]??selected.layout??FormaStudio.initial({
        title:selected.titles[state.lang],body:selected.bodies[state.lang]
      });
      state.canvasProposal={studio,before:JSON.stringify(studio()),layout};
      showDialog(tr('preview'),`<p>${tr('templateChanges')}</p><div id="template-apply-preview"></div>
        ${button('applyChanges','apply-canvas-ai','primary')}`);
      FormaStudio.mount(document.querySelector('#template-apply-preview'),{layout},state.lang,true,() => {});
    }
    if (form.id === 'gemini-form') { await api('/ai/settings','PUT',fields); localStorage.setItem('forma-ai-provider',fields.provider); form.reset(); await render(); }
    if (form.id === 'canvas-ai-form') {
      const studio = state.canvas;
      if (!state.gemini.providers[fields.provider].configured) throw Error('ai_unavailable');
      if (!studio) {
        const flow=state.flow;
        const rich=flow.json(), before=JSON.stringify(rich);
        const result=await api('/ai/editor/text','POST',{...fields,rich,selection:flow.selected()});
        if (!form.isConnected) return;
        if (result.changed) showEditorProposal(result.message,{flow,before,rich:result.rich});
        else showDialog(tr('studioAi'),`<p>${escape(result.message)}</p>`);
        return;
      }
      const layout = studio();
      const page = studio.page();
      const result = await api('/ai/editor','POST',{...fields,layout,page,selected_node_id:studio.selected()});
      if (!form.isConnected) return;
      if (result.changed) showEditorProposal(result.message,{studio,before:JSON.stringify(layout),layout:result.layout,page});
      else showDialog(tr('studioAi'),`<p>${escape(result.message)}</p>`);
    }
    if (form.id === 'ai-form') {
      const plan = await api('/ai/chat','POST',{...fields,document_id:state.aiTarget?.id});
      showAiPreview(plan);
    }
    if (form.id === 'document-form') await saveDocument(form, true);
  } catch (error) {
    const target = form.closest('dialog')?.querySelector('.dialog-notice');
    if (target) {
      target.textContent = words[state.lang]?.[error.message] ?? tr('error');
      target.hidden = false;
    } else notice(error);
  } finally { if (submit) submit.disabled = false; }
});

root.addEventListener('input', (event) => {
  if (event.target.form?.id === 'document-form' && event.target.name && event.target.name !== 'mode') markEdited();
});
root.addEventListener('change', async (event) => {
  if (event.target.form?.id==='canvas-ai-form' && event.target.name==='provider') {
    event.target.form.querySelector('[data-editor-ai-status]').textContent=tr(
      state.gemini.providers[event.target.value].configured?'aiConnected':'aiMissing'
    );
  }
  if (event.target.id === 'ai-provider') {
    const provider = event.target.value;
    localStorage.setItem('forma-ai-provider',provider);
    const connected = state.gemini.providers[provider].configured;
    document.querySelector('#ai-connection-state').textContent = tr(connected ? 'aiConnected' : 'aiMissing');
    event.target.form.querySelector('button').disabled = !connected;
    return;
  }
  if (event.target.dataset.orgRole) {
    const target = event.target;
    try {
      await api('/organization/users/'+target.dataset.orgRole,'PATCH',{role:target.value});
      await render();
    } catch (error) {
      await render();
      notice(error);
    }
    return;
  }
  if (event.target.id === 'import-sheet') { importMapping(Number(event.target.value)); return; }
  if (event.target.name === 'mode' && event.target.form?.id === 'document-form') {
    const form = event.target.form;
    const selected=event.target.value;
    const current=state.canvas?'canvas':'flow';
    if (selected===current) return;
    if (!confirm(tr('changeMode'))) { event.target.value=current; return; }
    let layout = null, rich = null;
    const modeControl=event.target;
    modeControl.value=current;
    try {
      if (state.doc.id && (state.dirty || saveRequest)) {
        pendingCheckpoint='mode';
        await saveDocument(form,false);
        if (!form.isConnected || state.dirty) return;
      }
      if (selected === 'canvas') layout = FormaStudio.fromFlow(state.flow.json());
      else rich = FormaStudio.toFlow(state.canvas());
    } catch (error) {
      notice(error);
      return;
    }
    modeControl.value=selected;
    const variant={...state.doc,...Object.fromEntries(new FormData(form)),body:'',layout,rich,rendered_rich:null,rendered_layout:null,formatted:false};
    state.editorHistory.commit(FormaPatch.canonical(selected,layout??rich));
    mountDocumentEditor(form.querySelector('.paper-zone'),variant);
    markEdited();
  }
  if (event.target.id === 'ui-theme') theme(event.target.value);
  if (event.target.id === 'ui-language') {
    state.lang = event.target.value;
    localStorage.setItem('forma-lang', state.lang);
    render();
  }
});
root.addEventListener('keydown', event => {
  if (state.route !== 'editor' || !(event.ctrlKey || event.metaKey) || document.querySelector('dialog[open]')) return;
  const key = event.key.toLowerCase();
  if (key !== 's' && key !== 'p') return;
  const control = document.querySelector(key === 's' ? 'button[form="document-form"]' : '[data-action="preview-editor"]');
  if (control) {
    event.preventDefault();
    control.click();
  }
});
window.addEventListener('beforeunload', (event) => { if (state.dirty) event.preventDefault(); });

async function openRequestedDocument() {
  const id = new URLSearchParams(location.search).get('document');
  if (!state.user || !/^[0-9a-f-]{36}$/i.test(id ?? '')) return;
  try {
    state.doc = await api('/documents/' + id);
    state.route = 'editor';
  } catch (error) {
    await render();
    notice(error);
    throw error;
  }
}

theme(localStorage.getItem('forma-theme') ?? 'system');
api('/me').then(async (user) => { state.user = user; state.logo = (await api('/organization').catch(() => ({}))).logo; await openRequestedDocument(); await render(); }).catch(async () => {
  if (!state.user) {
    state.firstSetup = (await api('/auth/setup').catch(() => ({}))).required;
    render();
  }
});
