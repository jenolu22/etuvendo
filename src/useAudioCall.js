import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getUser } from './api.js';

/** Appels audio WebRTC entre deux participants d'une conversation. */
export function useAudioCall(conversationId, toast) {
  const [state, setState] = useState('idle');
  const [incoming, setIncoming] = useState(null);
  const stateRef = useRef('idle');
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const connection = useRef(null);
  const stream = useRef(null);
  const remoteAudio = useRef(null);
  const pendingCandidates = useRef([]);
  const me = getUser();

  useEffect(() => { stateRef.current = state; }, [state]);

  const sendSignal = useCallback((type, payload = {}) => api(`/conversations/${conversationId}/call-signals`, { method: 'POST', body: { type, payload } }), [conversationId]);

  const explainCallError = error => {
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'Autorise l’accès au micro dans les réglages du navigateur, puis réessaie.';
    if (error?.name === 'NotFoundError') return 'Aucun micro n’a été détecté sur cet appareil.';
    if (error?.name === 'NotReadableError') return 'Le micro est déjà utilisé par une autre application. Ferme-la puis réessaie.';
    if (error?.message && error.message !== 'Failed to fetch') return error.message;
    return 'Le service d’appel EtuVendo ne répond pas. Vérifie Internet et réessaie.';
  };

  const close = useCallback((notifyPeer = false) => {
    if (notifyPeer) sendSignal('hangup').catch(() => {});
    connection.current?.close();
    connection.current = null;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    pendingCandidates.current = [];
    if (remoteAudio.current) remoteAudio.current.srcObject = null;
    setIncoming(null);
    setState('idle');
  }, [sendSignal]);

  const createConnection = useCallback(async () => {
    const local = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    stream.current = local;
    const peer = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    connection.current = peer;
    local.getTracks().forEach(track => peer.addTrack(track, local));
    peer.ontrack = event => {
      if (remoteAudio.current) {
        remoteAudio.current.srcObject = event.streams[0];
        remoteAudio.current.play().catch(() => {});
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
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'connected') setState('active');
      if (peer.connectionState === 'failed') {
        setState(current => current === 'idle' ? current : 'failed');
        toastRef.current('La connexion audio est bloquée par ce réseau. Un relais TURN est nécessaire pour certains réseaux.');
      }
    };
    return peer;
  }, [sendSignal]);

  const startCall = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return toast('Les appels ne sont pas pris en charge par ce navigateur.');
    try {
      setState('calling');
      const peer = await createConnection();
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await sendSignal('offer', { type: peer.localDescription.type, sdp: peer.localDescription.sdp });
    } catch (error) {
      close();
      toast(explainCallError(error));
    }
  }, [close, createConnection, sendSignal, toast]);

  const acceptCall = useCallback(async () => {
    if (!incoming) return;
    try {
      const peer = await createConnection();
      await peer.setRemoteDescription(incoming);
      for (const candidate of pendingCandidates.current.splice(0)) await peer.addIceCandidate(candidate).catch(() => {});
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      await sendSignal('answer', { type: peer.localDescription.type, sdp: peer.localDescription.sdp });
      setIncoming(null);
      setState('connecting');
    } catch (error) {
      close();
      toast(explainCallError(error));
    }
  }, [close, createConnection, incoming, sendSignal, toast]);

  const declineCall = useCallback(() => {
    sendSignal('reject').catch(() => {});
    setIncoming(null);
    setState('idle');
  }, [sendSignal]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const { signals = [] } = await api(`/conversations/${conversationId}/call-signals`);
        for (const signal of signals) {
          if (!active) return;
          if (signal.type === 'offer' && stateRef.current === 'idle') {
            setIncoming(signal.payload);
            setState('incoming');
          } else if (signal.type === 'answer' && connection.current && !connection.current.remoteDescription) {
            await connection.current.setRemoteDescription(signal.payload);
            for (const candidate of pendingCandidates.current.splice(0)) await connection.current.addIceCandidate(candidate).catch(() => {});
            setState('connecting');
          } else if (signal.type === 'candidate') {
            if (connection.current?.remoteDescription) await connection.current.addIceCandidate(signal.payload).catch(() => {});
            else pendingCandidates.current.push(signal.payload);
          } else if (signal.type === 'reject' || signal.type === 'hangup') {
            close();
            toastRef.current(signal.type === 'reject' ? 'L’appel a été refusé.' : 'L’appel est terminé.');
          }
        }
      } catch {}
    };
    const timer = setInterval(poll, 1800);
    return () => { active = false; clearInterval(timer); close(); };
  }, [close, conversationId]);

  return { state, incoming, startCall, acceptCall, declineCall, hangUp: () => close(true), remoteAudio };
}
