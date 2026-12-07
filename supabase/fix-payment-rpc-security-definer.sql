-- RAF Imóveis — secure transactional payment RPCs.
-- Applied to Supabase project aixydlwwmmcsvfiuqfvs during sandbox acceptance.
-- SECURITY DEFINER is required so the RPC can call private.is_raf_admin()
-- while retaining the explicit admin check in each function body.
alter function public.review_raf_payment_submission(uuid, text, date, text)
  security definer;
alter function public.void_raf_payment(uuid, text)
  security definer;
