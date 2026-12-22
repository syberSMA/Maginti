import { initializeApp } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-app.js";
import { getFirestore, collection, addDoc, onSnapshot, doc, updateDoc, deleteDoc, query, orderBy, serverTimestamp, where, getDocs, writeBatch } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDczQSXifLlzhxR-8SXjt3b8Ao4rsvqIuk",
  authDomain: "bankbendahara-afbd2.firebaseapp.com",
  projectId: "bankbendahara-afbd2",
  storageBucket: "bankbendahara-afbd2.firebasestorage.app",
  messagingSenderId: "1031600427951",
  appId: "1:1031600427951:web:d0a64b0fdcf0b040e6555a"
};

import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";
const ADMIN_EMAIL = "admin@maginti-album.web.id";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// ==========================================
// STATE GLOBAL & ICONS
// ==========================================
let deviceId = localStorage.getItem('maginti_device_id');
if (!deviceId) {
  deviceId = 'device_' + Math.random().toString(36).substr(2, 9);
  localStorage.setItem('maginti_device_id', deviceId);
}
let allPhotos = [];
let currentCategory = "all";

// PERBAIKAN ICON: Gunakan Array of Objects untuk urutan pengecekan akurat
const defaultIcons = [
  { key: "SMA", icon: "bx-graduation" },
  { key: "SMP", icon: "bx-buildings" },
  { key: "SD", icon: "bx-building" },
  { key: "TK", icon: "bx-book-reader" },
  { key: "SUNSET", icon: "bx-sun" },
  { key: "STREET", icon: "bx-map-alt" }
];

function getCategoryIcon(catName) {
  const nameL = catName.toUpperCase();
  if (nameL.includes('SMA')) return 'bxs-school';
  for (const item of defaultIcons) {
    if (nameL.includes(item.key)) return item.icon;
  }
  return "bx-category"; // Default icon
}

let isAdmin = false;
localStorage.removeItem('maginti_admin');

// ==========================================
// CUSTOM UI CONTROLLERS
// ==========================================
window.showToast = (msg, type = "success") => {
  const toast = document.getElementById('toast');
  document.getElementById('toastMsg').innerText = msg;
  document.getElementById('toastIcon').className = type === 'success' ? 'bx bx-check-circle' : 'bx bx-x-circle';
  toast.className = `toast show ${type}`;
  setTimeout(() => toast.classList.remove('show'), 3500);
};

window.openModal = (id) => { document.getElementById(id).classList.add('active'); document.body.classList.add('no-scroll'); }
window.closeModal = (id) => { document.getElementById(id).classList.remove('active'); document.body.classList.remove('no-scroll'); }
window.openInfo = () => { location.href = 'tentang.html'; };

// KONFIRMASI CUSTOM
let confirmCallback = null;
window.showConfirm = (title, message, callback) => {
  document.getElementById('confirmTitle').innerText = title;
  document.getElementById('confirmMsg').innerText = message;
  confirmCallback = callback;
  document.getElementById('btnConfirmAction').innerText = 'Ya, lanjutkan';
  openModal('confirmModal');
};
document.getElementById('btnConfirmAction').onclick = () => {
  if(confirmCallback) confirmCallback();
  closeModal('confirmModal');
};

// ==========================================
// ADMIN UI OVERLAYS
// ==========================================
function updateAdminUI() {
  const badge = document.getElementById('adminBadge');
  const loginWrap = document.getElementById('loginAdminWrap');
  const menuWrap = document.getElementById('adminMenuWrap');
  
  if(isAdmin) {
    badge.style.display = "inline-flex";
    loginWrap.style.display = "none";
    menuWrap.style.display = "flex";
  } else {
    badge.style.display = "none";
    loginWrap.style.display = "block";
    menuWrap.style.display = "none";
  }
}
updateAdminUI();

window.triggerAdminLogin = () => { closeModal('menuModal'); document.getElementById('promptInput').value = ""; openModal('promptModal'); };
document.getElementById('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  document.getElementById('loginError').innerText = '';
  const input = document.getElementById('promptInput');
  try {
    await signInWithEmailAndPassword(auth, document.getElementById('loginEmail').value.trim(), input.value);
    input.value = ''; closeModal('promptModal'); showToast('Berhasil masuk Mode Admin.');
  } catch (e) { const arti = { 'auth/invalid-credential': 'Email atau kata sandi salah.', 'auth/operation-not-allowed': 'Email/Password belum diaktifkan di Authentication.', 'auth/configuration-not-found': 'Authentication belum diaktifkan.', 'auth/too-many-requests': 'Terlalu sering mencoba. Tunggu beberapa menit.', 'auth/network-request-failed': 'Koneksi ke Firebase gagal.' };
    document.getElementById('loginError').innerText = (arti[e.code] || 'Login gagal.') + ' Kode: ' + (e.code || e.message); }
};
window.logoutAdmin = () => {
  showConfirm("Keluar Mode Admin?", "Hak akses akan dicabut dan kembali ke tampilan user biasa.", () => {
    signOut(auth); showToast("Berhasil keluar dari Mode Admin.", "success"); closeModal('menuModal');
  });
};

async function recordAdminLog(actionLabel, detailText) {
  try { await addDoc(collection(db, "admin_logs"), { action: actionLabel, detail: detailText, adminName: "HAMDI", timestamp: serverTimestamp() }); } catch(e) {}
}

window.openLogAktivitas = async () => {
  openModal('logModal');
  const list = document.getElementById('logList');
  list.innerHTML = `<p style="text-align:center; padding: 20px;"><i class='bx bx-loader bx-spin'></i> Memuat log...</p>`;
  try {
    const qLog = query(collection(db, "admin_logs"), orderBy("timestamp", "desc"));
    const snapshot = await getDocs(qLog);
    list.innerHTML = '';
    if(snapshot.empty) { list.innerHTML = '<p style="color:var(--text-muted); font-size:14px; text-align:center;">Belum ada aktivitas.</p>'; return; }
    snapshot.forEach(docSnap => {
      const l = docSnap.data();
      const time = l.timestamp ? l.timestamp.toDate().toLocaleString('id-ID') : 'Baru saja';
      list.innerHTML += `
        <div class="admin-item" style="display:block; padding:12px; border-left:4px solid currentColor;">
          <p style="font-size:12px; font-weight:bold; color:currentColor; margin-bottom:2px;">[${l.action.toUpperCase()}]</p>
          <p style="font-size:14px; margin-bottom:4px;">${esc(l.detail)}</p>
          <span style="font-size:11px; color:var(--text-muted);">${time} - Oleh: ${esc(l.adminName)}</span>
        </div>`;
    });
  } catch(e) { list.innerHTML = '<p style="color:currentColor; font-size:14px; text-align:center;">Gagal memuat data log.</p>'; }
};

// ==========================================
// OPTIMASI GAMBAR
// ==========================================
window.getOptimizedUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("http") && url.includes("catbox.moe")) {
    return `https://wsrv.nl/?url=${encodeURIComponent(url)}&output=webp&w=400&q=70`;
  }
  return url; 
};

window.handleImgError = (img, rawUrl) => {
  if (!img.dataset.retried) {
    img.dataset.retried = "true"; img.src = rawUrl; 
  } else {
    img.parentElement.classList.remove('skeleton');
    img.src = 'data:image/svg+xml;charset=UTF-8,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"%3E%3Crect width="400" height="400" fill="%231e293b"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" font-size="16" fill="%2394a3b8" font-family="sans-serif"%3EGagal Memuat%3C/text%3E%3C/svg%3E';
    img.classList.add('loaded');
  }
};

// ==========================================
// BINDINGS & LISTENERS
// ==========================================
document.getElementById('btnMenu').onclick = () => openModal('menuModal');
document.getElementById('btnNotif').onclick = () => { openModal('notifModal'); document.getElementById('notifBadge').style.display = 'none'; }

// ==========================================
// FIRESTORE LISTENER (GALERI & SHARE LINK)
// ==========================================
let isInitialLoad = true;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = p => p.timestamp ? p.timestamp.toDate().toLocaleDateString('id-ID', {day:'numeric', month:'long', year:'numeric'}) : 'Baru saja';
const seen = new Set();
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }));

let stopPhotos;
function listenPhotos() {
  stopPhotos?.();
  // Pengunjung hanya boleh membaca foto approved; admin membaca semua
  const q = isAdmin ? query(collection(db, "submissions"), orderBy("timestamp", "desc")) : query(collection(db, "submissions"), where("status", "==", "approved"));
  stopPhotos = onSnapshot(q, (snapshot) => {
  allPhotos = [];
  snapshot.forEach(doc => allPhotos.push({ id: doc.id, ...doc.data() }));
  allPhotos.sort((a, b) => (b.timestamp?.seconds ?? 9e12) - (a.timestamp?.seconds ?? 9e12));
  renderGallery(); 
  if(document.getElementById('adminAjuanModal').classList.contains('active')) renderAdminDashboard();

  // CEK JIKA ADA PARAMETER SHARE LINK "?p=id" PADA AWAL LOAD
  if (isInitialLoad) {
    const params = new URLSearchParams(window.location.search);
    const pId = params.get('p');
    if (pId) {
       const targetPhoto = allPhotos.find(p => p.id === pId);
       if (targetPhoto && targetPhoto.status === 'approved') window.openViewer(targetPhoto);
    }
    isInitialLoad = false;
  }
  }, err => {
    document.getElementById('galleryContainer').innerHTML = `<p class="empty">Galeri gagal dimuat.<br>Mode: ${isAdmin ? 'pengelola' : 'publik'}. Proyek: ${firebaseConfig.projectId}.<br>${esc(err.code)}: ${esc(err.message)}</p>`;
  });
}
onAuthStateChanged(auth, user => {
  isAdmin = user?.email === ADMIN_EMAIL;
  updateAdminUI(); listenPhotos();
});

const qNotif = query(collection(db, "notifications"), where("deviceId", "==", deviceId));
onSnapshot(qNotif, (snapshot) => {
  const list = document.getElementById('notifList'); list.innerHTML = '';
  let unreadCount = 0; let hasData = false;
  snapshot.forEach(docSnap => {
    hasData = true; const n = docSnap.data(); if(!n.read) unreadCount++;
    list.innerHTML += `
      <div class="admin-item" style="display:block; padding:16px; border-left: 4px solid ${n.status === 'approved' ? 'currentColor' : 'currentColor'};">
        <p style="font-size:14px; margin-bottom:4px; font-weight: ${n.read ? 'normal' : 'bold'};">${esc(n.message)}</p>
        <span style="font-size:11px; color:var(--text-muted);">${n.timestamp ? n.timestamp.toDate().toLocaleString('id-ID') : 'Baru saja'}</span>
      </div>`;
  });
  if(!hasData) list.innerHTML = '<p style="color:var(--text-muted); font-size:14px; text-align:center;">Belum ada notifikasi.</p>';
  document.getElementById('notifBadge').style.display = unreadCount > 0 ? 'block' : 'none';
});

function isMatchSmart(text, query) {
  if(!query) return true;
  const t = text.toLowerCase(); const q = query.toLowerCase();
  if(t.includes(q)) return true; 
  const qWords = q.split(' ').filter(w => w.length > 2);
  if(qWords.length > 0) return qWords.some(w => t.includes(w));
  return false;
}

function renderGallery() {
  const approvedPhotos = allPhotos.filter(p => p.status === 'approved');
  const catNav = document.getElementById('categoryNav');
  const gallery = document.getElementById('galleryContainer');
  const searchQ = document.getElementById('searchInput').value;

  const uniqueCats = [...new Set(approvedPhotos.map(p => p.category))];
  catNav.innerHTML = `<button class="cat-btn ${currentCategory === 'all' ? 'active' : ''}" data-cat="all"><i class='bx bx-grid-alt'></i> SEMUA</button>`;
  
  uniqueCats.forEach(cat => {
    const icon = getCategoryIcon(cat);
    const isActive = currentCategory === cat ? 'active' : '';
    catNav.innerHTML += `<button class="cat-btn ${isActive}" data-cat="${esc(cat)}"><i class='bx ${icon}'></i> ${esc(cat)}</button>`;
  });

  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.onclick = (e) => { currentCategory = e.currentTarget.dataset.cat; renderGallery(); }
  });

  gallery.innerHTML = '';
  const filtered = approvedPhotos.filter(p => {
    const matchCat = currentCategory === 'all' || p.category === currentCategory;
    const combinedText = `${p.title} ${p.category} ${p.submitterName}`;
    const matchSearch = isMatchSmart(combinedText, searchQ);
    return matchCat && matchSearch;
  });

  if(filtered.length === 0) {
    gallery.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px;"><i class="bx bx-search-alt" style="font-size:30px; margin-bottom:10px; display:block;"></i> Tidak ada hasil pencarian.</p>';
  } else {
    filtered.forEach((p, i) => {
      const card = document.createElement('article');
      card.className = 'card' + (i === 0 ? ' lead' : '');
      if (!seen.has(p.id)) { card.classList.add('reveal'); card.style.transitionDelay = (i % 3) * 90 + 'ms'; seen.add(p.id); }
      const by = p.isAdmin ? 'Dev' : p.submitterName;
      const tools = isAdmin ? `<div class="admin-card-actions"><button class="admin-act-btn btn-edit" title="Edit"><i class='bx bx-edit-alt'></i></button><button class="admin-act-btn btn-del" title="Hapus"><i class='bx bx-trash'></i></button></div>` : '';
      card.innerHTML = `${tools}<div class="img-wrapper skeleton"><img src="${esc(window.getOptimizedUrl(p.url).replace('w=400','w=900'))}" data-raw="${esc(p.url)}" loading="lazy" alt="${esc(p.title)}" onload="this.parentElement.classList.remove('skeleton');this.classList.add('loaded')" onerror="window.handleImgError(this,this.dataset.raw)"></div>
        <div class="card-body"><p class="meta">${esc(p.category)}</p><h3>${esc(p.title)}</h3><p class="excerpt">${esc(p.description)}</p><p class="meta">Foto: ${esc(by)} | Arsip: maginti-album.web.id</p><p class="meta">${fmt(p)}</p></div>`;
      card.onclick = () => window.openViewer(p);
      if (isAdmin) {
        card.querySelector('.btn-edit').onclick = e => { e.stopPropagation(); window.openEditModal(p.id); };
        card.querySelector('.btn-del').onclick = e => { e.stopPropagation(); window.triggerDelete(p.id); };
      }
      gallery.appendChild(card);
      if (card.classList.contains('reveal')) io.observe(card);
    });
  }
}
document.getElementById('searchInput').oninput = renderGallery;

// ==========================================
// EDIT & DELETE (MODE ADMIN)
// ==========================================
window.triggerDelete = (docId) => {
  const title = allPhotos.find(p => p.id === docId)?.title || '';
  showConfirm("Hapus Konten?", `Lu yakin mau menghapus foto "${title}" dari galeri? Aksi ini permanen.`, async () => {
    try {
      await deleteDoc(doc(db, "submissions", docId));
      recordAdminLog("Hapus Data", `Menghapus foto berjudul "${title}" dari database.`);
      showToast("Foto berhasil dihapus.", "success");
    } catch(e) { showToast("Gagal menghapus!", "error"); }
  });
};

window.openEditModal = (docId) => {
  const data = allPhotos.find(p => p.id === docId);
  if(!data) return;
  document.getElementById('editDocId').value = docId;
  document.getElementById('editTitle').value = data.title;
  document.getElementById('editDesc').value = data.description || '';
  document.getElementById('editCat').value = data.category;
  openModal('editModal');
};

document.getElementById('editForm').onsubmit = async (e) => {
  e.preventDefault();
  const id = document.getElementById('editDocId').value;
  const title = document.getElementById('editTitle').value.trim();
  const desc = document.getElementById('editDesc').value.trim();
  const cat = document.getElementById('editCat').value.trim().toUpperCase();
  const btn = document.getElementById('btnEditForm');

  try {
    btn.disabled = true; btn.innerHTML = "<i class='bx bx-loader bx-spin'></i> Menyimpan...";
    await updateDoc(doc(db, "submissions", id), { title: title, description: desc, category: cat });
    recordAdminLog("Edit Konten", `Memperbarui info foto menjadi "${title}" (Kat: ${cat}).`);
    showToast("Perubahan berhasil disimpan.", "success"); closeModal('editModal');
  } catch(e) { showToast("Gagal menyimpan perubahan.", "error"); } 
  finally { btn.disabled = false; btn.innerHTML = "<i class='bx bx-save'></i> Simpan Perubahan"; }
};

// ==========================================
// FORM PENGAJUAN (MULTI UPLOAD & PREVIEW CAROUSEL)
// ==========================================
const btnTabFile = document.getElementById('btnTabFile');
const btnTabUrl = document.getElementById('btnTabUrl');
const containerFile = document.getElementById('inputFileContainer');
const containerUrl = document.getElementById('inputUrlContainer');
const subFile = document.getElementById('subFile');
const subUrl = document.getElementById('subUrl');
const previewCarousel = document.getElementById('previewCarousel');

let selectedFiles = [];

btnTabFile.onclick = () => { btnTabFile.classList.add('active'); btnTabUrl.classList.remove('active'); containerFile.style.display = 'block'; containerUrl.style.display = 'none'; subUrl.required = false; };
btnTabUrl.onclick = () => { btnTabUrl.classList.add('active'); btnTabFile.classList.remove('active'); containerUrl.style.display = 'block'; containerFile.style.display = 'none'; subUrl.required = true; };

const hiddenInputCat = document.getElementById('subCategory');

function populateCategoryGrid() {
  const grid = document.getElementById('catGridSelector');
  const approvedPhotos = allPhotos.filter(p => p.status === 'approved');
  const uniqueCats = [...new Set(approvedPhotos.map(p => p.category))];
  
  grid.innerHTML = '';
  uniqueCats.forEach(cat => {
    const icon = getCategoryIcon(cat);
    grid.innerHTML += `
      <div class="cat-chip" data-value="${esc(cat)}"><i class='bx ${icon}'></i><span class="cat-chip-name">${esc(cat)}</span></div>`;
  });

  const chips = document.querySelectorAll('.cat-chip');
  chips.forEach(chip => {
    chip.onclick = () => {
      chips.forEach(c => c.classList.remove('selected'));
      chip.classList.add('selected');
      hiddenInputCat.value = chip.getAttribute('data-value');
    };
  });
}

// LOGIKA FILE PREVIEW
subFile.addEventListener('change', (e) => {
  const files = Array.from(e.target.files);
  selectedFiles = selectedFiles.concat(files);
  renderPreviews();
  subFile.value = ''; // Reset input agar file sama bisa dipilih lagi jika perlu
});

function renderPreviews() {
  if (selectedFiles.length === 0) { previewCarousel.style.display = 'none'; return; }
  previewCarousel.style.display = 'flex';
  previewCarousel.innerHTML = '';
  selectedFiles.forEach((file, index) => {
    const url = URL.createObjectURL(file);
    previewCarousel.innerHTML += `
      <div class="preview-item">
        <img src="${url}">
        <button type="button" class="preview-delete" onclick="window.removeSelectedFile(${index})"><i class='bx bx-x'></i></button>
      </div>
    `;
  });
}

window.removeSelectedFile = (index) => {
  selectedFiles.splice(index, 1);
  renderPreviews();
};

document.getElementById('btnAddPhoto').onclick = () => { 
  const userUploadsToday = countDailyUploads();
  if(!isAdmin && userUploadsToday >= 3) { window.showToast("Limit Tercapai! Maks. 3 upload per hari.", "error"); return; }
  
  const limitTxt = document.getElementById('limitTextUpload');
  if(isAdmin) {
    limitTxt.innerText = "(Mode Admin Aktif: Foto akan langsung dipublish tanpa pending)";
    limitTxt.style.color = "currentColor";
  } else {
    limitTxt.innerText = `(Limit: Maksimal 3 upload per hari. Tersisa ${Math.max(0, 3 - userUploadsToday)} kuota)`;
    limitTxt.style.color = "currentColor";
  }

  populateCategoryGrid();
  hiddenInputCat.value = "";
  selectedFiles = []; renderPreviews(); showStep(0);
  const savedName = localStorage.getItem('maginti_submitter_name');
  if(savedName) document.getElementById('subName').value = savedName;
  openModal('submitModal'); 
}

function countDailyUploads() {
  const q = JSON.parse(localStorage.getItem('maginti_quota') || '{}');
  return q.date === new Date().toDateString() ? q.count : 0;
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image(); img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        if (w > h && w > 800) { h *= 800 / w; w = 800; } else if (h > 800) { w *= 800 / h; h = 800; }
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.6));
      };
    };
    reader.onerror = error => reject(error);
  });
}

document.getElementById('submitForm').onsubmit = async (e) => {
  e.preventDefault();
  
  if (step < 2) { btnNext.click(); return; }
  if (!valid(0) || !valid(1)) return;
  const isFile = btnTabFile.classList.contains('active');
  const userUploadsToday = countDailyUploads();
  
  // Validasi Limit untuk User Biasa (Hitung jumlah file multi-upload)
  const incomingCount = isFile ? selectedFiles.length : 1;
  if(!isAdmin && (userUploadsToday + incomingCount) > 3) { 
    window.showToast(`Gagal! Sisa kuota harian Anda hanya ${Math.max(0, 3 - userUploadsToday)} foto.`, "error"); 
    return; 
  }

  const name = document.getElementById('subName').value.trim();
  const title = document.getElementById('subTitle').value.trim();
  const desc = document.getElementById('subDesc').value.trim();
  const sourceLink = document.getElementById('subSource').value.trim();
  const catSelect = hiddenInputCat.value;
  const catNew = document.getElementById('subNewCategory').value.trim();
  const category = (catNew || catSelect || "UMUM").toUpperCase();
  const btn = document.getElementById('btnSubmitForm');
  localStorage.setItem('maginti_submitter_name', name);

  try {
    btn.disabled = true; btn.innerHTML = "<i class='bx bx-loader bx-spin'></i> Memproses Batch...";
    const finalStatus = isAdmin ? 'approved' : 'pending';
    
    // Looping Data Pengiriman (Multi-Upload Support)
    if (isFile) {
      if (selectedFiles.length === 0) throw new Error("Pilih minimal 1 gambar!");
      for(let file of selectedFiles) {
        const finalUrl = await compressImage(file);
        await addDoc(collection(db, "submissions"), {
          submitterName: name, deviceId: deviceId, title: title, description: desc,
          category: category, url: finalUrl, sourceLink: sourceLink, status: finalStatus, isAdmin: isAdmin, timestamp: serverTimestamp()
        });
      }
    } else {
      if (!subUrl.value.trim()) throw new Error("Masukkan Link URL yang valid!");
      await addDoc(collection(db, "submissions"), {
        submitterName: name, deviceId: deviceId, title: title, description: desc,
        category: category, url: subUrl.value.trim(), sourceLink: sourceLink, status: finalStatus, isAdmin: isAdmin, timestamp: serverTimestamp()
      });
    }

    if (!isAdmin) localStorage.setItem('maginti_quota', JSON.stringify({ date: new Date().toDateString(), count: countDailyUploads() + incomingCount }));
    if(isAdmin){
      window.showToast("Berhasil di-upload langsung ke galeri publik!", "success");
      recordAdminLog("Admin Upload", `Mengunggah foto baru "${title}" ke kategori ${category}.`);
    } else {
      window.showToast("Berhasil diajukan! Menunggu acc admin.", "success");
    }
    
    closeModal('submitModal'); document.getElementById('submitForm').reset();
    selectedFiles = []; renderPreviews();
  } catch(err) { window.showToast(err.message || "Gagal upload, cek koneksi!", "error"); } 
  finally { btn.disabled = false; btn.innerHTML = "<i class='bx bx-cloud-upload'></i> Ajukan Foto"; }
};

// ==========================================
// MODERASI ADMIN (REALTIME)
// ==========================================
function renderAdminDashboard() {
  const pending = allPhotos.filter(p => p.status === 'pending');
  const list = document.getElementById('adminList');
  if(pending.length === 0) { list.innerHTML = '<p style="color:var(--text-muted); font-size:14px; text-align:center; padding: 20px;">Tidak ada pengajuan baru.</p>'; return; }
  
  list.innerHTML = '';
  pending.forEach(p => {
    list.innerHTML += `
      <div class="admin-item">
        <img src="${esc(p.url)}" onclick="window.viewById('${p.id}')" title="Preview">
        <div class="admin-info">
          <h4>${esc(p.title)}</h4>
          <p>Oleh: ${esc(p.submitterName)} | Kat: ${esc(p.category)}</p>
        </div>
        <div class="admin-actions">
          <button class="btn-acc" onclick="handleModeration('${p.id}', 'approved')"><i class='bx bx-check'></i> Terima</button>
          <button class="btn-rej" onclick="handleModeration('${p.id}', 'rejected')"><i class='bx bx-x'></i></button>
        </div>
      </div>
    `;
  });
}

window.handleModeration = async (docId, status) => {
  const { deviceId: targetDeviceId, title } = allPhotos.find(p => p.id === docId);
  try {
    await updateDoc(doc(db, "submissions", docId), { status: status });
    await addDoc(collection(db, "notifications"), {
      deviceId: targetDeviceId, message: `Pengajuan "${title}" telah ${status === 'approved' ? 'DITERIMA' : 'DITOLAK'}.`,
      status: status, read: false, timestamp: serverTimestamp()
    });
    recordAdminLog("Moderasi", `Telah ${status === 'approved' ? 'menerima' : 'menolak'} pengajuan foto "${title}".`);
    window.showToast("Aksi berhasil.", "success");
  } catch(err) { window.showToast("Error sistem moderasi!", "error"); }
};

// ==========================================
// VIEWER FULL GAMBAR & DOWNLOAD & SHARE PER FOTO
// ==========================================
window.viewById = id => window.openViewer(allPhotos.find(p => p.id === id));
window.openViewer = (data) => {
  document.getElementById('viewerKicker').innerText = data.category + ', ' + fmt(data);
  document.getElementById('viewerCredit').innerText = `Foto: ${data.isAdmin ? 'Dev' : data.submitterName} | Arsip: maginti-album.web.id`;
  document.getElementById('viewerImage').alt = data.title;
  const viewerImg = document.getElementById('viewerImage');
  const loading = document.getElementById('viewerLoading');
  const contentWrap = document.getElementById('viewerContent');
  
  viewerImg.style.display = 'none'; contentWrap.style.display = 'none';
  loading.style.display = 'flex'; viewerImg.src = ""; 

  viewerImg.onload = () => {
    loading.style.display = 'none'; viewerImg.style.display = 'block'; contentWrap.style.display = 'block';
  };
  viewerImg.onerror = () => { viewerImg.onerror = null; viewerImg.src = data.url; };
  viewerImg.src = window.getOptimizedUrl(data.url).replace('w=400', 'w=1600');

  document.getElementById('viewerTitle').innerText = data.title;
  
  // LOGIKA MENAMPILKAN SUMBER/LINK ASLI JIKA ADA
  const viewerSource = document.getElementById('viewerSource');
  if (/^https?:/i.test(data.sourceLink || '')) {
     viewerSource.href = data.sourceLink;
     viewerSource.style.display = 'inline-block';
     document.getElementById('viewerDesc').style.marginBottom = '4px';
  } else {
     viewerSource.style.display = 'none';
     document.getElementById('viewerDesc').style.marginBottom = '16px';
  }
  document.getElementById('viewerDesc').innerText = data.description || '';
  
  document.getElementById('btnDownloadTrigger').onclick = async function() {
     try {
       const btn = this; const oriHtml = btn.innerHTML;
       btn.innerHTML = "<i class='bx bx-loader bx-spin' style='font-size:20px;'></i> Proses..."; btn.style.pointerEvents = 'none';
       
       const response = await fetch(data.url);
       if(!response.ok) throw new Error("Gagal Unduh");
       const blob = await response.blob(); const objectUrl = URL.createObjectURL(blob);
       
       const link = document.createElement('a'); link.href = objectUrl; link.download = data.title.replace(/\s+/g, '_') + '.jpg';
       document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(objectUrl);
       
       btn.innerHTML = oriHtml; btn.style.pointerEvents = 'auto';
     } catch(e) {
       const a = document.createElement('a'); a.href = data.url; a.download = data.title.replace(/\s+/g, '_') + '.jpg';
       a.target = '_blank'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
       this.innerHTML = "<i class='bx bx-download' style='font-size: 20px;'></i> Download"; this.style.pointerEvents = 'auto';
     }
  };
  
  document.getElementById('btnShare').onclick = () => {
    // MEMBANGUN DEEP LINK MENUJU SPESIFIK FOTO DI WEB
    const webUrl = window.location.origin + window.location.pathname + "?p=" + data.id;
    const descText = data.description ? data.description + "\n\n" : "";
    const text = `Lihat dokumentasi "${data.title}" di Maginti Album!\n\n${descText}Jelajahi foto aslinya di sini:\n${webUrl}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };
  openModal('viewerModal');
};

// Form 3 langkah
let step = 0;
const $ = id => document.getElementById(id);
const btnNext = $('btnNext');
function showStep(n) {
  step = n;
  document.querySelectorAll('.step').forEach((el, i) => el.classList.toggle('on', i === n));
  document.querySelectorAll('.steps li').forEach((el, i) => el.classList.toggle('on', i <= n));
  $('btnBack').hidden = n === 0; btnNext.hidden = n === 2; $('btnSubmitForm').hidden = n !== 2;
}
function valid(n) {
  let msg = '';
  if (n === 0) {
    if (btnTabFile.classList.contains('active')) { if (!selectedFiles.length) msg = 'Pilih minimal 1 foto.'; }
    else if (!/^https?:\/\//i.test(subUrl.value.trim())) msg = 'Isi link gambar yang benar.';
  }
  if (n === 1 && ['subName','subTitle','subDesc'].some(id => !$(id).value.trim())) msg = 'Lengkapi nama, judul, dan deskripsi.';
  if (msg) { showStep(n); showToast(msg, 'error'); }
  return !msg;
}
btnNext.onclick = () => valid(step) && showStep(step + 1);
$('btnBack').onclick = () => showStep(step - 1);
$('drop').ondragover = e => e.preventDefault();
$('drop').ondrop = e => { e.preventDefault(); selectedFiles.push(...[...e.dataTransfer.files].filter(f => f.type.startsWith('image/'))); renderPreviews(); };

// Navigasi dan animasi
const nav = $('mainNav'), ink = nav.querySelector('.ink');
function moveInk(el) { nav.querySelector('.on')?.classList.remove('on'); el.classList.add('on'); ink.style.width = el.offsetWidth + 'px'; ink.style.transform = `translateX(${el.offsetLeft}px)`; }
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => moveInk(a)));
addEventListener('resize', () => moveInk(nav.querySelector('.on')));
moveInk(nav.querySelector('.on'));
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

const hero = document.querySelectorAll('.hero img');
let slide = 0;
setInterval(() => { hero[slide].classList.remove('on'); slide = (slide + 1) % hero.length; hero[slide].classList.add('on'); }, 5000);
document.fonts.ready.then(() => moveInk(nav.querySelector('.on')));

// Impor foto lama. ID dokumen dibuat dari nama file, jadi aman diulang tanpa dobel.
document.getElementById('btnImport').onclick = () => {
  closeModal('menuModal');
  showConfirm('Impor foto lama?', 'Foto dari versi lama akan dimasukkan ke galeri.', async () => {
    try {
      const rows = await (await fetch('foto-lama.json')).json();
      const have = new Set(allPhotos.flatMap(p => [p.id, p.url]));
      const batch = writeBatch(db);
      let n = 0;
      for (const r of rows) {
        const id = 'lama_' + r.url.split('/').pop().replace('.', '_');
        if (have.has(id) || have.has(r.url)) continue;
        batch.set(doc(db, 'submissions', id), { ...r, submitterName: 'Admin System', deviceId: 'impor', description: 'Dokumentasi dari arsip lama Maginti Album.', sourceLink: '', status: 'approved', isAdmin: true, timestamp: serverTimestamp() });
        n++;
      }
      await batch.commit();
      showToast(n + ' foto diimpor.');
    } catch (e) { showToast('Impor gagal: ' + (e.code || e.message), 'error'); }
  });
  document.getElementById('btnConfirmAction').innerText = 'Ya, impor';
};
