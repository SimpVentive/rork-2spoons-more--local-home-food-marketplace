-- Coordinates of the delivery address the buyer chose at checkout.
-- Null for pickup orders and for orders placed before this migration.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS delivery_lng DOUBLE PRECISION;
