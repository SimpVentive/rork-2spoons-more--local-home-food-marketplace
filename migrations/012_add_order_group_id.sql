-- Groups the orders created from one cart so the app can show them together.
-- Orders placed before this migration keep a NULL group id and are shown individually.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS order_group_id UUID;

CREATE INDEX IF NOT EXISTS idx_orders_order_group_id
  ON public.orders (order_group_id)
  WHERE order_group_id IS NOT NULL;
