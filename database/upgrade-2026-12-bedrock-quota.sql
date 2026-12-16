-- One-time upgrade for an existing durable quota database: allow a separate
-- 'bedrock' budget (Amazon Bedrock). Run once before the server is configured
-- with Bedrock. Existing budgets and usage are not touched; nothing is deleted.
BEGIN;
ALTER TABLE bursyar_quota.budgets DROP CONSTRAINT budgets_provider_check;
ALTER TABLE bursyar_quota.budgets ADD CONSTRAINT budgets_provider_check CHECK(provider IN ('meta','gemini','self_hosted','groq','bedrock'));
CREATE OR REPLACE FUNCTION public.bursyar_quota_initialize(p_provider text,p_limits jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE k text; registered jsonb;
BEGIN
 IF p_provider IS NULL OR p_provider NOT IN ('meta','gemini','self_hosted','groq','bedrock') OR p_limits IS NULL OR jsonb_typeof(p_limits)!='object' THEN RAISE EXCEPTION 'Invalid quota configuration'; END IF;
 FOREACH k IN ARRAY ARRAY['userMinute','userDay','globalDay','lifetimeUnits'] LOOP
  IF NOT p_limits ? k OR jsonb_typeof(p_limits->k)!='number' OR (p_limits->>k)::numeric < 1 OR (p_limits->>k)::numeric > 9007199254740991 OR trunc((p_limits->>k)::numeric)!=(p_limits->>k)::numeric THEN RAISE EXCEPTION 'Invalid quota limits'; END IF;
 END LOOP;
 INSERT INTO bursyar_quota.budgets(provider,limits) VALUES(p_provider,p_limits) ON CONFLICT(provider) DO NOTHING;
 SELECT limits INTO registered FROM bursyar_quota.budgets WHERE provider=p_provider;
 IF registered!=p_limits THEN RAISE EXCEPTION 'Registered quota limits differ; administrative review required'; END IF;
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.bursyar_quota_initialize(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bursyar_quota_initialize(text,jsonb) TO service_role;
COMMIT;
