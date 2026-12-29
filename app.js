'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#' + name + '"/></svg>';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 760px)');
const images = key => 'assets/' + key + '.webp';
const amount = number => number.toLocaleString('ru-RU') + ' BYN';
const info = {...shop, address: shop.city + ', ' + shop.street};
$$('[data-info]').forEach(node => node.textContent = info[node.dataset.info]);
$$('svg.icon').forEach(svg => svg.setAttribute('aria-hidden', 'true'));
$('footer nav').innerHTML = $('#nav').innerHTML;

// Только после настройки координат загрузится карта.
if (Array.isArray(shop.coordinates)) {
  const [lat, lon] = shop.coordinates;
  if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat)<85 && Math.abs(lon)<180) {
    const frame = document.createElement('iframe');
    const box = [lon-.01,lat-.005,lon+.01,lat+.005].join(',');
    frame.src = 'https://www.openstreetmap.org/export/embed.html?' +
      new URLSearchParams({bbox:box, layer:'mapnik', marker:lat+','+lon});
    frame.loading = 'lazy';
    frame.title = 'Расположение мастерской';
    $('#map').hidden = false;
    $('#map').append(frame);
  }
}

// Навигация
const header = $('#header');
const menu = $('#menu');
function toggleMenu(open) {
  header.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
}
menu.onclick = () => {
  const opening = !header.classList.contains('open');
  toggleMenu(opening);
  if (opening) links[0].focus({preventScroll:true});
};
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
header.addEventListener('focusout', event => {
  if (!header.contains(event.relatedTarget)) toggleMenu(false);
});
const links = $$('#nav a');
const sections = links.map(a => $(a.hash));
const hero = $('.hero');
function onScroll() {
  const y = window.scrollY;
  header.classList.toggle('solid', y > 24);
  if (!reduce.matches && !mobile.matches && y < hero.offsetHeight) {
    hero.style.setProperty('--shift', Math.max(0,y * .085) + 'px');
  }
  const atEnd = y + innerHeight >= document.documentElement.scrollHeight - 2;
  links.forEach((a,i) => {
    const {top, bottom} = sections[i].getBoundingClientRect();
    if (atEnd ? a.hash === '#contacts' : top < innerHeight*.38 && bottom > innerHeight*.38) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
addEventListener('scroll', onScroll, {passive:true});
addEventListener('resize', onScroll);
onScroll();

function animateIn(node) {
  if (!reduce.matches) node.animate([{opacity:.4,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'});
}
const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) {
    animateIn(entry.target);
    reveal.unobserve(entry.target);
  }
}));
$$('main h2, .process, .about-grid img').forEach(element => reveal.observe(element));

// Фотографии главного экрана
const slides = [
  ['car','Графитовый Porsche 911 в ремонтном боксе'],
  ['master','Механик за работой в моторном отсеке'],
  ['garage','Автомобили на подъёмниках в мастерской']
];
let slide = 0;
function showSlide(delta) {
  slide = (slide + delta + slides.length) % slides.length;
  const [key, description] = slides[slide];
  const pic = $('#heroPic');
  $('source',pic).srcset = images(slide ? key : 'car-small');
  $('img',pic).src = images(key);
  $('img',pic).alt = description;
  pic.classList.toggle('secondary', slide !== 0);
  $('#slideNo').textContent = '0'+(slide+1);
  $('.track').style.setProperty('--position', slide*100+'%');
  if (!reduce.matches) pic.animate([{opacity:.35},{opacity:1}],400);
}
$$('[data-slide]').forEach(btn => btn.onclick = () => showSlide(Number(btn.dataset.slide)));
let start;
hero.addEventListener('touchstart', event => start = event.touches[0], {passive:true});
hero.addEventListener('touchend', event => {
  const end = event.changedTouches[0];
  if (!start) return;
  const dx = end.clientX-start.clientX;
  if (Math.abs(dx)>60 && Math.abs(dx)>1.8*Math.abs(end.clientY-start.clientY)) showSlide(dx<0 ? 1 : -1);
}, {passive:true});

// Окна. Элемент dialog сам удерживает фокус внутри и обрабатывает Escape.
function openModal(dialog) {
  toggleMenu(false);
  dialog.showModal();
  dialog.scrollTop = 0;
}
$$('dialog').forEach(dialog => {
  $$('[data-close]',dialog).forEach(btn => btn.onclick = () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) dialog.close();
  });
});

// Каталог: на узких экранах описание переезжает под активную строку.
let activeService = 0;
const serviceView = $('#serviceView');
const serviceList = $('#serviceList');
function positionService() {
  if (mobile.matches) serviceList.children[activeService].append(serviceView);
  else $('.service-layout').append(serviceView);
}
function pickService(i, scroll = false) {
  const collapse = mobile.matches && scroll && activeService===i && !serviceView.hidden;
  activeService = i;
  serviceView.hidden = collapse;
  const job = services[i];
  $$('.service-btn').forEach((btn,idx) => btn.setAttribute('aria-expanded', !collapse && i === idx));
  $('#serviceName').textContent = job.name;
  $('#serviceText').textContent = job.text;
  $('#serviceTime').textContent = job.time;
  $('#servicePrice').textContent = 'от ' + amount(job.price);
  $('#serviceImage').src = images(job.image);
  positionService();
  if (scroll && !collapse) {
    animateIn(serviceView);
    if (mobile.matches) serviceList.children[i].scrollIntoView({block:'start'});
  }
}
services.forEach((job,i) => {
  const row = document.createElement('div');
  row.className = 'service-row';
  const btn = document.createElement('button');
  btn.className = 'service-btn';
  btn.setAttribute('aria-controls','serviceView');
  btn.textContent = job.name;
  btn.insertAdjacentHTML('beforeend',icon('next'));
  btn.onclick = () => pickService(i,true);
  row.append(btn);
  serviceList.append(row);
});
mobile.addEventListener('change',() => pickService(activeService));
pickService(0);
$('#bookService').onclick = () => openBooking({ids:[services[activeService].id]});
$$('[data-book]').forEach(btn => btn.onclick = () => openBooking());

// Марку и модель можно выбрать из списка или ввести вручную.
function carPicker(root, required) {
  root.innerHTML = '<label class="wide">Категория<select name="category"></select></label>' +
    '<label>Марка автомобиля<select name="make"></select></label>' +
    '<label>Модель автомобиля<select name="model"></select></label>' +
    '<label hidden>Своя марка<input name="customMake" maxlength="40"></label>' +
    '<label hidden>Своя модель<input name="customModel" maxlength="50"></label>';
  const [category,make,model] = $$('select',root);
  const [customMake,customModel] = $$('input',root);
  make.required = model.required = customMake.required = customModel.required = required;
  categories.forEach((item,i) => category.add(new Option(item.name,i)));
  make.add(new Option('Выберите марку',''));
  Object.keys(cars).forEach(key => make.add(new Option(key,key)));
  make.add(new Option('Другая марка','other'));
  function updateCustom() {
    for (const [select,input] of [[make,customMake],[model,customModel]]) {
      input.disabled = input.parentElement.hidden = select.value !== 'other';
      if (input.disabled) input.value = '';
    }
  }
  function updateModels() {
    model.replaceChildren(new Option(make.value ? 'Выберите модель' : 'Сначала марка',''));
    model.disabled = !make.value || make.value === 'other';
    (cars[make.value] || []).forEach(key => model.add(new Option(key,key)));
    model.add(new Option('Другая модель','other'));
    if (make.value === 'other') model.value = 'other';
    updateCustom();
  }
  make.addEventListener('change', updateModels);
  model.addEventListener('change', updateCustom);
  function set(data={}) {
    category.value = data.category || '0';
    make.value = data.make || '';
    updateModels();
    model.value = data.model || '';
    updateCustom();
    customMake.value = data.customMake || '';
    customModel.value = data.customModel || '';
  }
  set();
  const get = () => Object.fromEntries($$('select,input',root).map(input => [input.name,input.value.trim()]));
  return {set,get};
}

// Обе формы используют одни и те же цены и правило округления.
const allJobs = services.concat(extras);
function makeChoices(root) {
  for (const list of [services,extras]) {
    const group = document.createElement('fieldset');
    group.innerHTML = '<legend>' + (list===services ? 'Основные услуги' : 'Дополнительно') + '</legend>';
    list.forEach(job => {
      const row = document.createElement('label');
      row.className = 'check';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = job.id;
      input.name = 'jobs';
      row.append(input, job.name, document.createElement('small'));
      group.append(row);
    });
    root.append(group);
  }
  return {
    set(ids) { $$('input',root).forEach(input => input.checked = ids.includes(input.value)); },
    get() { return $$('input:checked',root).map(input => input.value); },
    prices(category) { $$('small',root).forEach((node,i) => node.textContent = amount(priceFor(allJobs[i],category))); }
  };
}
function priceFor(job, category) {
  return Math.round(job.price * categories[category].factor);
}
function quote(ids, category) {
  const lines = allJobs.filter(job => ids.includes(job.id))
    .map(job => ({id:job.id, name:job.name, value:priceFor(job,category)}));
  return {lines, total:lines.reduce((sum,line) => sum + line.value, 0)};
}
function addLine(root, name, value, className = '') {
  const row = document.createElement('div');
  row.className = 'line ' + className;
  const title = document.createElement('span');
  title.textContent = name;
  const detail = document.createElement('strong');
  detail.textContent = value;
  row.append(title,detail);
  root.append(row);
}
function renderQuote(root, estimate, unknown=false) {
  root.replaceChildren();
  if (!estimate.lines.length && !unknown) {
    const empty = document.createElement('p');
    empty.className = 'note';
    empty.textContent = 'Отметьте работы в списке, чтобы узнать их стоимость.';
    root.append(empty);
  }
  estimate.lines.forEach(line => addLine(root,line.name,amount(line.value)));
  if (unknown) addLine(root,'Неизвестная неисправность','После осмотра');
  addLine(root, 'Итого', estimate.total ? 'от '+amount(estimate.total) : unknown ? 'После осмотра' : amount(0), 'total');
}
const calcCar = carPicker($('#carPicker'),false);
const calcWork = makeChoices($('#calcChoices'));
function updateCalc() {
  const ids = calcWork.get();
  const {category} = calcCar.get();
  calcWork.prices(category);
  renderQuote($('#bill'),quote(ids,category));
  $('#transfer').disabled = !ids.length;
}
$('#carPicker').addEventListener('change',updateCalc);
$('#calcChoices').addEventListener('change',updateCalc);
$('#resetCalc').onclick = () => {
  calcCar.set();
  calcWork.set([]);
  updateCalc();
};
$('#transfer').onclick = () => openBooking({car:calcCar.get(), ids:calcWork.get()});
updateCalc();

// Портфолио и сравнение фотографий
function previewProject(item) {
  $('#galleryTitle').textContent = item.title;
  const body = $('#galleryBody');
  body.replaceChildren();
  const frame = document.createElement('div');
  frame.className = 'project-photo';
  const main = new Image();
  main.src = images(item.image);
  main.alt = item.title + ' — ' + item.car;
  frame.append(main);
  body.append(frame);
  if (item.before) {
    frame.classList.add('compare');
    const before = new Image();
    before.src = images(item.before);
    before.alt = 'Фара до полировки';
    frame.append(before);
    frame.insertAdjacentHTML('beforeend','<span>До</span><span>После</span><i></i><input aria-label="Доля фотографии до полировки" type="range" min="0" max="100" value="50">');
    $('input',frame).oninput = event => frame.style.setProperty('--split',event.target.value+'%');
  }
  const caption = document.createElement('p');
  caption.textContent = item.car + '. ' + item.text;
  body.append(caption);
  openModal($('#galleryModal'));
}
function filterProjects(category) {
  $$('.filters button').forEach(btn => btn.setAttribute('aria-pressed', btn.textContent === category));
  const grid = $('.projects');
  grid.replaceChildren();
  projects.filter(p => category==='Все' || p.category===category).forEach(item => {
    const btn = document.createElement('button');
    btn.className = 'project';
    btn.innerHTML = '<span class="thumb"><img loading="lazy" alt="" src="' + images(item.image) + '">' +
      (item.before?'<span class="tag">До / После</span>':'') + icon('zoom')+'</span><strong></strong><span></span>';
    $('strong',btn).textContent = item.title;
    btn.lastElementChild.textContent = item.car;
    btn.onclick = () => previewProject(item);
    grid.append(btn);
  });
  animateIn(grid);
}
for (const category of new Set(['Все',...projects.map(p=>p.category)])) {
  const btn = document.createElement('button');
  btn.textContent = category;
  btn.onclick = () => filterProjects(category);
  $('.filters').append(btn);
}
filterProjects('Все');

let review = 0;
function showReview(step) {
  review = (review + step + reviews.length) % reviews.length;
  const [quote,name,car] = reviews[review];
  $('blockquote').textContent = '«' + quote + '»';
  $('figcaption').textContent = name + ' · ' + car;
  animateIn($('.reviews figure'));
}
$$('[data-review]').forEach(btn => btn.onclick = () => showReview(Number(btn.dataset.review)));
showReview(0);
questions.forEach(([question, answer],i) => {
  const div = document.createElement('div');
  div.className = 'question';
  div.innerHTML = '<h3><button aria-expanded="false" aria-controls="answer'+i+'"><span></span>'+icon('plus')+'</button></h3><div id="answer'+i+'" aria-hidden="true"><p></p></div>';
  $('span',div).textContent = question;
  $('p',div).textContent = answer;
  const btn = $('button',div);
  btn.onclick = () => {
    const open = div.classList.toggle('expanded');
    btn.setAttribute('aria-expanded',open);
    $('div',div).setAttribute('aria-hidden',!open);
  };
  $('#questions').append(div);
});

// В демоверсии даём только подготовить текст, без перехода к чужим контактам.
$$('[data-channel]').forEach(btn => btn.onclick = () => {
  const channel = btn.dataset.channel;
  if (channel==='Telegram' && /^https:\/\/t\.me\/[a-zA-Z0-9_]+$/.test(shop.telegram)) {
    window.open(shop.telegram,'_blank','noopener,noreferrer');
    return;
  }
  $('#messageTitle').textContent = channel;
  $('#messageText').value = 'Здравствуйте! Хочу уточнить стоимость ремонта и ближайшее время для записи.';
  $('#copyStatus').textContent = '';
  openModal($('#messageModal'));
});
$('#copyMessage').onclick = async () => {
  const field = $('#messageText');
  const status = $('#copyStatus');
  if (!field.value.trim()) { status.textContent = 'Введите сообщение.'; field.focus(); return; }
  try {
    await navigator.clipboard.writeText(field.value);
    status.textContent = 'Текст скопирован. Сообщение не отправлено.';
  } catch {
    field.select();
    status.textContent = 'Скопируйте выделенный текст через меню браузера.';
  }
};
