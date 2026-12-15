/*
  app.js — «мозг» приложения.

  Что здесь происходит, по шагам:
    1. НАСТРОЙКИ     — список типов тренировок и их цвета.
    2. СОСТОЯНИЕ     — данные, которые приложение «помнит», пока открыто.
    3. ХРАНИЛИЩЕ     — сохранение тренировок в памяти телефона (localStorage).
    4. ДАТЫ          — вспомогательные функции для работы с датами.
    5. ОТРИСОВКА     — функции, которые строят календарь, статистику, список.
    6. ФОРМА         — окно «Новая тренировка».
    7. СОБЫТИЯ       — что происходит при нажатиях на кнопки.
    8. ЗАПУСК        — первый вызов, когда страница открылась.

  Главная идея всего приложения:
    данные (массив workouts) → функция render() → то, что видно на экране.
  Когда что-то меняется (добавили, удалили, переключили месяц), мы меняем данные
  и заново вызываем render(). Экран всегда показывает то, что лежит в данных.
  Так устроены и большие фреймворки (React, Vue), только там это делается автоматически.
*/


/* =====================================================================
   1. НАСТРОЙКИ
   ===================================================================== */

/*
  Типы тренировок. Хочешь добавить новый (например, «Растяжка»)?
  Просто допиши строку в этот список, больше ничего менять не нужно:
  кнопка в форме, значок в календаре и легенда появятся сами.

  id    — короткое имя латиницей. Оно сохраняется в данных, поэтому
          после того как начнёшь записывать тренировки, id лучше не менять.
  name  — то, что видно на экране; можно менять когда угодно.
  icon  — значок (эмодзи), который показывается в календаре. Можно менять когда угодно.
  color — цвет плашки с названием и рамки кнопки в форме.

  Почему эмодзи, а не картинки? Эмодзи — это обычные символы, как буквы:
  их не нужно рисовать, скачивать и подключать, они работают без интернета
  и есть на любом телефоне. Чтобы поменять значок, просто вставь другой эмодзи
  (на компьютере в Linux их можно взять, например, с сайта emojipedia.org).
  Выглядеть они будут немного по-разному на разных телефонах — у каждого производителя свой рисунок.

  Значки сгруппированы по смыслу:
    силовые — части тела (💪 руки, 🦵 ноги, 🔥 пресс «горит»),
    аэробные — бег 🏃‍♀️,
    пилатес — поза 🧘‍♀️.

  const — переменная, которую нельзя перезаписать целиком.
  Используем const везде, где значение не должно меняться: это защита от случайных ошибок.
*/
const TYPES = [
    // --- Силовые ---
    { id: 'upper',  name: 'Верх',   icon: '💪', color: '#7b6ce0' },
    { id: 'lower',  name: 'Низ',    icon: '🦵', color: '#2b8fd6' }, // был зелёный — сливался с новым зелёным оформлением, стал синим
    { id: 'abs',    name: 'Пресс',  icon: '🔥', color: '#d8662f' },
    // --- Аэробные ---
    { id: 'cardio', name: 'Кардио', icon: '🏃‍♀️', color: '#d4537e' },
    // --- Пилатес ---
    { id: 'pilates', name: 'Пилатес', icon: '🧘‍♀️', color: '#c9a227' }, // был оранжевый, как «Пресс», — стал жёлтым, чтобы различались
];

/*
  Сколько значков максимум помещается в одну клетку календаря.
  Клетка на телефоне маленькая (около 45 пикселей), поэтому больше трёх не влезет.
  Если тренировок в день больше — покажем первые два значка и «+N» (сколько ещё).
*/
const MAX_ICONS_IN_DAY = 3;

/*
  Ключ, под которым данные лежат в памяти браузера.
  Это как имя файла: по нему мы их сохраняем и потом находим.
  Цифра 1 в конце — версия. Если когда-нибудь сильно поменяем формат данных,
  сделаем v2 и сможем отличить старые данные от новых.
*/
const STORAGE_KEY = 'workout-tracker.v1';

const MONTHS = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

/* Миллисекунд в одних сутках: 24 часа × 60 минут × 60 секунд × 1000 мс.
   Нужно для подсчёта «сколько дней прошло». */
const DAY_MS = 24 * 60 * 60 * 1000;


/* =====================================================================
   2. СОСТОЯНИЕ
   let — переменная, которую можно менять (в отличие от const).
   ===================================================================== */

/*
  Все тренировки. Каждая запись выглядит так:
  {
      id: '1733650000000-k3j9',     — уникальный номер, чтобы можно было удалить именно эту
      date: '2026-12-08',           — дата в формате ГГГГ-ММ-ДД
      types: ['upper', 'abs'],      — что тренировала (id из TYPES)
      note: 'Отжимания 3×15',       — заметка
      createdAt: 1733650000000      — когда запись создана (на будущее, например для сортировки)
  }
*/
let workouts = loadWorkouts();

const today = new Date();

/* Какой месяц сейчас показан в календаре. Месяцы в JavaScript считаются с 0:
   январь = 0, декабрь = 11. Это частая ловушка, будь внимательна! */
let viewYear = today.getFullYear();
let viewMonth = today.getMonth();

/* Какой день выбран (по нему показываем список записей). По умолчанию — сегодня. */
let selectedDate = toDateKey(today);


/* =====================================================================
   3. ХРАНИЛИЩЕ (localStorage)

   localStorage — маленькое хранилище внутри браузера. Данные остаются
   после закрытия приложения и перезагрузки телефона.
   Важно: хранит только СТРОКИ. Поэтому массив мы превращаем в строку
   (JSON.stringify) при сохранении и обратно (JSON.parse) при загрузке.
   ===================================================================== */

function loadWorkouts() {
    /*
      try/catch — «попробуй, а если сломается — не падай».
      Сломаться может, например, в режиме инкогнито (хранилище запрещено)
      или если данные испортились. Без try/catch всё приложение
      перестало бы работать из-за одной ошибки.
    */
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        // Если ничего не сохранено (первый запуск) — getItem вернёт null, начинаем с пустого списка
        return saved ? JSON.parse(saved) : [];
    } catch (error) {
        console.error('Не удалось загрузить тренировки:', error);
        return [];
    }
}

function saveWorkouts() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
    } catch (error) {
        console.error('Не удалось сохранить тренировки:', error);
        alert('Не получилось сохранить. Возможно, браузер запрещает хранить данные (режим инкогнито?).');
    }
}


/* =====================================================================
   4. ДАТЫ
   ===================================================================== */

/*
  Превращает дату в строку '2026-12-08'.

  Почему не date.toISOString()? Потому что toISOString переводит время в UTC (Гринвич).
  Если ты записала тренировку в 01:00 ночи по Москве, в UTC это ещё вчера,
  и тренировка «уехала» бы на прошлый день. Поэтому собираем строку вручную
  из местного года, месяца и дня.

  padStart(2, '0') — дописывает ноль слева: 8 → '08'. Так строки удобно сравнивать и сортировать.
*/
function toDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0'); // +1, потому что месяцы с нуля
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`; // обратные кавычки `...` позволяют вставлять переменные через ${}
}

/* Обратное действие: из '2026-12-08' делает объект Date (в полночь по местному времени). */
function fromDateKey(key) {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
}

/* Сколько полных дней между двумя датами-строками. Math.round защищает от перехода
   на летнее/зимнее время, когда в сутках бывает 23 или 25 часов. */
function daysBetween(fromKey, toKey) {
    return Math.round((fromDateKey(toKey) - fromDateKey(fromKey)) / DAY_MS);
}

/* Красивый заголовок дня: «Вторник, 8 декабря». Браузер сам знает русские названия. */
function formatDayTitle(key) {
    const text = fromDateKey(key).toLocaleDateString('ru-RU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });
    // Делаем первую букву заглавной: «вторник» → «Вторник»
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/* Найти тип по id, например 'abs' → { id: 'abs', name: 'Пресс', ... } */
function getType(id) {
    return TYPES.find((type) => type.id === id);
}


/* =====================================================================
   5. ОТРИСОВКА

   document.getElementById('...') — найти элемент страницы по его id из index.html.
   Находим их один раз здесь и дальше пользуемся.
   ===================================================================== */

const calendarEl = document.getElementById('calendar');
const monthTitleEl = document.getElementById('monthTitle');
const legendEl = document.getElementById('legend');
const entriesEl = document.getElementById('entries');
const dayTitleEl = document.getElementById('dayTitle');

/* Главная функция: перерисовать всё. Вызываем после любого изменения. */
function render() {
    renderCalendar();
    renderStats();
    renderDayEntries();
}

/*
  Собирает «словарь» дата → какие типы тренировок были в этот день.
  Например: { '2026-12-08': Set{'upper','abs'}, '2026-12-09': Set{'lower'} }

  Set — это набор без повторов. Если в один день две записи с «Верхом»,
  значок «Верх» всё равно должен быть один — Set сам уберёт дубль.
*/
function groupByDate() {
    const byDate = {};
    for (const workout of workouts) {
        if (!byDate[workout.date]) {
            byDate[workout.date] = new Set();
        }
        for (const typeId of workout.types) {
            byDate[workout.date].add(typeId);
        }
    }
    return byDate;
}

function renderCalendar() {
    monthTitleEl.textContent = `${MONTHS[viewMonth]} ${viewYear}`;

    // Очищаем старый календарь перед тем, как нарисовать новый
    calendarEl.innerHTML = '';

    const byDate = groupByDate();
    const todayKey = toDateKey(today);

    /*
      С какого дня недели начинается месяц?
      getDay() возвращает 0 = воскресенье, 1 = понедельник ... 6 = суббота (американский порядок).
      А у нас неделя начинается с понедельника. Формула (x + 6) % 7 сдвигает:
      понедельник → 0, вторник → 1, ..., воскресенье → 6.
      Это и есть количество пустых клеток перед 1-м числом.
    */
    const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;

    /* Сколько дней в месяце. Хитрость: «нулевой» день следующего месяца = последний день текущего. */
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    // Пустые клетки
    for (let i = 0; i < firstWeekday; i++) {
        const empty = document.createElement('div');
        empty.className = 'day day--empty';
        calendarEl.appendChild(empty);
    }

    // Клетки с числами
    for (let day = 1; day <= daysInMonth; day++) {
        const key = toDateKey(new Date(viewYear, viewMonth, day));
        const typesThatDay = byDate[key]; // Set или undefined, если тренировок не было

        // createElement — создать новый элемент. Каждый день — кнопка, чтобы на него можно было нажать.
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'day';

        // classList.add — добавить CSS-класс. Стили для этих классов описаны в style.css
        if (typesThatDay) cell.classList.add('day--done');
        if (key === todayKey) cell.classList.add('day--today');
        if (key === selectedDate) cell.classList.add('day--selected');

        const number = document.createElement('span');
        number.textContent = day;
        cell.appendChild(number);

        /*
          Значки тренировок под числом.
          Идём по TYPES (а не по Set), чтобы порядок значков всегда был одинаковым:
          сначала силовые, потом кардио, потом пилатес — как в списке TYPES.
        */
        const typesToShow = TYPES.filter((type) => typesThatDay && typesThatDay.has(type.id));

        const icons = document.createElement('span');
        icons.className = 'day__icons';
        // aria-hidden — диктору эти значки читать не нужно: названия тренировок уже есть в aria-label ниже
        icons.setAttribute('aria-hidden', 'true');

        /*
          Если значков больше, чем помещается, показываем на один меньше,
          а на освободившееся место ставим «+N». Например, 4 тренировки при лимите 3:
          два значка и «+2».
        */
        const tooMany = typesToShow.length > MAX_ICONS_IN_DAY;
        const visible = tooMany ? typesToShow.slice(0, MAX_ICONS_IN_DAY - 1) : typesToShow;

        for (const type of visible) {
            const icon = document.createElement('span');
            icon.className = 'day__icon';
            icon.textContent = type.icon;
            icons.appendChild(icon);
        }
        if (tooMany) {
            const more = document.createElement('span');
            more.className = 'day__more';
            more.textContent = `+${typesToShow.length - visible.length}`;
            icons.appendChild(more);
        }
        cell.appendChild(icons);

        // Подпись для экранного диктора: «8 декабря, Верх, Пресс»
        const typeNames = typesToShow.map((t) => t.name);
        cell.setAttribute('aria-label', [formatDayTitle(key), ...typeNames].join(', '));

        // При нажатии — выбираем этот день и перерисовываем
        cell.addEventListener('click', () => {
            selectedDate = key;
            render();
        });

        calendarEl.appendChild(cell);
    }
}

/* Легенда «💪 Верх 🦵 Низ ...» — подсказка, какой значок что значит.
   Рисуется один раз при запуске, т.к. типы не меняются. */
function renderLegend() {
    for (const type of TYPES) {
        const item = document.createElement('span');
        item.className = 'legend__item';
        // append умеет добавлять сразу и элементы, и обычный текст
        item.append(type.icon, ' ', type.name);
        legendEl.appendChild(item);
    }
}

function renderStats() {
    const byDate = groupByDate();
    const allDates = Object.keys(byDate); // все даты, когда были тренировки

    /* --- Дней с тренировкой в показанном месяце ---
       Все даты месяца начинаются одинаково, например '2026-12-'. Проверяем startsWith. */
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    const daysThisMonth = allDates.filter((date) => date.startsWith(monthPrefix)).length;
    document.getElementById('statCount').textContent = daysThisMonth;

    /* --- Серия: сколько дней подряд ты тренировалась до сегодняшнего дня ---
       Если сегодня ещё не тренировалась, серия не обнуляется (день ещё не закончился),
       поэтому начинаем считать со вчера. Идём назад по дням, пока находим тренировки. */
    let streak = 0;
    const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!byDate[toDateKey(cursor)]) {
        cursor.setDate(cursor.getDate() - 1); // шаг на день назад
    }
    while (byDate[toDateKey(cursor)]) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
    }
    document.getElementById('statStreak').textContent = streak;

    /* --- Давно не тренировала ---
       Для каждого типа ищем последнюю дату, когда он был, и считаем, сколько дней прошло.
       Показываем тот тип, который был давнее всего (или ни разу). */
    const todayKey = toDateKey(today);
    let worst = null; // { name, days } — самый «заброшенный» тип

    for (const type of TYPES) {
        // Даты с этим типом, не позже сегодня (на случай, если записала тренировку на будущее)
        const dates = allDates.filter((d) => byDate[d].has(type.id) && d <= todayKey);

        // Даты в формате ГГГГ-ММ-ДД можно сравнивать как строки — поэтому sort() их правильно упорядочит
        const lastDate = dates.sort().at(-1); // .at(-1) — последний элемент
        const days = lastDate ? daysBetween(lastDate, todayKey) : Infinity; // Infinity = «ни разу»

        if (!worst || days > worst.days) {
            worst = { name: type.name, days };
        }
    }

    let text;
    if (worst.days === Infinity) {
        text = `${worst.name} — ещё ни разу`;
    } else if (worst.days === 0) {
        text = 'Все группы — сегодня';
    } else {
        text = `${worst.name} — ${worst.days} ${pluralDays(worst.days)} назад`;
    }
    document.getElementById('statNeglected').textContent = text;
}

/*
  Правильное окончание: 1 день, 2 дня, 5 дней, 11 дней, 21 день.
  В русском языке это зависит от последней цифры, а 11–14 — исключение.
*/
function pluralDays(n) {
    const lastTwo = n % 100;
    const last = n % 10;
    if (lastTwo >= 11 && lastTwo <= 14) return 'дней';
    if (last === 1) return 'день';
    if (last >= 2 && last <= 4) return 'дня';
    return 'дней';
}

/* Список тренировок за выбранный день */
function renderDayEntries() {
    dayTitleEl.textContent = formatDayTitle(selectedDate);
    entriesEl.innerHTML = '';

    // filter — оставить только записи выбранного дня
    const dayWorkouts = workouts.filter((w) => w.date === selectedDate);

    if (dayWorkouts.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'entries__empty';
        empty.textContent = 'В этот день тренировок нет';
        entriesEl.appendChild(empty);
        return; // дальше делать нечего — выходим из функции
    }

    for (const workout of dayWorkouts) {
        const li = document.createElement('li');
        li.className = 'entry';

        const content = document.createElement('div');

        for (const typeId of workout.types) {
            const type = getType(typeId);
            if (!type) continue; // если тип удалили из TYPES — просто пропускаем
            const tag = document.createElement('span');
            tag.className = 'tag';
            tag.textContent = `${type.icon} ${type.name}`; // «💪 Верх»
            tag.style.setProperty('--type-color', type.color);
            content.appendChild(tag);
        }

        if (workout.note) {
            const note = document.createElement('p');
            note.className = 'entry__note';
            /*
              ВАЖНО: textContent, а не innerHTML.
              textContent вставляет текст как есть. innerHTML воспринял бы текст как HTML-код,
              и если в заметке случайно окажется что-то вроде <script>, оно бы выполнилось.
              Правило: всё, что ввёл пользователь, вставляем только через textContent.
            */
            note.textContent = workout.note;
            content.appendChild(note);
        }

        // Блок с кнопками справа от записи
        const actions = document.createElement('div');
        actions.className = 'entry__actions';

        /*
          Кнопка «Изменить» открывает то же окно, что и «+ Тренировка»,
          но передаёт туда эту запись (workout), чтобы заполнить поля её данными.
        */
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'entry__edit';
        editBtn.textContent = 'Изменить';
        editBtn.addEventListener('click', () => openDialog(workout));

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'entry__delete';
        deleteBtn.textContent = 'Удалить';
        deleteBtn.addEventListener('click', () => deleteWorkout(workout.id));

        actions.append(editBtn, deleteBtn);
        li.append(content, actions);
        entriesEl.appendChild(li);
    }
}


/* =====================================================================
   6. ФОРМА «НОВАЯ ТРЕНИРОВКА»
   ===================================================================== */

const addDialog = document.getElementById('addDialog');
const addForm = document.getElementById('addForm');
const dateInput = document.getElementById('dateInput');
const noteInput = document.getElementById('noteInput');
const typeChipsEl = document.getElementById('typeChips');
const typeErrorEl = document.getElementById('typeError');

const dialogTitleEl = document.getElementById('dialogTitle');

/* Какие типы сейчас выбраны в форме */
let chosenTypes = new Set();

/*
  Какую запись сейчас редактируем.
  null — значит «ничего не редактируем», окно открыто для НОВОЙ тренировки.
  Строка с id (например '1733650000000-k3j9') — значит меняем существующую запись с этим id.
  По этой переменной handleSubmit понимает, что делать при сохранении: создать или обновить.
*/
let editingId = null;

/* Создаём кнопки-чипы для каждого типа (один раз при запуске) */
function renderTypeChips() {
    for (const type of TYPES) {
        const chip = document.createElement('button');
        chip.type = 'button'; // чтобы нажатие на чип НЕ отправляло форму
        chip.className = 'chip';
        chip.textContent = `${type.icon} ${type.name}`; // значок на кнопке — тот же, что потом будет в календаре
        chip.dataset.typeId = type.id; // data-type-id="upper" — запоминаем, какой это тип
        chip.style.setProperty('--type-color', type.color);
        chip.setAttribute('aria-pressed', 'false');

        // Нажатие переключает выбор: был выбран → снимаем, не был → выбираем
        chip.addEventListener('click', () => {
            if (chosenTypes.has(type.id)) {
                chosenTypes.delete(type.id);
            } else {
                chosenTypes.add(type.id);
            }
            chip.setAttribute('aria-pressed', String(chosenTypes.has(type.id)));
            typeErrorEl.hidden = true; // убираем ошибку, как только что-то выбрали
        });

        typeChipsEl.appendChild(chip);
    }
}

/*
  Открыть окно тренировки.

  workout — необязательный параметр:
    openDialog()         → окно для новой тренировки, поля пустые;
    openDialog(workout)  → окно для редактирования, поля заполнены данными этой записи.

  Если функцию вызвали без параметра, внутри workout будет undefined,
  и проверка if (workout) не пройдёт — так мы и различаем два режима.
*/
function openDialog(workout) {
    typeErrorEl.hidden = true;

    if (workout) {
        // --- Режим редактирования: переносим данные записи в поля формы ---
        editingId = workout.id;
        dialogTitleEl.textContent = 'Изменить тренировку';
        dateInput.value = workout.date;
        noteInput.value = workout.note;
        /*
          new Set(workout.types) — делаем НОВЫЙ набор-копию из массива записи.
          Почему не используем workout.types напрямую? Если бы мы меняли его, пока ты нажимаешь
          на чипы, запись поменялась бы сразу, даже если потом нажать «Отмена».
          С копией запись меняется только при «Сохранить».
        */
        chosenTypes = new Set(workout.types);
    } else {
        // --- Режим новой тренировки: пустая форма ---
        editingId = null;
        dialogTitleEl.textContent = 'Новая тренировка';
        // Дата по умолчанию — тот день, что выбран в календаре (обычно сегодня)
        dateInput.value = selectedDate;
        noteInput.value = '';
        chosenTypes = new Set();
    }

    // Подсвечиваем чипы тех типов, что выбраны (в новой тренировке — ни одного)
    for (const chip of typeChipsEl.children) {
        chip.setAttribute('aria-pressed', String(chosenTypes.has(chip.dataset.typeId)));
    }

    // showModal() — показать окно поверх страницы с затемнением фона
    addDialog.showModal();
}

/* Срабатывает, когда нажали «Сохранить» */
function handleSubmit(event) {
    // Проверка: должен быть выбран хотя бы один тип
    if (chosenTypes.size === 0) {
        /*
          preventDefault() — «отменить стандартное действие».
          Стандартное действие этой формы — закрыть окно. Нам нужно, чтобы окно осталось
          открытым и ты увидела сообщение об ошибке.
        */
        event.preventDefault();
        typeErrorEl.hidden = false;
        return;
    }

    /*
      Данные из формы. Они одинаковые и для новой записи, и для изменённой,
      поэтому собираем их один раз, а ниже решаем, что с ними делать.
    */
    const formData = {
        date: dateInput.value,
        // Берём выбранные типы в том же порядке, что и в TYPES (а не в порядке нажатия), — так аккуратнее
        types: TYPES.map((t) => t.id).filter((id) => chosenTypes.has(id)),
        note: noteInput.value.trim(), // trim() убирает пробелы и пустые строки по краям
    };

    if (editingId) {
        // --- Редактирование: находим запись по id и заменяем её поля ---
        const workout = workouts.find((w) => w.id === editingId);
        /*
          Object.assign(куда, откуда) — копирует поля из formData в найденную запись.
          То же самое, что написать вручную:
              workout.date = formData.date;
              workout.types = formData.types;
              workout.note = formData.note;
          id и createdAt не трогаем: это всё та же запись, просто с новыми данными.
        */
        Object.assign(workout, formData);
        workout.updatedAt = Date.now(); // запоминаем, когда меняли, — пригодится на будущее
    } else {
        // --- Новая тренировка: создаём запись и добавляем в список ---
        workouts.push({
            /*
              Уникальный id: текущее время в миллисекундах + несколько случайных символов.
              Случайная часть нужна на случай, если две записи создадутся в одну и ту же миллисекунду.
              (Есть готовая функция crypto.randomUUID(), но она работает только на https,
              а при проверке на телефоне по Wi-Fi у нас http — поэтому делаем сами.)
            */
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            /*
              ...formData — «разложить» сюда все поля из formData (date, types, note).
              Три точки называются spread (оператор расширения).
            */
            ...formData,
            createdAt: Date.now(),
        });
    }

    saveWorkouts(); // сохраняем в память телефона

    /*
      Переходим к дню этой тренировки, чтобы сразу её увидеть.
      Это важно и при редактировании: если ты поменяла дату на другую (даже в другом месяце),
      календарь перепрыгнет туда, и будет видно, что запись переехала.
    */
    selectedDate = formData.date;
    const date = fromDateKey(formData.date);
    viewYear = date.getFullYear();
    viewMonth = date.getMonth();

    render();
    // Окно закроется само — это стандартное поведение формы с method="dialog"
}

function deleteWorkout(id) {
    // confirm — стандартное окно «ОК / Отмена». Защита от случайного нажатия.
    if (!confirm('Удалить эту запись?')) return;

    // Оставляем все записи, КРОМЕ той, у которой такой id
    workouts = workouts.filter((w) => w.id !== id);
    saveWorkouts();
    render();
}


/* =====================================================================
   7. СОБЫТИЯ (что происходит при нажатиях)

   addEventListener('click', функция) — «когда на элемент нажмут, вызови эту функцию».
   ===================================================================== */

/*
  Почему () => openDialog(), а не просто openDialog?
  При клике браузер вызывает функцию и передаёт ей объект события (event).
  Если написать .addEventListener('click', openDialog), то событие попадёт в параметр workout,
  и функция решит, что это запись для редактирования. Стрелочная функция
  вызывает openDialog() без параметров — значит, точно «новая тренировка».
*/
document.getElementById('addBtn').addEventListener('click', () => openDialog());
document.getElementById('cancelBtn').addEventListener('click', () => addDialog.close());
addForm.addEventListener('submit', handleSubmit);

/* Закрыть окно нажатием на затемнённый фон вокруг него.
   Если нажали именно на сам <dialog> (а не на что-то внутри формы) — это клик по фону. */
addDialog.addEventListener('click', (event) => {
    if (event.target === addDialog) addDialog.close();
});

/* Переключение месяцев стрелками */
document.getElementById('prevMonth').addEventListener('click', () => changeMonth(-1));
document.getElementById('nextMonth').addEventListener('click', () => changeMonth(1));

function changeMonth(step) {
    viewMonth += step;
    // Если ушли за декабрь — переходим на январь следующего года, и наоборот
    if (viewMonth > 11) {
        viewMonth = 0;
        viewYear++;
    } else if (viewMonth < 0) {
        viewMonth = 11;
        viewYear--;
    }
    render();
}


/* =====================================================================
   8. ЗАПУСК
   ===================================================================== */

renderLegend();
renderTypeChips();
render();

/*
  Service worker — помощник, который работает в фоне и сохраняет файлы приложения
  на телефоне. Благодаря ему приложение открывается даже без интернета.
  Подробнее — в файле sw.js.

  Работает только на https или на localhost. При проверке с телефона по Wi-Fi (http)
  регистрация не пройдёт — это нормально, само приложение всё равно работает.
*/
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch((error) => {
        console.info('Офлайн-режим недоступен (нужен https):', error.message);
    });
}
