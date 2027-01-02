import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

/** Appels audio WebRTC entre deux participants d'une conversation. */
export function useAudioCall(conversationId, toast, enabled = true) {
  const [state, setState] = useState('idle');
  const [incoming, setIncoming] = useState(null);
  const [muted, setMuted] = useState(false);
  const [remoteMuted, setRemoteMuted] = useState(false);
  const [audioNeedsTap, setAudioNeedsTap] = useState(false);
  const stateRef = useRef('idle');
  const toastRef = useRef(toast);
  const connection = useRef(null);
  const stream = useRef(null);
  const remoteAudio = useRef(null);
  const pendingCandidates = useRef([]);
  const callId = useRef(null);
  toastRef.current = toast;

  useEffect(() => { stateRef.current = state; }, [state]);

  const sendSignal = useCallback((type, payload = {}) => {
    const body = { ...payload, call_id: callId.current };
    return api(`/conversations/${conversationId}/call-signals`, { method: 'POST', body: { type, payload: body } });
  }, [conversationId]);

  const explainCallError = error => {
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'Autorise le micro dans les réglages du navigateur, puis réessaie.';
    if (error?.name === 'NotFoundError') return 'Aucun micro n’a été détecté sur cet appareil.';
    if (error?.name === 'NotReadableError') return 'Le micro est déjà utilisé par une autre application. Ferme-la puis réessaie.';
    if (/setRemoteDescription|SessionDescription|SDP|ICE candidate|InvalidAccessError/i.test(error?.message || '')) return 'La connexion audio n’a pas pu être établie. Relance l’appel. Si le problème continue, le relais réseau doit être vérifié.';
    if (error?.message === 'Failed to fetch' || error?.name === 'TypeError') return 'Le service d’appel ne répond pas. Vérifie Internet puis réessaie.';
    return 'Impossible de démarrer l’appel. Vérifie le micro et ta connexion Internet, puis réessaie.';
  };

  const close = useCallback((notifyPeer = false) => {
    if (notifyPeer && callId.current) sendSignal('hangup').catch(() => {});
    connection.current?.close();
    connection.current = null;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    setMuted(false);
    setRemoteMuted(false);
    setAudioNeedsTap(false);
    pendingCandidates.current = [];
    callId.current = null;
    if (remoteAudio.current) remoteAudio.current.srcObject = null;
    setIncoming(null);
    setState('idle');
  }, [sendSignal]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    stream.current?.getAudioTracks().forEach(track => { track.enabled = !next; });
    setMuted(next);
  }, [muted]);

  const toggleRemoteAudio = useCallback(() => {
    const audio = remoteAudio.current;
    if (audioNeedsTap) {
      setRemoteMuted(false);
      if (audio) {
        audio.muted = false;
        audio.play().then(() => setAudioNeedsTap(false)).catch(() => setAudioNeedsTap(true));
      }
      return;
    }
    const next = !remoteMuted;
    setRemoteMuted(next);
    if (audio) {
      audio.muted = next;
      audio.play().then(() => { if (!next) setAudioNeedsTap(false); }).catch(() => setAudioNeedsTap(true));
    }
  }, [audioNeedsTap, remoteMuted]);

  const createConnection = useCallback(async () => {
    let iceServers = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:443'] }];
    try {
      const config = await api(`/conversations/${conversationId}/ice-servers`);
      if (Array.isArray(config.iceServers) && config.iceServers.length) iceServers = config.iceServers;
      if (config.turn_configured === false) toastRef.current('Le relais audio n’est pas encore configuré. Certains réseaux mobiles peuvent bloquer l’appel.');
    } catch {
      toastRef.current('Le relais réseau n’est pas joignable. L’appel essaie une connexion directe.');
    }

    const local = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    stream.current = local;
    const peer = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 4 });
    connection.current = peer;
    local.getTracks().forEach(track => peer.addTrack(track, local));
    peer.ontrack = event => {
      if (remoteAudio.current) {
        remoteAudio.current.srcObject = event.streams[0];
        remoteAudio.current.play().then(() => setAudioNeedsTap(false)).catch(() => {
          setAudioNeedsTap(true);
          toastRef.current('Appuie sur « Activer le son » pour entendre ton correspondant.');
        });
      }
    };
    peer.onicecandidate = event => {
      if (event.candidate) {
        const candidate = event.candidate;
        sendSignal('candidate', {
          candidate: candidate.candidate,
          sdpMid: candidate.sdpMid,
          sdpMLineIndex: candidate.sdpMLineIndex,
          usernameFragment: candidate.usernameFragment,
        }).catch(() => {});
      }
    };
    const failed = () => {
      if (stateRef.current === 'idle') return;
      setState('failed');
      toastRef.current('La connexion audio est bloquée par ce réseau. Vérifie Internet ou réessaie depuis un autre réseau.');
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'connected') setState('active');
      if (peer.connectionState === 'failed') failed();
    };
    peer.oniceconnectionstatechange = () => {
      if (peer.iceConnectionState === 'failed') failed();
    };
    return peer;
  }, [conversationId, sendSignal]);

  const startCall = useCallback(async () => {
    if (!enabled) return;
    if (stateRef.current !== 'idle') return;
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return toastRef.current('Les appels ne sont pas pris en charge par ce navigateur.');
    callId.current = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    try {
      setState('calling');
      const peer = await createConnection();
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await sendSignal('offer', { type: peer.localDescription.type, sdp: peer.localDescription.sdp });
    } catch (error) {
      close();
      toastRef.current(explainCallError(error));
    }
  }, [close, createConnection, sendSignal, enabled]);

  const acceptCall = useCallback(async () => {
    if (!incoming) return;
    callId.current = incoming.call_id || callId.current || `legacy-${Date.now()}`;
    try {
      const peer = await createConnection();
      await peer.setRemoteDescription({ type: incoming.type, sdp: incoming.sdp });
      const candidates = pendingCandidates.current.filter(item => !item.callId || item.callId === callId.current);
      pendingCandidates.current = [];
      for (const item of candidates) await peer.addIceCandidate(item.candidate).catch(() => {});
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      await sendSignal('answer', { type: peer.localDescription.type, sdp: peer.localDescription.sdp });
      setIncoming(null);
      setState('connecting');
    } catch (error) {
      close();
      toastRef.current(explainCallError(error));
    }
  }, [close, createConnection, incoming, sendSignal]);

  const declineCall = useCallback(() => {
    if (incoming?.call_id) callId.current = incoming.call_id;
    sendSignal('reject').catch(() => {});
    setIncoming(null);
    setState('idle');
    callId.current = null;
  }, [incoming, sendSignal]);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    let polling = false;
    const poll = async () => {
      if (polling) return;
      polling = true;
      try {
        const { signals = [] } = await api(`/conversations/${conversationId}/call-signals`);
        for (const signal of signals) {
          if (!active) return;
          const payload = signal.payload || {};
          const signalCallId = payload.call_id || null;
          if (signal.type === 'offer' && stateRef.current === 'idle') {
            callId.current = signalCallId || `legacy-${Date.now()}`;
            setIncoming(payload);
            setState('incoming');
          } else if (signal.type === 'answer' && connection.current && !connection.current.remoteDescription && (!signalCallId || signalCallId === callId.current)) {
            await connection.current.setRemoteDescription({ type: payload.type, sdp: payload.sdp });
            const candidates = pendingCandidates.current.filter(item => !item.callId || item.callId === callId.current);
            pendingCandidates.current = [];
            for (const item of candidates) await connection.current.addIceCandidate(item.candidate).catch(() => {});
            setState('connecting');
          } else if (signal.type === 'candidate') {
            const candidate = { candidate: { candidate: payload.candidate, sdpMid: payload.sdpMid, sdpMLineIndex: payload.sdpMLineIndex, usernameFragment: payload.usernameFragment }, callId: signalCallId };
            if (signalCallId && callId.current && signalCallId !== callId.current) continue;
            if (connection.current?.remoteDescription) await connection.current.addIceCandidate(candidate.candidate).catch(() => {});
            else pendingCandidates.current.push(candidate);
          } else if ((signal.type === 'reject' || signal.type === 'hangup') && (!signalCallId || signalCallId === callId.current)) {
            const wasIncoming = stateRef.current === 'incoming';
            close();
            toastRef.current(signal.type === 'reject' ? 'Ton appel a été refusé.' : wasIncoming ? 'Appel manqué' : 'L’appel est terminé.');
          }
        }
      } catch (error) {
        if (error?.name === 'InvalidAccessError' || /SessionDescription|setRemoteDescription|SDP/i.test(error?.message || '')) {
          setState('failed');
          toastRef.current(explainCallError(error));
        }
      } finally { polling = false; }
    };
    const timer = setInterval(poll, 1200);
    poll();
    return () => { active = false; clearInterval(timer); close(); };
  }, [close, conversationId, enabled]);

  useEffect(() => {
    if (!['calling', 'connecting'].includes(state)) return undefined;
    const timeout = setTimeout(() => {
      if (stateRef.current !== state) return;
      close(true);
      toastRef.current(state === 'calling' ? 'Pas de réponse. Tu peux rappeler plus tard.' : 'La connexion audio prend trop de temps. Vérifie Internet puis réessaie.');
    }, state === 'calling' ? 40000 : 25000);
    return () => clearTimeout(timeout);
  }, [close, state]);

  return { state, incoming, muted, remoteMuted, audioNeedsTap, toggleMute, toggleRemoteAudio, startCall, acceptCall, declineCall, hangUp: () => close(true), remoteAudio };
}
