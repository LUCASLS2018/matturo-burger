ALTER TABLE public.matturo_loyalty_movements ALTER COLUMN order_id DROP NOT NULL;
ALTER TABLE public.matturo_loyalty_movements ADD COLUMN manual_actor_id uuid, ADD COLUMN manual_reason text, ADD COLUMN manual_request_id uuid UNIQUE;
ALTER TABLE public.matturo_loyalty_movements ADD CONSTRAINT matturo_manual_credit_metadata CHECK (order_id IS NOT NULL OR (kind='earn' AND points>0 AND manual_actor_id IS NOT NULL AND manual_request_id IS NOT NULL AND length(trim(manual_reason)) BETWEEN 1 AND 250));
CREATE FUNCTION public.matturo_credit_manual_points(p_phone text,p_points integer,p_reason text,p_request_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.matturo_loyalty_wallets; m public.matturo_loyalty_movements; phone_key text;
BEGIN
 IF NOT public.matturo_has_role('admin') THEN RAISE EXCEPTION 'Acesso reservado ao administrador'; END IF;
 phone_key := public.matturo_loyalty_phone(p_phone);
 IF phone_key IS NULL OR phone_key !~ '^\+[1-9][0-9]{7,14}$' OR p_points IS NULL OR p_points < 1 OR p_points > 1000000 OR p_request_id IS NULL OR p_reason IS NULL OR length(trim(p_reason)) NOT BETWEEN 1 AND 250 THEN RAISE EXCEPTION 'Dados de atribuição inválidos'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 SELECT * INTO m FROM public.matturo_loyalty_movements WHERE manual_request_id=p_request_id;
 IF FOUND THEN
  SELECT * INTO w FROM public.matturo_loyalty_wallets WHERE id=m.wallet_id;
  IF w.phone<>phone_key OR m.points<>p_points OR m.manual_reason<>trim(p_reason) OR m.manual_actor_id<>auth.uid() THEN RAISE EXCEPTION 'Referência de atribuição já utilizada'; END IF;
  RETURN w.balance;
 END IF;
 INSERT INTO public.matturo_loyalty_wallets(phone) VALUES(phone_key) ON CONFLICT(phone) DO NOTHING;
 SELECT * INTO w FROM public.matturo_loyalty_wallets WHERE phone=phone_key FOR UPDATE;
 INSERT INTO public.matturo_loyalty_movements(wallet_id,order_id,kind,points,manual_actor_id,manual_reason,manual_request_id) VALUES(w.id,NULL,'earn',p_points,auth.uid(),trim(p_reason),p_request_id);
 UPDATE public.matturo_loyalty_wallets SET balance=balance+p_points WHERE id=w.id RETURNING balance INTO w.balance;
 RETURN w.balance;
END $$;
REVOKE ALL ON FUNCTION public.matturo_credit_manual_points(text,integer,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.matturo_credit_manual_points(text,integer,text,uuid) TO authenticated;