import React, { useState, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import VigioActivationForm from '../components/VigioActivationForm';
import { supabase } from '../lib/supabaseClient';

function ActivationSteps({ token }) {
 const [validated, setValidated] = useState(() => /^\d{6}$/.test(sessionStorage.getItem('vigio_pending_pin_' + token) || ''));
 const [pin, setPin] = useState('');
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const locked = useRef(false);
 const validatePin = async event => {
  event.preventDefault();
  if (locked.current) return;
  setError('');
  if (!/^\d{6}$/.test(pin)) { setError('Ingresa los 6 dígitos del PIN de tu empaque.'); return; }
  locked.current = true; setBusy(true);
  try {
   const { data: { session } } = await supabase.auth.getSession();
   const response = await fetch('/api/vigio-pin-activation', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Vigio-Request': 'pin-activation', Authorization: 'Bearer ' + (session?.access_token || '') }, body: JSON.stringify({ pin }) });
   const data = await response.json().catch(() => null);
   if (!response.ok || !data?.ok) {
    const remaining = Number.isInteger(data?.attempts_left) ? ` Te quedan ${data.attempts_left} intento(s).` : '';
    throw new Error((data?.error || 'No se pudo validar el PIN. Intenta nuevamente.') + remaining);
   }
   if (data.token !== token) throw new Error('Ese PIN corresponde a otro producto. Usa el PIN del empaque de la placa o pulsera que acabas de escanear.');
   sessionStorage.setItem('vigio_pending_pin_' + token, pin);
   if (data.tipo_producto) sessionStorage.setItem('vigio_pending_type_' + token, data.tipo_producto);
   setPin(''); setValidated(true);
  } catch (cause) { setError(cause.message || 'No se pudo validar el PIN. Intenta nuevamente.'); }
  finally { locked.current = false; setBusy(false); }
 };
 if (validated) return <VigioActivationForm token={token} />;
 return <section className="min-h-[70vh] bg-[#09090b] px-4 py-10 text-white sm:py-14"><div className="mx-auto max-w-lg">
  <Link to={'/p/' + encodeURIComponent(token)} className="text-sm text-zinc-400 hover:text-white">← Volver a mi producto</Link>
  <div className="mt-6 rounded-3xl border border-white/10 bg-[#141416] p-6 sm:p-8">
   <p className="text-xs font-bold uppercase tracking-wider text-orange-brand">Tu cuenta está lista</p>
   <h1 className="mt-2 text-3xl font-black">Ingresa tu PIN</h1>
   <p className="mt-3 text-sm leading-relaxed text-zinc-400">Lo encontrarás en el empaque de tu producto. Son 6 dígitos y sirven para vincularlo a tu cuenta.</p>
   <form onSubmit={validatePin} className="mt-6 space-y-5">
    <div><label htmlFor="scanned-product-pin" className="mb-2 block text-sm font-semibold">PIN de activación</label><input id="scanned-product-pin" type="text" inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={event => setPin(event.target.value.replace(/\D/g, ''))} disabled={busy} aria-describedby={error ? 'scanned-pin-error' : undefined} aria-invalid={Boolean(error)} className="w-full rounded-xl border border-white/15 bg-black/30 p-4 text-center text-2xl tracking-[0.3em] focus:border-orange-brand focus:outline-none" placeholder="6 dígitos" /></div>
    {error && <p id="scanned-pin-error" role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    <button disabled={busy} className="w-full rounded-xl bg-orange-brand px-5 py-4 font-bold hover:bg-orange-hover disabled:opacity-50">{busy ? 'Comprobando PIN…' : 'Continuar al perfil'}</button>
   </form>
   <p className="mt-5 text-center text-xs leading-relaxed text-zinc-500">Después podrás completar y revisar la ficha antes de activarla.</p>
  </div>
 </div></section>;
}

export default function ActivateProductPage(){
 const {token=''}=useParams();
 if(!/^[a-zA-Z0-9_-]{6,50}$/.test(token)) return <Navigate to="/panel" replace/>;
 return <ActivationSteps key={token} token={token}/>;
}
