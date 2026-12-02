-- Preserve the current production function and its authorization checks.
BEGIN;
CREATE OR REPLACE FUNCTION public.vigio_actualizar_perfil(p_placa_id uuid, p_datos jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE profile_id uuid; plate_estado text;
BEGIN
 SELECT p.estado,pr.id INTO plate_estado,profile_id FROM public.placas_vigio p LEFT JOIN public.perfiles_vigio pr ON pr.placa_id=p.id
 WHERE p.id=p_placa_id AND auth.uid() IS NOT NULL AND p.owner_id=auth.uid() AND (pr.owner_id IS NULL OR pr.owner_id=auth.uid()) FOR UPDATE OF p;
 IF plate_estado IS NULL OR (profile_id IS NULL AND plate_estado <> 'sin_datos') THEN RETURN jsonb_build_object('ok',false,'error','Producto no disponible en tu cuenta.'); END IF;
 IF nullif(trim(p_datos->>'nombre'),'') IS NULL OR nullif(trim(p_datos->>'telefono_contacto'),'') IS NULL THEN
   RETURN jsonb_build_object('ok',false,'error','Completa el nombre y el teléfono de contacto.');
 END IF;
 IF profile_id IS NULL THEN
   INSERT INTO public.perfiles_vigio(placa_id,owner_id,nombre,categoria,telefono_contacto,whatsapp_contacto,nombre_contacto,estado_alerta)
   VALUES(p_placa_id,auth.uid(),trim(p_datos->>'nombre'),coalesce(nullif(p_datos->>'categoria',''),'mascota'),trim(p_datos->>'telefono_contacto'),coalesce(nullif(p_datos->>'whatsapp_contacto',''),trim(p_datos->>'telefono_contacto')),coalesce(nullif(trim(p_datos->>'nombre_contacto'),''),'Propietario'),'safe') RETURNING id INTO profile_id;
 END IF;
 UPDATE public.perfiles_vigio SET nombre=trim(p_datos->>'nombre'), nombre_contacto=coalesce(nullif(trim(p_datos->>'nombre_contacto'),''),nombre_contacto),
   telefono_contacto=trim(p_datos->>'telefono_contacto'), whatsapp_contacto=coalesce(nullif(p_datos->>'whatsapp_contacto',''),trim(p_datos->>'telefono_contacto')),
   ciudad=p_datos->>'ciudad', raza_o_modelo=p_datos->>'raza_o_modelo', foto_url=p_datos->>'foto_url', mensaje_auxilio=p_datos->>'mensaje_auxilio',
   alergias=p_datos->>'alergias', cuidados_especiales=p_datos->>'cuidados_especiales', edad=p_datos->>'edad', comentarios_adicionales=p_datos->>'comentarios_adicionales',
   mensaje_voz_url=p_datos->>'mensaje_voz_url', tipo_sanguineo=p_datos->>'tipo_sanguineo', enfermedades_condicion=p_datos->>'enfermedades_condicion',
   nacionalidad=p_datos->>'nacionalidad', destino=p_datos->>'destino', estado_alerta=coalesce(nullif(p_datos->>'estado_alerta',''),'safe'), updated_at=now()
 WHERE id=profile_id;
 UPDATE public.placas_vigio SET estado='activada' WHERE id=p_placa_id AND estado='sin_datos';

 -- Keep the complete public/account profile synchronized after the existing
 -- ownership and validation checks have succeeded. Older clients still send
 -- historical column names, so map their supplied values to canonical keys.
 UPDATE public.placas_vigio SET datos_perfil = coalesce(datos_perfil, '{}'::jsonb)
   || jsonb_strip_nulls(jsonb_build_object(
     'tipo', coalesce(p_datos->>'tipo', p_datos->>'categoria'),
     'contacto_principal_nombre', coalesce(p_datos->>'contacto_principal_nombre', p_datos->>'nombre_contacto'),
     'contacto_principal_telefono', coalesce(p_datos->>'contacto_principal_telefono', p_datos->>'telefono_principal', p_datos->>'telefono_contacto'),
     'contacto_alternativo_nombre', coalesce(p_datos->>'contacto_alternativo_nombre', p_datos->>'segundo_contacto_nombre'),
     'contacto_alternativo_telefono', coalesce(p_datos->>'contacto_alternativo_telefono', p_datos->>'telefono_alternativo', p_datos->>'segundo_contacto_telefono'),
     'grupo_sanguineo', coalesce(p_datos->>'grupo_sanguineo', p_datos->>'tipo_sanguineo'),
     'audio_url', coalesce(p_datos->>'audio_url', p_datos->>'mensaje_voz_url'),
     'condiciones', coalesce(p_datos->>'condiciones', p_datos->>'enfermedades_condicion'),
     'direccion', coalesce(p_datos->>'direccion', p_datos->>'ciudad')
   )) || coalesce(p_datos, '{}'::jsonb)
 WHERE id = p_placa_id AND owner_id = auth.uid();
 RETURN jsonb_build_object('ok',true);
END $function$
;
NOTIFY pgrst, 'reload schema';
COMMIT;
