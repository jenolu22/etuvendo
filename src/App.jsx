import React, { useEffect, useRef, useState } from 'react';
import { Bell, BookOpen, Check, CheckCheck, Eye, EyeOff, Home as HomeIcon, Image as ImageIcon, Laptop, LogOut, Menu, MessageCircle, Mic, Paperclip, Pencil, Phone, Plus, Search, Send, ShieldCheck, ShoppingBag, Smile, Store, UserRound, Users, X } from 'lucide-react';
import { api, clearSession, getToken, getUser, setSession } from './api.js';
import { compressImageFile } from './imageCompression.js';
import Admin, { AdminLogin } from './Admin.jsx';
import Chat from './Chat.jsx';

const logo = '/assets/logo-etuvendo.svg';
const label = u => u?.nom || u?.name || 'Étudiant';
const money = v => Number(v || 0).toLocaleString('fr-FR') + ' FC';
const Icon = ({ type, size = 19 }) => {
  const map = { home: HomeIcon, search: Search, chat: MessageCircle, plus: Plus, user: UserRound, bell: Bell, school: Users, bag: ShoppingBag, book: BookOpen, laptop: Laptop, store: Store, send: Send, shield: ShieldCheck };
  const Component = map[type] || ShoppingBag;
  return <Component size={size} />;
};
function OperationProgress({ message = 'Veuillez patienter…', progress = 0 }) { return <div className="operation-progress" role="status" aria-live="polite"><div className="operation-progress-card"><div className="operation-spinner" /><strong>{message}</strong><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><small>{Math.round(progress)}%</small></div></div>; }
function useOperationProgress() { const [operation, setOperation] = useState({ busy: false, progress: 0, message: '' }); async function run(message, task) { if (operation.busy) return; setOperation({ busy: true, progress: 0, message }); const report = progress => setOperation(current => ({ ...current, progress: Math.max(0, Math.min(100, progress)) })); window.__etuvendoProgress = report; try { const result = await task(report); setOperation(current => ({ ...current, progress: 100 })); await new Promise(resolve => setTimeout(resolve, 300)); return result; } finally { delete window.__etuvendoProgress; setOperation({ busy: false, progress: 0, message: '' }); } } return [operation, run]; }
function Avatar({ user, mini, editable, onEdit }) { const content = user?.avatar_url ? <img className={'avatar-img ' + (mini ? 'mini' : '')} src={user.avatar_url} alt={label(user)} /> : <span className={'avatar ' + (mini ? 'mini' : '')}>{label(user).split(' ').slice(0, 2).map(x => x[0]).join('').toUpperCase()}</span>; return editable ? <button type="button" className="avatar-control" onClick={onEdit} aria-label="Modifier la photo">{content}<span className="avatar-pencil"><Pencil size={13} /></span></button> : content; }
function ProductGallery({ item }) {
  const photos = (Array.isArray(item.photos) ? item.photos : []).filter(Boolean);
  const [active, setActive] = useState(0);
  const touchStart = useRef(null);
  useEffect(() => setActive(0), [item.id]);
  useEffect(() => setActive(index => Math.min(index, Math.max(photos.length - 1, 0))), [photos.length]);
  const move = offset => setActive(index => (index + offset + photos.length) % photos.length);
  const swipe = event => {
    if (touchStart.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStart.current;
    if (Math.abs(delta) > 45) move(delta < 0 ? 1 : -1);
    touchStart.current = null;
  };
  return <section className="product-gallery" aria-label="Photos du produit">
    <div className={'product-art detail-media ' + item.categorie} onTouchStart={event => { touchStart.current = event.changedTouches[0].clientX; }} onTouchEnd={swipe}>
      {photos.length ? <img className="product-photo" src={photos[active]} alt={`${item.titre}, photo ${active + 1} sur ${photos.length}`} /> : <Icon type="bag" size={55} />}
      <span className="badge art-badge">{item.etat}</span>
      {photos.length > 1 && <><span className="gallery-counter" aria-live="polite">{active + 1}/{photos.length}</span><button className="gallery-arrow previous" type="button" onClick={() => move(-1)} aria-label="Photo précédente">‹</button><button className="gallery-arrow next" type="button" onClick={() => move(1)} aria-label="Photo suivante">›</button></>}
    </div>
    {photos.length > 1 && <div className="gallery-thumbnails" role="tablist" aria-label="Choisir une photo">{photos.map((photo, index) => <button type="button" role="tab" aria-selected={active === index} aria-label={`Afficher la photo ${index + 1}`} className={'gallery-thumb ' + (active === index ? 'active' : '')} key={`${photo}-${index}`} onClick={() => setActive(index)}><img src={photo} alt="" loading="lazy" /></button>)}</div>}
  </section>;
}
function PhotoPicker({ files, setFiles, existing = [], setExisting = () => {}, disabled = false }) {
  const add = event => {
    const selected = Array.from(event.target.files || []);
    setFiles(current => [...current, ...selected].slice(0, Math.max(0, 5 - existing.length)));
    event.target.value = '';
  };
  return <div className="photo-picker">
    <div className="photo-picker-heading"><strong>Photos du produit</strong><span>{existing.length + files.length}/5</span></div>
    <div className="photo-picker-grid">
      {existing.map((src, index) => <div className="photo-picker-item" key={`saved-${src}-${index}`}><img src={src} alt={`Photo actuelle ${index + 1}`} /><button type="button" onClick={() => setExisting(current => current.filter((_, photoIndex) => photoIndex !== index))} disabled={disabled} aria-label={`Retirer la photo ${index + 1}`}>×</button></div>)}
      {files.map((file, index) => <div className="photo-picker-item" key={`${file.name}-${file.lastModified}-${index}`}><PhotoFilePreview file={file} alt={`Nouvelle photo ${index + 1}`} /><button type="button" onClick={() => setFiles(current => current.filter((_, photoIndex) => photoIndex !== index))} disabled={disabled} aria-label={`Retirer la nouvelle photo ${index + 1}`}>×</button></div>)}
      {existing.length + files.length < 5 && <label className="photo-picker-add"><input className="file-input" type="file" accept="image/*" multiple onChange={add} disabled={disabled} /><Plus size={22} /><span>Ajouter</span></label>}
    </div>
    <small>Ajoute jusqu’à 5 photos. Elles seront compressées avant l’envoi.</small>
  </div>;
}
function PhotoFilePreview({ file, alt }) {
  const [src, setSrc] = useState('');
  useEffect(() => { const url = URL.createObjectURL(file); setSrc(url); return () => URL.revokeObjectURL(url); }, [file]);
  return <img src={src} alt={alt} />;
}
function Topbar({ user, go, unread, onLogout, activeRoute }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = route => { setMenuOpen(false); go(route); };
  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = event => { if (event.key === 'Escape') setMenuOpen(false); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape); };
  }, [menuOpen]);
  const entries = [['home', 'Accueil', 'home'], ['messages', 'Chat', 'chat'], ['new', 'Vendre', 'plus'], ['search', 'Recherche', 'search'], ['profile', 'Profil', 'user']];
  return <><header className="topbar"><button className="brand" onClick={() => go('home')}><img className="logo-img" src={logo} alt="EtuVendo" /><span className="brand-title"><strong>EtuVendo</strong><span>{user?.institution?.nom || 'March\u00e9 \u00e9tudiant v\u00e9rifi\u00e9'}</span></span></button><div className="top-actions"><button className="icon-btn notif-btn" onClick={() => go('notifications')} aria-label="Notifications"><Icon type="bell" /></button><button className="profile-chip profile-chip-rich" onClick={() => go('profile')} aria-label="Ouvrir mon profil"><Avatar user={user} mini /><span className="profile-summary"><strong>{label(user)}</strong><small>{user?.institution?.nom || '\u00e9tudiant'}</small></span></button><button className="icon-btn hamburger-btn" onClick={() => setMenuOpen(true)} aria-label="Ouvrir le menu" aria-expanded={menuOpen} aria-controls="etuvendo-navigation"><Menu size={21} /></button></div></header>{menuOpen && <div className="mobile-menu-layer" onClick={() => setMenuOpen(false)}><aside id="etuvendo-navigation" className="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu EtuVendo" onClick={event => event.stopPropagation()}><div className="mobile-menu-head"><div className="mobile-menu-brand"><img src={logo} alt="" /><strong>EtuVendo</strong></div><button className="mobile-menu-close" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu"><X size={21} /></button></div><div className="mobile-menu-user"><Avatar user={user} /><div><strong>{label(user)}</strong><small>{user?.email || 'Compte \u00e9tudiant'}</small></div></div><nav aria-label="Navigation principale">{entries.map(([target, text, type]) => <button key={target} className={target === 'new' ? 'mobile-menu-sell' : ''} aria-current={target === activeRoute ? 'page' : undefined} onClick={() => navigate(target)}><Icon type={type} /><span>{text}</span>{target === 'messages' && unread > 0 && <b>{unread > 99 ? '99+' : unread}</b>}</button>)}</nav><button className="mobile-menu-logout" onClick={() => { setMenuOpen(false); onLogout(); }}><LogOut size={19} /><span>Déconnexion</span></button></aside></div>}</>;
}
function Nav({ route, go, unread }) { const item = (r, text, type, extra = '') => <button className={'nav-item ' + (route === r ? 'active ' : '') + extra} onClick={() => go(r)}><Icon type={type} /><span>{text}</span></button>; return <nav className="bottom-nav">{item('home', 'Accueil', 'home')}<button className={'nav-item ' + (route === 'messages' ? 'active ' : '')} onClick={() => go('messages')}><Icon type="chat" /><span>Chat</span>{unread > 0 && <b className="nav-unread">{unread > 99 ? '99+' : unread}</b>}</button>{item('new', 'Vendre', 'plus', 'nav-post')}{item('search', 'Recherche', 'search')}{item('profile', 'Profil', 'user')}</nav>; }
function Shell({ children, user, route, go, unread, onLogout }) { return <><Topbar user={user} go={go} unread={unread} onLogout={onLogout} activeRoute={route} /><main className={'app-layout ' + (route === 'chat' ? 'chat-app-layout' : '')}><section className="view">{children}</section></main><Nav route={route} go={go} unread={unread} /></>; }
function Home({ route, go, toast, categories = [] }) {
  const [items, setItems] = useState([]), [visibleCount, setVisibleCount] = useState(12), [hasMore, setHasMore] = useState(false), [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true), [query, setQuery] = useState(''), [category, setCategory] = useState('tout'), [slide, setSlide] = useState(0);
  const searchRef = useRef(), moreRef = useRef();
  const load = async () => { setLoading(true); setVisibleCount(12); setHasMore(false); try { const p = new URLSearchParams({ limit: '36', offset: '0' }); if (category !== 'tout') p.set('categorie', category); if (query) p.set('q', query); const rows = await api('/annonces?' + p); setItems(rows); setHasMore(rows.length === 36); } catch (e) { toast(e.message); } finally { setLoading(false); } };
  const loadNextPage = async () => { if (loadingMore || !hasMore) return; setLoadingMore(true); try { const p = new URLSearchParams({ limit: '36', offset: String(items.length) }); if (category !== 'tout') p.set('categorie', category); if (query) p.set('q', query); const rows = await api('/annonces?' + p); setItems(current => [...current, ...rows]); setHasMore(rows.length === 36); } catch (e) { toast(e.message); } finally { setLoadingMore(false); } };
  useEffect(() => { load(); }, [category]);
  useEffect(() => { if (route === 'search') setTimeout(() => searchRef.current?.focus(), 100); }, [route]);
  useEffect(() => { if (!moreRef.current) return; const observer = new IntersectionObserver(entries => { if (!entries[0].isIntersecting) return; if (visibleCount < items.length) setVisibleCount(count => Math.min(count + 12, items.length)); else if (hasMore) loadNextPage(); }, { rootMargin: '300px' }); observer.observe(moreRef.current); return () => observer.disconnect(); }, [visibleCount, items.length, hasMore, loadingMore, category, query]);
  const categoryIcons = ['book', 'laptop', 'store'];
  const filters = [['tout', 'Tout', 'home'], ...categories.map((entry, index) => [entry.slug, entry.nom, categoryIcons[index % categoryIcons.length]])];
  const showcase = ['/assets/onboarding-products/product-1.jpg', '/assets/onboarding-products/product-2.jpg', '/assets/onboarding-products/product-3.jpg', '/assets/onboarding-products/product-4.jpg', '/assets/onboarding-products/product-5.jpg'];
  useEffect(() => { const timer = setInterval(() => setSlide(value => (value + 1) % showcase.length), 10000); return () => clearInterval(timer); }, [showcase.length]);
  return <><div className="hero-panel"><div className="hero-copy"><span className="eyebrow"><Icon type="shield" size={15} /> Le marché de ton campus</span><h1>Achète, vends et échange simplement.</h1><p>Découvre les bons plans de ton université, avec des étudiants que tu peux contacter directement.</p><div className="hero-actions"><button className="btn btn-accent" onClick={() => go('new')}><Icon type="plus" /> Vendre un article</button><button className="btn btn-soft" onClick={() => go('notifications')}><Icon type="bell" /> Notifications</button></div></div><div className="hero-slideshow" aria-label="Découvre EtuVendo"><img src={showcase[slide]} alt="Produit EtuVendo" loading="lazy" /><div className="hero-dots">{showcase.map((_, index) => <span className={index === slide ? 'active' : ''} key={index} />)}</div></div></div><div className="toolbar"><div className="searchbox"><Icon type="search" /><input ref={searchRef} className="input" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && load()} placeholder="Rechercher manuels, tech, mobilier..." /></div><div className="filters">{filters.map(f => <button className={'filter-pill ' + (category === f[0] ? 'active' : '')} key={f[0]} onClick={() => setCategory(f[0])}><Icon type={f[2]} size={15} /> {f[1]}</button>)}</div></div><div className="section-title"><div><h2>De ton université</h2><p>Priorité au campus de ton compte</p></div></div>{loading ? <div className="loading panel">Nous préparons les annonces pour toi…</div> : <><div className="grid-list">{items.slice(0, visibleCount).map(item => <button className="card listing-card" key={item.id} onClick={() => go('detail', item)}><div className={'product-art ' + item.categorie}>{item.photos?.[0] ? <img className="product-photo" src={item.photos[0]} alt={item.titre} loading="lazy" decoding="async" /> : <Icon type={item.categorie === 'tech' ? 'laptop' : 'book'} size={44} />}</div><div className="card-body"><div className="price">{money(item.prix_fc)}</div><div className="title">{item.titre}</div><div className="meta">{item.vendeur?.institution?.nom || 'Institution'}</div><div className="meta seller-mini"><Avatar user={item.vendeur} mini /> {label(item.vendeur)}</div></div></button>)}</div>{(visibleCount < items.length || hasMore) && <div ref={moreRef} className="loading" role="status">{loadingMore ? "Chargement…" : "Défiler pour plus"}</div>}</>}</>;
}
function GoogleAuthButton({ mode, institutionId, onLogin, go, toast, setError, setBusy }) {
  const container = useRef(null);
  const completeGoogleLogin = useRef(null);
  const register = mode === 'register';
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  completeGoogleLogin.current = async credential => {
    if (register && !institutionId) {
      const message = 'Choisis ton institution avant de continuer avec Google.';
      setError(message);
      toast(message);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const body = { id_token: credential, mode: register ? 'inscription' : 'connexion' };
      if (register) body.institution_id = institutionId;
      const data = await api('/auth/google', { method: 'POST', body });
      if (!data?.token || !data?.utilisateur) throw new Error('Réponse serveur incomplète. Réessaie dans un instant.');
      setSession(data);
      onLogin(getUser());
      toast(register ? 'Compte créé et adresse Google vérifiée.' : 'Connexion Google réussie.');
      go('home');
    } catch (error) {
      setError(error.message);
      toast(error.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!clientId || !container.current) return;
    let disposed = false;
    const renderButton = () => {
      if (disposed || !container.current || !window.google?.accounts?.id) return;
      container.current.replaceChildren();
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: response => {
          if (response.credential) completeGoogleLogin.current?.(response.credential);
        },
        ux_mode: 'popup',
      });
      window.google.accounts.id.renderButton(container.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.min(container.current.clientWidth || 360, 400),
        locale: 'fr',
      });
    };
    let script = document.querySelector('script[data-etuvendo-google]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.etuvendoGoogle = 'true';
      script.addEventListener('load', renderButton);
      document.head.appendChild(script);
    } else if (window.google?.accounts?.id) {
      renderButton();
    } else {
      script.addEventListener('load', renderButton);
    }
    return () => {
      disposed = true;
      script?.removeEventListener('load', renderButton);
    };
  }, [clientId, register, institutionId]);

  if (!clientId) return null;
  return <div className="google-auth-area"><div className="auth-divider"><span>ou</span></div><div className="google-auth-button" ref={container} /></div>;
}

function Auth({ mode, schools, go, onLogin, toast }) {
  const register = mode === 'register';
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ nom: '', email: '', mot_de_passe: '', institution_id: schools[0]?.id || '' });
  const update = e => { setError(''); setForm({ ...form, [e.target.name]: e.target.value }); };
  useEffect(() => { if (!form.institution_id && schools[0]?.id) setForm(current => ({ ...current, institution_id: schools[0].id })); }, [schools, form.institution_id]);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (register && !form.institution_id) { setError('Choisis ton institution avant de continuer.'); return; }
    setBusy(true); setError('');
    try {
      const data = await api(register ? '/auth/inscription' : '/auth/connexion', { method: 'POST', body: form });
      if (!data?.token || !data?.utilisateur) throw new Error('Réponse serveur incomplète. Réessaie dans un instant.');
      setSession(data); onLogin(getUser()); toast(register ? 'Compte créé' : 'Connexion réussie'); go(register ? 'otp' : 'home', register ? { otp_demo: data.otp_demo } : undefined);
    } catch (requestError) { setError(requestError.message); toast(requestError.message); } finally { setBusy(false); }
  }
  return <main className="auth-wrap"><section className="auth-card"><div className="logo-lockup"><img src={logo} alt="EtuVendo" /><div className="brand-title"><strong>EtuVendo</strong><span>{register ? 'Inscription campus' : 'Connexion sécurisée'}</span></div></div><h1>{register ? 'Crée ton compte' : 'Content de te revoir'}</h1><p className="auth-intro">{register ? 'Rejoins les étudiants de ton campus.' : 'Connecte-toi pour retrouver tes annonces et tes messages.'}</p>{error && <div className="form-error" role="alert">{error}</div>}<form className="form" onSubmit={submit}>{register && <div className="form-row"><label htmlFor="auth-name">Nom complet</label><input id="auth-name" className="input" name="nom" autoComplete="name" required value={form.nom} onChange={update} /></div>}<div className="form-row"><label htmlFor="auth-email">Adresse email</label><input id="auth-email" className="input" type="email" name="email" autoComplete="email" required value={form.email} onChange={update} /></div><div className="form-row"><label htmlFor="auth-password">Mot de passe</label><div className="password-field"><input id="auth-password" className="input" type={showPassword ? 'text' : 'password'} name="mot_de_passe" autoComplete={register ? 'new-password' : 'current-password'} minLength="8" required value={form.mot_de_passe} onChange={update} /><button type="button" className="password-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div>{register && <div className="form-row"><label htmlFor="auth-institution">Institution</label><select id="auth-institution" className="select" name="institution_id" value={form.institution_id} onChange={update} required disabled={!schools.length}><option value="">{schools.length ? 'Choisir ton institution' : 'Chargement des institutions…'}</option>{schools.map(s => <option value={s.id} key={s.id}>{s.nom} - {s.ville}</option>)}</select></div>}<button className="btn btn-primary auth-submit" disabled={busy || (register && !schools.length)}>{busy ? 'Veuillez patienter…' : register ? 'Créer mon compte' : 'Se connecter'}</button></form><GoogleAuthButton mode={mode} institutionId={form.institution_id} onLogin={onLogin} go={go} toast={toast} setError={setError} setBusy={setBusy} /><p className="switch-auth"><button className="link-btn" onClick={() => go(register ? 'login' : 'register')}>{register ? 'J’ai déjà un compte' : 'Créer un compte'}</button></p></section></main>;
}
function Otp({ user, demo, go, onLogin, toast }) {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [status, setStatus] = useState('idle');
  const [copied, setCopied] = useState(false);
  const inputs = useRef([]);
  const code = digits.join('');
  function updateDigit(index, value) { const digit = value.replace(/\D/g, '').slice(-1); const next = [...digits]; next[index] = digit; setDigits(next); setStatus('idle'); if (digit && index < 5) inputs.current[index + 1]?.focus(); if (digit && index === 5 && next.every(Boolean)) setTimeout(() => verify(next.join('')), 120); }
  function pasteCode(e) { e.preventDefault(); const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6).split(''); if (!pasted.length) return; const next = ['', '', '', '', '', '']; pasted.forEach((digit, index) => { next[index] = digit; }); setDigits(next); inputs.current[Math.min(pasted.length, 6) - 1]?.focus(); if (pasted.length === 6) setTimeout(() => verify(next.join('')), 120); }
  async function copyCode() { if (!code) return; try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { toast('Copie impossible.'); } }
  async function verify(value) { if (value.length !== 6 || status === 'checking') return; setStatus('checking'); try { const data = await api('/auth/otp/verifier', { method: 'POST', body: { code: value } }); setStatus('success'); const next = data.utilisateur || user; localStorage.setItem('etuvendo_user', JSON.stringify(next)); setTimeout(() => { onLogin(next); toast('Compte vérifié'); go('home'); }, 500); } catch (e) { setStatus('error'); toast('Code incorrect. Réessaie.'); setTimeout(() => { setDigits(['', '', '', '', '', '']); setStatus('idle'); inputs.current[0]?.focus(); }, 700); } }
  async function submit(e) { e.preventDefault(); verify(code); }
  const boxClass = status === 'success' ? 'otp-box success' : status === 'error' ? 'otp-box error' : 'otp-box';
  return <main className="auth-wrap"><section className="auth-card otp-card"><button type="button" className="otp-back" onClick={() => go('login')} aria-label="Retour">←</button><div className="otp-brand"><img src={logo} alt="EtuVendo" /></div><h1>Vérifie ton adresse email</h1><p className="auth-help">Nous avons envoyé un code de sécurité à ton adresse email.</p>{demo && <div className="otp-demo">Code de démonstration : <strong>{demo}</strong></div>}<form className="form" onSubmit={submit}><div className="otp-boxes" onPaste={pasteCode}>{digits.map((digit, index) => <input key={index} ref={element => { inputs.current[index] = element; }} className={boxClass} inputMode="numeric" maxLength="1" autoComplete={index === 0 ? 'one-time-code' : 'off'} value={digit} onChange={e => updateDigit(index, e.target.value)} onKeyDown={e => e.key === 'Backspace' && !digits[index] && index > 0 && inputs.current[index - 1]?.focus()} aria-label={`Chiffre ${index + 1}`} />)}</div><button type="button" className="link-btn otp-copy-link" onClick={copyCode} disabled={code.length !== 6}>{copied ? 'Code copié ✓' : 'Copier le code'}</button><button className="btn btn-primary otp-verify-btn" disabled={code.length !== 6 || status === 'checking'}>{status === 'checking' ? 'Vérification…' : 'Vérifier'}</button></form><p className={'otp-feedback ' + status}>{status === 'success' ? 'Code correct, ouverture de ton compte…' : status === 'error' ? 'Code incorrect. Les cases ont été vidées, réessaie.' : 'Le code contient 6 chiffres.'}</p><button className="link-btn" onClick={() => go('home')}>Vérifier plus tard</button></section></main>;
}
function Messages({ go, toast }) {
  const [rows, setRows] = useState([]); const [query, setQuery] = useState(''); const [loading, setLoading] = useState(true);
  useEffect(() => { api('/conversations').then(setRows).catch(e => toast(e.message)).finally(() => setLoading(false)); }, []);
  const me = getUser(); const filtered = rows.filter(row => { const peer = row.vendeur?.id === me?.id ? row.acheteur : row.vendeur; return label(peer).toLowerCase().includes(query.toLowerCase()); });
  return <main className="inbox-page"><header className="inbox-heading"><div><span className="eyebrow">Ton campus, en direct</span><h1>Messages</h1><p>Échange avec les acheteurs et les vendeurs.</p></div><span className="inbox-total">{rows.length} conversation{rows.length === 1 ? '' : 's'}</span></header><label className="inbox-search"><Search size={19} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher une conversation" /></label><div className="inbox-list">{loading ? <div className="inbox-empty">Chargement de tes messages…</div> : filtered.map(row => { const peer = row.vendeur?.id === me?.id ? row.acheteur : row.vendeur; const latest = row.messages?.[0]; const last = latest?.contenu || 'Démarre la conversation'; const unread = Boolean(latest && latest.auteur_id !== me?.id && !latest.lu_at); const preview = last.startsWith('[[audio]]') ? 'Note vocale' : last.startsWith('[[image]]') ? 'Photo' : last.startsWith('[[file]]') ? 'Fichier joint' : last; return <button className={'inbox-row ' + (unread ? 'has-unread' : '')} key={row.id} onClick={() => go('chat', row)}><span className="inbox-avatar"><Avatar user={peer} /></span><span className="inbox-copy"><strong>{label(peer)}</strong><small>{peer?.institution?.nom || 'Étudiant EtuVendo'}</small><span>{row.correspondant_ecrit ? <em className="inbox-typing">écrit…</em> : preview}</span></span><span className="inbox-row-end">{unread && <span className="inbox-unread-count" aria-label="Au moins un message non lu">1+</span>}<span className="inbox-open" aria-hidden="true">›</span></span></button>; })}{!loading && !filtered.length && <div className="inbox-empty">{rows.length ? 'Aucune conversation ne correspond à ta recherche.' : 'Tes conversations apparaîtront ici.'}</div>}</div></main>;
}
function LegacyChat({ initial, toast, go }) {
  const [conversation, setConversation] = useState(initial); const [text, setText] = useState(''); const [sending, setSending] = useState(false); const [stickersOpen, setStickersOpen] = useState(false); const [recording, setRecording] = useState(false); const [voiceBusy, setVoiceBusy] = useState(false);
  const box = useRef(); const typingTimer = useRef(); const recorder = useRef(null); const chunks = useRef([]); const me = getUser();
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const syncViewport = () => {
      document.documentElement.style.setProperty('--etuvendo-visual-height', `${Math.round(viewport.height)}px`);
      document.documentElement.classList.toggle('chat-keyboard-open', viewport.height < window.innerHeight * 0.78);
    };
    viewport.addEventListener('resize', syncViewport);
    viewport.addEventListener('scroll', syncViewport);
    syncViewport();
    return () => { viewport.removeEventListener('resize', syncViewport); viewport.removeEventListener('scroll', syncViewport); document.documentElement.classList.remove('chat-keyboard-open'); document.documentElement.style.removeProperty('--etuvendo-visual-height'); };
  }, []);
  const refresh = async () => { try { setConversation(await api('/conversations/' + initial.id)); } catch {} };
  useEffect(() => { refresh(); const timer = setInterval(refresh, 1500); return () => { clearInterval(timer); recorder.current?.stream?.getTracks().forEach(track => track.stop()); }; }, [initial.id]);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [conversation?.messages?.length]);
  const peer = conversation?.vendeur?.id === me?.id ? conversation.acheteur : conversation?.vendeur;
  const notifyTyping = value => { clearTimeout(typingTimer.current); api('/conversations/' + initial.id + '/typing', { method: 'POST', body: { ecrit: Boolean(value) } }).catch(() => {}); if (value) typingTimer.current = setTimeout(() => api('/conversations/' + initial.id + '/typing', { method: 'POST', body: { ecrit: false } }).catch(() => {}), 1800); };
  async function sendValue(value) { if (!value.trim() || sending) return; setText(''); setStickersOpen(false); notifyTyping(false); setSending(true); const optimistic = { id: 'local-' + Date.now(), auteur_id: me?.id, auteur: me, contenu: value, horodatage: new Date().toISOString(), lu_at: null }; setConversation(current => ({ ...current, messages: [...(current?.messages || []), optimistic] })); try { await api('/conversations/' + initial.id + '/messages', { method: 'POST', body: { contenu: value } }); await refresh(); } catch (error) { setConversation(current => ({ ...current, messages: (current?.messages || []).filter(message => message.id !== optimistic.id) })); setText(value); toast(error.message); } finally { setSending(false); } }
  function send(e) { e.preventDefault(); sendValue(text); }
  async function toggleRecording() { if (recording) { recorder.current?.stop(); return; } if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Ton navigateur ne permet pas l’enregistrement vocal.'); return; } try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const supported = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(type => MediaRecorder.isTypeSupported?.(type)); const media = supported ? new MediaRecorder(stream, { mimeType: supported }) : new MediaRecorder(stream); recorder.current = media; chunks.current = []; media.ondataavailable = event => event.data.size && chunks.current.push(event.data); media.onstop = async () => { setRecording(false); stream.getTracks().forEach(track => track.stop()); const mime = (media.mimeType || chunks.current[0]?.type || 'audio/webm').split(';')[0].toLowerCase(); const extensions = { 'audio/webm': 'webm', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'video/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/3gpp': '3gp', 'audio/aac': 'aac' }; const blob = new Blob(chunks.current, { type: mime }); if (!blob.size) { toast('Aucun son n’a été enregistré. Réessaie en autorisant le micro.'); return; } if (blob.size > 8 * 1024 * 1024) { toast('La note vocale dépasse 8 Mo. Enregistre un message plus court.'); return; } setVoiceBusy(true); try { const uploaded = new FormData(); uploaded.append('audio', blob, `note-${Date.now()}.${extensions[mime] || 'audio'}`); const result = await api('/conversations/' + initial.id + '/voice', { method: 'POST', body: uploaded }); await sendValue('[[audio]]' + result.url); } catch (error) { toast(error.message); } finally { setVoiceBusy(false); } }; media.start(); setRecording(true); } catch { toast('Autorise le micro dans ton navigateur pour enregistrer une note vocale.'); } }
  return <main className="chat-screen"><header className="chat-topbar"><button className="chat-back" onClick={() => go('messages')} aria-label="Retour aux conversations">‹</button><Avatar user={peer} /><div className="chat-top-person"><strong>{label(peer)}</strong><small><i className={conversation?.correspondant_en_ligne ? 'online' : ''} />{conversation?.correspondant_ecrit ? 'Écrit un message…' : conversation?.correspondant_en_ligne ? 'En ligne' : peer?.institution?.nom || 'Étudiant EtuVendo'}</small></div><button className="chat-call" title="Appel vocal bientôt disponible" onClick={() => toast('Les appels vocaux arrivent bientôt.')}><Phone size={19} /></button></header><section className="chat-thread" ref={box} aria-label="Messages de la conversation">{conversation?.messages?.map(m => { const mine = m.auteur_id === me?.id; const voice = m.contenu?.startsWith('[[audio]]'); return <div className={'chat-message ' + (mine ? 'mine' : '')} key={m.id}>{!mine && <Avatar user={m.auteur} mini />}<div className="chat-message-content"><small>{mine ? 'Toi' : label(m.auteur)}</small>{voice ? <audio className="voice-player" controls preload="none" src={m.contenu.slice(9)} /> : <div className={'chat-bubble ' + (mine ? 'mine' : '')}>{m.contenu}</div>}<time>{m.horodatage ? new Date(m.horodatage).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''}</time></div></div>; })}{conversation?.correspondant_ecrit && <div className="chat-typing">{label(peer)} écrit…</div>}</section><footer className="chat-compose-area">{stickersOpen && <div className="sticker-picker" role="dialog" aria-label="Choisir un sticker">{['👋','😊','😂','😍','🎉','❤️','👏','🔥','🙏','🤝','📚','💻','🛍️','✅','💬','✨'].map(sticker => <button type="button" key={sticker} onClick={() => sendValue(sticker)}>{sticker}</button>)}</div>}{recording && <div className="voice-recording"><span className="recording-dot" /> Enregistrement en cours… <button type="button" onClick={toggleRecording}>Terminer</button></div>}<form className="chat-compose" onSubmit={send}><button type="button" className="compose-icon" aria-label="Stickers et réactions" onClick={() => setStickersOpen(open => !open)}><Smile size={21} /></button><label className="compose-icon attach-button" aria-label="Joindre un fichier"><Paperclip size={20} /><input type="file" accept="image/*" onChange={() => toast('Les pièces jointes arrivent bientôt.')} /></label><input className="compose-input" value={text} onChange={e => { setText(e.target.value); notifyTyping(Boolean(e.target.value.trim())); }} placeholder="Écris ton message…" aria-label="Ton message" /><button type="button" className={'compose-icon voice-button ' + (recording ? 'recording' : '')} onClick={toggleRecording} disabled={voiceBusy} aria-label={recording ? 'Arrêter et envoyer la note vocale' : 'Enregistrer une note vocale'}>{voiceBusy ? '…' : <Mic size={20} />}</button><button className="compose-send" disabled={sending || !text.trim()} aria-label="Envoyer le message"><Send size={19} /></button></form></footer></main>;
}
function NewListing({ go, toast, categories = [] }) { const [form, setForm] = useState({ titre: '', categorie: categories[0]?.slug || 'manuels', etat: 'Comme neuf', prix_fc: '', description: '', points_remise: '' }); const [photos, setPhotos] = useState([]); const [operation, run] = useOperationProgress(); const update = e => setForm({ ...form, [e.target.name]: e.target.value }); useEffect(() => { if (categories.length && !categories.some(category => category.slug === form.categorie)) setForm(current => ({ ...current, categorie: categories[0].slug })); }, [categories]); async function submit(e) { e.preventDefault(); if (operation.busy) return; const data = new FormData(); Object.entries(form).forEach(([k, v]) => k === 'points_remise' ? v.split(',').forEach(x => x.trim() && data.append('points_remise[]', x.trim())) : data.append(k, v)); try { await run(photos.length ? 'Compression et publication de tes photos…' : 'Publication de ton annonce…', async () => { for (const photo of photos) data.append('photos[]', await compressImageFile(photo)); return api('/annonces', { method: 'POST', body: data }); }); toast('Annonce publiée'); go('home'); } catch (e) { toast(e.message); } } return <form className="form panel" onSubmit={submit}>{operation.busy && <OperationProgress message={operation.message} progress={operation.progress} />}<div className="section-title"><h2>Nouvelle annonce</h2><p>Choisis une catégorie pour que ton article soit facile à trouver.</p></div>{['titre','prix_fc','description','points_remise'].map(k => <div className="form-row" key={k}><label>{k === 'prix_fc' ? 'Prix FC' : k}</label>{k === 'description' ? <textarea className="textarea" name={k} required value={form[k]} onChange={update} disabled={operation.busy} /> : <input className="input" name={k} type={k === 'prix_fc' ? 'number' : 'text'} required={k !== 'points_remise'} value={form[k]} onChange={update} disabled={operation.busy} />}</div>)}<div className="form-row"><label>Catégorie</label><select className="select" name="categorie" value={form.categorie} onChange={update} disabled={operation.busy || !categories.length} required><option value="">{categories.length ? 'Choisir une catégorie' : 'Aucune catégorie disponible'}</option>{categories.map(category => <option value={category.slug} key={category.id}>{category.nom}</option>)}</select></div><div className="form-row"><label>État du produit</label><select className="select" name="etat" value={form.etat} onChange={update} disabled={operation.busy}><option>Neuf</option><option>Comme neuf</option><option>Très bon état</option><option>Bon état</option><option>État correct</option></select></div><PhotoPicker files={photos} setFiles={setPhotos} disabled={operation.busy} /><button className="btn btn-accent" disabled={operation.busy || !categories.length}><Icon type="send" /> {operation.busy ? 'Publication en cours…' : 'Publier'}</button></form>; }
function Profile({ user, setUser, toast }) { const [name, setName] = useState(user?.nom || user?.name || ''); const [photo, setPhoto] = useState(); async function save(e) { e.preventDefault(); const data = new FormData(); data.append('nom', name); if (photo) data.append('avatar', photo); try { const r = await api('/profil', { method: 'POST', body: data }); localStorage.setItem('etuvendo_user', JSON.stringify(r.utilisateur)); setUser(r.utilisateur); toast('Profil mis à jour'); } catch (e) { toast(e.message); } } return <div className="panel stack profile-panel"><div className="seller-row"><Avatar user={user} /><h2>{label(user)}</h2></div><form className="form" onSubmit={save}><input className="input" value={name} onChange={e => setName(e.target.value)} /><label className="file-uploader profile-uploader"><input className="file-input" type="file" accept="image/*" onChange={e => setPhoto(e.target.files?.[0])} /><span className="file-preview">{photo ? <img className="upload-thumb" src={URL.createObjectURL(photo)} /> : <Avatar user={user} />}</span><span className="file-copy"><strong>Changer la photo</strong></span></label><button className="btn btn-primary">Enregistrer</button></form></div>; }
function ProfileEnhancedLegacy({ user, setUser, toast, categories = [] }) {
  const [name, setName] = useState(user?.nom || user?.name || '');
  const [photo, setPhoto] = useState();
  const [publications, setPublications] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({});
  const [listingPhotos, setListingPhotos] = useState([]);
  const [listingExistingPhotos, setListingExistingPhotos] = useState([]);
  const [operation, run] = useOperationProgress();
  useEffect(() => { api('/annonces?vendeur_id=' + user.id).then(setPublications).catch(() => {}); }, [user.id]);
  async function save(e) { e.preventDefault(); if (operation.busy) return; const data = new FormData(); data.append('nom', name); try { const r = await run(photo ? 'Compression et mise à jour du profil…' : 'Mise à jour du profil…', async () => { if (photo) data.append('avatar', await compressImageFile(photo)); return api('/profil', { method: 'POST', body: data }); }); localStorage.setItem('etuvendo_user', JSON.stringify(r.utilisateur)); setUser(r.utilisateur); toast('Profil mis à jour'); } catch (e) { toast(e.message); } }
  function startEdit(item) { setEditingId(item.id); setDraft({ titre: item.titre, description: item.description || '', prix_fc: item.prix_fc, categorie: item.categorie, etat: item.etat || 'Comme neuf' }); setListingPhotos([]); setListingExistingPhotos(item.photos || []); }
  async function saveListing(e, id) { e.preventDefault(); if (operation.busy) return; const data = new FormData(); Object.entries(draft).forEach(([key, value]) => data.append(key, value)); listingExistingPhotos.forEach(photo => data.append('existing_photos[]', photo)); data.append('photos_changed', '1'); data.append('_method', 'PATCH'); try { const updated = await run(listingPhotos.length ? 'Compression et modification des photos…' : 'Modification de ton annonce…', async () => { for (const photo of listingPhotos) data.append('photos[]', await compressImageFile(photo)); return api('/annonces/' + id, { method: 'POST', body: data }); }); setPublications(rows => rows.map(row => row.id === id ? updated : row)); setEditingId(null); toast('Annonce modifiée'); } catch (error) { toast(error.message); } }
  async function removeListing(id) { if (operation.busy || !window.confirm('Supprimer définitivement cette annonce ?')) return; try { await run('Suppression de ton annonce…', () => api('/annonces/' + id, { method: 'DELETE' })); setPublications(rows => rows.filter(row => row.id !== id)); toast('Annonce supprimée'); } catch (error) { toast(error.message); } }
  return <div className="profile-page"><section className="profile-hero panel"><div className="profile-identity"><Avatar user={user} /><div><span className="eyebrow">Profil étudiant</span><h1>{label(user)}</h1><p>{user?.institution?.nom || 'Étudiant EtuVendo'}</p></div></div><div className="profile-stats"><div><strong>{publications.length}</strong><span>publications</span></div><div><strong>{user?.ventes_count || 0}</strong><span>ventes</span></div><div><strong>{user?.achats_count || 0}</strong><span>achats</span></div></div></section><section className="profile-content"><form className="form panel" onSubmit={save}><div className="section-title"><h2>Modifier le profil</h2><p>Ta photo et ton nom visibles par les étudiants.</p></div><div className="form-row"><label>Nom complet</label><input className="input" value={name} onChange={e => setName(e.target.value)} /></div><label className="file-uploader profile-uploader"><input className="file-input" type="file" accept="image/*" onChange={e => setPhoto(e.target.files?.[0])} /><span className="file-preview">{photo ? <img className="upload-thumb" src={URL.createObjectURL(photo)} /> : <Avatar user={user} />}</span><span className="file-copy"><strong>Changer la photo</strong><small>JPG, PNG ou WEBP, 16 Mo maximum</small></span></label><button className="btn btn-primary">Enregistrer</button></form><section className="panel profile-history"><div className="section-title"><h2>Mes annonces</h2><p>Uniquement les publications de {label(user)}.</p></div>{publications.length ? <div className="grid-list">{publications.map(item => editingId === item.id ? <form className="card form listing-editor" key={item.id} onSubmit={e => saveListing(e, item.id)}><h3>Modifier l’annonce</h3><input className="input" name="titre" value={draft.titre} onChange={e => setDraft({ ...draft, titre: e.target.value })} required /><textarea className="textarea" name="description" value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} required /><input className="input" name="prix_fc" type="number" value={draft.prix_fc} onChange={e => setDraft({ ...draft, prix_fc: e.target.value })} required /><label>Catégorie<select className="select" name="categorie" value={draft.categorie} onChange={e => setDraft({ ...draft, categorie: e.target.value })} required>{categories.map(category => <option value={category.slug} key={category.id}>{category.nom}</option>)}</select></label><select className="select" name="etat" value={draft.etat} onChange={e => setDraft({ ...draft, etat: e.target.value })}><option>Neuf</option><option>Comme neuf</option><option>Très bon état</option><option>Bon état</option><option>État correct</option></select><PhotoPicker files={listingPhotos} setFiles={setListingPhotos} existing={listingExistingPhotos} setExisting={setListingExistingPhotos} disabled={operation.busy} /><div className="page-actions"><button className="btn btn-primary" disabled={operation.busy}>Enregistrer</button><button type="button" className="btn btn-ghost" onClick={() => setEditingId(null)}>Annuler</button></div></form> : <article className="card listing-card" key={item.id}><div className={'product-art ' + item.categorie}>{item.photos?.[0] ? <img className="product-photo" src={item.photos[0]} alt={item.titre} /> : <Icon type="bag" size={35} />}</div><div className="card-body"><strong>{item.titre}</strong><div className="price">{money(item.prix_fc)}</div><div className="meta">{item.etat}</div><div className="page-actions"><button type="button" className="btn btn-primary" onClick={() => startEdit(item)}>Modifier</button><button type="button" className="btn btn-ghost" onClick={() => removeListing(item.id)}>Supprimer</button></div></div></article>)}</div> : <div className="empty">Aucune publication pour le moment.</div>}</section></section></div>;
}
function ProfileEnhanced({ user, setUser, toast, categories = [] }) {
  const [screen, setScreen] = useState('profile');
  const [photo, setPhoto] = useState();
  const [name, setName] = useState(user?.nom || user?.name || '');
  const [password, setPassword] = useState({ ancien_mot_de_passe: '', nouveau_mot_de_passe: '', nouveau_mot_de_passe_confirmation: '' });
  const [showPassword, setShowPassword] = useState({ old: false, next: false, confirm: false });
  const [saving, setSaving] = useState(false);
  async function savePhoto(file) {
    if (!file || saving) return;
    setPhoto(file); setSaving(true);
    const data = new FormData(); data.append('nom', user?.nom || user?.name || '');
    try { data.append('avatar', await compressImageFile(file)); const response = await api('/profil', { method: 'POST', body: data }); localStorage.setItem('etuvendo_user', JSON.stringify(response.utilisateur)); setUser(response.utilisateur); toast('Photo de profil mise à jour'); } catch (error) { toast(error.message); } finally { setSaving(false); }
  }
  async function saveProfile(event) {
    event.preventDefault(); if (saving) return; setSaving(true);
    const data = new FormData(); data.append('nom', name);
    try { if (photo) data.append('avatar', await compressImageFile(photo)); const response = await api('/profil', { method: 'POST', body: data }); localStorage.setItem('etuvendo_user', JSON.stringify(response.utilisateur)); setUser(response.utilisateur); toast('Profil mis à jour'); setScreen('profile'); } catch (error) { toast(error.message); } finally { setSaving(false); }
  }
  async function savePassword(event) {
    event.preventDefault(); if (saving) return; setSaving(true);
    try { await api('/profil/mot-de-passe', { method: 'POST', body: password }); toast('Mot de passe modifié'); setPassword({ ancien_mot_de_passe: '', nouveau_mot_de_passe: '', nouveau_mot_de_passe_confirmation: '' }); setScreen('profile'); } catch (error) { toast(error.message); } finally { setSaving(false); }
  }
  const goTo = route => { location.hash = '#' + route; };
  const displayUser = photo ? { ...user, avatar_url: URL.createObjectURL(photo) } : user;
  if (screen === 'edit') return <main className="profile-screen"><button className="profile-back" onClick={() => setScreen('profile')}>← Retour au profil</button><form className="profile-edit-card form" onSubmit={saveProfile}><div className="profile-screen-heading"><span className="profile-screen-icon"><Pencil size={20} /></span><div><h1>Modifier le profil</h1><p>Actualise les informations visibles par les étudiants.</p></div></div><div className="profile-edit-avatar"><Avatar user={displayUser} editable onEdit={() => document.getElementById('profile-photo-input-edit')?.click()} /><input id="profile-photo-input-edit" className="file-input" type="file" accept="image/*" onChange={event => setPhoto(event.target.files?.[0])} /><span>Clique sur le crayon pour changer la photo</span></div><div className="form-row"><label>Nom complet</label><input className="input" value={name} onChange={event => setName(event.target.value)} required /></div><div className="form-row"><label>Email utilisé</label><input className="input" value={user?.email || ''} readOnly /></div><button className="btn btn-primary" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer les modifications'}</button></form></main>;
  if (screen === 'password') return <main className="profile-screen"><button className="profile-back" onClick={() => setScreen('profile')}>← Retour au profil</button><form className="profile-edit-card form" onSubmit={savePassword}><div className="profile-screen-heading"><span className="profile-screen-icon"><ShieldCheck size={20} /></span><div><h1>Modifier le mot de passe</h1><p>Choisis un mot de passe personnel d’au moins 8 caractères.</p></div></div><div className="form-row"><label>Ancien mot de passe</label><div className="password-field"><input className="input" type={showPassword.old ? 'text' : 'password'} value={password.ancien_mot_de_passe} onChange={event => setPassword({ ...password, ancien_mot_de_passe: event.target.value })} required /><button type="button" className="password-toggle" onClick={() => setShowPassword({ ...showPassword, old: !showPassword.old })} aria-label="Afficher ou masquer l’ancien mot de passe">{showPassword.old ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div><div className="form-row"><label>Nouveau mot de passe</label><div className="password-field"><input className="input" type={showPassword.next ? 'text' : 'password'} minLength="8" value={password.nouveau_mot_de_passe} onChange={event => setPassword({ ...password, nouveau_mot_de_passe: event.target.value })} required /><button type="button" className="password-toggle" onClick={() => setShowPassword({ ...showPassword, next: !showPassword.next })} aria-label="Afficher ou masquer le nouveau mot de passe">{showPassword.next ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div><div className="form-row"><label>Confirmer le nouveau mot de passe</label><div className="password-field"><input className="input" type={showPassword.confirm ? 'text' : 'password'} minLength="8" value={password.nouveau_mot_de_passe_confirmation} onChange={event => setPassword({ ...password, nouveau_mot_de_passe_confirmation: event.target.value })} required /><button type="button" className="password-toggle" onClick={() => setShowPassword({ ...showPassword, confirm: !showPassword.confirm })} aria-label="Afficher ou masquer la confirmation">{showPassword.confirm ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div><button className="btn btn-primary" disabled={saving}>{saving ? 'Modification…' : 'Modifier le mot de passe'}</button></form></main>;
  return <div className="profile-page"><section className="profile-card panel"><div className="profile-card-top"><button className="profile-menu-button" type="button" aria-label="Menu du profil"><span /><span /><span /></button><span className="profile-card-label">EtuVendo</span></div><div className="profile-avatar-wrap"><Avatar user={displayUser} editable onEdit={() => document.getElementById('profile-photo-input-new')?.click()} /><input id="profile-photo-input-new" className="file-input" type="file" accept="image/*" onChange={event => savePhoto(event.target.files?.[0])} /></div><h1>{label(user)}</h1><p className="profile-role">Étudiant · {user?.institution?.nom || 'Campus EtuVendo'}</p><p className="profile-email">{user?.email || 'Email non renseigné'}</p><div className="profile-color-wave" /><div className="profile-actions"><button className="btn btn-primary" onClick={() => setScreen('edit')}><Pencil size={16} /> Modifier le profil</button><button className="btn btn-soft profile-password-button" onClick={() => setScreen('password')}><ShieldCheck size={16} /> Modifier le mot de passe</button></div><nav className="profile-shortcuts" aria-label="Actions du profil"><button type="button" className="active"><UserRound size={18} /><span>Mon profil</span></button><button type="button" onClick={() => goTo('messages')}><MessageCircle size={18} /><span>Messages</span></button><button type="button" onClick={() => goTo('new')}><Plus size={18} /><span>Publier une annonce</span></button><button type="button" onClick={() => goTo('notifications')}><Bell size={18} /><span>Notifications</span></button></nav>{saving && <p className="profile-saving">Enregistrement de la photo…</p>}</section><ProfileEnhancedLegacy user={user} setUser={setUser} toast={toast} categories={categories} /></div>;
}

function Detail({ item, go, toast, categories = [] }) {
  if (!item) return <div className="empty panel">Annonce introuvable.</div>;
  const openChat = async () => {
    try {
      const conversation = await api('/conversations', { method: 'POST', body: { annonce_id: item.id } });
      go('chat', conversation);
    } catch (error) {
      if (toast) toast(error.message);
    }
  };
  const isOwner = item.vendeur?.id === getUser()?.id;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ titre: item.titre, description: item.description || '', prix_fc: item.prix_fc, categorie: item.categorie, etat: item.etat || 'Comme neuf' });
  const [newPhotos, setNewPhotos] = useState([]);
  const [existingPhotos, setExistingPhotos] = useState(item.photos || []);
  useEffect(() => { setEditing(false); setForm({ titre: item.titre, description: item.description || '', prix_fc: item.prix_fc, categorie: item.categorie, etat: item.etat || 'Comme neuf' }); setExistingPhotos(item.photos || []); setNewPhotos([]); }, [item.id]);
  const update = e => setForm({ ...form, [e.target.name]: e.target.value });
  const save = async e => {
    e.preventDefault();
    try {
      const data = new FormData();
      Object.entries(form).forEach(([key, value]) => data.append(key, value));
      existingPhotos.forEach(photo => data.append('existing_photos[]', photo));
      data.append('photos_changed', '1');
      data.append('_method', 'PATCH');
      for (const photo of newPhotos) data.append('photos[]', await compressImageFile(photo));
      const updated = await api('/annonces/' + item.id, { method: 'POST', body: data });
      Object.assign(item, updated);
      setExistingPhotos(updated.photos || []);
      setNewPhotos([]);
      setEditing(false);
      toast('Annonce modifiée');
    } catch (error) { toast(error.message); }
  };
  const remove = async () => {
    if (!window.confirm('Supprimer définitivement cette annonce ?')) return;
    try { await api('/annonces/' + item.id, { method: 'DELETE' }); toast('Annonce supprimée'); go('home'); }
    catch (error) { toast(error.message); }
  };
  const report = async () => {
    const reason = window.prompt('Pourquoi souhaites-tu signaler cette annonce ?');
    if (!reason?.trim()) return;
    try { await api('/signalements', { method: 'POST', body: { annonce_id: item.id, reason: reason.trim() } }); toast('Merci, ton signalement a été transmis.'); }
    catch (error) { toast(error.message); }
  };  return <div className="detail-grid">{editing ? <section className="detail-edit-gallery"><ProductGallery item={item} /><PhotoPicker files={newPhotos} setFiles={setNewPhotos} existing={existingPhotos} setExisting={setExistingPhotos} /></section> : <ProductGallery item={item} />}<article className="card detail-card">{editing ? <form className="form" onSubmit={save}><h2>Modifier l’annonce</h2><label>Titre<input className="input" name="titre" value={form.titre} onChange={update} required /></label><label>Description<textarea className="textarea" name="description" value={form.description} onChange={update} required /></label><label>Prix FC<input className="input" name="prix_fc" type="number" value={form.prix_fc} onChange={update} required /></label><label>Catégorie<select className="select" name="categorie" value={form.categorie} onChange={update} required>{categories.map(category => <option value={category.slug} key={category.id}>{category.nom}</option>)}</select></label><label>État<select className="select" name="etat" value={form.etat} onChange={update}><option>Neuf</option><option>Comme neuf</option><option>Très bon état</option><option>Bon état</option><option>État correct</option></select></label><div className="page-actions"><button className="btn btn-primary">Enregistrer</button><button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>Annuler</button></div></form> : <><div className="price">{money(item.prix_fc)}</div><h1 className="detail-title">{item.titre}</h1><p>{item.description}</p>{isOwner ? <div className="page-actions"><button className="btn btn-primary" onClick={() => { setExistingPhotos(item.photos || []); setNewPhotos([]); setEditing(true); }}>Modifier</button><button className="btn btn-ghost" onClick={remove}>Supprimer</button></div> : <><button className="seller-row" onClick={openChat}><Avatar user={item.vendeur} /><div><strong>{label(item.vendeur)}</strong><div className="meta">{item.vendeur?.institution?.nom || 'Étudiant'}</div></div></button><button className="btn btn-primary" onClick={openChat}><Icon type="chat" /> Message au vendeur</button><button className="btn btn-ghost" onClick={report}>Signaler cette annonce</button></>}</>}</article></div>;
}
function Notifications({ go, toast }) {
  const [rows, setRows] = useState([]);
  const [pushState, setPushState] = useState({ supported: 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window, permission: 'Notification' in window ? Notification.permission : 'unsupported', subscribed: false, publicKey: '', configured: false, busy: false });
  useEffect(() => { api('/notifications').then(setRows).catch(e => toast(e.message)); }, []);
  useEffect(() => {
    if (!pushState.supported) return;
    let active = true;
    Promise.all([api('/push/vapid-key'), navigator.serviceWorker.ready]).then(async ([result, registration]) => {
      const subscription = await registration.pushManager.getSubscription();
      if (active) setPushState(current => ({ ...current, publicKey: result.public_key || '', configured: Boolean(result.configured && result.public_key), subscribed: Boolean(subscription), permission: Notification.permission }));
    }).catch(() => {});
    return () => { active = false; };
  }, [pushState.supported]);
  const enablePush = async () => {
    if (pushState.busy) return;
    setPushState(value => ({ ...value, busy: true }));
    try {
      if (Notification.permission === 'denied') throw new Error('Les notifications sont bloquées dans les réglages de ton navigateur. Autorise-les pour EtuVendo, puis réessaie.');
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Autorise les notifications pour recevoir les messages quand EtuVendo est fermé.');
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(pushState.publicKey) });
      await api('/push/subscriptions', { method: 'POST', body: subscription.toJSON() });
      setPushState(value => ({ ...value, subscribed: true, permission }));
      toast('Notifications push activées sur cet appareil.');
    } catch (error) { toast(error.message || 'Impossible d’activer les notifications push.'); }
    finally { setPushState(value => ({ ...value, busy: false })); }
  };
  const disablePush = async () => {
    if (pushState.busy) return;
    setPushState(value => ({ ...value, busy: true }));
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await api('/push/subscriptions', { method: 'DELETE', body: { endpoint: subscription.endpoint } });
        await subscription.unsubscribe();
      }
      setPushState(value => ({ ...value, subscribed: false }));
      toast('Notifications push désactivées sur cet appareil.');
    } catch (error) { toast(error.message || 'Impossible de désactiver les notifications push.'); }
    finally { setPushState(value => ({ ...value, busy: false })); }
  };
  const iosNeedsInstall = /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone && !window.matchMedia('(display-mode: standalone)').matches;
  const open = async () => { try { await api('/notifications/lire', { method: 'POST', body: {} }); go('messages'); } catch (e) { toast(e.message); } };
  const groups = Object.values(rows.reduce((acc, row) => { const raw = row.contenu || 'Nouveau message'; const sender = raw.replace(/[ ]?t[â€™']a envoyÃ© un message[.]?$/i, '').trim() || 'un Ã©tudiant'; const key = sender.toLowerCase(); if (!acc[key]) acc[key] = { sender, count: 0, latest: row }; acc[key].count += 1; if (new Date(row.created_at || 0) > new Date(acc[key].latest.created_at || 0)) acc[key].latest = row; return acc; }, {}));
  return <><div className="section-title"><h2>Notifications</h2><p>{groups.length ? 'Tes nouveaux messages regroupés par correspondant.' : 'Tu es à jour.'}</p></div><section className="panel push-notifications"><div><strong>Recevoir les messages même quand l’application est fermée</strong><p>{iosNeedsInstall ? 'Sur iPhone ou iPad : ouvre le menu Partager de Safari, choisis « Sur l’écran d’accueil », puis ouvre EtuVendo depuis son icône pour activer les notifications.' : !pushState.supported ? 'Les notifications push ne sont pas disponibles dans ce navigateur.' : pushState.subscribed ? 'Les notifications sont activées sur cet appareil.' : !pushState.configured ? 'Les notifications push seront disponibles après la configuration des clés sur le serveur.' : 'Autorise les notifications pour être prévenu des nouveaux messages.'}</p></div>{pushState.supported && !iosNeedsInstall && <button className={pushState.subscribed ? 'btn btn-ghost' : 'btn btn-primary'} disabled={pushState.busy || !pushState.configured} onClick={pushState.subscribed ? disablePush : enablePush}>{pushState.busy ? 'Veuillez patienter…' : pushState.subscribed ? 'Désactiver sur cet appareil' : 'Activer les notifications'}</button>}</section><div className="stack">{groups.length ? groups.map(group => <button className="notification-row clickable" key={group.sender} onClick={open}><span className="status-dot" /><div><strong>{group.count > 1 ? `Vous avez ${group.count} messages de ${group.sender}` : `Nouveau message de ${group.sender}`}</strong><div className="meta">{group.latest.contenu}</div></div><Icon type="chat" /></button>) : <div className="empty panel">Aucune notification.</div>}</div></>;
}

function decodeVapidKey(value) { const normalized = value.replace(/-/g, '+').replace(/_/g, '/'); const decoded = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4)); return Uint8Array.from(decoded, char => char.charCodeAt(0)); }
function Landing({ go }) {
  const slides = [
    { image: '/assets/onboarding-products/product-1.jpg', title: 'Trouve ce qu’il te faut.', text: 'Manuels, ordinateurs, accessoires et objets utiles : découvre les offres de ton campus.', action: 'Continuer' },
    { image: '/assets/onboarding-products/product-2.jpg', title: 'Étudie mieux, dépense moins.', text: 'Des livres et du matériel étudiant disponibles près de toi, au bon moment.', action: 'Continuer' },
    { image: '/assets/onboarding-products/product-3.jpg', title: 'Achète auprès d’étudiants.', text: 'Vois le produit, consulte le profil et échange directement avant de conclure.', action: 'Continuer' },
    { image: '/assets/onboarding-products/product-4.jpg', title: 'Tout ton campus au même endroit.', text: 'Tech, sacs et accessoires : compare les annonces et trouve ton prochain bon plan.', action: 'Continuer' },
    { image: '/assets/onboarding-products/product-5.jpg', title: 'Vends en quelques secondes.', text: 'Ajoute une photo, un prix et publie ton article auprès de ta communauté.', action: 'Créer mon compte' },
  ];
  const [slide, setSlide] = useState(0);
  const touchStart = useRef(0);
  useEffect(() => { const timer = setInterval(() => setSlide(value => (value + 1) % slides.length), 10000); return () => clearInterval(timer); }, [slides.length]);
  const current = slides[slide % slides.length];
  const next = () => slide < slides.length - 1 ? setSlide(value => value + 1) : go('register');
  const swipe = event => { const distance = event.changedTouches[0].clientX - touchStart.current; if (Math.abs(distance) < 45) return; if (distance < 0) setSlide(value => (value + 1) % slides.length); else setSlide(value => (value - 1 + slides.length) % slides.length); };
  return <main className="onboarding" onTouchStart={event => { touchStart.current = event.changedTouches[0].clientX; }} onTouchEnd={swipe}><img key={current.image} className="onboarding-image" src={current.image} alt="Une annonce EtuVendo" /><div className="onboarding-backdrop" /><div className="onboarding-top"><div className="onboarding-brand"><img src={logo} alt="EtuVendo" /><strong>EtuVendo</strong></div><button className="onboarding-skip" onClick={() => go('login')}>Passer</button></div><section className="onboarding-content"><span className="onboarding-kicker"><Icon type="school" size={15} /> Le marché étudiant de ton campus</span><h1>{current.title}</h1><p>{current.text}</p><div className="onboarding-dots" role="tablist" aria-label="Présentations EtuVendo">{slides.map((item, index) => <button key={item.title + index} className={index === slide ? 'active' : ''} onClick={() => setSlide(index)} aria-label={`Présentation ${index + 1}`} />)}</div><button className="onboarding-next" onClick={next}>{current.action}<span aria-hidden="true">→</span></button><div className="onboarding-auth"><button className="onboarding-login" onClick={() => go('login')}>J’ai déjà un compte</button><button className="onboarding-register" onClick={() => go('register')}>Créer un compte</button></div></section></main>;
}
export default function App() { const [route, setRoute] = useState(location.hash.slice(1) || (getToken() ? 'home' : 'landing')); const [user, setUser] = useState(getUser()); const [schools, setSchools] = useState([]); const [categories, setCategories] = useState([]); const [selected, setSelected] = useState(null); const [message, setMessage] = useState(''); const [unread, setUnread] = useState(0); const toast = x => { setMessage(x); setTimeout(() => setMessage(''), 2500); }; const go = (r, data) => { if (data) setSelected(data); setRoute(r); history.replaceState(null, '', '#' + r); }; const logout = async () => { try { await api('/auth/deconnexion',{method:'POST',body:{}}); } catch {} clearSession(); setUser(null); setUnread(0); setSelected(null); history.replaceState(null, '', '#landing'); setRoute('landing'); toast('Tu es d\u00e9connect\u00e9.'); }; useEffect(() => { const fn = () => setRoute(location.hash.slice(1) || 'home'); addEventListener('hashchange', fn); return () => removeEventListener('hashchange', fn); }, []); useEffect(() => { const expired = () => { clearSession(); setUser(null); setUnread(0); history.replaceState(null, '', '#landing'); setRoute('landing'); toast('Ton compte a été supprimé ou ta session a expiré.'); }; addEventListener('etuvendo:session-expired', expired); return () => removeEventListener('etuvendo:session-expired', expired); }, []); useEffect(() => { api('/institutions').then(setSchools).catch(() => {}); api('/categories').then(setCategories).catch(() => {}); }, []); useEffect(() => { if (!getToken()) return; const load = async () => { try { if (route === 'messages' || route === 'chat') { await api('/notifications/lire', { method: 'POST', body: {} }); setUnread(0); return; } const x = await api('/notifications'); setUnread(x.filter(n => !n.lu && n.type === 'message').length); } catch {} }; load(); const timer = setInterval(load, 20000); return () => clearInterval(timer); }, [route]); if (route === 'admin-login') return <AdminLogin onLogin={() => { setUser(getUser()); setRoute('admin'); }} />; if (route === 'admin') return getToken() ? <Admin onLogout={() => { clearSession(); setUser(null); setRoute('admin-login'); }} /> : <AdminLogin onLogin={() => { setUser(getUser()); setRoute('admin'); }} />; if (!user && !['landing','login','register','otp'].includes(route)) route !== 'landing' && setRoute('landing'); if (route === 'landing') return <Landing go={go} />; if (route === 'login' || route === 'register') return <Auth mode={route} schools={schools} go={go} onLogin={setUser} toast={toast} />; if (route === 'otp') return <Otp user={user} demo={selected?.otp_demo} go={go} onLogin={setUser} toast={toast} />; const content = route === 'home' || route === 'search' ? <Home route={route} go={go} toast={toast} categories={categories} /> : route === 'detail' ? <Detail item={selected} go={go} toast={toast} categories={categories} /> : route === 'messages' ? <Messages go={go} toast={toast} /> : route === 'chat' ? <Chat initial={selected} toast={toast} go={go} /> : route === 'new' ? <NewListing go={go} toast={toast} categories={categories} /> : route === 'profile' ? <ProfileEnhanced user={user} setUser={setUser} toast={toast} categories={categories} /> : route === 'notifications' ? <Notifications go={go} toast={toast} /> : <Home route="home" go={go} toast={toast} />; return <><Shell user={user} route={route} go={go} unread={unread} onLogout={logout}>{content}</Shell>{message && <div className="toast">{message}</div>}</>; }
