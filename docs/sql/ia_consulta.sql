-- Asistente IA del sistema: consultas de SOLO LECTURA.
-- Aplicada en Supabase como migración "ia_consulta_solo_lectura".
-- Capas: rol sin permisos de escritura + validación de la sentencia + timeout
-- + llamada por GET (PostgREST usa transacción READ ONLY) + solo usuarios con sesión.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'ia_lectura') then
    create role ia_lectura nologin;
  end if;
end $$;

grant ia_lectura to postgres;

grant usage on schema public to ia_lectura;
grant select on public.ordenes, public.pagos, public.lotes_pedido, public.documentos_proveedor to ia_lectura;
-- clientes sin la columna token (enlace privado de "mis pedidos")
grant select (id, nombre, whatsapp, notas, created_at, fundador) on public.clientes to ia_lectura;

-- RLS: el rol necesita su propia política de lectura
create policy ia_lectura_select on public.ordenes for select to ia_lectura using (true);
create policy ia_lectura_select on public.pagos for select to ia_lectura using (true);
create policy ia_lectura_select on public.lotes_pedido for select to ia_lectura using (true);
create policy ia_lectura_select on public.documentos_proveedor for select to ia_lectura using (true);
create policy ia_lectura_select on public.clientes for select to ia_lectura using (true);

create or replace function public.ia_consulta(sql text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  q text := regexp_replace(coalesce(sql, ''), ';\s*$', '');
  resultado jsonb;
begin
  if q !~* '^\s*(select|with)\s' then
    raise exception 'Solo se permiten consultas SELECT';
  end if;
  if position(';' in q) > 0 then
    raise exception 'Solo se permite una consulta por vez';
  end if;
  -- Tiempo máximo: el statement_timeout del rol authenticated de Supabase (8s);
  -- un set_config acá no afectaría a la sentencia que ya está corriendo.
  execute format(
    'select coalesce(jsonb_agg(t), ''[]''::jsonb) from (select * from (%s) q limit 500) t', q
  ) into resultado;
  return resultado;
end;
$$;

-- Cambiar el dueño exige CREATE en el esquema; se da y se quita enseguida.
grant create on schema public to ia_lectura;
alter function public.ia_consulta(text) owner to ia_lectura;
revoke create on schema public from ia_lectura;
revoke all on function public.ia_consulta(text) from public, anon;
grant execute on function public.ia_consulta(text) to authenticated;
