-- Vigio: contrato único para perfiles de mascota, persona u objeto.
-- Aplicar primero en TESTING y, tras validar, en PRODUCCIÓN.
BEGIN;

ALTER TABLE public.perfiles_vigio
  ADD COLUMN IF NOT EXISTS contacto_principal_relacion text,
  ADD COLUMN IF NOT EXISTS contacto_alternativo_relacion text;

ALTER TABLE public.placas_vigio
  ADD COLUMN IF NOT EXISTS pin_fallos integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pin_bloqueado_hasta timestamptz;

CREATE OR REPLACE FUNCTION public.vigio_activar_placa_interna(p_token text, p_pin text, p_perfil jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  plate public.placas_vigio%ROWTYPE;
  data jsonb := coalesce(p_perfil, '{}'::jsonb);
  selected_type text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'Inicia sesión para activar el producto.'); END IF;
  SELECT * INTO plate FROM public.placas_vigio WHERE token = p_token FOR UPDATE;
  IF NOT FOUND OR plate.estado <> 'fabricada' OR plate.pin_usado OR plate.pin_activacion <> p_pin THEN
    RETURN jsonb_build_object('ok', false, 'error', 'El PIN ya no está disponible.');
  END IF;
  selected_type := data->>'tipo';
  IF selected_type NOT IN ('mascota', 'persona', 'objeto') OR nullif(trim(data->>'nombre'), '') IS NULL OR nullif(trim(data->>'contacto_principal_telefono'), '') IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Completa el tipo, nombre y teléfono principal.');
  END IF;
  INSERT INTO public.perfiles_vigio (placa_id, owner_id, nombre, categoria, raza_o_modelo, foto_url, audio_url, telefono_contacto, whatsapp_contacto, nombre_contacto, ciudad, comentarios_adicionales, segundo_contacto_nombre, segundo_contacto_telefono, estado_alerta)
  VALUES (plate.id, auth.uid(), data->>'nombre', selected_type, nullif(data->>'raza', ''), nullif(data->>'foto_url', ''), nullif(data->>'audio_url', ''), data->>'contacto_principal_telefono', data->>'contacto_principal_telefono', nullif(data->>'contacto_principal_nombre', ''), nullif(data->>'direccion', ''), nullif(data->>'nota', ''), nullif(data->>'contacto_alternativo_nombre', ''), nullif(data->>'contacto_alternativo_telefono', ''), coalesce(nullif(data->>'estado_alerta', ''), 'safe'));
  UPDATE public.placas_vigio SET estado = 'activada', owner_id = auth.uid(), fecha_activacion = now(), pin_usado = true, datos_perfil = data, campos_visibles = coalesce(data->'campos_visibles', '{}'::jsonb), pin_fallos = 0, pin_bloqueado_hasta = NULL WHERE id = plate.id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- La fuente completa de verdad es placas_vigio.datos_perfil. Las columnas de
-- perfiles_vigio se actualizan como índices legibles y de compatibilidad.
CREATE OR REPLACE FUNCTION public.vigio_actualizar_perfil(p_placa_id uuid, p_datos jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  profile_id uuid;
  data jsonb := coalesce(p_datos, '{}'::jsonb);
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Inicia sesión para editar el producto.');
  END IF;
  IF coalesce(data->>'tipo', '') NOT IN ('mascota', 'persona', 'objeto') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Tipo de perfil inválido.');
  END IF;
  IF nullif(trim(data->>'nombre'), '') IS NULL OR nullif(trim(data->>'contacto_principal_telefono'), '') IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Completa el nombre y el teléfono principal.');
  END IF;

  SELECT pr.id INTO profile_id
  FROM public.placas_vigio p
  JOIN public.perfiles_vigio pr ON pr.placa_id = p.id
  WHERE p.id = p_placa_id AND p.owner_id = auth.uid() AND pr.owner_id = auth.uid()
  FOR UPDATE OF pr;
  IF profile_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Producto no disponible en tu cuenta.');
  END IF;

  UPDATE public.perfiles_vigio SET
    nombre = data->>'nombre', categoria = data->>'tipo',
    raza_o_modelo = nullif(data->>'raza', ''), foto_url = nullif(data->>'foto_url', ''),
    audio_url = nullif(data->>'audio_url', ''),
    nombre_contacto = nullif(data->>'contacto_principal_nombre', ''),
    telefono_contacto = nullif(data->>'contacto_principal_telefono', ''),
    whatsapp_contacto = nullif(data->>'contacto_principal_telefono', ''),
    segundo_contacto_nombre = nullif(data->>'contacto_alternativo_nombre', ''),
    segundo_contacto_telefono = nullif(data->>'contacto_alternativo_telefono', ''),
    contacto_principal_relacion = nullif(data->>'contacto_principal_relacion', ''),
    contacto_alternativo_relacion = nullif(data->>'contacto_alternativo_relacion', ''),
    ciudad = nullif(data->>'direccion', ''),
    alergias = nullif(data->>'alergias', ''),
    cuidados_especiales = nullif(coalesce(data->>'cuidados', data->>'instrucciones'), ''),
    comentarios_adicionales = nullif(data->>'nota', ''),
    edad = nullif(data->>'edad', ''), tipo_sanguineo = nullif(data->>'grupo_sanguineo', ''),
    enfermedades_condicion = nullif(data->>'condiciones', ''),
    estado_alerta = coalesce(nullif(data->>'estado_alerta', ''), 'safe'), updated_at = now()
  WHERE id = profile_id;

  UPDATE public.placas_vigio
  SET datos_perfil = data,
      campos_visibles = coalesce(data->'campos_visibles', campos_visibles)
  WHERE id = p_placa_id AND owner_id = auth.uid();
  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.vigio_actualizar_perfil(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vigio_actualizar_perfil(uuid, jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
