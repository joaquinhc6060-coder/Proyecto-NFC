import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { PHOTO_BUCKET, deleteVoiceAudio, preparePhoto, uploadVoiceAudio } from '../lib/activationUtils';
import { emptyProfile, PROFILE_TYPES, toStoragePayload, validateProfile } from '../lib/profileSchema';
import { useAuth } from '../contexts/AuthContext';
import ProfileForm from './ProfileForm';
import PublicProfileCard from './PublicProfileCard';

export default function VigioActivationForm({ token }) {
  const nav = useNavigate();
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState(emptyProfile());
  const [photoPreview, setPhotoPreview] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [audioPreview, setAudioPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const activateLock = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!audioFile) { setAudioPreview(''); return undefined; }
    const url = URL.createObjectURL(audioFile);
    setAudioPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [audioFile]);

  const selectType = tipo => {
    setProfile(emptyProfile(tipo)); setPhotoPreview(''); setAudioFile(null); setError(''); setStep(2);
  };
  const choosePhoto = async event => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setPreparingPhoto(true);
    try { setError(''); setPhotoPreview(await preparePhoto(file)); } catch (cause) { setError(cause.message); }
    finally { setPreparingPhoto(false); }
  };
  const goToPreview = () => {
    if (preparingPhoto || audioBusy) return;
    const message = validateProfile(profile);
    if (message) { setError(message); return; }
    setError(''); setStep(3);
  };
  const activate = async () => {
    if (activateLock.current || preparingPhoto || audioBusy) return;
    const validation = validateProfile(profile);
    if (validation) { setError(validation); return; }
    activateLock.current = true;
    setBusy(true); setError(''); let uploadedAudioUrl = ''; let uploadedPhotoPath = ''; let activated = false;
    try {
      const pin = sessionStorage.getItem(`vigio_pending_pin_${token}`) || '';
      if (!pin) throw new Error('La validación del PIN expiró. Vuelve a ingresar el código de activación.');
      let fotoUrl = '';
      if (photoPreview) {
        const blob = await (await fetch(photoPreview)).blob(); const path = `${user.id}/${crypto.randomUUID()}.jpg`;
        const result = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
        if (result.error) throw result.error;
        uploadedPhotoPath = path;
        fotoUrl = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
      }
      const audioUrl = audioFile ? await uploadVoiceAudio(supabase, user.id, audioFile) : '';
      uploadedAudioUrl = audioUrl;
      const result = await supabase.rpc('vigio_activar_placa', { p_token: token, p_pin: pin, p_perfil: toStoragePayload({ ...profile, foto_url: fotoUrl, audio_url: audioUrl }) });
      if (result.error || !result.data?.ok) throw new Error(result.error?.message || result.data?.error || 'No se pudo activar la placa.');
      activated = true;
      sessionStorage.removeItem(`vigio_pending_pin_${token}`); nav('/panel');
    } catch (cause) {
      if (uploadedAudioUrl && !activated) { try { await deleteVoiceAudio(supabase, uploadedAudioUrl, user.id); } catch { /* conserva error */ } }
      if (uploadedPhotoPath && !activated) { try { await supabase.storage.from(PHOTO_BUCKET).remove([uploadedPhotoPath]); } catch { /* conserva error */ } }
      setError(cause.message || 'No se pudo activar la placa.');
    } finally { activateLock.current = false; setBusy(false); }
  };

  return <main className="min-h-screen bg-[#090a0b] px-4 py-10 text-white sm:py-14"><div className="mx-auto max-w-3xl"><header className="mb-7 text-center"><p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-200">Activación de placa</p><h1 className="mt-2 text-3xl font-black tracking-tight">Protege lo importante</h1><p className="mt-2 text-sm text-zinc-400">Paso {step} de 3</p></header><section className="rounded-3xl border border-orange-brand/20 bg-[#14151a] p-5 sm:p-8">
    {error && <p role="alert" className="mb-5 rounded-2xl border border-red-400/25 bg-red-500/10 p-4 text-sm font-medium text-red-200">{error}</p>}
    {step === 1 && <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-200">Primer paso</p><h2 className="mt-1 text-2xl font-black">¿Qué deseas proteger?</h2><div className="mt-6 grid gap-3 sm:grid-cols-3">{Object.entries(PROFILE_TYPES).map(([tipo, label]) => <button key={tipo} type="button" onClick={() => selectType(tipo)} className="rounded-2xl border border-white/15 bg-white/[0.035] p-5 text-left transition hover:border-orange-brand/60 hover:bg-orange-brand/10"><span className="block text-base font-black">{label}</span><span className="mt-2 block text-sm text-zinc-400">Crear un perfil con contactos y datos esenciales.</span></button>)}</div></div>}
    {step === 2 && <div><div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-200">Paso 2</p><h2 className="mt-1 text-2xl font-black">Completa el perfil</h2></div><button type="button" onClick={() => setStep(1)} disabled={preparingPhoto || audioBusy} className="text-sm font-bold underline">Cambiar tipo</button></div><ProfileForm profile={profile} onChange={setProfile} photoPreview={photoPreview} onPhotoSelected={choosePhoto} onPhotoRemove={() => setPhotoPreview('')} audioUrl={audioPreview} onAudioSelected={setAudioFile} onAudioRemove={() => setAudioFile(null)} idPrefix="activation" onAudioBusyChange={setAudioBusy} disabled={busy || preparingPhoto} /><button type="button" onClick={goToPreview} disabled={preparingPhoto || audioBusy} className="mt-7 w-full rounded-xl bg-orange-brand transition hover:bg-orange-hover px-5 py-3.5 text-sm font-bold text-white">Ver ficha antes de activar</button></div>}
    {step === 3 && <div><div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-200">Paso 3</p><h2 className="mt-1 text-2xl font-black">Así se verá tu ficha pública</h2></div><button type="button" onClick={() => setStep(2)} className="text-sm font-bold underline">Volver a editar</button></div><div className="mx-auto max-w-xl"><PublicProfileCard profile={{ ...profile, foto_url: photoPreview, audio_url: audioPreview }} audioPreview={audioPreview} preview /></div><button type="button" onClick={activate} disabled={busy} className="mt-7 w-full rounded-xl bg-orange-brand transition hover:bg-orange-hover px-5 py-3.5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Activando…' : 'Confirmar y activar placa'}</button></div>}
  </section></div></main>;
}
