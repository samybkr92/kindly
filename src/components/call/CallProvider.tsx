'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { logCallAction } from '@/app/actions/messages';
import { readPrefs } from '@/lib/client/prefs';
import { Avatar } from '@/components/ui/primitives';
import { CameraOffIcon, MicIcon, MicOffIcon, PhoneIcon, VideoIcon } from '@/components/ui/icons';
import { ChevronRightIcon } from '@/components/ui/icons-more';

/**
 * 1:1 voice and video calls, Instagram-style, over WebRTC.
 *
 * Audio and video flow peer to peer; the server only relays the handshake
 * (api/calls/signal → the other person's api/calls/stream). One call at a
 * time: a ring that arrives mid-call is answered "busy".
 *
 *   caller                          callee
 *   ring ───────────────────────►   (rings on any page)
 *        ◄─────────────────── accept | decline | busy
 *   offer ──────────────────────►
 *        ◄─────────────────────────── answer
 *   ice  ◄────────────────────────► ice          (both ways, as found)
 *   end  ◄────────────────────────► end          (either side)
 *
 * The caller's side writes the call's line into the thread when it ends, so
 * each call is logged exactly once.
 */

type Media = 'audio' | 'video';
type Phase = 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended';
type FacingMode = 'user' | 'environment';
export type CallPeer = { id?: string; username: string; displayName: string; avatarUrl: string | null };

interface CallState {
  phase: Phase;
  callId: string;
  conversationId: string;
  peer: CallPeer;
  media: Media;
  role: 'caller' | 'callee';
  startedAt: number | null;
  note: string | null;
  muted: boolean;
  cameraOff: boolean;
  facingMode: FacingMode;
}

export interface Signal {
  callId: string;
  conversationId: string;
  kind: string;
  media: Media;
  payload: string | null;
  from: CallPeer;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  // A TURN relay makes calls work across strict mobile and office networks.
  ...(process.env.NEXT_PUBLIC_TURN_URL
    ? [{
        urls: process.env.NEXT_PUBLIC_TURN_URL,
        username: process.env.NEXT_PUBLIC_TURN_USERNAME,
        credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
      }]
    : []),
];

const RING_MS = 35_000;

type StartCall = (conversationId: string, peer: CallPeer, media: Media) => void;
type Subscribe = (fn: (s: Signal) => void) => () => void;
const Ctx = createContext<{ start: StartCall; busy: boolean; subscribe: Subscribe } | null>(null);

export function useCall() {
  return useContext(Ctx);
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const [call, setCall] = useState<CallState | null>(null);
  const callRef = useRef<CallState | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const local = useRef<MediaStream | null>(null);
  const remote = useRef<MediaStream | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const ringTimer = useRef<ReturnType<typeof setTimeout>>();
  const [flipping, setFlipping] = useState(false);
  const [, rerender] = useState(0);

  // Other live, per-conversation signals (typing) share this connection.
  const listeners = useRef(new Set<(s: Signal) => void>());
  const subscribe = useCallback<Subscribe>((fn) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  const update = useCallback((next: CallState | null) => {
    callRef.current = next;
    setCall(next);
  }, []);

  const send = useCallback(
    (c: Pick<CallState, 'conversationId' | 'callId' | 'media'>, kind: string, payload?: unknown) =>
      fetch('/api/calls/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: c.conversationId,
          callId: c.callId,
          kind,
          media: c.media,
          ...(payload ? { payload: JSON.stringify(payload) } : {}),
        }),
      }).catch(() => undefined),
    []
  );

  const teardown = useCallback(() => {
    clearTimeout(ringTimer.current);
    pc.current?.close();
    pc.current = null;
    local.current?.getTracks().forEach((t) => t.stop());
    local.current = null;
    remote.current = null;
    pendingIce.current = [];
  }, []);

  /** Ends the call on this side; `notify` tells the other side too. */
  const finish = useCallback(
    (note: string, notify: boolean, status?: 'missed' | 'declined' | 'ended') => {
      const c = callRef.current;
      if (!c || c.phase === 'ended') return;
      if (notify) void send(c, 'end');
      if (c.role === 'caller') {
        const final = status ?? (c.startedAt ? 'ended' : 'missed');
        void logCallAction(c.conversationId, {
          media: c.media,
          status: final,
          ...(final === 'ended' && c.startedAt
            ? { durationSec: Math.round((Date.now() - c.startedAt) / 1000) }
            : {}),
        });
      }
      teardown();
      update({ ...c, phase: 'ended', note });
      setTimeout(() => {
        if (callRef.current?.callId === c.callId) update(null);
      }, 1600);
    },
    [send, teardown, update]
  );

  const makePeer = useCallback(
    (c: CallState) => {
      const conn = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      conn.onicecandidate = (e) => {
        if (e.candidate) void send(c, 'ice', e.candidate.toJSON());
      };
      conn.ontrack = (e) => {
        remote.current = e.streams[0] ?? new MediaStream([e.track]);
        rerender((n) => n + 1);
      };
      conn.onconnectionstatechange = () => {
        const cur = callRef.current;
        if (!cur || cur.callId !== c.callId) return;
        if (conn.connectionState === 'connected' && cur.phase !== 'active') {
          update({ ...cur, phase: 'active', startedAt: cur.startedAt ?? Date.now() });
        }
        if (conn.connectionState === 'failed') finish('Connection lost', true);
      };
      const stream = local.current;
      stream?.getTracks().forEach((t) => conn.addTrack(t, stream));
      pc.current = conn;
      return conn;
    },
    [send, update, finish]
  );

  const flushIce = useCallback(async () => {
    const conn = pc.current;
    if (!conn?.remoteDescription) return;
    for (const cand of pendingIce.current.splice(0)) {
      await conn.addIceCandidate(cand).catch(() => undefined);
    }
  }, []);

  // ---- Outgoing ----------------------------------------------------------
  const start = useCallback<StartCall>(
    async (conversationId, peer, media) => {
      if (callRef.current) return;
      const c: CallState = {
        phase: 'outgoing', callId: crypto.randomUUID(), conversationId, peer, media,
        role: 'caller', startedAt: null, note: null, muted: false, cameraOff: false, facingMode: 'user',
      };
      update(c);
      try {
        local.current = await getMedia(media);
        rerender((n) => n + 1);
      } catch {
        update({ ...c, phase: 'ended', note: blockedNote(media) });
        setTimeout(() => update(null), 2200);
        return;
      }
      await send(c, 'ring');
      ringTimer.current = setTimeout(() => finish('No answer', true, 'missed'), RING_MS);
    },
    [finish, send, update]
  );

  // ---- Incoming ----------------------------------------------------------
  async function accept() {
    const c = callRef.current;
    if (!c || c.phase !== 'incoming') return;
    clearTimeout(ringTimer.current);
    try {
      local.current = await getMedia(c.media);
    } catch {
      void send(c, 'decline');
      update({ ...c, phase: 'ended', note: blockedNote(c.media) });
      setTimeout(() => update(null), 2200);
      return;
    }
    const next = { ...c, phase: 'connecting' as const };
    update(next);
    makePeer(next);
    await send(next, 'accept');
  }

  function decline() {
    const c = callRef.current;
    if (!c) return;
    void send(c, 'decline');
    teardown();
    update(null);
  }

  // ---- Signals -----------------------------------------------------------
  useEffect(() => {
    const es = new EventSource('/api/calls/stream');

    es.addEventListener('signal', async (e) => {
      const s = JSON.parse((e as MessageEvent).data) as Signal;
      if (s.kind === 'typing') {
        listeners.current.forEach((fn) => fn(s));
        return;
      }
      const c = callRef.current;

      if (s.kind === 'ring') {
        if (c) {
          if (c.callId !== s.callId) {
            void send({ conversationId: s.conversationId, callId: s.callId, media: s.media }, 'busy');
          }
          return;
        }
        update({
          phase: 'incoming', callId: s.callId, conversationId: s.conversationId, peer: s.from,
          media: s.media, role: 'callee', startedAt: null, note: null, muted: false, cameraOff: false, facingMode: 'user',
        });
        if (readPrefs().vibrate) navigator.vibrate?.([300, 200, 300, 200, 300]);
        ringTimer.current = setTimeout(() => {
          if (callRef.current?.callId === s.callId && callRef.current.phase === 'incoming') update(null);
        }, RING_MS);
        return;
      }

      if (!c || c.callId !== s.callId) return;
      const payload = s.payload ? JSON.parse(s.payload) : null;

      try {
        switch (s.kind) {
          case 'accept': {
            if (c.role !== 'caller' || c.phase !== 'outgoing') break;
            clearTimeout(ringTimer.current);
            const next = { ...c, phase: 'connecting' as const };
            update(next);
            const conn = makePeer(next);
            await conn.setLocalDescription(await conn.createOffer());
            await send(next, 'offer', conn.localDescription);
            break;
          }
          case 'offer': {
            const conn = pc.current ?? makePeer(c);
            await conn.setRemoteDescription(payload);
            await flushIce();
            await conn.setLocalDescription(await conn.createAnswer());
            await send(c, 'answer', conn.localDescription);
            break;
          }
          case 'answer':
            await pc.current?.setRemoteDescription(payload);
            await flushIce();
            break;
          case 'ice':
            if (pc.current?.remoteDescription) await pc.current.addIceCandidate(payload).catch(() => undefined);
            else pendingIce.current.push(payload);
            break;
          case 'decline':
            finish('Declined', false, 'declined');
            break;
          case 'busy':
            finish('On another call', false, 'missed');
            break;
          case 'end':
            if (c.phase === 'incoming') {
              teardown();
              update(null);
            } else {
              finish('Call ended', false);
            }
            break;
        }
      } catch {
        finish('Call failed', true);
      }
    });

    es.addEventListener('unsupported', () => es.close());
    return () => es.close();
  }, [finish, flushIce, makePeer, send, teardown, update]);

  // Ringing sounds: a ringtone for an incoming call, a ringback while yours
  // rings out. Synthesised, so there is no audio file to load.
  useTone(call?.phase === 'incoming' ? 'ring' : call?.phase === 'outgoing' ? 'ringback' : null);

  // Tick the timer while a call is live.
  useEffect(() => {
    if (call?.phase !== 'active') return;
    const t = setInterval(() => rerender((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [call?.phase]);

  // Closing the tab mid-call still hangs up for the other person.
  useEffect(() => {
    const bye = () => {
      const c = callRef.current;
      if (!c || c.phase === 'ended') return;
      const body = JSON.stringify({ conversationId: c.conversationId, callId: c.callId, kind: 'end', media: c.media });
      navigator.sendBeacon?.('/api/calls/signal', new Blob([body], { type: 'application/json' }));
    };
    window.addEventListener('pagehide', bye);
    return () => window.removeEventListener('pagehide', bye);
  }, []);

  function toggleMute() {
    const c = callRef.current;
    if (!c) return;
    local.current?.getAudioTracks().forEach((t) => (t.enabled = c.muted));
    update({ ...c, muted: !c.muted });
  }

  function toggleCamera() {
    const c = callRef.current;
    if (!c) return;
    local.current?.getVideoTracks().forEach((t) => (t.enabled = c.cameraOff));
    update({ ...c, cameraOff: !c.cameraOff });
  }

  async function flipCamera() {
    const c = callRef.current;
    if (!c || c.media !== 'video' || flipping) return;
    const nextFacing: FacingMode = c.facingMode === 'user' ? 'environment' : 'user';
    setFlipping(true);
    try {
      const newStream = await getMedia(c.media, nextFacing);
      const [newVideoTrack] = newStream.getVideoTracks();
      if (newVideoTrack && pc.current) {
        const sender = pc.current.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) await sender.replaceTrack(newVideoTrack);
      }
      local.current?.getVideoTracks().forEach((t) => t.stop());
      const audioTracks = local.current?.getAudioTracks() ?? [];
      local.current = new MediaStream([...audioTracks, ...newStream.getVideoTracks()]);

      update({ ...c, facingMode: nextFacing });
      rerender((n) => n + 1);
    } catch {
      /* camera flip not supported on this device */
    } finally {
      setFlipping(false);
    }
  }

  return (
    <Ctx.Provider value={{ start, busy: call !== null, subscribe }}>
      {children}
      {call && (
        <CallScreen
          call={call}
          local={local.current}
          remote={remote.current}
          onAccept={accept}
          onDecline={decline}
          onHangUp={() => finish('Call ended', true)}
          onMute={toggleMute}
          onCamera={toggleCamera}
          onFlip={flipCamera}
          flipping={flipping}
        />
      )}
    </Ctx.Provider>
  );
}

function useTone(kind: 'ring' | 'ringback' | null) {
  useEffect(() => {
    // Settings → Sound can silence the ringtone on this device.
    if (!kind || (kind === 'ring' && !readPrefs().ringtone)) return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    void ctx.resume().catch(() => undefined);

    // Two soft tones; incoming rings brighter and more often than ringback.
    const burst = () => {
      const t0 = ctx.currentTime;
      const notes = kind === 'ring' ? [[880, 0], [1175, 0.18], [880, 0.5], [1175, 0.68]] : [[440, 0], [480, 0]];
      const length = kind === 'ring' ? 0.16 : 1.2;
      for (const [freq, at] of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, t0 + at);
        gain.gain.linearRampToValueAtTime(kind === 'ring' ? 0.12 : 0.05, t0 + at + 0.02);
        gain.gain.linearRampToValueAtTime(0, t0 + at + length);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0 + at);
        osc.stop(t0 + at + length + 0.05);
      }
    };
    burst();
    const t = setInterval(burst, kind === 'ring' ? 2000 : 3500);
    return () => {
      clearInterval(t);
      void ctx.close().catch(() => undefined);
    };
  }, [kind]);
}

async function getMedia(media: Media, facingMode: FacingMode = 'user'): Promise<MediaStream> {
  const audioConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    sampleRate: { ideal: 48000 },
    channelCount: { ideal: 1 },
  };

  if (media === 'audio') {
    return navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
  }

  // 1. Try ideal HD video constraints with specified facingMode
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: audioConstraints,
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280, max: 1920 },
        height: { ideal: 720, max: 1080 },
        frameRate: { ideal: 30 },
      },
    });
  } catch {
    /* fallback to simple facingMode */
  }

  // 2. Fallback: simple facingMode
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: audioConstraints,
      video: { facingMode: { ideal: facingMode } },
    });
  } catch {
    /* fallback to plain video */
  }

  // 3. Final fallback: plain video
  return navigator.mediaDevices.getUserMedia({
    audio: true,
    video: true,
  });
}

function blockedNote(media: Media) {
  return media === 'video' ? 'Allow camera and microphone to call' : 'Allow the microphone to call';
}

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function CallScreen({
  call, local, remote, onAccept, onDecline, onHangUp, onMute, onCamera, onFlip, flipping,
}: {
  call: CallState;
  local: MediaStream | null;
  remote: MediaStream | null;
  onAccept: () => void;
  onDecline: () => void;
  onHangUp: () => void;
  onMute: () => void;
  onCamera: () => void;
  onFlip: () => void;
  flipping: boolean;
}) {
  const video = call.media === 'video';
  const remoteVideo = video && Boolean(remote?.getVideoTracks().length) && call.phase === 'active';
  const status =
    call.phase === 'outgoing' ? (local ? 'Ringing…' : 'Calling…')
    : call.phase === 'incoming' ? (video ? 'Video call' : 'Voice call')
    : call.phase === 'connecting' ? 'Connecting…'
    : call.phase === 'active' && call.startedAt ? clock(Date.now() - call.startedAt)
    : call.note ?? '';

  const round = 'flex h-[64px] w-[64px] items-center justify-center rounded-full transition active:scale-95';
  const glass = 'bg-white/15 text-white backdrop-blur-md';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${video ? 'Video' : 'Voice'} call with ${call.peer.displayName}`}
      className="k-enter fixed inset-0 z-[70] flex flex-col overflow-hidden bg-black text-white"
    >
      {/* The other person: their video, or a soft field with their photo. */}
      {remoteVideo ? (
        // Muted: their voice plays through the <audio> below, once.
        <video
          autoPlay
          playsInline
          muted
          className="absolute inset-0 h-full w-full object-cover"
          ref={(el) => {
            if (el && remote && el.srcObject !== remote) el.srcObject = remote;
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(90%_60%_at_50%_28%,#2b2b2b,#000_72%)]" />
      )}
      {/* Remote audio always plays through its own element; the video tag
          above may not exist yet (or at all, for a voice call). */}
      {remote && (
        <audio
          autoPlay
          ref={(el) => {
            if (el && el.srcObject !== remote) el.srcObject = remote;
          }}
        />
      )}
      {/* Your own preview fills the screen while it rings, like Instagram. */}
      {video && local && !call.cameraOff && !remoteVideo && call.phase !== 'incoming' && (
        <video
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 h-full w-full object-cover opacity-60 ${call.facingMode === 'user' ? '[transform:scaleX(-1)]' : ''}`}
          ref={(el) => {
            if (el && el.srcObject !== local) el.srcObject = local;
          }}
        />
      )}

      <div
        className="relative z-10 flex flex-col items-center px-6 text-center"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 64px)' }}
      >
        {!remoteVideo && (
          <span className={`inline-flex rounded-full ${call.phase === 'incoming' || call.phase === 'outgoing' ? 'k-ring-pulse' : ''}`}>
            <Avatar src={call.peer.avatarUrl} name={call.peer.displayName} size={112} />
          </span>
        )}
        <p className="mt-5 text-[26px] font-extrabold tracking-[-0.03em] [text-shadow:0_1px_12px_rgba(0,0,0,.5)]">
          {call.peer.displayName}
        </p>
        <p className="mt-1 text-sm font-medium tabular-nums text-white/75 [text-shadow:0_1px_8px_rgba(0,0,0,.6)]">
          {status}
        </p>
      </div>

      {/* You, picture-in-picture once connected, mirrored like a selfie cam. */}
      {remoteVideo && local && !call.cameraOff && (
        <video
          autoPlay
          playsInline
          muted
          className={`absolute right-4 z-20 h-44 w-28 rounded-2xl object-cover shadow-2xl ring-1 ring-white/20 sm:h-56 sm:w-36 ${call.facingMode === 'user' ? '[transform:scaleX(-1)]' : ''}`}
          style={{ top: 'calc(env(safe-area-inset-top) + 16px)' }}
          ref={(el) => {
            if (el && el.srcObject !== local) el.srcObject = local;
          }}
        />
      )}

      <div
        className="relative z-10 mt-auto flex items-center justify-center gap-5 px-6"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 48px)' }}
      >
        {call.phase === 'incoming' ? (
          <div className="flex w-full max-w-xs justify-between">
            <CallAction label="Decline">
              <button type="button" onClick={onDecline} aria-label="Decline" className={`${round} bg-[#ff3b30]`}>
                <PhoneIcon size={28} filled className="rotate-[135deg]" />
              </button>
            </CallAction>
            <CallAction label="Accept">
              <button type="button" onClick={onAccept} aria-label="Accept" className={`${round} bg-[#34c759]`}>
                {video ? <VideoIcon size={28} /> : <PhoneIcon size={28} filled />}
              </button>
            </CallAction>
          </div>
        ) : call.phase !== 'ended' ? (
          <>
            <button
              type="button"
              onClick={onMute}
              aria-pressed={call.muted}
              aria-label={call.muted ? 'Unmute' : 'Mute'}
              className={`${round} ${call.muted ? 'bg-white text-black' : glass}`}
            >
              {call.muted ? <MicOffIcon size={26} /> : <MicIcon size={26} />}
            </button>
            {video && (
              <>
                <button
                  type="button"
                  onClick={onCamera}
                  aria-pressed={call.cameraOff}
                  aria-label={call.cameraOff ? 'Turn camera on' : 'Turn camera off'}
                  className={`${round} ${call.cameraOff ? 'bg-white text-black' : glass}`}
                >
                  {call.cameraOff ? <CameraOffIcon size={26} /> : <VideoIcon size={26} />}
                </button>
                <button
                  type="button"
                  onClick={onFlip}
                  disabled={flipping || call.cameraOff}
                  aria-label="Flip camera"
                  title={call.facingMode === 'user' ? 'Switch to rear camera' : 'Switch to front camera'}
                  className={`${round} ${glass} transition-transform disabled:opacity-40 ${flipping ? 'animate-spin' : ''}`}
                >
                  {/* Rotate arrows icon — camera flip */}
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 4v6h6" />
                    <path d="M23 20v-6h-6" />
                    <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4-4.64 4.36A9 9 0 0 1 3.51 15" />
                  </svg>
                </button>
              </>
            )}
            <button type="button" onClick={onHangUp} aria-label="Hang up" className={`${round} bg-[#ff3b30]`}>
              <PhoneIcon size={28} filled className="rotate-[135deg]" />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function CallAction({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2">
      {children}
      <span className="text-xs font-medium text-white/70">{label}</span>
    </div>
  );
}
