-- Atomic stock reservation for checkout.
-- The listings table is public.food_listings; the app reads and writes that table.

CREATE OR REPLACE FUNCTION public.reserve_stock(p_listing_id uuid, p_qty integer)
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
     SET remaining_quantity = remaining_quantity - p_qty
   WHERE id = p_listing_id
     AND remaining_quantity >= p_qty
     AND available_until > now()
     AND is_active = true
     AND is_approved = true;

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count > 0;
END;
$$;

-- Returns stock taken by reserve_stock. Capped at the listing's original quantity so a
-- release can never add more portions than the seller listed.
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

REVOKE ALL ON FUNCTION public.reserve_stock(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_stock(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reserve_stock(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_stock(uuid, integer) TO authenticated;
