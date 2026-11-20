-- A rated order group should produce one review, not one per dish.
-- The review for a group is written for its earliest order only; the other orders in
-- the group keep their rating and is_rated flag but do not add another review row.

CREATE OR REPLACE FUNCTION public.create_review_for_rated_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_rated IS TRUE AND OLD.is_rated IS DISTINCT FROM TRUE AND NEW.rating IS NOT NULL THEN
    INSERT INTO public.reviews (
      order_id,
      listing_id,
      buyer_id,
      seller_id,
      rating,
      comment,
      buyer_name,
      buyer_image,
      seller_name,
      dish_name
    )
    SELECT
      NEW.id::text,
      NEW.listing_id::text,
      NEW.buyer_id,
      NEW.seller_id,
      NEW.rating,
      COALESCE(NEW.review_comment, ''),
      NEW.buyer_name,
      p.avatar_url,
      NEW.seller_name,
      NEW.dish_name
    FROM public.profiles p
    WHERE p.id = NEW.buyer_id
      AND (
        NEW.order_group_id IS NULL
        OR NEW.id = (
          SELECT g.id
          FROM public.orders g
          WHERE g.order_group_id = NEW.order_group_id
          ORDER BY g.created_at, g.id
          LIMIT 1
        )
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.reviews r WHERE r.order_id = NEW.id::text
      );
  END IF;

  RETURN NEW;
END;
$$;
