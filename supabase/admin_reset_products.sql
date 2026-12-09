-- Factory reset keeps the manufactured identity and PIN. Only the server can call it.
BEGIN;
CREATE OR REPLACE FUNCTION public.vigio_admin_reset_products(p_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE selected_count integer; reset_ids uuid[];
BEGIN
  IF p_ids IS NULL OR cardinality(p_ids) < 1 OR cardinality(p_ids) > 500
     OR array_position(p_ids, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'Invalid product selection';
  END IF;
  SELECT array_agg(DISTINCT x) INTO reset_ids FROM unnest(p_ids) AS x;
  -- Lock the same rows used by activation/profile updates before removing any data.
  PERFORM id FROM public.placas_vigio WHERE id = ANY(reset_ids) ORDER BY id FOR UPDATE;
  GET DIAGNOSTICS selected_count = ROW_COUNT;
  IF selected_count <> cardinality(reset_ids) THEN
    RAISE EXCEPTION 'Product selection changed; reload inventory';
  END IF;
  DELETE FROM public.perfiles_vigio WHERE placa_id = ANY(reset_ids);
  UPDATE public.placas_vigio
  SET estado = 'fabricada', owner_id = NULL, fecha_activacion = NULL,
      pin_usado = false, pin_fallos = 0, pin_bloqueado_hasta = NULL,
      datos_perfil = '{}'::jsonb, campos_visibles = '{}'::jsonb
  WHERE id = ANY(reset_ids);
  RETURN jsonb_build_object('count', selected_count, 'resetIds', to_jsonb(reset_ids));
END $$;
REVOKE ALL ON FUNCTION public.vigio_admin_reset_products(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vigio_admin_reset_products(uuid[]) TO service_role;
COMMIT;
