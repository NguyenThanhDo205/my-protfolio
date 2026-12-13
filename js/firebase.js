/* Cầu nối Firebase (Auth + Firestore). Chạy khi trang tải; nếu chưa cấu hình, website tự dùng data/projects.json */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  arrayUnion,
  query,
  orderBy
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const cfg = window.FIREBASE_CONFIG || {};
const enabled =
  !!cfg.apiKey &&
  !/^(YOUR|PASTE|DAN_)/i.test(cfg.apiKey) &&
  !!cfg.projectId &&
  !/^YOUR/i.test(cfg.projectId);

const api = {
  enabled,
  adminEmail: String(window.ADMIN_EMAIL || '').toLowerCase(),
  projectId: cfg.projectId || ''
};

if (enabled) {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const col = collection(db, 'projects');
  const inquiriesCol = collection(db, 'inquiries');
  const categoriesCol = collection(db, 'categories');

  const plain = p => JSON.parse(JSON.stringify(p));
  const strip = d => {
    const o = { ...d.data(), id: d.id };
    delete o.updatedAt;
    return o;
  };
  const stripInquiry = d => {
    const raw = d.data() || {};
    const createdAtIso =
      raw.createdAt && typeof raw.createdAt.toDate === 'function'
        ? raw.createdAt.toDate().toISOString()
        : (raw.createdAtIso || '');
    const o = { ...raw, id: d.id, createdAtIso };
    delete o.createdAt;
    delete o.updatedAt;
    return o;
  };

  Object.assign(api, {
    async listProjects() {
      return (await getDocs(query(col, orderBy('order')))).docs.map(strip);
    },
    saveProject: p =>
      setDoc(doc(db, 'projects', p.id), {
        ...plain(p),
        updatedAt: serverTimestamp()
      }),
    deleteProject: id => deleteDoc(doc(db, 'projects', id)),
    async saveOrder(list) {
      const b = writeBatch(db);
      list.forEach((p, i) => b.update(doc(db, 'projects', p.id), { order: i }));
      await b.commit();
    },
    async saveMany(list) {
      const b = writeBatch(db);
      list.forEach(p =>
        b.set(doc(db, 'projects', p.id), {
          ...plain(p),
          updatedAt: serverTimestamp()
        })
      );
      await b.commit();
    },

    /* ---- Quản lý liên hệ / thông báo khách gửi ---- */
    async createInquiry(data) {
      const id = 'inq_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      const nowIso = new Date().toISOString();
      const payload = {
        name: String(data.name || '').trim(),
        contact: String(data.contact || '').trim(),
        service: String(data.service || 'Tư vấn nhanh').trim(),
        message: String(data.message || '').trim(),
        source: String(data.source || 'Website').trim(),
        status: 'unread', // 'unread' | 'read' | 'handled'
        mailSent: Boolean(data.mailSent),
        createdAtIso: nowIso,
        createdAt: serverTimestamp()
      };
      await setDoc(doc(db, 'inquiries', id), payload);
      return { id, ...payload };
    },
    async listInquiries() {
      const snap = await getDocs(inquiriesCol);
      return snap.docs
        .map(stripInquiry)
        .sort((a, b) => String(b.createdAtIso || '').localeCompare(String(a.createdAtIso || '')));
    },
    updateInquiryStatus(id, status) {
      return updateDoc(doc(db, 'inquiries', id), {
        status,
        updatedAt: serverTimestamp()
      });
    },
    deleteInquiry: id => deleteDoc(doc(db, 'inquiries', id)),

    /* ---- Phản hồi khách: lưu lịch sử trao đổi + đổi trạng thái ---- */
    addInquiryReply(id, reply, status) {
      const r = { channel: String(reply.channel || 'email'), text: String(reply.text || '').trim(), atIso: new Date().toISOString(), by: String(reply.by || '') };
      const patch = { replies: arrayUnion(r), updatedAt: serverTimestamp() };
      if (status) patch.status = status;
      return updateDoc(doc(db, 'inquiries', id), patch).then(() => r);
    },

    /* ---- Danh mục dự án (thêm / sửa / xóa) ---- */
    async listCategories() {
      return (await getDocs(categoriesCol)).docs
        .map(d => ({ ...d.data(), id: d.id }))
        .map(c => { delete c.updatedAt; return c; })
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    },
    saveCategory: c => setDoc(doc(db, 'categories', c.id), { name: String(c.name), order: Number(c.order) || 0, updatedAt: serverTimestamp() }),
    deleteCategory: id => deleteDoc(doc(db, 'categories', id)),

    login: (e, p) => signInWithEmailAndPassword(auth, e, p),
    logout: () => signOut(auth),
    resetPassword: e => sendPasswordResetEmail(auth, e),
    onUser: cb => onAuthStateChanged(auth, cb)
  });
}

window.cloudy = api;