import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, LoaderCircle, Volume2 } from 'lucide-react';

export const formatAudioTime = value => {
  const seconds = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export default function VoicePlayer({ src, label = 'Mensaje de voz' }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const durationRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let context;
    let cancelled = false;
    durationRef.current = 0;
    setPlaying(false); setLoading(false); setDuration(0); setPosition(0); setError('');
    const audio = audioRef.current;
    const recoverDuration = async () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) return;
      // MediaRecorder WebM files can omit duration. Decode the actual samples
      // without playing or seeking to an artificial timestamp.
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        const response = await fetch(src, { signal: controller.signal });
        if (!response.ok) return;
        const buffer = await response.arrayBuffer();
        if (cancelled) return;
        context = new AudioContext();
        const decoded = await context.decodeAudioData(buffer);
        if (!cancelled && Number.isFinite(decoded.duration) && decoded.duration > 0) {
          durationRef.current = decoded.duration; setDuration(decoded.duration);
        }
      } catch { /* Playback can still use native metadata if decoding is unavailable. */ }
      finally { if (context && context.state !== 'closed') await context.close().catch(() => {}); }
    };
    const timeout = setTimeout(recoverDuration, 700);
    return () => {
      cancelled = true; controller.abort(); clearTimeout(timeout); audio?.pause();
      if (context && context.state !== 'closed') context.close().catch(() => {});
    };
  }, [src, attempt]);

  const syncDuration = () => {
    const value = audioRef.current?.duration;
    if (Number.isFinite(value) && value > 0) { durationRef.current = value; setDuration(value); }
  };
  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio.paused) { audio.pause(); return; }
    try {
      setError(''); setLoading(true);
      if (audio.ended) audio.currentTime = 0;
      await audio.play();
    } catch (cause) {
      if (cause.name !== 'AbortError') setError('No se pudo reproducir el audio. Inténtalo de nuevo.');
    } finally { setLoading(false); }
  };
  const retry = () => { setAttempt(value => value + 1); audioRef.current?.load(); };
  const progress = duration > 0 ? Math.min(100, position / duration * 100) : 0;
  return <section className="rounded-2xl border border-orange-brand/25 bg-[#1d1511] p-4 text-white" aria-label={label}>
    <audio key={`${src}-${attempt}`} ref={audioRef} src={src} preload="metadata"
      onLoadedMetadata={syncDuration} onDurationChange={syncDuration}
      onTimeUpdate={() => setPosition(audioRef.current?.currentTime || 0)}
      onPlay={() => { setPlaying(true); setError(''); }} onPlaying={() => setLoading(false)}
      onPause={() => { setPlaying(false); setLoading(false); }} onWaiting={() => setLoading(true)} onCanPlay={() => setLoading(false)}
      onEnded={() => { setPlaying(false); setLoading(false); setPosition(durationRef.current || audioRef.current.currentTime); }}
      onError={() => { setPlaying(false); setLoading(false); setError('No se pudo cargar el audio. Revisa tu conexión o vuelve a intentarlo.'); }} />
    <div className="mb-3 flex items-center gap-2 text-sm font-bold text-orange-200"><Volume2 className="h-4 w-4 text-orange-brand" aria-hidden="true" />{label}</div>
    <div className="flex items-center gap-3">
      <button type="button" onClick={toggle} aria-label={playing ? 'Pausar audio' : 'Reproducir audio'} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-orange-brand text-white transition hover:bg-orange-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d1511]">
        {loading ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> : playing ? <Pause className="h-5 w-5" fill="currentColor" aria-hidden="true" /> : <Play className="ml-0.5 h-5 w-5" fill="currentColor" aria-hidden="true" />}
      </button>
      <div className="min-w-0 flex-1">
        <input type="range" min="0" max={duration || 1} step="0.01" value={Math.min(position, duration || 0)} disabled={!duration || !!error}
          aria-label="Posición del audio" aria-valuetext={`${formatAudioTime(position)} de ${duration ? formatAudioTime(duration) : 'duración pendiente'}`}
          onChange={event => { const value = Number(event.target.value); try { audioRef.current.currentTime = value; setPosition(value); } catch { /* Wait for playable metadata. */ } }}
          className="block h-2 w-full cursor-pointer appearance-none rounded-full accent-orange-brand disabled:cursor-wait [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-orange-brand [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-orange-brand"
          style={{ background: `linear-gradient(to right, #ff5a2e ${progress}%, #ffffff25 ${progress}%)` }} />
        <div className="mt-2 flex justify-between text-[11px] font-semibold tabular-nums text-orange-100/80"><span>{formatAudioTime(position)}</span><span>{duration ? formatAudioTime(duration) : '—:—'}</span></div>
      </div>
    </div>
    {error && <div className="mt-3 space-y-2 text-xs text-orange-100"><p role="alert">{error}</p><button type="button" onClick={retry} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-orange-brand px-3 font-bold text-white"><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />Reintentar audio</button></div>}
  </section>;
}
