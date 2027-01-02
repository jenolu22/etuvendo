import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CheckCheck, ChevronRight, Mic, MicOff, Paperclip, Phone, Play, RotateCcw, Send, ShoppingBag, Smile, Square, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { api, getUser } from './api.js';
import { useAudioCall } from './useAudioCall.js';
import MediaImage from './MediaImage.jsx';

const nameOf = user => user?.nom || user?.name || 'Étudiant';
function sortMessagesChronologically(messages = []) {
  return [...messages].sort((a, b) => {
    const timeA = Date.parse(a.horodatage || a.created_at || '') || 0;
    const timeB = Date.parse(b.horodatage || b.created_at || '') || 0;
    if (timeA !== timeB) return timeA - timeB;
    const localA = String(a.id).startsWith('local-');
    const localB = String(b.id).startsWith('local-');
    if (localA !== localB) return localA ? 1 : -1;
    const idA = Number(String(a.id).replace(/^local-/, '')) || 0;
    const idB = Number(String(b.id).replace(/^local-/, '')) || 0;
    return idA - idB;
  });
}
function mergeServerMessages(current = [], incoming = []) {
  const messages = [...current];
  for (const saved of incoming) {
    const savedId = String(saved.id);
    if (messages.some(message => String(message.id) === savedId)) continue;
    const savedTime = new Date(saved.horodatage || saved.created_at || 0).getTime();
    const optimisticIndex = messages.findIndex(message => {
      if (!String(message.id).startsWith('local-')) return false;
      if (String(message.auteur_id) !== String(saved.auteur_id) || message.contenu !== saved.contenu) return false;
      const localTime = new Date(message.horodatage || 0).getTime();
      return !savedTime || !localTime || Math.abs(savedTime - localTime) < 120_000;
    });
    if (optimisticIndex >= 0) messages[optimisticIndex] = saved;
    else messages.push(saved);
  }
  return sortMessagesChronologically(messages);
}

function reconcileSentMessage(current, optimisticId, saved) {
  const messages = current?.messages || [];
  if (messages.some(message => String(message.id) === String(saved.id))) {
    return { ...current, messages: sortMessagesChronologically(messages.filter(message => message.id !== optimisticId)) };
  }
  return { ...current, messages: sortMessagesChronologically(messages.map(message => message.id === optimisticId ? saved : message)) };
}

const stickers = {
  Réactions: ['👋','😊','😂','😍','🥰','😎','😭','😅','🤔','🙌','👏','🙏','❤️','💙','🔥','✨'],
  Campus: ['📚','📖','📝','🎓','💻','🖥️','📱','🧮','🖊️','📐','🔬','🎒','🏫','☕','✅','💬'],
  Marché: ['🛍️','📦','💰','💸','🤝','🚲','🎧','⌚','📷','👟','👕','🪑','🍔','🚀','👍','🎉'],
};

function Avatar({ user, mini }) {
  const fallback = <span className={'avatar ' + (mini ? 'mini' : '')}>{nameOf(user).split(' ').slice(0, 2).map(x => x[0]).join('').toUpperCase()}</span>;
  return user?.avatar_url
    ? <MediaImage className={'avatar-img ' + (mini ? 'mini' : '')} src={user.avatar_url} alt={nameOf(user)}>{fallback}</MediaImage>
    : fallback;
}

function formatDuration(value = 0) {
  const seconds = Number.isFinite(value) ? Math.floor(value) : 0;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function Waveform({ values, active = false }) {
  const bars = values?.length ? values : [0.22,0.38,0.28,0.56,0.34,0.72,0.42,0.3,0.62,0.4,0.24,0.54,0.36,0.68,0.3,0.48,0.26,0.58,0.35,0.7,0.4,0.28,0.52,0.34];
  return <span className={'voice-wave ' + (active ? 'is-live' : '')} aria-hidden="true">{bars.map((height, index) => <i key={index} style={{ height: `${5 + Math.round(Math.max(.12, height) * 22)}px` }} />)}</span>;
}

function VoicePlayer({ src, label = 'Note vocale' }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [speed, setSpeed] = useState(1);
  function toggle() {
    if (!audio.current) return;
    if (playing) audio.current.pause();
    else audio.current.play().catch(() => {});
  }
  function cycleSpeed() {
    const next = speed === 1 ? 1.25 : speed === 1.25 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audio.current) audio.current.playbackRate = next;
  }
  return <div className="chat-voice-card">
    <audio ref={audio} src={src} preload="metadata" onLoadedMetadata={event => setDuration(event.currentTarget.duration || 0)} onTimeUpdate={event => setCurrent(event.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setCurrent(0); }} />
    <button className="voice-play" type="button" onClick={toggle} aria-label={playing ? 'Mettre la note vocale en pause' : 'Écouter la note vocale'}>{playing ? <Square size={17} fill="currentColor" /> : <Play size={19} fill="currentColor" />}</button>
    <div className="voice-player-main"><div className="voice-player-title"><strong>{label}</strong><span>{formatDuration(current || duration)}</span></div><Waveform active={playing} /></div>
    <button className="voice-speed" type="button" onClick={cycleSpeed} aria-label={`Vitesse de lecture ${speed}, changer la vitesse`}>{speed}×</button>
  </div>;
}

export default function Chat({ initial, toast, go, voiceCallsEnabled = true }) {
  const [conversation, setConversation] = useState(initial);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [locked, setLocked] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [wave, setWave] = useState([]);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState(null);
  const [files, setFiles] = useState([]);
  const [stickersOpen, setStickersOpen] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasOlder, setHasOlder] = useState((initial?.messages?.length || 0) >= 50);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callNotice, setCallNotice] = useState('');
  const thread = useRef(null);
  const composeArea = useRef(null);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const typingTimer = useRef(null);
  const recordTimer = useRef(null);
  const analyserFrame = useRef(null);
  const audioContext = useRef(null);
  const startedAt = useRef(0);
  const pointerStart = useRef(null);
  const cancelRecord = useRef(false);
  const newestId = useRef(Math.max(0, ...(initial?.messages || []).map(message => Number(message.id) || 0)));
  const preserveScroll = useRef(false);
  const me = getUser();
  const peer = conversation?.vendeur?.id === me?.id ? conversation?.acheteur : conversation?.vendeur;
  const call = useAudioCall(initial.id, toast, voiceCallsEnabled);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    let baselineHeight = Math.max(window.innerHeight, viewport.height);
    let focusSync = 0;
    const syncViewport = () => {
      document.documentElement.style.setProperty('--etuvendo-visual-height', `${Math.round(viewport.height)}px`);
      document.documentElement.style.setProperty('--etuvendo-visual-offset-top', `${Math.round(viewport.offsetTop)}px`);
      const focused = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
      const keyboardOpen = focused && viewport.height < baselineHeight * 0.82;
      document.documentElement.classList.toggle('chat-keyboard-open', keyboardOpen);
      if (!focused) baselineHeight = Math.max(window.innerHeight, viewport.height);
    };
    const syncFocus = () => { window.clearTimeout(focusSync); focusSync = window.setTimeout(syncViewport, 50); };
    viewport.addEventListener('resize', syncViewport);
    viewport.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    document.addEventListener('focusin', syncFocus);
    document.addEventListener('focusout', syncFocus);
    syncViewport();
    return () => {
      window.clearTimeout(focusSync);
      viewport.removeEventListener('resize', syncViewport);
      viewport.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      document.removeEventListener('focusin', syncFocus);
      document.removeEventListener('focusout', syncFocus);
      document.documentElement.classList.remove('chat-keyboard-open');
      document.documentElement.style.removeProperty('--etuvendo-visual-height');
      document.documentElement.style.removeProperty('--etuvendo-visual-offset-top');
    };
  }, []);

  useEffect(() => {
    const element = composeArea.current;
    if (!element || !window.ResizeObserver) return undefined;
    const observer = new ResizeObserver(() => document.documentElement.style.setProperty('--etuvendo-compose-height', `${Math.ceil(element.getBoundingClientRect().height)}px`));
    observer.observe(element);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--etuvendo-compose-height');
    };
  }, []);

  useEffect(() => {
    let active = true;
    api(`/conversations/${initial.id}`).then(data => {
      if (!active) return;
      const messages = data.messages || [];
      newestId.current = Math.max(newestId.current, ...messages.map(message => Number(message.id) || 0));
      setHasOlder(messages.length >= 50);
      setConversation(current => ({ ...data, messages: mergeServerMessages(current?.messages || [], messages) }));
    }).catch(() => {});
    return () => { active = false; };
  }, [initial.id]);

  useEffect(() => {
    const refresh = async () => {
      try {
        const result = await api(`/conversations/${initial.id}/messages?after_id=${newestId.current}`);
        if (result.messages?.length) {
          newestId.current = Math.max(newestId.current, ...result.messages.map(message => Number(message.id) || 0));
          setConversation(current => ({ ...current, correspondant_en_ligne: result.correspondant_en_ligne, correspondant_ecrit: result.correspondant_ecrit, messages: mergeServerMessages(current?.messages || [], result.messages) }));
        } else setConversation(current => ({ ...current, correspondant_en_ligne: result.correspondant_en_ligne, correspondant_ecrit: result.correspondant_ecrit }));
      } catch {}
    };
    const timer = setInterval(refresh, 2000);
    return () => { clearInterval(timer); recorder.current?.stream?.getTracks().forEach(track => track.stop()); cancelAnimationFrame(analyserFrame.current); clearInterval(recordTimer.current); };
  }, [initial.id]);

  useEffect(() => () => { if (voiceDraft?.preview) URL.revokeObjectURL(voiceDraft.preview); }, [voiceDraft?.preview]);
  useEffect(() => {
    if (!thread.current) return;
    if (preserveScroll.current) { preserveScroll.current = false; return; }
    thread.current.scrollTop = thread.current.scrollHeight;
  }, [conversation?.messages?.length, conversation?.correspondant_ecrit]);
  useEffect(() => {
    if (call.state === 'active') {
      const start = Date.now();
      const timer = setInterval(() => setCallSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
      return () => clearInterval(timer);
    }
    setCallSeconds(0);
  }, [call.state]);

  async function older() {
    if (loadingOlder || !hasOlder) return;
    const first = conversation?.messages?.find(message => Number.isFinite(Number(message.id)))?.id;
    if (!first) return;
    setLoadingOlder(true);
    const height = thread.current?.scrollHeight || 0;
    const top = thread.current?.scrollTop || 0;
    try {
      const data = await api(`/conversations/${initial.id}/messages?before_id=${first}`);
      preserveScroll.current = true;
      setConversation(current => ({ ...current, messages: [...data.messages, ...(current?.messages || [])] }));
      setHasOlder(data.has_more);
      requestAnimationFrame(() => { if (thread.current) thread.current.scrollTop = top + (thread.current.scrollHeight - height); });
    } catch (error) { toast(error.message); } finally { setLoadingOlder(false); }
  }

  function typing(value) {
    clearTimeout(typingTimer.current);
    api(`/conversations/${initial.id}/typing`, { method: 'POST', body: { ecrit: Boolean(value) } }).catch(() => {});
    if (value) typingTimer.current = setTimeout(() => api(`/conversations/${initial.id}/typing`, { method: 'POST', body: { ecrit: false } }).catch(() => {}), 1800);
  }

  async function sendText(value = text) {
    if (!value.trim() || sending) return;
    setSending(true); setText(''); typing(false);
    const optimistic = { id: `local-${Date.now()}`, auteur_id: me?.id, auteur: me, contenu: value, horodatage: new Date().toISOString() };
    setConversation(current => ({ ...current, messages: [...(current?.messages || []), optimistic] }));
    try {
      const saved = await api(`/conversations/${initial.id}/messages`, { method: 'POST', body: { contenu: value } });
      newestId.current = Math.max(newestId.current, Number(saved.id) || 0);
      setConversation(current => reconcileSentMessage(current, optimistic.id, saved));
    } catch (error) {
      setConversation(current => ({ ...current, messages: (current?.messages || []).filter(message => message.id !== optimistic.id) }));
      setText(value); toast(error.message);
    } finally { setSending(false); }
  }

  function stopAnalyser() { cancelAnimationFrame(analyserFrame.current); analyserFrame.current = null; audioContext.current?.close?.().catch(() => {}); audioContext.current = null; }
  async function startRecording(replaceDraft = false) {
    if (recording || voiceBusy || (voiceDraft && !replaceDraft)) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Ton navigateur ne permet pas l’enregistrement vocal.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(item => MediaRecorder.isTypeSupported?.(item));
      const media = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
      recorder.current = media; chunks.current = []; cancelRecord.current = false; startedAt.current = Date.now();
      media.ondataavailable = event => event.data.size && chunks.current.push(event.data);
      media.onstop = () => {
        stream.getTracks().forEach(track => track.stop()); stopAnalyser(); clearInterval(recordTimer.current); setRecording(false); setLocked(false);
        if (cancelRecord.current) { chunks.current = []; setWave([]); return; }
        const blob = new Blob(chunks.current, { type: media.mimeType || 'audio/webm' });
        if (!blob.size) { toast('Aucun son enregistré. Réessaie.'); return; }
        if (blob.size > 8 * 1024 * 1024) { toast('La note dépasse 8 Mo. Enregistre un message plus court.'); return; }
        setVoiceDraft({ blob, preview: URL.createObjectURL(blob), name: `note-${Date.now()}.${blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'}` });
      };
      media.start(120);
      setRecording(true); setRecordSeconds(0);
      recordTimer.current = setInterval(() => setRecordSeconds(Math.floor((Date.now() - startedAt.current) / 1000)), 250);
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          const context = new AudioContextClass(); audioContext.current = context;
          const source = context.createMediaStreamSource(stream);
          const analyser = context.createAnalyser(); analyser.fftSize = 64; source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          const draw = () => {
            analyser.getByteFrequencyData(data);
            setWave(Array.from(data).slice(0, 28).map(value => Math.max(.12, value / 255)));
            analyserFrame.current = requestAnimationFrame(draw);
          };
          draw();
        }
      } catch {}
    } catch { toast('Autorise le micro dans ton navigateur pour enregistrer une note vocale.'); }
  }
  function finishRecording(cancel = false) {
    if (!recorder.current || recorder.current.state === 'inactive') return;
    cancelRecord.current = cancel;
    if (cancel) chunks.current = [];
    recorder.current.stop();
  }
  function handleMicDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault(); pointerStart.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    startRecording();
  }
  function handleMicMove(event) {
    if (!pointerStart.current || !recording || locked) return;
    const dx = event.clientX - pointerStart.current.x;
    const dy = event.clientY - pointerStart.current.y;
    if (dx < -72) { pointerStart.current = null; finishRecording(true); }
    else if (dy < -65) { pointerStart.current = null; setLocked(true); }
  }
  function handleMicUp() {
    if (!pointerStart.current) return;
    pointerStart.current = null;
    if (!locked) finishRecording(false);
  }
  function handleMicKeyClick(event) {
    if (event.detail !== 0) return;
    if (recording) { if (locked) finishRecording(false); else setLocked(true); }
    else startRecording();
  }

  async function sendVoice() {
    if (!voiceDraft || voiceBusy) return;
    setVoiceBusy(true);
    try {
      const form = new FormData(); form.append('audio', voiceDraft.blob, voiceDraft.name);
      const result = await api(`/conversations/${initial.id}/voice`, { method: 'POST', body: form });
      const optimisticId = `local-${Date.now()}`;
      const optimistic = { id: optimisticId, auteur_id: me?.id, auteur: me, contenu: '[[audio]]' + result.url, horodatage: new Date().toISOString() };
      setConversation(current => ({ ...current, messages: [...(current?.messages || []), optimistic] }));
      const saved = await api(`/conversations/${initial.id}/messages`, { method: 'POST', body: { contenu: '[[audio]]' + result.url } });
      newestId.current = Math.max(newestId.current, Number(saved.id) || 0);
      setConversation(current => reconcileSentMessage(current, optimisticId, saved));
      URL.revokeObjectURL(voiceDraft.preview); setVoiceDraft(null); setWave([]);
    } catch (error) { toast(error.message); } finally { setVoiceBusy(false); }
  }

  async function sendFiles() {
    if (!files.length || sending) return;
    setSending(true);
    try {
      for (const file of files) {
        const form = new FormData(); form.append('file', file);
        const uploaded = await api(`/conversations/${initial.id}/attachments`, { method: 'POST', body: form });
        const kind = uploaded.mime.startsWith('image/') ? 'image' : 'file';
        const saved = await api(`/conversations/${initial.id}/messages`, { method: 'POST', body: { contenu: `[[${kind}]]${JSON.stringify(uploaded)}` } });
        newestId.current = Math.max(newestId.current, Number(saved.id) || 0);
        setConversation(current => ({ ...current, messages: mergeServerMessages(current?.messages || [], [saved]) }));
      }
      setFiles([]);
    } catch (error) { toast(error.message); } finally { setSending(false); }
  }

  const messages = conversation?.messages || [];
  const firstUnread = messages.find(message => message.auteur_id !== me?.id && !message.lu_at && !String(message.id).startsWith('local-'))?.id;
  function renderMessage(message) {
    const mine = message.auteur_id === me?.id;
    const content = message.contenu || '';
    const audio = content.startsWith('[[audio]]');
    const image = content.startsWith('[[image]]');
    const file = content.startsWith('[[file]]');
    let attachment = null;
    if (image || file) { try { attachment = JSON.parse(content.slice(image ? 9 : 8)); } catch {} }
    const callMessage = /^(?:Appel|Appel vocal|Appel manqué|Appel refusé)/i.test(content);
    return <React.Fragment key={message.id}>
      {message.id === firstUnread && <div className="chat-unread-divider"><span />Nouveaux messages<span /></div>}
      <article className={'chat-message ' + (mine ? 'mine' : '') + (String(message.id).startsWith('local-') ? ' just-sent' : '')}>
        {!mine && <Avatar user={message.auteur} mini />}
        <div className="chat-message-content">
          <small>{mine ? 'Toi' : nameOf(message.auteur)}</small>
          {audio ? <VoicePlayer src={content.slice(9)} />
            : image && attachment ? <a className="chat-attachment-image" href={attachment.url} target="_blank" rel="noreferrer"><MediaImage src={attachment.url} alt={attachment.name}><span className="chat-media-unavailable">Image indisponible</span></MediaImage></a>
              : file && attachment ? <a className="chat-attachment-file" href={attachment.url} target="_blank" rel="noreferrer"><Paperclip size={18} /><span><strong>{attachment.name}</strong><small>{attachment.mime}</small></span></a>
                : <div className={'chat-bubble ' + (mine ? 'mine' : '') + (callMessage ? ' chat-call-record' : '')}>{callMessage && <Phone size={16} aria-hidden="true" />}{content}</div>}
          <div className="chat-message-meta"><time>{message.horodatage ? new Date(message.horodatage).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''}</time>{mine && <span className={'chat-message-status ' + (message.lu_at ? 'read' : '')} title={message.lu_at ? 'Lu' : String(message.id).startsWith('local-') ? 'Envoi en cours' : 'Envoyé'} aria-label={message.lu_at ? 'Message lu' : String(message.id).startsWith('local-') ? 'Envoi en cours' : 'Message envoyé'}>{String(message.id).startsWith('local-') ? '…' : message.lu_at ? <CheckCheck size={15} /> : <Check size={15} />}</span>}</div>
        </div>
      </article>
    </React.Fragment>;
  }

  const callActive = call.state !== 'idle';
  const callTitle = call.state === 'incoming' ? `${nameOf(peer)} t’appelle` : call.state === 'calling' ? 'Appel sortant' : call.state === 'connecting' ? 'Connexion en cours' : call.state === 'failed' ? 'Appel interrompu' : 'Appel en cours';
  return <main className="chat-screen">
    <header className="chat-topbar">
      <button className="chat-back" onClick={() => go('messages')} aria-label="Retour aux conversations"><ArrowLeft size={19} /></button>
      <Avatar user={peer} />
      <div className="chat-top-person"><strong>{nameOf(peer)}</strong><small><i className={conversation?.correspondant_en_ligne ? 'online' : ''} />{conversation?.correspondant_ecrit ? 'Écrit un message…' : conversation?.correspondant_en_ligne ? 'En ligne' : peer?.institution?.nom || 'Étudiant EtuVendo'}</small></div>
      {voiceCallsEnabled && <button className="chat-call" title="Appeler cet étudiant" aria-label="Démarrer un appel vocal" onClick={call.startCall} disabled={callActive}><Phone size={20} /></button>}
    </header>
    {callNotice && <div className="chat-call-notice" role="status">{callNotice}<button type="button" aria-label="Fermer" onClick={() => setCallNotice('')}><X size={17} /></button></div>}
    {conversation?.annonce?.titre && <button type="button" className="chat-product-context" onClick={() => go('detail', conversation.annonce)} aria-label={`Ouvrir l’annonce ${conversation.annonce.titre}`}>
      <span className="chat-product-thumb">{conversation.annonce.photos?.[0] ? <MediaImage src={conversation.annonce.photos[0]} alt=""><ShoppingBag size={20} /></MediaImage> : <ShoppingBag size={20} />}</span>
      <span className="chat-product-info"><small className="chat-product-eyebrow">Annonce partagée</small><strong>{conversation.annonce.titre}</strong><span className="chat-product-meta">{conversation.annonce.prix_fc != null && <b>{Number(conversation.annonce.prix_fc).toLocaleString('fr-FR')} FC</b>}{conversation.annonce.etat && <i>{conversation.annonce.etat}</i>}</span></span>
      <span className="chat-product-open">Voir<ChevronRight size={16} /></span>
    </button>}
    <section className="chat-thread" ref={thread} aria-label="Messages de la conversation" onScroll={event => event.currentTarget.scrollTop < 40 && older()}>
      {loadingOlder && <div className="chat-history-loading">Chargement des anciens messages…</div>}
      {hasOlder && !loadingOlder && <button className="chat-load-older" onClick={older}>Voir les messages précédents</button>}
      {messages.map(renderMessage)}
      {conversation?.correspondant_ecrit && <div className="chat-typing" role="status" aria-label={`${nameOf(peer)} écrit`}><span className="typing-bubble"><i /><i /><i /></span><span>{nameOf(peer)} écrit…</span></div>}
    </section>
    <footer className="chat-compose-area" ref={composeArea}>
      {stickersOpen && <div className="sticker-picker sticker-categories" role="dialog" aria-label="Stickers">{Object.entries(stickers).map(([category, items]) => <section key={category}><strong>{category}</strong><div>{items.map(sticker => <button type="button" key={sticker} onClick={() => setText(value => value + sticker)}>{sticker}</button>)}</div></section>)}</div>}
      {recording && <div className={'voice-recording-panel ' + (locked ? 'is-locked' : '')} role="status">
        <span className="recording-dot" /><strong>{locked ? 'Enregistrement verrouillé' : 'Enregistrement'}</strong><time>{formatDuration(recordSeconds)}</time>
        <Waveform values={wave} active />
        {!locked && <small>← Annuler · ↑ Verrouiller</small>}
        {locked && <div className="voice-recording-actions"><button type="button" className="voice-cancel" onClick={() => finishRecording(true)}>Annuler</button><button type="button" className="voice-stop" onClick={() => finishRecording(false)}><Square size={16} /> Terminer</button></div>}
      </div>}
      {voiceDraft && <div className="voice-preview" role="group" aria-label="Écouter la note vocale avant envoi">
        <div className="voice-preview-header"><span><Mic size={17} /></span><div><strong>Écoute avant l’envoi</strong><small>Vérifie ta note vocale</small></div></div>
        <VoicePlayer src={voiceDraft.preview} label="Aperçu vocal" />
        <div className="voice-preview-actions">
          <button type="button" className="voice-preview-send" disabled={voiceBusy} onClick={sendVoice} aria-label={voiceBusy ? 'Envoi de la note vocale' : 'Envoyer la note vocale'}><Send size={17} />{voiceBusy ? 'Envoi…' : 'Envoyer'}</button>
          <button type="button" className="voice-preview-rerecord" disabled={voiceBusy} onClick={() => { URL.revokeObjectURL(voiceDraft.preview); setVoiceDraft(null); startRecording(true); }} aria-label="Réenregistrer la note vocale"><RotateCcw size={16} />Refaire</button>
          <button type="button" className="voice-preview-delete" disabled={voiceBusy} onClick={() => { URL.revokeObjectURL(voiceDraft.preview); setVoiceDraft(null); }} aria-label="Supprimer la note vocale"><Trash2 size={16} />Supprimer</button>
        </div>
      </div>}
      {files.length > 0 && <div className="attachment-preview">{files.map((file, index) => <div key={file.name + index}><Paperclip size={15} /><span>{file.name}</span><button type="button" onClick={() => setFiles(items => items.filter((_, itemIndex) => itemIndex !== index))} aria-label="Retirer le fichier">×</button></div>)}<button type="button" disabled={sending} onClick={sendFiles}>{sending ? 'Envoi…' : `Envoyer ${files.length} fichier${files.length > 1 ? 's' : ''}`}</button></div>}
      <form className="chat-compose" onSubmit={event => { event.preventDefault(); sendText(); }}>
        <button type="button" className="compose-icon" aria-label="Stickers" aria-expanded={stickersOpen} onClick={() => setStickersOpen(value => !value)}><Smile size={21} /></button>
        <label className="compose-icon attach-button" aria-label="Joindre un fichier"><Paperclip size={20} /><input type="file" multiple accept="image/*,video/mp4,video/webm,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.txt" onChange={event => { setFiles(current => [...current, ...Array.from(event.target.files || [])].slice(0, 5)); event.target.value = ''; }} /></label>
        <input className="compose-input" value={text} onChange={event => { setText(event.target.value); typing(Boolean(event.target.value.trim())); }} placeholder="Écris ton message…" aria-label="Ton message" />
        <button type="button" className={'compose-icon voice-button ' + (recording ? 'recording' : '')} disabled={voiceBusy || Boolean(voiceDraft)} aria-label="Maintiens pour enregistrer une note vocale" onPointerDown={handleMicDown} onPointerMove={handleMicMove} onPointerUp={handleMicUp} onPointerCancel={() => finishRecording(true)} onClick={handleMicKeyClick}><Mic size={20} /></button>
        <button className="compose-send" disabled={sending || !text.trim()} aria-label="Envoyer le message"><Send size={19} /></button>
      </form>
      <p className="voice-hint">Maintiens le micro pour parler · glisse à gauche pour annuler</p>
    </footer>
    {callActive && <div className="call-screen-scrim"><section className={'call-screen-card state-' + call.state} role="dialog" aria-modal="true" aria-label={callTitle}>
      <audio ref={call.remoteAudio} autoPlay playsInline muted={call.remoteMuted} />
      <span className="call-brand"><strong>Etu<span>Vendo</span></strong><small>CONVERSATIONS &amp; APPELS</small></span>
      <span className="call-state-label"><i />{call.state === 'incoming' ? 'Appel audio entrant' : call.state === 'calling' ? 'Appel sortant' : call.state === 'connecting' ? 'Connexion audio' : call.state === 'failed' ? 'Appel interrompu' : 'Appel en cours'}</span>
      <div className="call-avatar-wrap"><Avatar user={peer} /><span className="call-pulse" /><span className="call-pulse call-pulse-inner" /></div>
      <h2>{nameOf(peer)}</h2>
      {call.state === 'active' ? <><span className="call-elapsed">{formatDuration(callSeconds)}</span><Waveform active /></> : <p className="call-role">{call.state === 'incoming' ? 'Vous appelle…' : call.state === 'calling' ? 'Appel sortant…' : call.state === 'connecting' ? 'Connexion audio…' : call.state === 'failed' ? 'Vérifie Internet et réessaie.' : peer?.institution?.nom || 'Étudiant EtuVendo'}</p>}
      <div className="call-actions">
        {call.state === 'incoming' ? <><button type="button" className="call-decline" onClick={() => { call.declineCall(); setCallNotice('Appel refusé'); }}><Phone size={22} /><span>Refuser</span></button><button type="button" className="call-answer" onClick={call.acceptCall}><Phone size={22} /><span>Répondre</span></button></>
          : call.state === 'failed' ? <><button type="button" className="call-answer" onClick={() => { call.hangUp(); window.setTimeout(call.startCall, 120); }}><Phone size={22} /><span>Rappeler</span></button><button type="button" className="call-decline" onClick={call.hangUp}><X size={22} /><span>Fermer</span></button></>
          : <><button type="button" className={'call-toggle ' + (call.muted ? 'is-muted' : '')} onClick={call.toggleMute} aria-label={call.muted ? 'Réactiver le micro' : 'Couper le micro'}>{call.muted ? <MicOff size={22} /> : <Mic size={22} />}<span>{call.muted ? 'Micro coupé' : 'Micro'}</span></button><button type="button" className="call-end" onClick={() => { call.hangUp(); setCallNotice('Appel terminé'); }}><Phone size={23} /><span>{call.state === 'calling' ? 'Annuler' : 'Raccrocher'}</span></button><button type="button" className={'call-toggle ' + ((call.remoteMuted || call.audioNeedsTap) ? 'is-muted' : '')} onClick={call.toggleRemoteAudio} aria-label={call.audioNeedsTap ? 'Activer le son de l’appel' : call.remoteMuted ? 'Rétablir le son reçu' : 'Couper le son reçu'}>{call.remoteMuted ? <VolumeX size={22} /> : <Volume2 size={22} />}<span>{call.audioNeedsTap ? 'Activer le son' : call.remoteMuted ? 'Son coupé' : 'Haut-parleur'}</span></button></>}
      </div>
      <span className="call-footer">Un échange direct, entre étudiants.</span>
    </section></div>}
  </main>;
}
