// script.js - fully working demo logic with localStorage and cross-tab sync

const DEMO_PRICES = { breakfast: 20, lunch: 40, dinner: 40 };
const MENU_KEY = 'mp_weekly_menu';
const BOOKING_KEY = 'mp_bookings';
const FEEDBACK_KEY = 'mp_feedback';
const INV_KEY = 'mp_inventory';

// default weekly menu (if not present)
const DEFAULT_MENU = {
  Monday: { Breakfast: "Idli", Lunch: "Dal Rice", Dinner: "Roti Sabzi" },
  Tuesday: { Breakfast: "Poha", Lunch: "Paneer Rice", Dinner: "Chapati Dal" },
  Wednesday: { Breakfast: "Upma", Lunch: "Rajma Rice", Dinner: "Veg Curry" },
  Thursday: { Breakfast: "Dosa", Lunch: "Sambhar Rice", Dinner: "Aloo Roti" },
  Friday: { Breakfast: "Paratha", Lunch: "Dal Fry Rice", Dinner: "Veg Biryani" },
  Saturday: { Breakfast: "Sandwich", Lunch: "Veg Pulao", Dinner: "Noodles" },
  Sunday: { Breakfast: "Poori Bhaji", Lunch: "Chicken Curry", Dinner: "Egg Curry" }
};

function saveJSON(key, value){ localStorage.setItem(key, JSON.stringify(value)); }
function readJSON(key, fallback){ return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }

function saveUser(user){ localStorage.setItem('mp_user', JSON.stringify(user)); }
function getUser(){ return JSON.parse(localStorage.getItem('mp_user') || 'null'); }
function logout(){ localStorage.removeItem('mp_user'); location.href = 'index.html'; }

function initStorageDefaults(){
  if(!localStorage.getItem(MENU_KEY)) saveJSON(MENU_KEY, DEFAULT_MENU);
  if(!localStorage.getItem(BOOKING_KEY)) saveJSON(BOOKING_KEY, []);
  if(!localStorage.getItem(FEEDBACK_KEY)) saveJSON(FEEDBACK_KEY, []);
  if(!localStorage.getItem(INV_KEY)) saveJSON(INV_KEY, []);
}

// helper for current page
function pageName(){ return location.pathname.split('/').pop() || 'index.html'; }

/* ---------- on load ---------- */
document.addEventListener('DOMContentLoaded', () => {
  initStorageDefaults();

  const page = pageName();
  if(page === 'index.html' || page === 'login.html') initLogin();
  if(page === 'student.html') initStudent();
  if(page === 'manager.html') initManager();
  if(page === 'admin.html') initAdmin();
});

// ------------------- LOGIN -------------------
function initLogin(){
  const loginForm = document.getElementById('loginForm');
  const demos = document.querySelectorAll('.demo-btn');
  demos.forEach(b => {
    b.addEventListener('click', () => {
      const role = b.dataset.role;
      const email = role + '@demo.edu';
      document.getElementById('email').value = email;
      document.getElementById('password').value = 'demo';
      document.getElementById('roleSelect').value = role;
    });
  });

  if(!loginForm) return;
  loginForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const pass = document.getElementById('password').value.trim();
    const role = document.getElementById('roleSelect').value;
    if(!email || !pass || !role) return alert('Fill all fields');
    const user = { name: email.split('@')[0], email, role, id: 'ID' + Math.floor(Math.random()*900000 + 1000) };
    saveUser(user);
    if(role === 'student') location.href = 'student.html';
    else if(role === 'manager') location.href = 'manager.html';
    else location.href = 'admin.html';
  });
}

// ------------------- STUDENT -------------------
function initStudent(){
  const user = getUser();
  if(!user || user.role !== 'student'){ location.href = 'index.html'; return; }
  // fill header/name fields
  const nameEl = document.getElementById('studentName');
  if(nameEl) nameEl.innerText = user.name;
  const cardName = document.getElementById('cardName'); if(cardName) cardName.innerText = user.name;
  const cardId = document.getElementById('cardId'); if(cardId) cardId.innerText = user.id;

  // set date
  const bookDate = document.getElementById('bookDate');
  if(bookDate) bookDate.value = new Date().toISOString().slice(0,10);

  renderMenuTable();
  renderStatement();
  // listen storage changes for live sync
  window.addEventListener('storage', storageHandlerForStudent);
}

function storageHandlerForStudent(e){
  if([MENU_KEY, BOOKING_KEY, FEEDBACK_KEY].includes(e.key)){
    if(e.key === MENU_KEY) renderMenuTable();
    if(e.key === BOOKING_KEY) renderStatement();
  }
}

function getBookings(){ return readJSON(BOOKING_KEY, []); }
function saveBookings(arr){ saveJSON(BOOKING_KEY, arr); }

function book(mealType){
  const user = getUser();
  if(!user) return alert('Please login');
  const dateEl = document.getElementById('bookDate');
  const date = (dateEl && dateEl.value) ? dateEl.value : new Date().toISOString().slice(0,10);
  const bookings = getBookings();
  const exists = bookings.find(b => b.userId===user.id && b.meal_date===date && b.meal_type===mealType && b.status==='booked');
  if(exists) return alert('Already booked this meal for the selected date.');
  const newB = { id: 'B' + Date.now(), userId: user.id, userName: user.name, meal_date: date, meal_type: mealType, status: 'booked', price: DEMO_PRICES[mealType] || 0 };
  bookings.push(newB);
  saveBookings(bookings);
  alert('Booked ' + mealType + ' for ' + date);
  renderStatement();
}

function renderStatement(){
  const user = getUser();
  if(!user) return;
  const tbody = document.getElementById('statementBody');
  if(!tbody) return;
  const bookings = getBookings().filter(b => b.userId === user.id).sort((a,b)=>b.meal_date.localeCompare(a.meal_date));
  tbody.innerHTML = '';
  let total = 0;
  bookings.forEach(b => {
    if(b.status === 'booked') total += Number(b.price || 0);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${b.meal_date}</td>
      <td>${b.meal_type}</td>
      <td>${b.price}</td>
      <td>${b.status}</td>
      <td>${b.status === 'booked' ? `<button class="btn btn-sm btn-outline-danger" onclick="cancelBooking('${b.id}')">Cancel</button>` : ''}</td>
    `;
    tbody.appendChild(tr);
  });
  const balEl = document.getElementById('balance');
  if(balEl) balEl.innerText = total.toFixed(2);
}

function cancelBooking(id){
  const bookings = getBookings();
  const idx = bookings.findIndex(b => b.id === id);
  if(idx === -1) return alert('Booking not found');
  const b = bookings[idx];
  const today = new Date().toISOString().slice(0,10);
  if(b.meal_date === today){
    if(!confirm('Cancelling today may apply a 50% penalty. Continue?')) return;
    bookings[idx].status = 'cancelled';
    bookings[idx].penalty = (b.price || 0) * 0.5;
  } else {
    bookings[idx].status = 'cancelled';
  }
  saveBookings(bookings);
  renderStatement();
}

// download statement CSV for logged-in student
function downloadStatement(){
  const user = getUser();
  if(!user) return alert('Please login');
  const bookings = getBookings().filter(b => b.userId === user.id);
  const lines = ['Date,Meal,Price,Status'];
  bookings.forEach(b => lines.push(`${b.meal_date},${b.meal_type},${b.price},${b.status}`));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'statement.csv'; a.click();
}

// simple e-bill text download
function downloadBill(){
  const user = getUser();
  if(!user) return alert('Please login');
  const total = document.getElementById('balance') ? document.getElementById('balance').innerText : '0';
  const text = `Mess e-Bill\nStudent: ${user.name}\nID: ${user.id}\nTotal: ₹${total}`;
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ebill.txt'; a.click();
}

/* Feedback */
function setRating(r){ window._demo_rating = r; }
function submitFeedback(){
  const user = getUser();
  if(!user) return alert('Please login');
  const rating = window._demo_rating || 5;
  const commentEl = document.getElementById('fbComment');
  const comment = commentEl ? commentEl.value.trim() : '';
  const all = readJSON(FEEDBACK_KEY, []);
  all.unshift({ id: 'F' + Date.now(), userId: user.id, userName: user.name, rating, comment, created_at: new Date().toISOString() });
  saveJSON(FEEDBACK_KEY, all);
  alert('Feedback submitted — thank you!');
  if(commentEl) commentEl.value = '';
}

// ------------------- Menu Rendering -------------------
function renderMenuTable(){
  const menu = readJSON(MENU_KEY, DEFAULT_MENU);
  const tbody = document.getElementById('menuTable') || document.getElementById('menuPreview');
  if(!tbody) return;
  tbody.innerHTML = '';
  for(const day of Object.keys(menu)){
    const m = menu[day];
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${day}</td><td>${m.Breakfast||''}</td><td>${m.Lunch||''}</td><td>${m.Dinner||''}</td>`;
    tbody.appendChild(tr);
  }
}

// ------------------- MANAGER -------------------
function initManager(){
  const user = getUser();
  if(!user || user.role !== 'manager'){ location.href = 'index.html'; return; }
  const nameEl = document.getElementById('managerName');
  if(nameEl) nameEl.innerText = user.name;

  renderMenuTable();
  renderInventory();
  renderTodayCounts();
  renderReports();
  loadFeedbackForManager();

  window.addEventListener('storage', storageHandlerForManager);
}

function storageHandlerForManager(e){
  if([MENU_KEY, BOOKING_KEY, INV_KEY, FEEDBACK_KEY].includes(e.key)){
    if(e.key === MENU_KEY) renderMenuTable();

  
    if(e.key === INV_KEY) renderInventory();


    if(e.key === BOOKING_KEY) { renderTodayCounts(); renderReports(); }


    if(e.key === FEEDBACK_KEY) loadFeedbackForManager();
  }
}

// inventory
function getInventory(){ return readJSON(INV_KEY, []); }
function saveInventory(arr){ saveJSON(INV_KEY, arr); }
function addInventory(){
  const name = (document.getElementById('invName') && document.getElementById('invName').value.trim()) || '';
  const qty = parseFloat(document.getElementById('invQty') && document.getElementById('invQty').value || 0);
  const unit = (document.getElementById('invUnit') && document.getElementById('invUnit').value.trim()) || 'kg';
  if(!name) return alert('Enter item name');
  const arr = getInventory();
  arr.unshift({ id: 'I' + Date.now(), name, quantity: qty, unit });
  saveInventory(arr);
  document.getElementById('invName').value = '';
  document.getElementById('invQty').value = '';
  document.getElementById('invUnit').value = '';
  renderInventory();
}

function renderInventory(){
  const t = document.getElementById('inventoryTable');
  if(!t) return;
  const arr = getInventory();
  t.innerHTML = '';
  arr.forEach(i => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i.name}</td><td>${i.quantity}</td><td>${i.unit}</td>
      <td><button class="btn btn-sm btn-outline-danger" onclick="removeInventory('${i.id}')">Remove</button></td>`;
    t.appendChild(tr);
  });
  const low = arr.some(x => Number(x.quantity) < 5);
  const lowAlert = document.getElementById('lowStockAlert');
  if(lowAlert) lowAlert.classList.toggle('d-none', !low);
}

function removeInventory(id){
  let arr = getInventory();
  arr = arr.filter(i => i.id !== id);
  saveInventory(arr);
  renderInventory();
}

// today counts
function renderTodayCounts(){
  const today = new Date().toISOString().slice(0,10);
  const bookings = readJSON(BOOKING_KEY, []).filter(b => b.status === 'booked' && b.meal_date === today);
  const countsEl = document.getElementById('todayCounts');
  if(!countsEl) return;
  countsEl.innerHTML = '';
  ['breakfast','lunch','dinner'].forEach(t => {
    const c = bookings.filter(b => b.meal_type === t).length;
    const li = document.createElement('li');
    li.className = 'list-group-item d-flex justify-content-between align-items-center';
    li.innerHTML = `${t.charAt(0).toUpperCase() + t.slice(1)} <span class="badge bg-success rounded-pill">${c}</span>`;
    countsEl.appendChild(li);
  });
}

// menu editing
function addDish(){
  const day = (document.getElementById('dishDay') && document.getElementById('dishDay').value) || '';
  const meal = (document.getElementById('dishMeal') && document.getElementById('dishMeal').value) || '';
  const name = (document.getElementById('dishName') && document.getElementById('dishName').value.trim()) || '';
  if(!day || !meal || !name) return alert('Fill all fields');
  const menu = readJSON(MENU_KEY, DEFAULT_MENU);
  if(!menu[day]) menu[day] = { Breakfast: '', Lunch: '', Dinner: '' };
  menu[day][meal] = name;
  saveJSON(MENU_KEY, menu);
  renderMenuTable();
  document.getElementById('dishName').value = '';
  alert('Menu updated');
}

// feedback for manager
function loadFeedbackForManager(){
  const all = readJSON(FEEDBACK_KEY, []);
  const container = document.getElementById('allFeedback');
  if(!container) return;
  if(all.length === 0) container.innerHTML = '<div class="text-muted small">No feedback yet</div>';
  else container.innerHTML = all.map(f => `<div class="mb-2"><strong>${f.userName}</strong> <small class="text-muted">(${new Date(f.created_at).toLocaleString()})</small><br>Rating: ${f.rating}<div class="mt-1 small">${(f.comment||'').replace(/\n/g,'<br>')}</div></div><hr>`).join('');
}

// reports last 7
/* simple reports */
function renderReports() {
  const bookings = getBookings();
  const last7 = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dd = d.toISOString().slice(0, 10);

    last7.push({
      date: dd,
      count: bookings.filter(b => b.meal_date === dd && b.status === 'booked').length
    });
  }

  const reportText = document.getElementById('reportText');
  reportText.innerHTML = `
    <div class="table-responsive">
      <table class="table table-bordered table-sm table-hover align-middle">
        <thead class="table-dark">
          <tr>
            <th>Date</th>
            <th>Meals Booked</th>
          </tr>
        </thead>
        <tbody>
          ${last7.map(r => `
            <tr>
              <td>${r.date}</td>
              <td>${r.count}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}



// ------------------- ADMIN (optional) -------------------
function initAdmin(){
  const user = getUser();
  if(!user || user.role !== 'admin') { location.href = 'index.html'; return; }
  const adminName = document.getElementById('adminName');
  if(adminName) adminName.innerText = user.name;
  renderAdminOverview();
}

function renderAdminOverview(){
  const bookings = readJSON(BOOKING_KEY, []);
  const revenue = bookings.filter(b => b.status === 'booked').reduce((s,b) => s + Number(b.price || 0), 0);
  const expenses = readJSON('mp_expenses', []).reduce((s,e) => s + Number(e.amount || 0), 0);
  const revEl = document.getElementById('revenue'); if(revEl) revEl.innerText = revenue.toFixed(2);
  const expEl = document.getElementById('expenses'); if(expEl) expEl.innerText = expenses.toFixed(2);

  const fb = readJSON(FEEDBACK_KEY, []);
  const fbList = document.getElementById('feedbackList');
  if(!fbList) return;
  fbList.innerHTML = '';
  fb.forEach(f => {
    const div = document.createElement('div');
    div.className = 'list-group-item';
    div.innerHTML = `<div class="d-flex justify-content-between"><div><strong>${f.userName}</strong> <small class="text-muted">(${new Date(f.created_at).toLocaleString()})</small></div><div><span class="badge bg-info">${f.rating}</span></div></div><div class="mt-1 small">${f.comment||''}</div>`;
    fbList.appendChild(div);
  });
}

// ------------------- Utilities -------------------
function readJSON(key, fallback){
  const raw = localStorage.getItem(key);
  if(raw === null || raw === undefined) return fallback;
  try { return JSON.parse(raw); } catch(e){ return fallback; }
}
function saveJSON(key, obj){ localStorage.setItem(key, JSON.stringify(obj)); }

// Cross-tab sync: if other tab modifies menu/bookings, update current view
window.addEventListener('storage', (e) => {
  if(e.key === MENU_KEY) renderMenuTable();
  if(e.key === BOOKING_KEY){
    if(pageName() === 'student.html') renderStatement();
    if(pageName() === 'manager.html') { renderTodayCounts(); renderReports(); }
  }
  if(e.key === FEEDBACK_KEY){
    if(pageName() === 'manager.html') loadFeedbackForManager();
  }
  if(e.key === INV_KEY && pageName() === 'manager.html') renderInventory();
});
