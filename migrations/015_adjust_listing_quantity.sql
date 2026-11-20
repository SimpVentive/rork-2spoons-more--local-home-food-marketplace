-- Changes to a listing's total portions.
-- The listed total lives in public.food_listings.quantity (the column the app maps to
-- availableQuantity). Portions already sold are quantity - remaining_quantity, and that
-- amount is kept by adjusting remaining_quantity by the same change to the total.

CREATE OR REPLACE FUNCTION public.adjust_listing_quantity(p_listing_id uuid, p_new_total integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_remaining integer;
BEGIN
  IF p_new_total IS NULL OR p_new_total < 0 THEN
    RAISE EXCEPTION 'invalid_total' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id::text = auth.uid()::text
         AND p.is_admin = true
    )
    OR EXISTS (
      SELECT 1 FROM public.food_listings l
       WHERE l.id::text = p_listing_id::text
         AND l.seller_id::text = auth.uid()::text
    )
  ) THEN
    RAISE EXCEPTION 'not_listing_seller' USING ERRCODE = '42501';
  END IF;

  UPDATE public.food_listings
     SET quantity = p_new_total,
         remaining_quantity = remaining_quantity + (p_new_total - quantity)
   WHERE id::text = p_listing_id::text
     AND remaining_quantity + (p_new_total - quantity) >= 0
  RETURNING remaining_quantity INTO new_remaining;

  IF new_remaining IS NULL THEN
    RAISE EXCEPTION 'already_reserved' USING ERRCODE = 'P0001';
  END IF;

  RETURN new_remaining;
END;
$$;

-- release_stock caps at the current listed total, so it stays consistent with
-- adjust_listing_quantity.
CREATE OR REPLACE FUNCTION public.release_stock(p_listing_id uuid, p_qty integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count integer;
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN
    RETURN false;
  END IF;

  UPDATE public.food_listings
     SET remaining_quantity = remaining_quantity + p_qty
   WHERE id = p_listing_id
     AND remaining_quantity + p_qty <= quantity;

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_listing_quantity(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.adjust_listing_quantity(uuid, integer) TO authenticated;
