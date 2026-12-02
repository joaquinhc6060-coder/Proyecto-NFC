import React, { useEffect, useRef, useState } from 'react';
import { MAX_AUDIO_SECONDS, validateAudio, audioExtension } from '../lib/activationUtils';
import VoicePlayer from './VoicePlayer';

export default function VoiceAudioField({ id = 'voice-audio', currentUrl = '', onSelected, onRemove, onRecordingChange, disabled = false, variant = 'dark' }) {
  const recorder = useRef(null);
  const stream = useRef(null);
  const timer = useRef(null);
  const [recording, setRecording] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const mounted = useRef(true);
  const starting = useRef(false);
  const [seconds, setSeconds] = useState(0);
  const [preview, setPreview] = useState(currentUrl);
  const [error, setError] = useState('');
  const localPreview = useRef('');

  useEffect(() => { if (!localPreview.current) setPreview(currentUrl); }, [currentUrl]);
  useEffect(() => { onRecordingChange?.(recording || requesting); }, [recording, requesting, onRecordingChange]);
  useEffect(() => { mounted.current = true; return () => {
    mounted.current = false;
    clearInterval(timer.current);
    if (recorder.current) {
      recorder.current.onstop = null;
      if (recorder.current.state === 'recording') recorder.current.stop();
    }
    stream.current?.getTracks().forEach(track => track.stop());
    if (localPreview.current) URL.revokeObjectURL(localPreview.current);
  }; }, []);

  const setFilePreview = file => {
    if (localPreview.current) URL.revokeObjectURL(localPreview.current);
    localPreview.current = URL.createObjectURL(file);
    setPreview(localPreview.current);
  };

  const stop = () => recorder.current?.state === 'recording' && recorder.current.stop();
  const choose = event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const message = validateAudio(file);
    if (message) { setError(message); return; }
    setError(''); setFilePreview(file); onSelected(file);
  };
  const start = async () => {
    if (starting.current || recorder.current?.state === 'recording' || disabled) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Tu navegador no permite grabar. Puedes subir un archivo de audio.'); return;
    }
    starting.current = true; setRequesting(true);
    try {
      setError('');
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { media.getTracks().forEach(track => track.stop()); return; }
      stream.current = media;
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported(type));
      const chunks = [];
      const active = new MediaRecorder(media, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 32000 });
      recorder.current = active;
      active.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      active.onstop = () => {
        clearInterval(timer.current); setRecording(false); media.getTracks().forEach(track => track.stop());
        const type = active.mimeType || mimeType || chunks[0]?.type || 'audio/webm';
        const file = new File(chunks, `mensaje-de-voz.${audioExtension({ type })}`, { type });
        const message = validateAudio(file);
        if (message) { setError(message); return; }
        setFilePreview(file); onSelected(file);
      };
      setSeconds(0); setRecording(true); active.start(250);
      timer.current = setInterval(() => setSeconds(value => {
        if (value + 1 >= MAX_AUDIO_SECONDS) { stop(); return MAX_AUDIO_SECONDS; }
        return value + 1;
      }), 1000);
    } catch {
      clearInterval(timer.current);
      stream.current?.getTracks().forEach(track => track.stop());
      if (mounted.current) { setRecording(false); setSeconds(0); setError('No pudimos usar el micrófono. Revisa el permiso o sube un archivo de audio.'); }
    } finally { starting.current = false; if (mounted.current) setRequesting(false); }
  };
  const remove = () => {
    if (localPreview.current) URL.revokeObjectURL(localPreview.current);
    localPreview.current = '';
    setPreview(''); setError(''); onRemove?.();
  };

  const light = variant === 'light';
  return <section className={light ? 'space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-900' : 'space-y-3 rounded-2xl border border-white/10 bg-black/20 p-4'}>
    <div><h3 className="font-bold">Audio de voz <span className={light ? 'text-slate-500' : 'text-zinc-500'}>(opcional)</span></h3><p className={light ? 'mt-1 text-xs text-slate-600' : 'mt-1 text-xs text-zinc-400'}>Graba hasta 30 segundos o sube WEBM, OGG, M4A o MP3 de máximo 1 MB.</p></div>
    {error && <p role="alert" className={light ? 'rounded-xl bg-red-50 p-3 text-xs text-red-700' : 'rounded-xl bg-red-500/10 p-3 text-xs text-red-300'}>{error}</p>}
    <div className="flex flex-wrap gap-3">
      <button type="button" onClick={recording ? stop : start} disabled={disabled || requesting} className={light ? 'rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50' : 'rounded-xl bg-orange-brand px-4 py-3 text-sm font-bold text-white transition hover:bg-orange-hover disabled:opacity-50'}>{requesting ? 'Preparando micr?fono?' : recording ? `Detener (${seconds}s)` : 'Grabar mensaje'}</button>
      <label htmlFor={id} className={light ? 'cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold' : 'cursor-pointer rounded-xl border border-white/15 px-4 py-3 text-sm font-bold'}>Subir audio</label>
      <input id={id} type="file" accept="audio/webm,audio/ogg,audio/mp4,audio/mpeg,.webm,.ogg,.m4a,.mp3" className="sr-only" onChange={choose} disabled={disabled || recording || requesting} />
      {preview && <button type="button" onClick={remove} disabled={disabled || recording || requesting} className={light ? 'rounded-xl px-3 py-3 text-sm text-red-700 underline disabled:opacity-50' : 'rounded-xl px-3 py-3 text-sm text-red-300 underline disabled:opacity-50'}>Eliminar audio</button>}
    </div>
    {preview && <VoicePlayer src={preview} label="Escucha tu grabación antes de guardar" />}
  </section>;
}
