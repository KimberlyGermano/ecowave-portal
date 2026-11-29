-- EcoWave: comandos de coleta de dados; nao liga/desliga hardware.
-- Execute uma vez no SQL Editor do Supabase.
CREATE TABLE IF NOT EXISTS public.controle_remoto (
  dispositivo_id text PRIMARY KEY REFERENCES public.dispositivos(id),
  fluxo_ativo boolean NOT NULL DEFAULT true,
  versao bigint NOT NULL DEFAULT 0,
  confirmada_versao bigint NOT NULL DEFAULT 0,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  confirmado_em timestamptz,
  atualizado_por text,
  erro text
);
ALTER TABLE public.controle_remoto ENABLE ROW LEVEL SECURITY;
-- Nao criar policies publicas; somente o backend e gateway com chave de servidor.
INSERT INTO public.controle_remoto (dispositivo_id, fluxo_ativo, atualizado_por)
VALUES ('RUIDO_01',true,'sistema'), ('RASTREADOR_01',true,'sistema')
ON CONFLICT (dispositivo_id) DO NOTHING;
-- RASTREADOR_02 esta desabilitado por falha eletrica de alimentacao.
