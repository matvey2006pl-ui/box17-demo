'use strict';

const booking = $('#booking');
const request = $('#requestForm');
const fields = request.elements;
const bookCar = carPicker($('#bookPicker'),true);
const bookWork = makeChoices($('#bookChoices'));
const steps = $$('.step');
const titles = ['Ваш автомобиль','Что нужно сделать?','Дата и время','Ваши контакты','Проверьте заявку'];
const reminder = $('#remindForm');
const r = reminder.elements;
let stage = 0;
let files = [];
let checkingPhotos = false;
let sending = false;
let session = 0;

// Считаем по часовому поясу мастерской, даже если посетитель в другой стране.
function nowInMinsk() {
  const format = new Intl.DateTimeFormat('sv-SE',{
    timeZone:shop.zone, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  });
  const parts = Object.fromEntries(format.formatToParts(new Date()).map(p => [p.type,p.value]));
  return {date:parts.year+'-'+parts.month+'-'+parts.day, time:parts.hour+':'+parts.minute};
}
const dateLabel = iso => iso.split('-').reverse().join('.');
function refreshLimits() {
  const {date} = nowInMinsk();
  fields.date.min = date;
  fields.year.max = date.slice(0,4);
  r.last.max = date;
  r.due.min = date;
}

function formatPhone(field) {
  if (['+', '+3', '+37', '+375','3','37','375','8','80'].includes(field.value)) return;
  let digits = field.value.replace(/\D/g,'');
  if (digits.startsWith('375')) digits = digits.slice(3);
  else if (digits.startsWith('80')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = digits.slice(1);
  digits = digits.slice(0,9);
  let result = digits ? '+375 ('+digits.slice(0,2) : '';
  if (digits.length>2) result += ') '+digits.slice(2,5);
  if (digits.length>5) result += '-'+digits.slice(5,7);
  if (digits.length>7) result += '-'+digits.slice(7,9);
  field.value = result;
}
fields.phone.addEventListener('input',event => {
  const input = event.target;
  const toRight = input.value.slice(input.selectionStart).replace(/\D/g,'').length;
  formatPhone(input);
  if (toRight) {
    let pos = input.value.length;
    let left = toRight;
    while (pos && left) if (/\d/.test(input.value[--pos])) left--;
    input.setSelectionRange(pos,pos);
  }
});
fields.vin.addEventListener('input', () => fields.vin.value = fields.vin.value.toUpperCase());

function problem(input) {
  if (input.disabled) return '';
  const v = input.value.trim();
  if (input.validity.badInput) return 'Проверьте введённое значение.';
  if (input.required && input.type==='checkbox' && !input.checked) return 'Для оформления заявки требуется согласие.';
  if (input.required && !v) return input.tagName==='SELECT' ? 'Выберите вариант.' : 'Заполните поле.';
  if (!v) return '';
  const names = {
    year:'Укажите год от 1886 до '+fields.year.max+'.',
    mileage:'Пробег — целое число от 0 до 9 999 999.',
    date:'Выберите сегодня или более позднюю дату.',
    last:'Дата прошлого обслуживания не может быть в будущем.',
    due:'Выберите дату не раньше сегодняшней.',
    interval:'Введите от 1 до 120 целых месяцев.'
  };
  if (!input.validity.valid) return names[input.name] || 'Проверьте значение.';
  if (input.type==='date' && !/^\d{4}-/.test(v)) return 'Укажите дату с четырёхзначным годом.';
  switch(input.name) {
    case 'phone':
      if (!/^375[1-9]\d{8}$/.test(v.replace(/\D/g,''))) return 'Введите +375, затем 9 цифр с кодом оператора или города.';
      break;
    case 'customer':
      if (!/^[\p{L}][\p{L} .’'\-]*$/u.test(v)) return 'Укажите имя буквами.';
      break;
    case 'telegram':
      if (!/^@?[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(v)) return 'Введите 5–32 латинских знака, начиная с буквы. Можно использовать цифры и _.';
      break;
    case 'vin':
      if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(v)) return 'Нужны 17 цифр или латинских букв без I, O и Q.';
      break;
    case 'date':
      if (!availableTimes(v).length) return 'На этот день время закончилось. Выберите другую дату.';
      break;
    case 'time':
    case 'alternative':
      if (!availableTimes(fields.date.value).includes(v)) return 'Это время уже прошло. Выберите другое.';
      break;
    case 'due':
      if (r.last.value && v <= r.last.value) return 'Выберите дату после предыдущего обслуживания.';
      break;
  }
  return '';
}
let issueCount = 0;
function validate(input) {
  const message = problem(input);
  const label = input.closest('label');
  let error = $('.field-error',label);
  if (message && !error) {
    error = document.createElement('span');
    error.className = 'field-error';
    error.id = 'error'+(++issueCount);
    label.append(error);
    input.setAttribute('aria-describedby',error.id);
  }
  if (error) error.textContent = message;
  input.setAttribute('aria-invalid',Boolean(message));
  return !message;
}
function validateBlock(block) {
  refreshLimits();
  const invalid = $$('input:not([type=file]), textarea, select',block).filter(input => !validate(input));
  if (invalid.length) invalid[0].focus();
  return !invalid.length;
}
function clearErrors(form) {
  $$('.error, .field-error',form).forEach(el => el.textContent = '');
  $$('[aria-invalid]',form).forEach(el => el.removeAttribute('aria-invalid'));
}
for (const form of [request,reminder]) {
  const check = ({target,type}) => {
    if (!target.matches('select,textarea,input:not([type=file])')) return;
    if (type !== 'input' || target.hasAttribute('aria-invalid') || target.value) validate(target);
    if (target.name === 'make' || target.name === 'model') {
      $$('input:disabled,select:disabled',form).forEach(validate);
      if (target.name==='make' && form===request) {
        const model = fields.model;
        model.removeAttribute('aria-invalid');
        const err = $('.field-error',model.parentElement);
        if (err) err.textContent = '';
      }
    }
  };
  ['input','change','focusout'].forEach(type => form.addEventListener(type,check));
}

function availableTimes(date) {
  const now = nowInMinsk();
  if (!date || date<now.date) return [];
  const times = [];
  for (let minutes=shop.opens*60; minutes<shop.closes*60; minutes+=30) {
    const time = String(Math.floor(minutes/60)).padStart(2,'0')+':'+(minutes%60?'30':'00');
    if (date>now.date || time>now.time) times.push(time);
  }
  return times;
}
function refreshTimes() {
  const times = availableTimes(fields.date.value);
  for (const select of [fields.time,fields.alternative]) {
    const old = select.value;
    const main = select===fields.time;
    const choices = times.filter(t => main || t!==fields.time.value);
    const label = !fields.date.value?'Сначала дата':main?'Выберите время':'Необязательно';
    select.replaceChildren(new Option(label,''));
    choices.forEach(t => select.add(new Option(t,t)));
    if (choices.includes(old)) select.value = old;
    select.disabled = !choices.length;
    if (select.disabled || select.value) validate(select);
  }
  $('#timeNote').textContent = shop.hours + '. Время визита можно выбрать с шагом в 30 минут.';
}
fields.date.addEventListener('change',refreshTimes);
fields.time.addEventListener('change',refreshTimes);

// Объектные ссылки живут только до удаления фотографии или закрытия формы.
function clearPhotos() {
  files.forEach(item => URL.revokeObjectURL(item.url));
  files = [];
  $('#previews').replaceChildren();
}
function renderPhotos() {
  const previews = $('#previews');
  previews.replaceChildren();
  files.forEach(item => {
    const wrap = document.createElement('div');
    const picture = new Image();
    picture.src = item.url;
    picture.alt = item.file.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.innerHTML = icon('close');
    remove.setAttribute('aria-label','Удалить '+item.file.name);
    remove.onclick = () => {
      URL.revokeObjectURL(item.url);
      files = files.filter(f=>f!==item);
      renderPhotos();
      $('#photoError').textContent = '';
      $('#photos').focus();
    };
    wrap.append(picture,remove);
    previews.append(wrap);
  });
}
$('#photos').onchange = async event => {
  const input = event.target;
  const current = session;
  const selection = [...input.files];
  input.value = '';
  checkingPhotos = input.disabled = $('#continue').disabled = true;
  $('#photoError').textContent = 'Проверяем фотографии…';
  let message = '';
  for (const file of selection) {
    if (files.length>=4) { message = 'Можно добавить не более четырёх фотографий.'; break; }
    if (!['image/jpeg','image/webp','image/png'].includes(file.type) || file.size>5*1024*1024) {
      message = 'Пропущен файл. Нужен JPEG, PNG или WebP до 5 МБ.';
      continue;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      if (current!==session) { URL.revokeObjectURL(url); return; }
      if (img.naturalWidth * img.naturalHeight > 50000000) throw new Error();
      files.push({file,url});
    } catch {
      URL.revokeObjectURL(url);
      if (current!==session) return;
      message = 'Не удалось прочитать фото. Попробуйте другое изображение до 50 мегапикселей.';
    }
  }
  renderPhotos();
  $('#photoError').textContent = message;
  checkingPhotos = input.disabled = $('#continue').disabled = false;
};

function updateJobs() {
  const category = bookCar.get().category;
  bookWork.prices(category);
  const {total} = quote(bookWork.get(),category);
  $('.subprice').textContent = total ? 'Работы от '+amount(total)+' без запчастей' : 'Стоимость определим после осмотра';
  if (total || fields.unknown.checked) $('#workError').textContent = '';
}
request.addEventListener('change', updateJobs);

// Сводка и точка подключения серверной части используют одни данные.
function collectRequest() {
  const car = bookCar.get();
  const data = Object.fromEntries(new FormData(request));
  return {
    vehicle:{category:categories[car.category].name, make:car.customMake||car.make, model:car.customModel||car.model,
      year:Number(data.year),engine:data.engine,mileage:Number(data.mileage),vin:data.vin.trim()},
    estimate:quote(bookWork.get(),car.category), unknown:fields.unknown.checked, issue:data.issue.trim(),
    preferred:{date:data.date, time:data.time, alternative:data.alternative||'', zone:shop.zone},
    contact:{name:data.customer.trim(),phone:'+'+data.phone.replace(/\D/g,''),method:data.channel,telegram:data.telegram.trim()},
    consent:fields.consent.checked
  };
}
function renderSummary() {
  const box = $('#summary');
  box.replaceChildren();
  const {vehicle:v,estimate,unknown,issue,preferred:t,contact:c} = collectRequest();
  addLine(box,'Автомобиль',[v.make,v.model,v.year].join(' '));
  addLine(box,'Категория',v.category);
  addLine(box,'Двигатель и пробег',v.engine+' · '+v.mileage.toLocaleString('ru-RU')+' км');
  if (v.vin) addLine(box,'VIN',v.vin);
  if (issue) addLine(box,'Описание',issue);
  if (files.length) {
    addLine(box,'Фотографии',files.length);
    files.forEach(({url,file}) => {
      const img = new Image();
      img.src = url;
      img.alt = file.name;
      box.append(img);
    });
  }
  addLine(box,'Визит',dateLabel(t.date)+' в '+t.time);
  if (t.alternative) addLine(box,'Другой вариант',t.alternative);
  addLine(box,'Контакты',c.name+' · '+fields.phone.value);
  addLine(box,'Способ связи',c.method);
  if (c.telegram) addLine(box,'Telegram',c.telegram);
  const bill = document.createElement('div');
  renderQuote(bill,estimate,unknown);
  box.append(bill);
}
function showStage(index) {
  stage = index;
  refreshLimits();
  steps.forEach((element,i) => element.hidden = i!==index);
  $('#stepName').textContent = titles[index];
  $('#stepCount').textContent = 'Шаг '+(index+1)+' из 5';
  $('progress').value = index+1;
  $('#back').hidden = !index;
  $('#continue').textContent = index===4 ? 'Создать демо-заявку' : 'Далее';
  $('#requestError').textContent = '';
  if (index===1) updateJobs();
  if (index===2) refreshTimes();
  if (index===4) renderSummary();
  booking.scrollTop = 0;
  $('#stepName').focus({preventScroll:true});
  animateIn(steps[index]);
}
function openBooking({car,ids=[]}={}) {
  bookCar.set(car);
  bookWork.set(ids);
  request.hidden = false;
  $('#requestResult').hidden = true;
  openModal(booking);
  showStage(0);
}
booking.addEventListener('close', () => {
  session++;
  clearPhotos();
  request.reset();
  clearErrors(request);
  $('#summary').replaceChildren();
  $('#back').disabled = $('#continue').disabled = $('#photos').disabled = checkingPhotos = sending = false;
});
$('#back').onclick = () => { if (!sending && stage>0) showStage(stage-1); };

// Демонстрационный адаптер. Замените на запрос к своему серверу после его настройки.
async function submitRequest(payload,photos) {
  await new Promise(resolve => setTimeout(resolve,450));
  return {demo:true};
}
request.onsubmit = async event => {
  event.preventDefault();
  if (checkingPhotos || sending) return;
  if (!validateBlock(steps[stage])) return;
  if (stage===1 && !bookWork.get().length && !fields.unknown.checked) {
    $('#workError').textContent = 'Выберите услугу или отметьте, что причина неизвестна.';
    fields.unknown.focus();
    return;
  }
  if (stage<4) { showStage(stage+1); return; }
  // За время заполнения выбранное время могло пройти.
  if (!availableTimes(fields.date.value).includes(fields.time.value) || problem(fields.alternative)) {
    showStage(2);
    $('#requestError').textContent = 'Выбранное время уже прошло. Обновите дату или время.';
    return;
  }
  const current = session;
  sending = $('#back').disabled = $('#continue').disabled = true;
  $('#continue').textContent = 'Формируем…';
  try {
    const result = await submitRequest(collectRequest(),files.map(item => item.file));
    if (current!==session) return;
    if (!result.demo) throw new Error();
    request.hidden = true;
    $('#requestResult').hidden = false;
    $('#requestResult h3').focus();
    booking.scrollTop = 0;
  } catch {
    if (current===session) $('#requestError').textContent = 'Не удалось сформировать заявку. Проверьте данные и повторите попытку.';
  } finally {
    if (current===session) {
      sending = $('#back').disabled = $('#continue').disabled = false;
      $('#continue').textContent = 'Создать демо-заявку';
    }
  }
};

// При переносе с 31-го числа используем последний существующий день месяца.
function addMonths(date,months) {
  const [year,month,day] = date.split('-').map(Number);
  const last = new Date(Date.UTC(year,month-1+months+1,0));
  last.setUTCDate(Math.min(day,last.getUTCDate()));
  return last.toISOString().slice(0,10);
}
const preview = $('#remindPreview');
$('#openReminder').onclick = () => {
  refreshLimits();
  openModal($('#remind'));
};
$('#remind').onclose = () => {
  reminder.reset();
  clearErrors(reminder);
  r.other.parentElement.hidden = r.other.disabled = true;
  preview.hidden = true;
  preview.replaceChildren();
};
reminder.oninput = event => {
  preview.hidden = true;
  const target = event.target;
  if (target===r.job) r.other.parentElement.hidden = r.other.disabled = r.job.value!=='Другие работы';
  if (target===r.interval && !r.interval.value) { r.due.value = ''; validate(r.due); }
  if (target===r.due) { r.interval.value = ''; validate(r.interval); }
  if ([r.last,r.interval].includes(target) && r.interval.value && !problem(r.interval) && r.last.value && !problem(r.last)) {
    r.due.value = addMonths(r.last.value,Number(r.interval.value));
    validate(r.due);
  }
};
reminder.onsubmit = event => {
  event.preventDefault();
  if (!validateBlock(reminder)) return;
  const job = r.other.disabled ? r.job.value : r.other.value.trim();
  preview.replaceChildren();
  const heading = document.createElement('h3');
  heading.textContent = 'Пример · '+r.channel.value;
  const msg = document.createElement('p');
  msg.textContent = shop.brand+' · '+dateLabel(r.due.value)+' — '+job+'. Автомобиль — '+r.vehicle.value.trim()+'. Свяжитесь с мастером, чтобы выбрать время.';
  const notice = document.createElement('p');
  notice.className = 'note';
  notice.textContent = r.permission.checked ? 'Согласие отмечено. Доставка не подключена, напоминание не сохранено.' : 'Без согласия уведомления отключены. Это только пример.';
  preview.append(heading,msg,notice);
  preview.hidden = false;
  preview.scrollIntoView({block:'nearest'});
};
