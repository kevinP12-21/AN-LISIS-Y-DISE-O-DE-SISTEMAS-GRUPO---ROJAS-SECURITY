
/* Simple state helpers using localStorage */
const store = {
  get(key, fallback){ try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch(e){ return fallback } },
  set(key, value){ localStorage.setItem(key, JSON.stringify(value)) },
  push(key, value){ const arr = store.get(key, []); arr.push(value); store.set(key, arr); }
}

/* Geolocation + utilities */
async function getLocationOnce(){
  return new Promise((resolve, reject)=>{
    if(!navigator.geolocation) return reject(new Error('Geolocalización no soportada'));
    navigator.geolocation.getCurrentPosition(
      pos => resolve({lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy}),
      err => reject(err),
      {enableHighAccuracy:true, timeout:8000, maximumAge:0}
    );
  });
}

function fmtDate(d){
  const dt = (d instanceof Date) ? d : new Date(d);
  return dt.toLocaleString();
}

/* Incident page logic */
function initReport(){
  const types = document.querySelectorAll('.type');
  const chosenEl = document.getElementById('chosenType');
  let chosen = null;
  types.forEach(t=>{
    t.addEventListener('click',()=>{
      types.forEach(x=>x.classList.remove('active'));
      t.classList.add('active');
      chosen = t.dataset.value;
      chosenEl.textContent = 'Seleccionado: ' + t.querySelector('span').textContent;
    });
  });

  const btnLoc = document.getElementById('btnLoc');
  const locOut = document.getElementById('locOut');
  if(btnLoc){
    btnLoc.addEventListener('click', async ()=>{
      btnLoc.disabled = true; btnLoc.textContent = 'Obteniendo...';
      try{
        const pos = await getLocationOnce();
        locOut.textContent = `Lat: ${pos.lat.toFixed(6)}, Lng: ${pos.lng.toFixed(6)} (±${Math.round(pos.acc)}m)`;
        document.getElementById('locHidden').value = JSON.stringify(pos);
      }catch(e){
        locOut.textContent = 'No se pudo obtener ubicación';
      }finally{
        btnLoc.disabled = false; btnLoc.textContent = 'Ubicación';
      }
    });
  }

  const form = document.getElementById('reportForm');
  if(form){
    form.addEventListener('submit', async (e)=>{
      e.preventDefault();
      const fd = new FormData(form);
      const payload = {
        type: chosen || fd.get('type') || 'sin_especificar',
        desc: fd.get('desc'),
        createdAt: Date.now(),
        loc: JSON.parse(fd.get('loc') || "null"),
        photoName: fd.get('photo')?.name || null
      };
      store.push('reports', payload);
      alert('Reporte enviado ✅ (guardado localmente para demo)');
      form.reset(); chosenEl.textContent = 'Sin seleccionar';
      types.forEach(x=>x.classList.remove('active'));
      locOut.textContent = '—';
    });
  }
}

/* Panic button logic */
function initPanic(){
  const status = document.getElementById('panicStatus');
  const last = document.getElementById('panicLast');
  const historyEl = document.getElementById('panicHistory');

  function render(){
    const active = store.get('panic_active', false);
    const events = store.get('panic_events', []);
    status.textContent = active ? 'ACTIVA' : 'Inactiva';
    status.style.color = active ? '#ffb4b4' : '#9fb3c8';
    last.textContent = events.length ? fmtDate(events[events.length-1]) : '—';
    historyEl.innerHTML = events.slice().reverse().map(d=>`<li>${fmtDate(d)}</li>`).join('') || '<li>Sin eventos aún</li>';
  }

  document.getElementById('btnAlert').addEventListener('click',()=>{
    store.set('panic_active', true);
    store.push('panic_events', Date.now());
    render();
  });
  document.getElementById('btnCancel').addEventListener('click',()=>{
    store.set('panic_active', false);
    render();
  });

  render();
}

/* Cameras grid + modal mock feed */
function initCameras(){
  const modal = document.getElementById('camModal');
  const close = document.getElementById('closeModal');
  const feedTitle = document.getElementById('feedTitle');
  const mock = document.getElementById('mockFeed');

  document.querySelectorAll('[data-cam]').forEach(card=>{
    card.addEventListener('click', ()=>{
      if(!isLogged()){ alert('Debes iniciar sesión para ver la transmisión (demo)'); window.location.href='login.html'; return; }
      feedTitle.textContent = 'Cámara ' + card.dataset.cam;
      mock.innerHTML = `<div style="font-size:22px; text-align:center"><div class="badge">Demo</div><div style="margin-top:12px">Transmisión simulada de la <strong>Cámara ${card.dataset.cam}</strong></div><div style="margin-top:16px; font-size:12px; color:#9fb3c8">Reemplaza este bloque por tu <span class="kbd">stream</span> real (HLS/RTSP/WebRTC)</div></div>`;
      modal.classList.add('open');
    });
  });
  close.addEventListener('click', ()=> modal.classList.remove('open'));
  modal.addEventListener('click', (e)=>{ if(e.target===modal) modal.classList.remove('open') });
}

/* Tiny router for index buttons (progressive enhancement) */
function go(href){ window.location.href = href; return false; }


/* -------- Authentication (demo with localStorage) -------- */
function user(){ return store.get('session_user', null); }
function isLogged(){ return !!user(); }

function initAuthUI(){
  const u = user();
  const btnLogout = document.getElementById('btnLogout');
  const linkLogin = document.getElementById('linkLogin');
  const linkRegister = document.getElementById('linkRegister');
  const badge = document.getElementById('userBadge');

  if(badge){ badge.textContent = u ? `Conectado: ${u.name}` : 'No has iniciado sesión'; }
  if(btnLogout){
    btnLogout.style.display = u ? 'inline-flex' : 'none';
    btnLogout.onclick = ()=>{ store.set('session_user', null); window.location.href = 'index.html'; };
  }
  if(linkLogin){ linkLogin.style.display = u ? 'none' : 'inline-flex'; }
  if(linkRegister){ linkRegister.style.display = u ? 'none' : 'inline-flex'; }
}

async function registerUser(name, email, pass){
  const users = store.get('users', []);
  if(users.find(u=>u.email.toLowerCase()===email.toLowerCase())){
    throw new Error('Ya existe una cuenta con ese correo.');
  }
  const newU = {name, email, pass};
  users.push(newU);
  store.set('users', users);
  store.set('session_user', newU);
  return newU;
}

async function loginUser(email, pass){
  const users = store.get('users', []);
  const u = users.find(u=>u.email.toLowerCase()===email.toLowerCase() && u.pass===pass);
  if(!u) throw new Error('Credenciales incorrectas');
  store.set('session_user', u);
  return u;
}

document.addEventListener('DOMContentLoaded', initAuthUI);

/* Pages: register & login */
function initRegister(){
  const f = document.getElementById('formRegister');
  f.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const name = f.name.value.trim();
    const email = f.email.value.trim();
    const pass = f.pass.value;
    try{
      await registerUser(name, email, pass);
      alert('Registro exitoso ✅');
      window.location.href = 'index.html';
    }catch(err){
      alert(err.message);
    }
  });
}

function initLogin(){
  const f = document.getElementById('formLogin');
  f.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const email = f.email.value.trim();
    const pass = f.pass.value;
    try{
      await loginUser(email, pass);
      alert('Inicio de sesión exitoso ✅');
      window.location.href = 'index.html';
    }catch(err){
      alert(err.message);
    }
  });
}
