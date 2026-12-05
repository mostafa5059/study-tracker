const STORAGE_KEY = 'study-tracker-v3';
const OLD_KEY     = 'study-tracker-courses-v2'; // للترقية من النسخة القديمة

/* عناصر اليوم */
const todayPctEl   = document.getElementById('todayPct');
const todayBarFill = document.getElementById('todayBarFill');
const todayCounter = document.getElementById('todayCounter');
const streakBadge  = document.getElementById('streakBadge');
const goalInput    = document.getElementById('goalInput');
const minutesInput = document.getElementById('minutesInput');
const studiedBtn   = document.getElementById('studiedBtn');
const noteInput    = document.getElementById('noteInput');

/* عناصر الكورسات */
const courseForm   = document.getElementById('courseForm');
const courseInput  = document.getElementById('courseInput');
const coursesList  = document.getElementById('coursesList');
const emptyMsg     = document.getElementById('emptyMsg');
const globalPct    = document.getElementById('globalPct');
const globalBarFill= document.getElementById('globalBarFill');
const globalCounter= document.getElementById('globalCounter');

/* ---------- الحالة والتخزين ---------- */
let state = loadState();
saveState(); // يضمن الحفظ (حتى لو كان ترحيل)

function loadState(){
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch(e){}

  // ترحيل تلقائي من النسخة القديمة (الكورسات بس)
  if (!s){
    let oldCourses = [];
    try { oldCourses = JSON.parse(localStorage.getItem(OLD_KEY)) || []; } catch(e){}
    s = { courses: oldCourses, dailyGoal: 60, log: {} };
  }
  if (!Array.isArray(s.courses)) s.courses = [];
  if (typeof s.dailyGoal !== 'number' || s.dailyGoal <= 0) s.dailyGoal = 60;
  if (!s.log || typeof s.log !== 'object') s.log = {};
  return s;
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid(){
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* ---------- أدوات التاريخ ---------- */
function dayKey(d = new Date()){
  const y = d.getFullYear();
  const m = String(d.getMonth()+1).padStart(2,'0');
  const day = String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}

function todayEntry(){
  const k = dayKey();
  if (!state.log[k]) state.log[k] = { minutes: 0, note: '' };
  return state.log[k];
}

/**
 * الـstreak = عدد الأيام المتتالية اللي فيها دقايق > 0
 * لو النهارده لسه مفيش دقايق، نبدأ العدّ من إمبارح
 * (عشان الـstreak مايتكسرش غير لما تعدّي يوم كامل من غير مذاكرة)
 */
function calcStreak(){
  let streak = 0;
  const d = new Date();
  const t = state.log[dayKey(d)];
  if (!t || !t.minutes) d.setDate(d.getDate() - 1);

  while (true){
    const e = state.log[dayKey(d)];
    if (e && e.minutes > 0){
      streak++;
      d.setDate(d.getDate() - 1);
    } else break;
  }
  return streak;
}

/* ---------- رسم اليوم ---------- */
function renderToday(){
  const entry   = todayEntry();
  const goal    = state.dailyGoal;
  const minutes = entry.minutes || 0;
  const pct     = goal > 0 ? Math.min(100, Math.round(minutes / goal * 100)) : 0;

  todayPctEl.textContent    = pct + '%';
  todayBarFill.style.width  = pct + '%';
  todayCounter.textContent  = `${minutes} من ${goal} دقيقة`;

  const streak = calcStreak();
  streakBadge.textContent = `🔥 ${streak} يوم متتالي`;

  // تنبيه بصري لو الـstreak موجود بس النهارده لسه مذاكرتش
  if (streak > 0 && minutes === 0) streakBadge.classList.add('warn');
  else                             streakBadge.classList.remove('warn');
}

function initToday(){
  todayEntry();
  goalInput.value = state.dailyGoal;
  noteInput.value = state.log[dayKey()].note || '';
  renderToday();
}

/* ---------- عمليات اليوم ---------- */
function addMinutes(m){
  const entry = todayEntry();
  entry.minutes = (entry.minutes || 0) + m;
  saveState();
  renderToday();
}

studiedBtn.addEventListener('click', () => {
  const raw = parseInt(minutesInput.value, 10);
  const minutes = Number.isFinite(raw) && raw > 0 ? raw : 25; // افتراضي 25 لو فاضي
  addMinutes(minutes);
  minutesInput.value = '';
  minutesInput.focus();
});

minutesInput.addEventListener('keydown', e => {
  if (e.key === 'Enter'){ e.preventDefault(); studiedBtn.click(); }
});

goalInput.addEventListener('change', () => {
  const v = parseInt(goalInput.value, 10);
  if (Number.isFinite(v) && v > 0 && v <= 1440){
    state.dailyGoal = v;
    saveState();
    renderToday();
  } else {
    goalInput.value = state.dailyGoal;
  }
});

let noteTimer;
noteInput.addEventListener('input', () => {
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => {
    const entry = todayEntry();
    entry.note = noteInput.value;
    saveState();
  }, 300);
});
noteInput.addEventListener('blur', () => {
  const entry = todayEntry();
  entry.note = noteInput.value;
  saveState();
});

/* ---------- تقدم الكورسات ---------- */
function calcProgress(lessons){
  const total = lessons.length;
  const done  = lessons.filter(l => l.done).length;
  const pct   = total ? Math.round(done / total * 100) : 0;
  return { total, done, pct };
}

function updateGlobalProgress(){
  let total = 0, done = 0;
  state.courses.forEach(c => {
    total += c.lessons.length;
    done  += c.lessons.filter(l => l.done).length;
  });
  const pct = total ? Math.round(done / total * 100) : 0;
  globalPct.textContent      = pct + '%';
  globalBarFill.style.width  = pct + '%';
  globalCounter.textContent  = `${done} من ${total} درس مكتمل`;
}

/* ---------- رسم كورس ---------- */
function renderCourse(course){
  const article = document.createElement('article');
  article.className = 'course';
  article.dataset.courseId = course.id;

  const head = document.createElement('div');
  head.className = 'course-head';

  const title = document.createElement('h2');
  title.className = 'course-title';
  title.textContent = course.name;

  const delBtn = document.createElement('button');
  delBtn.className = 'del-course';
  delBtn.textContent = '✕';
  delBtn.setAttribute('aria-label', 'حذف الكورس');
  delBtn.addEventListener('click', () => {
    if (confirm(`حذف كورس "${course.name}" وكل دروسه؟`)) deleteCourse(course.id);
  });

  head.append(title, delBtn);
  article.appendChild(head);

  const { total, done, pct } = calcProgress(course.lessons);

  const top = document.createElement('div');
  top.className = 'progress-top';
  const topLabel = document.createElement('span');
  topLabel.textContent = 'التقدم';
  const pctEl = document.createElement('span');
  pctEl.className = 'pct';
  pctEl.textContent = pct + '%';
  top.append(topLabel, pctEl);
  article.appendChild(top);

  const bar = document.createElement('div');
  bar.className = 'bar';
  const fill = document.createElement('div');
  fill.className = 'bar-fill';
  fill.style.width = pct + '%';
  bar.appendChild(fill);
  article.appendChild(bar);

  const counter = document.createElement('p');
  counter.className = 'counter';
  counter.textContent = `${done} من ${total} درس مكتمل`;
  article.appendChild(counter);

  const ul = document.createElement('ul');
  ul.className = 'lesson-list';

  if (course.lessons.length === 0){
    const empty = document.createElement('li');
    empty.className = 'lesson-empty';
    empty.textContent = 'لا توجد دروس بعد';
    ul.appendChild(empty);
  } else {
    course.lessons.forEach(lesson => {
      const li = document.createElement('li');
      li.className = 'lesson' + (lesson.done ? ' done' : '');

      const check = document.createElement('button');
      check.className = 'check';
      check.textContent = lesson.done ? '✓' : '';
      check.setAttribute('aria-label', lesson.done ? 'إلغاء الإكمال' : 'إكمال الدرس');
      check.addEventListener('click', () => toggleLesson(course.id, lesson.id));

      const span = document.createElement('span');
      span.className = 'lesson-text';
      span.textContent = lesson.title;

      const del = document.createElement('button');
      del.className = 'del';
      del.textContent = '✕';
      del.setAttribute('aria-label', 'حذف الدرس');
      del.addEventListener('click', () => deleteLesson(course.id, lesson.id));

      li.append(check, span, del);
      ul.appendChild(li);
    });
  }
  article.appendChild(ul);

  const form = document.createElement('form');
  form.className = 'add-lesson-form';

  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'أضف درس...';
  input.maxLength = 80;
  input.autocomplete = 'off';

  const btn = document.createElement('button');
  btn.type = 'submit';
  btn.textContent = '+';
  btn.setAttribute('aria-label', 'إضافة درس');

  form.append(input, btn);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    addLesson(course.id, text);
    focusCourseInput(course.id);
  });
  article.appendChild(form);

  return article;
}

function focusCourseInput(courseId){
  const el = coursesList.querySelector(`[data-course-id="${courseId}"] .add-lesson-form input`);
  if (el) el.focus();
}

function renderCourses(){
  coursesList.innerHTML = '';
  state.courses.forEach(c => coursesList.appendChild(renderCourse(c)));
  emptyMsg.style.display = state.courses.length ? 'none' : 'block';
  updateGlobalProgress();
}

/* ---------- عمليات الكورسات ---------- */
function addCourse(name){
  state.courses.push({ id: uid(), name, lessons: [] });
  saveState(); renderCourses();
}
function deleteCourse(id){
  state.courses = state.courses.filter(c => c.id !== id);
  saveState(); renderCourses();
}
function addLesson(courseId, title){
  const c = state.courses.find(c => c.id === courseId);
  if (!c) return;
  c.lessons.push({ id: uid(), title, done: false });
  saveState(); renderCourses();
}
function toggleLesson(courseId, lessonId){
  const c = state.courses.find(c => c.id === courseId);
  if (!c) return;
  const l = c.lessons.find(l => l.id === lessonId);
  if (!l) return;
  l.done = !l.done;
  saveState(); renderCourses();
}
function deleteLesson(courseId, lessonId){
  const c = state.courses.find(c => c.id === courseId);
  if (!c) return;
  c.lessons = c.lessons.filter(l => l.id !== lessonId);
  saveState(); renderCourses();
}

/* ---------- إضافة كورس ---------- */
courseForm.addEventListener('submit', e => {
  e.preventDefault();
  const name = courseInput.value.trim();
  if (!name) return;
  addCourse(name);
  courseInput.value = '';
  courseInput.focus();
});

/* ---------- الإقلاع ---------- */
initToday();
renderCourses();