import React, { useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { saveOwnedProfile } from '../lib/accountData';
import { PHOTO_BUCKET, preparePhoto, uploadVoiceAudio, deleteVoiceAudio } from '../lib/activationUtils';
import { normalizeProfile, toStoragePayload, validateProfile } from '../lib/profileSchema';
import { useAuth } from '../contexts/AuthContext';
import ProfileForm from './ProfileForm';

export default function OwnedProfileEditor({ product, onSaved, onCancel, initialAlert = null }) {
  const { user } = useAuth();
  const [form, setForm] = useState(() => normalizeProfile({ ...product.perfil, ...(initialAlert ? { estado_alerta: initialAlert } : {}) }, product.tipo || product.tipo_producto));
  const [newPhoto, setNewPhoto] = useState('');
  const [removePhoto, setRemovePhoto] = useState(false);
  const [audioFile, setAudioFile] = useState(null);
  const [removeAudio, setRemoveAudio] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const visiblePhoto = newPhoto || (removePhoto ? '' : form.foto_url);

  const choosePhoto = async event => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setPreparing(true); setError('');
    try { setNewPhoto(await preparePhoto(file)); setRemovePhoto(false); } catch (cause) { setError(cause.message); }
    finally { setPreparing(false); }
  };
  const save = async () => {
    if (lock.current || preparing || audioBusy) return;
    const validation = validateProfile(form);
    if (validation) { setError(validation); return; }
    lock.current = true; setSaving(true); setError(''); let uploadedAudioUrl = ''; let uploadedPhotoPath = ''; let profileSaved = false;
    try {
      const update = { ...form, foto_url: visiblePhoto };
      if (newPhoto) {
        const path = `${user.id}/${crypto.randomUUID()}.jpg`;
        const blob = await (await fetch(newPhoto)).blob();
        const { error: uploadError } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
        if (uploadError) throw new Error('No se pudo guardar la foto.');
        uploadedPhotoPath = path;
        update.foto_url = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
      }
      const previousAudio = form.audio_url || '';
      if (audioFile) { update.audio_url = await uploadVoiceAudio(supabase, user.id, audioFile); uploadedAudioUrl = update.audio_url; }
      if (removeAudio) update.audio_url = '';
      await saveOwnedProfile(supabase, product.id, toStoragePayload(update));
      profileSaved = true;
      if ((audioFile || removeAudio) && previousAudio) {
        try { await deleteVoiceAudio(supabase, previousAudio, user.id); }
        catch { console.warn('[Vigio] Perfil guardado; limpieza del audio anterior pendiente.'); }
      }
      if ((newPhoto || removePhoto) && form.foto_url) {
        try {
          const base = supabase.storage.from(PHOTO_BUCKET).getPublicUrl('').data.publicUrl;
          if (form.foto_url.startsWith(base)) {
            const oldPath = decodeURIComponent(form.foto_url.slice(base.length));
            if (oldPath.startsWith(`${user.id}/`)) await supabase.storage.from(PHOTO_BUCKET).remove([oldPath]);
          }
        } catch { console.warn('[Vigio] Perfil guardado; limpieza de foto anterior pendiente.'); }
      }
      await onSaved();
    } catch (cause) {
      if (uploadedAudioUrl && !profileSaved) { try { await deleteVoiceAudio(supabase, uploadedAudioUrl, user.id); } catch { /* conserva error */ } }
      if (uploadedPhotoPath && !profileSaved) { try { await supabase.storage.from(PHOTO_BUCKET).remove([uploadedPhotoPath]); } catch { /* conserva error */ } }
      setError(cause.message || 'No se pudieron guardar los cambios.');
    } finally { lock.current = false; setSaving(false); }
  };

  return <section className="rounded-3xl border border-orange-brand/20 bg-[#14151a] p-5 text-white shadow-xl shadow-black/20 sm:p-7">
    <h3 className="mb-2 text-xl font-bold">{initialAlert === 'lost' ? 'Reportar extravío' : initialAlert === 'safe' ? 'Marcar a salvo' : 'Editar datos del perfil'}</h3>
    <p className="mb-5 text-sm leading-relaxed text-zinc-400">{initialAlert ? 'Revisa el estado y los contactos. El cambio se aplicará a la ficha pública al pulsar Guardar cambios.' : 'Actualiza los datos y pulsa Guardar cambios para que aparezcan en la ficha pública.'}</p>
    {error && <p role="alert" className="mb-5 rounded-xl border border-red-400/25 bg-red-500/10 p-4 text-sm text-red-200">{error}</p>}
    {preparing && <p role="status" className="mb-4 text-sm text-zinc-400">Preparando foto…</p>}
    <ProfileForm profile={form} onChange={setForm} photoPreview={visiblePhoto} onPhotoSelected={choosePhoto} onPhotoRemove={() => { setNewPhoto(''); setRemovePhoto(true); }} audioUrl={removeAudio ? '' : (audioFile ? '' : form.audio_url)} onAudioSelected={file => { setAudioFile(file); setRemoveAudio(false); }} onAudioRemove={() => { setAudioFile(null); setRemoveAudio(true); }} disabled={saving || preparing} onAudioBusyChange={setAudioBusy} idPrefix={`profile-${product.id}`} />
    <div className="mt-7 flex flex-wrap gap-3"><button type="button" onClick={save} disabled={saving || preparing || audioBusy} className="rounded-xl bg-orange-brand px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-hover disabled:opacity-60">{saving ? 'Guardando…' : 'Guardar cambios'}</button><button type="button" onClick={onCancel} disabled={saving} className="rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-bold text-zinc-200 transition hover:bg-white/10">Cancelar</button></div>
  </section>;
}
