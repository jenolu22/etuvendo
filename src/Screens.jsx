import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, Bell, BookOpen, Check, CheckCheck, ChevronDown, ChevronRight, Eye, EyeOff, Home as HomeIcon, Info, Laptop, LogOut, MapPin, Menu, MessageCircle, Mic, Moon, PackageOpen, Paperclip, Pause, Pencil, Phone, Play, Plus, Search, Send, ShieldCheck, ShoppingBag, Smile, Store, Sun, UserRound, Users, X } from 'lucide-react';
import { api, clearSession, getToken, getUser, setSession } from './api.js';
import { compressImageFile } from './imageCompression.js';
import { useMarketplace } from './Layout.jsx';
import Chat from './Chat.jsx';
import AuthFrame from './AuthFrame.jsx';
import MediaImage from './MediaImage.jsx';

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
function Avatar({ user, mini, editable, onEdit }) { const fallback = <span className={'avatar ' + (mini ? 'mini' : '')}>{label(user).split(' ').slice(0, 2).map(x => x[0]).join('').toUpperCase()}</span>; const content = user?.avatar_url ? <MediaImage className={'avatar-img ' + (mini ? 'mini' : '')} src={user.avatar_url} alt={label(user)}>{fallback}</MediaImage> : fallback; return editable ? <button type="button" className="avatar-control" onClick={onEdit} aria-label="Modifier la photo">{content}<span className="avatar-pencil"><Pencil size={13} /></span></button> : content; }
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
      {photos.length ? <MediaImage className="product-photo" src={photos[active]} alt={`${item.titre}, photo ${active + 1} sur ${photos.length}`}><Icon type="bag" size={55} /></MediaImage> : <Icon type="bag" size={55} />}
      <span className="badge art-badge">{item.etat}</span>
      {photos.length > 1 && <><span className="gallery-counter" aria-live="polite">{active + 1}/{photos.length}</span><button className="gallery-arrow previous" type="button" onClick={() => move(-1)} aria-label="Photo précédente">‹</button><button className="gallery-arrow next" type="button" onClick={() => move(1)} aria-label="Photo suivante">›</button></>}
    </div>
    {photos.length > 1 && <div className="gallery-thumbnails" role="tablist" aria-label="Choisir une photo">{photos.map((photo, index) => <button type="button" role="tab" aria-selected={active === index} aria-label={`Afficher la photo ${index + 1}`} className={'gallery-thumb ' + (active === index ? 'active' : '')} key={`${photo}-${index}`} onClick={() => setActive(index)}><MediaImage src={photo} alt="" loading="lazy"><ShoppingBag size={15} /></MediaImage></button>)}</div>}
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
      {existing.map((src, index) => <div className="photo-picker-item" key={`saved-${src}-${index}`}><MediaImage src={src} alt={`Photo actuelle ${index + 1}`}><span className="media-unavailable"><ShoppingBag size={20} /></span></MediaImage><button type="button" onClick={() => setExisting(current => current.filter((_, photoIndex) => photoIndex !== index))} disabled={disabled} aria-label={`Retirer la photo ${index + 1}`}>×</button></div>)}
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
function EmptyState({ icon: StateIcon = MessageCircle, title, text, action, onAction }) {
  return <section className="designed-empty"><span className="empty-illustration"><StateIcon size={34} strokeWidth={1.5} /><i /><i /></span><h2>{title}</h2><p>{text}</p>{action && <button className="btn btn-primary" type="button" onClick={onAction}>{action}<ArrowRight size={16} /></button>}</section>;
}
function Topbar({ user, go, unread, onLogout, activeRoute, theme, onToggleTheme }) {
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
  const entries = [['home', 'Accueil', 'home'], ['messages', 'Messages', 'chat'], ['new', 'Vendre', 'plus'], ['search', 'Recherche', 'search'], ['profile', 'Profil', 'user']];
  const pageNames = { home: 'Accueil', search: 'Recherche', detail: 'Détail de l’annonce', messages: 'Messages', chat: 'Conversation', new: 'Nouvelle annonce', profile: 'Mon profil', notifications: 'Notifications' };
  return <>
    <header className="topbar">
      <button className="brand" onClick={() => go('home')} aria-label="EtuVendo, accueil"><img className="logo-img" src={logo} alt="" /><span className="brand-title"><strong>EtuVendo</strong><span>{user?.institution?.nom || 'Le marché de ton campus'}</span></span></button>
      <div className="topbar-page"><span>ESPACE ÉTUDIANT</span><strong>{pageNames[activeRoute] || 'EtuVendo'}</strong></div>
      <div className="top-actions">
        <button className="icon-btn theme-toggle" type="button" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'} aria-pressed={theme === 'dark'} title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
        <button className="icon-btn notif-btn" onClick={() => go('notifications')} aria-label="Notifications"><Icon type="bell" /></button>
        <button className="profile-chip profile-chip-rich" onClick={() => go('profile')} aria-label="Ouvrir mon profil"><Avatar user={user} mini /><span className="profile-summary"><strong>{label(user)}</strong><small>{user?.institution?.nom || 'Compte étudiant'}</small></span><ChevronRight size={15} /></button>
        <button className="icon-btn hamburger-btn" onClick={() => setMenuOpen(true)} aria-label="Ouvrir le menu" aria-expanded={menuOpen} aria-controls="etuvendo-navigation"><Menu size={21} /></button>
      </div>
    </header>
    {menuOpen && <div className="mobile-menu-layer" onClick={() => setMenuOpen(false)}><aside id="etuvendo-navigation" className="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu EtuVendo" onClick={event => event.stopPropagation()}><div className="mobile-menu-head"><div className="mobile-menu-brand"><img src={logo} alt="" /><strong>EtuVendo</strong></div><button className="mobile-menu-close" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu"><X size={21} /></button></div><div className="mobile-menu-user"><Avatar user={user} /><div><strong>{label(user)}</strong><small>{user?.email || 'Compte étudiant'}</small></div></div><nav aria-label="Navigation principale">{entries.map(([target, text, type]) => <button key={target} className={target === 'new' ? 'mobile-menu-sell' : ''} aria-current={target === activeRoute ? 'page' : undefined} onClick={() => navigate(target)}><Icon type={type} /><span>{text}</span>{target === 'messages' && unread > 0 && <b>{unread > 99 ? '99+' : unread}</b>}</button>)}</nav><button className="mobile-menu-logout" onClick={() => { setMenuOpen(false); onLogout(); }}><LogOut size={19} /><span>Déconnexion</span></button></aside></div>}
  </>;
}
function Nav({ route, go, unread, user, onLogout }) {
  const item = (r, text, type, extra = '') => <button className={'nav-item ' + (route === r ? 'active ' : '') + extra} onClick={() => go(r)} aria-current={route === r ? 'page' : undefined}><span className="nav-icon"><Icon type={type} /></span><span>{text}</span></button>;
  return <nav className="bottom-nav" aria-label="Navigation principale">
    <button className="nav-brand" onClick={() => go('home')}><img src={logo} alt="" /><span><strong>EtuVendo</strong><small>Le marché de ton campus</small></span></button>
    <span className="nav-caption">MON ESPACE</span>
    <div className="nav-items">
      {item('home', 'Accueil', 'home')}
      <button className={'nav-item ' + (route === 'messages' ? 'active ' : '')} onClick={() => go('messages')} aria-current={route === 'messages' ? 'page' : undefined}><span className="nav-icon"><Icon type="chat" />{unread > 0 && <b className="nav-unread">{unread > 99 ? '99+' : unread}</b>}</span><span>Messages</span></button>
      {item('new', 'Vendre', 'plus', 'nav-post')}
      {item('search', 'Recherche', 'search')}
      {item('profile', 'Profil', 'user')}
    </div>
    <div className="nav-side-footer"><div className="nav-trust"><BadgeCheck size={18} /><span><strong>Entre étudiants</strong><small>Achète et vends sur ton campus</small></span></div><button className="nav-account" onClick={() => go('profile')}><Avatar user={user} mini /><span>{label(user)}</span></button><button className="nav-logout" onClick={onLogout} aria-label="Se déconnecter"><LogOut size={18} /></button></div>
  </nav>;
}
function Shell({ children, user, route, go, unread, onLogout, theme, onToggleTheme }) { return <div className={'app-shell route-' + route}><Topbar user={user} go={go} unread={unread} onLogout={onLogout} activeRoute={route} theme={theme} onToggleTheme={onToggleTheme} /><main className={'app-layout ' + (route === 'chat' ? 'chat-app-layout' : '')}><section className="view">{children}</section></main><Nav route={route} go={go} unread={unread} user={user} onLogout={onLogout} /></div>; }
function Home({ route, go, toast, categories = [] }) {
  const [items, setItems] = useState([]), [visibleCount, setVisibleCount] = useState(12), [hasMore, setHasMore] = useState(false), [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true), [query, setQuery] = useState(''), [category, setCategory] = useState('tout'), [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(false);
  const searchRef = useRef(), moreRef = useRef();
  const load = async () => { setLoading(true); setVisibleCount(12); setHasMore(false); try { const p = new URLSearchParams({ limit: '36', offset: '0' }); if (category !== 'tout') p.set('categorie', category); if (query) p.set('q', query); const rows = await api('/annonces?' + p); setItems(rows); setHasMore(rows.length === 36); } catch (e) { toast(e.message); } finally { setLoading(false); } };
  const loadNextPage = async () => { if (loadingMore || !hasMore) return; setLoadingMore(true); try { const p = new URLSearchParams({ limit: '36', offset: String(items.length) }); if (category !== 'tout') p.set('categorie', category); if (query) p.set('q', query); const rows = await api('/annonces?' + p); setItems(current => [...current, ...rows]); setHasMore(rows.length === 36); } catch (e) { toast(e.message); } finally { setLoadingMore(false); } };
  useEffect(() => { load(); }, [category]);
  useEffect(() => { if (route === 'search') setTimeout(() => searchRef.current?.focus(), 100); }, [route]);
  useEffect(() => { if (!moreRef.current) return; const observer = new IntersectionObserver(entries => { if (!entries[0].isIntersecting) return; if (visibleCount < items.length) setVisibleCount(count => Math.min(count + 12, items.length)); else if (hasMore) loadNextPage(); }, { rootMargin: '300px' }); observer.observe(moreRef.current); return () => observer.disconnect(); }, [visibleCount, items.length, hasMore, loadingMore, category, query]);
  const categoryIcons = ['book', 'laptop', 'store'];
  const filters = [['tout', 'Tout', 'home'], ...categories.map((entry, index) => [entry.slug, entry.nom, categoryIcons[index % categoryIcons.length]])];
  const showcase = ['/assets/onboarding-products/product-1.jpg', '/assets/onboarding-products/product-2.jpg', '/assets/onboarding-products/product-3.jpg', '/assets/onboarding-products/product-4.jpg', '/assets/onboarding-products/product-5.jpg'];
  useEffect(() => { if (!playing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; const timer = setInterval(() => setSlide(value => (value + 1) % showcase.length), 10000); return () => clearInterval(timer); }, [showcase.length, playing]);
  return <div className="market-page">
    <header className="page-heading"><div><span className="page-kicker">{route === 'search' ? 'TROUVE TON PROCHAIN BON PLAN' : 'BIENVENUE SUR TON CAMPUS'}</span><h1>{route === 'search' ? 'Qu’est-ce que tu cherches ?' : 'Le campus a de bonnes affaires.'}</h1><p>{route === 'search' ? 'Un livre, un ordinateur, un objet utile. Tout commence ici.' : 'Moins de dépenses. Plus de rencontres. Tout près de toi.'}</p></div><span className="campus-label"><MapPin size={16} /> Entre étudiants</span></header>
    {route !== 'search' && <section className="hero-panel"><div className="hero-copy"><span className="eyebrow"><ShoppingBag size={15} /> UNE SECONDE VIE, UN NOUVEAU DÉPART</span><h2>Achète, vends et échange simplement.</h2><p>Les objets dont tu as besoin, les étudiants à côté de toi. Fais de ton campus ton meilleur bon plan.</p><div className="hero-actions"><button className="btn btn-accent" onClick={() => go('new')}><Plus size={18} /> Vendre un article <ArrowRight size={17} /></button><button className="btn btn-soft" onClick={() => go('search')}>Explorer le marché</button></div><span className="hero-footnote"><Users size={15} /> Le marché pensé pour la vie étudiante</span></div><div className="hero-slideshow" aria-label="Découvre EtuVendo"><img src={showcase[slide]} alt="Livres et accessoires pour la vie étudiante" width="720" height="540" fetchPriority="high" /><div className="hero-image-label"><span>LES ESSENTIELS DU CAMPUS</span><strong>Étudie mieux, dépense moins.</strong></div><div className="hero-playback"><div className="hero-dots">{showcase.map((_, index) => <button type="button" aria-label={`Voir l’image ${index + 1}`} aria-pressed={index === slide} onClick={() => setSlide(index)} key={index} className={index === slide ? 'active' : ''} />)}</div><button type="button" className="hero-play" onClick={() => setPlaying(value => !value)} aria-label={playing ? 'Mettre le diaporama en pause' : 'Lecture automatique'}>{playing ? <Pause size={15} /> : <Play size={15} />}<span>{playing ? 'Pause' : 'Lecture'}</span></button></div></div></section>}
    <section className="market-discovery" aria-label="Rechercher des annonces"><div className="toolbar"><div className="searchbox"><Search size={20} /><input ref={searchRef} className="input" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && load()} placeholder="Rechercher manuels, tech, mobilier..." aria-label="Rechercher un article" /><button type="button" className="search-submit" onClick={load} aria-label="Lancer la recherche"><ArrowRight size={19} /></button></div><div className="filters">{filters.map(f => <button className={'filter-pill ' + (category === f[0] ? 'active' : '')} key={f[0]} aria-pressed={category === f[0]} onClick={() => setCategory(f[0])}><Icon type={f[2]} size={15} /> {f[1]}</button>)}</div></div><div className="section-title"><div><span className="page-kicker">LE MARCHÉ ÉTUDIANT</span><h2>{route === 'search' ? 'Les résultats de ta recherche' : 'À découvrir sur ton campus'}</h2><p>Les annonces de ton université, à portée de main.</p></div><span className="results-count">{items.length} annonce{items.length === 1 ? '' : 's'}</span></div>
    {loading ? <div className="loading panel" role="status"><div className="operation-spinner" />Nous préparons les annonces pour toi…</div> : <><div className="grid-list">{items.slice(0, visibleCount).map(item => <button className="card listing-card" key={item.id} onClick={() => go('detail', item)}><div className={'product-art ' + item.categorie}>{item.photos?.[0] ? <MediaImage className="product-photo" src={item.photos[0]} alt={item.titre} loading="lazy"><Icon type={item.categorie === 'tech' ? 'laptop' : 'book'} size={44} /></MediaImage> : <Icon type={item.categorie === 'tech' ? 'laptop' : 'book'} size={44} />}{item.etat && <span className="badge art-badge">{item.etat}</span>}</div><div className="card-body"><div className="price">{money(item.prix_fc)}</div><div className="title">{item.titre}</div><div className="meta"><MapPin size={13} />{item.vendeur?.institution?.nom || 'Institution'}</div><div className="meta seller-mini"><Avatar user={item.vendeur} mini /> {label(item.vendeur)}</div></div></button>)}</div>{!items.length && <EmptyState icon={PackageOpen} title="Le marché se prépare pour toi." text="Les annonces publiées sur ton campus apparaîtront ici." action="Préparer une annonce" onAction={() => go('new')} />}{(visibleCount < items.length || hasMore) && <div ref={moreRef} className="loading" role="status">{loadingMore ? 'Chargement…' : 'Défiler pour plus'}</div>}</>}
    </section>
    {route !== 'search' && <div className="campus-benefits"><div><span><BookOpen size={21} /></span><strong>L’essentiel pour tes études</strong><p>Des manuels aux accessoires du quotidien.</p></div><div><span><MessageCircle size={21} /></span><strong>Un échange, tout simplement</strong><p>Parle directement avec l’autre étudiant.</p></div><div><span><MapPin size={21} /></span><strong>Tout près de toi</strong><p>Organise une remise sur ton campus.</p></div></div>}
  </div>;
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
  const [institutionOpen, setInstitutionOpen] = useState(false);
  const institutionPicker = useRef(null);
  const [form, setForm] = useState({ nom: '', email: '', mot_de_passe: '', institution_id: schools[0]?.id || '' });
  const selectedInstitution = schools.find(school => String(school.id) === String(form.institution_id));
  const update = e => { setError(''); setForm({ ...form, [e.target.name]: e.target.value }); };
  useEffect(() => { if (!form.institution_id && schools[0]?.id) setForm(current => ({ ...current, institution_id: schools[0].id })); }, [schools, form.institution_id]);
  useEffect(() => {
    if (!institutionOpen) return;
    const closeOutside = event => { if (!institutionPicker.current?.contains(event.target)) setInstitutionOpen(false); };
    const closeEscape = event => { if (event.key === 'Escape') setInstitutionOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeEscape); };
  }, [institutionOpen]);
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
  return <AuthFrame onBack={() => go('home')}><section className="auth-card"><div className="logo-lockup"><img src={logo} alt="EtuVendo" /><div className="brand-title"><strong>EtuVendo</strong><span>{register ? 'Inscription campus' : 'Connexion sécurisée'}</span></div></div><h1>{register ? 'Crée ton compte' : 'Content de te revoir'}</h1><p className="auth-intro">{register ? 'Rejoins les étudiants de ton campus.' : 'Connecte-toi pour retrouver tes annonces et tes messages.'}</p>{error && <div className="form-error" role="alert">{error}</div>}<form className="form" onSubmit={submit}>{register && <div className="form-row"><label htmlFor="auth-name">Nom complet</label><input id="auth-name" className="input" name="nom" autoComplete="name" required value={form.nom} onChange={update} /></div>}<div className="form-row"><label htmlFor="auth-email">Adresse email</label><input id="auth-email" className="input" type="email" name="email" autoComplete="email" required value={form.email} onChange={update} /></div><div className="form-row"><label htmlFor="auth-password">Mot de passe</label><div className="password-field"><input id="auth-password" className="input" type={showPassword ? 'text' : 'password'} name="mot_de_passe" autoComplete={register ? 'new-password' : 'current-password'} minLength="8" required value={form.mot_de_passe} onChange={update} /><button type="button" className="password-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div>{register && <div className="form-row"><label id="auth-institution-label">Institution</label><div className="institution-picker" ref={institutionPicker}><button id="auth-institution" type="button" className="institution-picker-trigger" aria-haspopup="listbox" aria-labelledby="auth-institution-label" aria-expanded={institutionOpen} aria-controls="auth-institution-options" disabled={!schools.length} onClick={() => setInstitutionOpen(open => !open)}><span className="institution-picker-mark">{selectedInstitution?.logo_url ? <img src={selectedInstitution.logo_url} alt="" onError={event => { event.currentTarget.hidden = true; }} /> : <span aria-hidden="true">{selectedInstitution?.nom?.trim()?.charAt(0)?.toUpperCase() || 'É'}</span>}</span><span className="institution-picker-name">{selectedInstitution ? <><strong>{selectedInstitution.nom}</strong><small>{selectedInstitution.ville}</small></> : <strong>{schools.length ? 'Choisir ton institution' : 'Chargement des institutions disponibles'}</strong>}</span><ChevronDown size={18} className={institutionOpen ? 'institution-picker-chevron open' : 'institution-picker-chevron'} /></button>{institutionOpen && <div className="institution-picker-options" id="auth-institution-options" role="listbox" aria-labelledby="auth-institution-label">{schools.map(school => <button type="button" role="option" aria-selected={String(school.id) === String(form.institution_id)} className={'institution-picker-option ' + (String(school.id) === String(form.institution_id) ? 'selected' : '')} value={school.id} key={school.id} onClick={() => { setError(''); setForm(current => ({ ...current, institution_id: school.id })); setInstitutionOpen(false); }}><span className="institution-picker-mark">{school.logo_url ? <img src={school.logo_url} alt="" onError={event => { event.currentTarget.hidden = true; }} /> : <span aria-hidden="true">{school.nom?.trim()?.charAt(0)?.toUpperCase() || 'É'}</span>}</span><span className="institution-picker-name"><strong>{school.nom}</strong><small>{school.ville}</small></span>{String(school.id) === String(form.institution_id) && <Check size={17} />}</button>)}</div>}</div></div>}<button className="btn btn-primary auth-submit" disabled={busy || (register && !schools.length)}>{busy ? 'Veuillez patienter…' : register ? 'Créer mon compte' : 'Se connecter'}</button></form><GoogleAuthButton mode={mode} institutionId={form.institution_id} onLogin={onLogin} go={go} toast={toast} setError={setError} setBusy={setBusy} /><p className="switch-auth"><button className="link-btn" onClick={() => go(register ? 'login' : 'register')}>{register ? 'J’ai déjà un compte' : 'Créer un compte'}</button></p><div className="auth-card-footer"><ShieldCheck size={14} />Ton espace étudiant, simplement.</div></section></AuthFrame>;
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
  return <AuthFrame onBack={() => go('home')}><section className="auth-card otp-card"><button type="button" className="otp-back" onClick={() => go('login')} aria-label="Retour">←</button><div className="otp-brand"><img src={logo} alt="EtuVendo" /></div><h1>Vérifie ton adresse email</h1><p className="auth-help">Nous avons envoyé un code de sécurité à ton adresse email.</p>{demo && <div className="otp-demo">Code de démonstration : <strong>{demo}</strong></div>}<form className="form" onSubmit={submit}><div className="otp-boxes" onPaste={pasteCode}>{digits.map((digit, index) => <input key={index} ref={element => { inputs.current[index] = element; }} className={boxClass} inputMode="numeric" maxLength="1" autoComplete={index === 0 ? 'one-time-code' : 'off'} value={digit} onChange={e => updateDigit(index, e.target.value)} onKeyDown={e => e.key === 'Backspace' && !digits[index] && index > 0 && inputs.current[index - 1]?.focus()} aria-label={`Chiffre ${index + 1}`} />)}</div><button type="button" className="link-btn otp-copy-link" onClick={copyCode} disabled={code.length !== 6}>{copied ? 'Code copié ✓' : 'Copier le code'}</button><button className="btn btn-primary otp-verify-btn" disabled={code.length !== 6 || status === 'checking'}>{status === 'checking' ? 'Vérification…' : 'Vérifier'}</button></form><p className={'otp-feedback ' + status}>{status === 'success' ? 'Code correct, ouverture de ton compte…' : status === 'error' ? 'Code incorrect. Les cases ont été vidées, réessaie.' : 'Le code contient 6 chiffres.'}</p><button className="link-btn" onClick={() => go('home')}>Vérifier plus tard</button></section></AuthFrame>;
}
function Messages({ go, toast }) {
  const [rows, setRows] = useState([]); const [query, setQuery] = useState(''); const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    let pending = false;
    const refresh = async (showError = false) => {
      if (pending || document.visibilityState !== 'visible') return;
      pending = true;
      try {
        const result = await api('/conversations');
        if (active && Array.isArray(result)) {
          const ordered = [...result].sort((a, b) => {
            const latestTime = row => Date.parse(row.messages?.[0]?.horodatage || row.updated_at || row.created_at || '') || 0;
            return latestTime(b) - latestTime(a) || Number(b.id) - Number(a.id);
          });
          setRows(ordered);
        }
      } catch (error) {
        if (showError) toast(error.message);
      } finally {
        pending = false;
        if (active) setLoading(false);
      }
    };
    refresh(true);
    const timer = window.setInterval(() => refresh(), 4000);
    const onVisibility = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisibility); };
  }, [toast]);
  const me = getUser(); const filtered = rows.filter(row => { const peer = row.vendeur?.id === me?.id ? row.acheteur : row.vendeur; return label(peer).toLowerCase().includes(query.toLowerCase()); });
  return <main className="inbox-page"><header className="inbox-heading"><div><span className="eyebrow">Ton campus, en direct</span><h1>Messages</h1><p>Échange avec les acheteurs et les vendeurs.</p></div><span className="inbox-total">{rows.length} conversation{rows.length === 1 ? '' : 's'}</span></header><label className="inbox-search"><Search size={19} /><input aria-label="Rechercher une conversation" value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher une conversation" /></label><div className="inbox-list">{loading ? <div className="inbox-empty">Chargement de tes messages…</div> : filtered.map(row => { const peer = row.vendeur?.id === me?.id ? row.acheteur : row.vendeur; const latest = row.messages?.[0]; const last = latest?.contenu || 'Démarre la conversation'; const unread = Boolean(latest && latest.auteur_id !== me?.id && !latest.lu_at); const preview = last.startsWith('[[audio]]') ? 'Note vocale' : last.startsWith('[[image]]') ? 'Photo' : last.startsWith('[[file]]') ? 'Fichier joint' : last; return <button className={'inbox-row ' + (unread ? 'has-unread' : '')} key={row.id} onClick={() => go('chat', row)}><span className="inbox-avatar"><Avatar user={peer} /></span><span className="inbox-copy"><strong>{label(peer)}</strong><small>{peer?.institution?.nom || 'Étudiant EtuVendo'}</small><span>{row.correspondant_ecrit ? <em className="inbox-typing">écrit…</em> : preview}</span></span><span className="inbox-row-end">{unread && <span className="inbox-unread-count" aria-label="Au moins un message non lu">1+</span>}<span className="inbox-open" aria-hidden="true">›</span></span></button>; })}{!loading && !filtered.length && <EmptyState icon={MessageCircle} title={rows.length ? 'Aucune conversation trouvée' : 'Les bons plans commencent par un message.'} text={rows.length ? 'Essaie un autre nom pour retrouver ton échange.' : 'Tes conversations apparaîtront ici. Contacte un vendeur depuis une annonce pour commencer un échange.'} action={rows.length ? undefined : 'Découvrir le marché'} onAction={() => go('home')} />}</div></main>;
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
function NewListing({ go, toast, categories = [] }) {
  const [form, setForm] = useState({ titre: '', categorie: categories[0]?.slug || 'manuels', etat: 'Comme neuf', prix_fc: '', description: '', points_remise: '' });
  const [photos, setPhotos] = useState([]);
  const [step, setStep] = useState(0);
  const [operation, run] = useOperationProgress();

  useEffect(() => {
    if (categories.length && !categories.some(category => category.slug === form.categorie)) {
      setForm(current => ({ ...current, categorie: categories[0].slug }));
    }
  }, [categories, form.categorie]);

  function update(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  function continueStep() {
    if (step === 0 && (!form.titre.trim() || !form.categorie || !form.description.trim())) {
      toast('Complète le titre, la catégorie et la description avant de continuer.');
      return;
    }
    setStep(value => Math.min(2, value + 1));
  }

  async function submit(event) {
    event.preventDefault();
    if (operation.busy) return;
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      if (key === 'points_remise') value.split(',').forEach(point => point.trim() && data.append('points_remise[]', point.trim()));
      else data.append(key, value);
    });
    try {
      await run(photos.length ? 'Préparation des photos…' : 'Publication de l’annonce…', async () => {
        for (const photo of photos) data.append('photos[]', await compressImageFile(photo));
        return api('/annonces', { method: 'POST', body: data });
      });
      toast('Annonce publiée');
      go('home');
    } catch (error) {
      toast(error.message);
    }
  }

  return (
    <div className="listing-create-page listing-create-simple">
      <header className="page-heading"><div><span className="page-kicker">LE MARCHÉ DE TON CAMPUS</span><h1>Vendre un article</h1><p>Quelques détails, puis ton annonce est prête.</p></div></header>
      <ol className="listing-steps" aria-label="Étapes de publication">{[['Article', '01'], ['Photos', '02'], ['Prix et remise', '03']].map(([title, number], index) => <li key={title} className={index === step ? 'active' : index < step ? 'complete' : ''}><span>{index < step ? <Check size={16} /> : number}</span><strong>{title}</strong></li>)}</ol>
      <form className="form panel listing-create-form listing-form-simple" onSubmit={submit}>
        {operation.busy && <OperationProgress message={operation.message} progress={operation.progress} />}
        {step === 0 && <section className="listing-step-fields"><div><h2>Parle-nous de ton article</h2><p>Un titre clair et une description utile aideront les étudiants à le trouver.</p></div>
          <div className="form-row"><label htmlFor="listing-title">Titre de l’article <span>*</span></label><input id="listing-title" className="input" name="titre" placeholder="Ex. Manuel de mathématiques" required value={form.titre} onChange={update} disabled={operation.busy} /></div>
          <div className="form-field-pair"><div className="form-row"><label htmlFor="listing-category">Catégorie <span>*</span></label><select id="listing-category" className="select" name="categorie" value={form.categorie} onChange={update} disabled={operation.busy || !categories.length} required><option value="">{categories.length ? 'Choisir une catégorie' : 'Aucune catégorie disponible'}</option>{categories.map(category => <option value={category.slug} key={category.id}>{category.nom}</option>)}</select></div>
            <div className="form-row"><label htmlFor="listing-condition">État de l’article</label><select id="listing-condition" className="select" name="etat" value={form.etat} onChange={update} disabled={operation.busy}><option>Neuf</option><option>Comme neuf</option><option>Très bon état</option><option>Bon état</option><option>État correct</option></select></div></div>
          <div className="form-row"><label htmlFor="listing-description">Description <span>*</span></label><textarea id="listing-description" className="textarea" name="description" placeholder="Décris brièvement l’article et son état." required value={form.description} onChange={update} disabled={operation.busy} /></div>
        </section>}
        {step === 1 && <section className="listing-step-fields listing-photo-step"><div><h2>Ajoute quelques photos</h2><p>Les photos aident les autres étudiants à se faire une idée. Tu peux en choisir jusqu’à cinq.</p></div><PhotoPicker files={photos} setFiles={setPhotos} disabled={operation.busy} /></section>}
        {step === 2 && <section className="listing-step-fields listing-price-step"><div><h2>Fixe ton prix et le lieu de remise</h2><p>Tu pourras échanger avec les étudiants directement dans la messagerie.</p></div><div className="form-field-pair"><div className="form-row"><label htmlFor="listing-price">Prix <span>*</span></label><div className="input-with-suffix"><input id="listing-price" className="input" name="prix_fc" type="number" min="0" placeholder="0" required value={form.prix_fc} onChange={update} disabled={operation.busy} /><span>FC</span></div></div>
          <div className="form-row"><label htmlFor="listing-meetup">Lieu de remise <small>Facultatif</small></label><input id="listing-meetup" className="input" name="points_remise" placeholder="Ex. Bibliothèque" value={form.points_remise} onChange={update} disabled={operation.busy} /></div></div></section>}
        {!categories.length && <div className="form-availability"><Info size={18} /><p>Les catégories ne sont pas disponibles pour le moment. Réessaie après le rétablissement de la connexion.</p></div>}
        <div className="listing-step-actions">{step > 0 && <button type="button" className="btn btn-soft" disabled={operation.busy} onClick={() => setStep(value => value - 1)}><ArrowLeft size={17} /> Retour</button>}{step < 2 ? <button type="button" className="btn btn-primary" disabled={operation.busy || !categories.length} onClick={continueStep}>Continuer <ArrowRight size={17} /></button> : <button className="btn btn-accent listing-simple-submit" disabled={operation.busy || !categories.length || !form.prix_fc}><Send size={18} />{operation.busy ? 'Publication en cours…' : 'Publier l’annonce'}</button>}</div>
      </form>
    </div>
  );
}

function ProfileEnhanced({ user, setUser, toast, go }) {
  const [screen, setScreen] = useState('profile');
  const [tab, setTab] = useState('information');
  const [photo, setPhoto] = useState();
  const [listings, setListings] = useState([]);
  const [listingsLoading, setListingsLoading] = useState(false);
  const [name, setName] = useState(user?.nom || user?.name || '');
  const [password, setPassword] = useState({ ancien_mot_de_passe: '', nouveau_mot_de_passe: '', nouveau_mot_de_passe_confirmation: '' });
  const [showPassword, setShowPassword] = useState({ old: false, next: false, confirm: false });
  const [saving, setSaving] = useState(false);
  useEffect(() => setName(user?.nom || user?.name || ''), [user?.nom, user?.name]);
  useEffect(() => {
    if (tab !== 'listings' || !user?.id) return;
    let active = true;
    setListingsLoading(true);
    api(`/annonces?vendeur_id=${encodeURIComponent(user.id)}`)
      .then(rows => { if (active) setListings(Array.isArray(rows) ? rows : []); })
      .catch(error => { if (active) toast(error.message); })
      .finally(() => { if (active) setListingsLoading(false); });
    return () => { active = false; };
  }, [tab, user?.id, toast]);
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
  const goTo = route => go?.(route);
  const displayUser = photo ? { ...user, avatar_url: URL.createObjectURL(photo) } : user;
  if (screen === 'edit') return <main className="profile-screen"><button className="profile-back" onClick={() => setScreen('profile')}>← Retour au profil</button><form className="profile-edit-card form" onSubmit={saveProfile}><div className="profile-screen-heading"><span className="profile-screen-icon"><Pencil size={20} /></span><div><h1>Modifier le profil</h1><p>Actualise les informations visibles par les étudiants.</p></div></div><div className="profile-edit-avatar"><Avatar user={displayUser} editable onEdit={() => document.getElementById('profile-photo-input-edit')?.click()} /><input id="profile-photo-input-edit" className="file-input" type="file" accept="image/*" onChange={event => setPhoto(event.target.files?.[0])} /><span>Clique sur le crayon pour changer la photo</span></div><div className="form-row"><label>Nom complet</label><input className="input" value={name} onChange={event => setName(event.target.value)} required /></div><div className="form-row"><label>Email utilisé</label><input className="input" value={user?.email || ''} readOnly /></div><button className="btn btn-primary" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer les modifications'}</button></form></main>;
  if (screen === 'password') return <main className="profile-screen"><button className="profile-back" onClick={() => setScreen('profile')}>← Retour au profil</button><form className="profile-edit-card form" onSubmit={savePassword}><div className="profile-screen-heading"><span className="profile-screen-icon"><ShieldCheck size={20} /></span><div><h1>Modifier le mot de passe</h1><p>Choisis un mot de passe personnel d’au moins 8 caractères.</p></div></div><div className="form-row"><label>Ancien mot de passe</label><div className="password-field"><input className="input" type={showPassword.old ? 'text' : 'password'} value={password.ancien_mot_de_passe} onChange={event => setPassword({ ...password, ancien_mot_de_passe: event.target.value })} required /><button type="button" className="password-toggle" onClick={() => setShowPassword({ ...showPassword, old: !showPassword.old })} aria-label="Afficher ou masquer l’ancien mot de passe">{showPassword.old ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div><div className="form-row"><label>Nouveau mot de passe</label><div className="password-field"><input className="input" type={showPassword.next ? 'text' : 'password'} minLength="8" value={password.nouveau_mot_de_passe} onChange={event => setPassword({ ...password, nouveau_mot_de_passe: event.target.value })} required /><button type="button" className="password-toggle" onClick={() => setShowPassword({ ...showPassword, next: !showPassword.next })} aria-label="Afficher ou masquer le nouveau mot de passe">{showPassword.next ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div><div className="form-row"><label>Confirmer le nouveau mot de passe</label><div className="password-field"><input className="input" type={showPassword.confirm ? 'text' : 'password'} minLength="8" value={password.nouveau_mot_de_passe_confirmation} onChange={event => setPassword({ ...password, nouveau_mot_de_passe_confirmation: event.target.value })} required /><button type="button" className="password-toggle" onClick={() => setShowPassword({ ...showPassword, confirm: !showPassword.confirm })} aria-label="Afficher ou masquer la confirmation">{showPassword.confirm ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div><button className="btn btn-primary" disabled={saving}>{saving ? 'Modification…' : 'Modifier le mot de passe'}</button></form></main>;
  return <div className="profile-page profile-workspace-layout">
    <section className="profile-card profile-overview-card panel">
      <div className="profile-card-top"><img className="profile-card-logo" src={logo} alt="" /><span className="profile-card-label">EtuVendo · Mon espace</span></div>
      <div className="profile-avatar-wrap"><Avatar user={displayUser} editable onEdit={() => document.getElementById('profile-photo-input-new')?.click()} /><input id="profile-photo-input-new" className="file-input" type="file" accept="image/*" onChange={event => savePhoto(event.target.files?.[0])} /></div>
      <h1>{label(user)}</h1><p className="profile-role">Étudiant · {user?.institution?.nom || 'Campus EtuVendo'}</p><p className="profile-email">{user?.email || 'Email non renseigné'}</p>
      <span className="profile-campus-badge"><ShieldCheck size={15} /> Compte EtuVendo</span>
      <div className="profile-actions"><button className="btn btn-primary" onClick={() => setScreen('edit')}><Pencil size={16} /> Modifier le profil</button><button className="btn btn-soft profile-password-button" onClick={() => setTab('security')}><ShieldCheck size={16} /> Sécurité du compte</button></div>
      <nav className="profile-shortcuts" aria-label="Raccourcis"><button type="button" onClick={() => go?.('messages')}><MessageCircle size={18} /><span>Messages</span></button><button type="button" onClick={() => go?.('new')}><Plus size={18} /><span>Créer une annonce</span></button><button type="button" onClick={() => go?.('notifications')}><Bell size={18} /><span>Notifications</span></button></nav>
      {saving && <p className="profile-saving">Enregistrement de la photo…</p>}
    </section>
    <section className="profile-section-card panel">
      <header className="profile-workspace-heading"><div><span className="page-kicker">MON ESPACE</span><h2>{tab === 'information' ? 'Mon profil' : tab === 'security' ? 'Sécurité du compte' : 'Mes annonces'}</h2><p>{tab === 'information' ? 'Gère les informations visibles par les autres étudiants.' : tab === 'security' ? 'Protège l’accès à ton compte EtuVendo.' : 'Retrouve les articles que tu proposes sur ton campus.'}</p></div><img src={logo} alt="EtuVendo" /></header>
      <nav className="profile-tabs" aria-label="Sections du profil"><button className={tab === 'information' ? 'active' : ''} onClick={() => setTab('information')}>Informations</button><button className={tab === 'security' ? 'active' : ''} onClick={() => setTab('security')}>Sécurité</button><button className={tab === 'listings' ? 'active' : ''} onClick={() => setTab('listings')}>Mes annonces</button></nav>
      {tab === 'information' && <div className="profile-information-panel"><div className="profile-info-row"><span>Nom complet</span><strong>{label(user)}</strong></div><div className="profile-info-row"><span>Adresse email</span><strong>{user?.email || 'Non renseignée'}</strong></div><div className="profile-info-row"><span>Établissement</span><strong>{user?.institution?.nom || 'Non renseigné'}</strong></div><button className="btn btn-primary" onClick={() => setScreen('edit')}><Pencil size={16} /> Modifier mes informations</button></div>}
      {tab === 'security' && <form className="profile-security-form form" onSubmit={savePassword}><div className="profile-security-note"><ShieldCheck size={19} /><span><strong>Choisis un mot de passe unique</strong><small>Il doit contenir au moins 8 caractères.</small></span></div><div className="form-row"><label>Mot de passe actuel</label><div className="password-field"><input className="input" type={showPassword.old ? 'text' : 'password'} value={password.ancien_mot_de_passe} onChange={event => setPassword({ ...password, ancien_mot_de_passe: event.target.value })} autoComplete="current-password" required /><button type="button" className="password-toggle" onClick={() => setShowPassword({ ...showPassword, old: !showPassword.old })} aria-label={showPassword.old ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showPassword.old ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div><div className="form-field-pair"><div className="form-row"><label>Nouveau mot de passe</label><div className="password-field"><input className="input" type={showPassword.next ? 'text' : 'password'} minLength="8" value={password.nouveau_mot_de_passe} onChange={event => setPassword({ ...password, nouveau_mot_de_passe: event.target.value })} autoComplete="new-password" required /><button type="button" className="password-toggle" onClick={() => setShowPassword({ ...showPassword, next: !showPassword.next })} aria-label={showPassword.next ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showPassword.next ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div><div className="form-row"><label>Confirmer le nouveau mot de passe</label><div className="password-field"><input className="input" type={showPassword.confirm ? 'text' : 'password'} minLength="8" value={password.nouveau_mot_de_passe_confirmation} onChange={event => setPassword({ ...password, nouveau_mot_de_passe_confirmation: event.target.value })} autoComplete="new-password" required /><button type="button" className="password-toggle" onClick={() => setShowPassword({ ...showPassword, confirm: !showPassword.confirm })} aria-label={showPassword.confirm ? 'Masquer la confirmation' : 'Afficher la confirmation'}>{showPassword.confirm ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div></div><button className="btn btn-primary" disabled={saving}>{saving ? 'Modification…' : 'Modifier le mot de passe'}</button></form>}
      {tab === 'listings' && (listingsLoading ? <div className="profile-listings-state">Chargement de tes annonces…</div> : listings.length ? <div className="profile-listings-grid">{listings.map(item => <button type="button" className="profile-listing-card" key={item.id} onClick={() => go?.('detail', item)}><span className="profile-listing-image">{item.photos?.[0] ? <MediaImage src={item.photos[0]} alt="" loading="lazy"><ShoppingBag size={25} /></MediaImage> : <ShoppingBag size={25} />}</span><span className="profile-listing-copy"><strong>{item.titre}</strong><small>{item.categorie} · {item.statut === 'vendue' ? 'Vendu' : 'En vente'}</small><b>{money(item.prix_fc)}</b></span><ChevronRight size={17} /></button>)}</div> : <div className="profile-listings-state"><span><ShoppingBag size={24} /></span><strong>Pas encore d’annonce</strong><p>Publie ton premier article pour le proposer aux étudiants de ton campus.</p><button className="btn btn-accent" onClick={() => go?.('new')}><Plus size={16} /> Créer une annonce</button></div>)}
    </section>
  </div>;
}

function Detail({ item, go, toast, categories = [] }) {
  if (!item) return <EmptyState icon={PackageOpen} title="Annonce introuvable." text="Retrouve les annonces disponibles depuis le marché de ton campus." action="Retour au marché" onAction={() => go('home')} />;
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
  return <><div className="section-title"><h2>Notifications</h2><p>{groups.length ? 'Tes nouveaux messages regroupés par correspondant.' : 'Tu es à jour.'}</p></div><section className="panel push-notifications"><div><strong>Recevoir les messages même quand l’application est fermée</strong><p>{iosNeedsInstall ? 'Sur iPhone ou iPad : ouvre le menu Partager de Safari, choisis « Sur l’écran d’accueil », puis ouvre EtuVendo depuis son icône pour activer les notifications.' : !pushState.supported ? 'Les notifications push ne sont pas disponibles dans ce navigateur.' : pushState.subscribed ? 'Les notifications sont activées sur cet appareil.' : !pushState.configured ? 'Les notifications push seront disponibles après la configuration des clés sur le serveur.' : 'Autorise les notifications pour être prévenu des nouveaux messages.'}</p></div>{pushState.supported && !iosNeedsInstall && <button className={pushState.subscribed ? 'btn btn-ghost' : 'btn btn-primary'} disabled={pushState.busy || !pushState.configured} onClick={pushState.subscribed ? disablePush : enablePush}>{pushState.busy ? 'Veuillez patienter…' : pushState.subscribed ? 'Désactiver sur cet appareil' : 'Activer les notifications'}</button>}</section><div className="stack">{groups.length ? groups.map(group => <button className="notification-row clickable" key={group.sender} onClick={open}><span className="status-dot" /><div><strong>{group.count > 1 ? `Vous avez ${group.count} messages de ${group.sender}` : `Nouveau message de ${group.sender}`}</strong><div className="meta">{group.latest.contenu}</div></div><Icon type="chat" /></button>) : <EmptyState icon={Bell} title="Tu es à jour." text="Tes nouveaux messages et les informations importantes apparaîtront ici." action="Voir mes messages" onAction={() => go('messages')} />}</div></>;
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
  const [playing, setPlaying] = useState(false);
  const touchStart = useRef(0);
  useEffect(() => { if (!playing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; const timer = setInterval(() => setSlide(value => (value + 1) % slides.length), 10000); return () => clearInterval(timer); }, [slides.length, playing]);
  const current = slides[slide % slides.length];
  const next = () => slide < slides.length - 1 ? setSlide(value => value + 1) : go('register');
  const swipe = event => { const distance = event.changedTouches[0].clientX - touchStart.current; if (Math.abs(distance) < 45) return; if (distance < 0) setSlide(value => (value + 1) % slides.length); else setSlide(value => (value - 1 + slides.length) % slides.length); };
  return <main className="onboarding" onTouchStart={event => { touchStart.current = event.changedTouches[0].clientX; }} onTouchEnd={swipe}><img key={current.image} className="onboarding-image" src={current.image} alt="Une annonce EtuVendo" width="1200" height="1600" fetchPriority="high" /><div className="onboarding-backdrop" /><div className="onboarding-top"><div className="onboarding-brand"><img src={logo} alt="EtuVendo" /><strong>EtuVendo</strong></div><button className="onboarding-skip" onClick={() => go('login')}>Passer</button></div><section className="onboarding-content"><span className="onboarding-kicker"><Icon type="school" size={15} /> Le marché étudiant de ton campus</span><h1>{current.title}</h1><p>{current.text}</p><button className="onboarding-playback" onClick={() => setPlaying(value => !value)}>{playing ? "Pause" : "Lecture automatique"}</button><div className="onboarding-dots" role="tablist" aria-label="Présentations EtuVendo">{slides.map((item, index) => <button key={item.title + index} className={index === slide ? 'active' : ''} onClick={() => setSlide(index)} aria-label={`Présentation ${index + 1}`} aria-current={index === slide ? "step" : undefined} />)}</div><button className="onboarding-next" onClick={next}>{current.action}<span aria-hidden="true">→</span></button><div className="onboarding-auth"><button className="onboarding-login" onClick={() => go('login')}>J’ai déjà un compte</button><button className="onboarding-register" onClick={() => go('register')}>Créer un compte</button></div></section></main>;
}

export function LandingPage() { const { go } = useMarketplace(); return <Landing go={go} />; }
export function LoginPage() { const ctx = useMarketplace(); return <Auth mode="login" schools={ctx.schools} go={ctx.go} onLogin={ctx.setUser} toast={ctx.toast} />; }
export function RegisterPage() { const ctx = useMarketplace(); return <Auth mode="register" schools={ctx.schools} go={ctx.go} onLogin={ctx.setUser} toast={ctx.toast} />; }
export function OtpPage() { const ctx = useMarketplace(); return <Otp user={ctx.user} go={ctx.go} onLogin={ctx.setUser} toast={ctx.toast} />; }
export function HomePage() { const ctx = useMarketplace(); return <Home route="home" go={ctx.go} toast={ctx.toast} categories={ctx.categories} />; }
export function SearchPage() { const ctx = useMarketplace(); return <Home route="search" go={ctx.go} toast={ctx.toast} categories={ctx.categories} />; }
export function DetailPage() { const ctx = useMarketplace(); return <Detail item={ctx.selected} go={ctx.go} toast={ctx.toast} categories={ctx.categories} />; }
export function MessagesPage() { const ctx = useMarketplace(); return <Messages go={ctx.go} toast={ctx.toast} />; }
export function ChatPage() { const ctx = useMarketplace(); return ctx.selected ? <Chat initial={ctx.selected} go={ctx.go} toast={ctx.toast} voiceCallsEnabled={ctx.modules?.voice_calls !== false} /> : <div className="chat-welcome"><span className="page-kicker">TON CAMPUS, EN DIRECT</span><EmptyState icon={MessageCircle} title="Chaque échange a sa place ici." text="Ouvre une conversation depuis tes messages ou contacte un vendeur depuis une annonce." action="Retour aux messages" onAction={() => ctx.go('messages')} /><div className="chat-welcome-features"><span><MessageCircle size={18} />Messages</span><span><Mic size={18} />Notes vocales</span><span><Phone size={18} />Appels audio</span></div></div>; }
export function NewPage() { const ctx = useMarketplace(); return <NewListing go={ctx.go} toast={ctx.toast} categories={ctx.categories} />; }
export function ProfilePage() { const ctx = useMarketplace(); return <ProfileEnhanced user={ctx.user} setUser={ctx.setUser} toast={ctx.toast} go={ctx.go} />; }
export function NotificationsPage() { const ctx = useMarketplace(); return <Notifications go={ctx.go} toast={ctx.toast} />; }
export { Shell };
