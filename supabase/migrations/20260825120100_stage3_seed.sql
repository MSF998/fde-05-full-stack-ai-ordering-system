-- Seed data for Stage 3 — same values as Stage 2's config/settings.py and
-- data/*.txt, now living in the database. See docs/stage3-lld.md §1.

-- ----------------------------------------------------------------------
-- settings — Stage 2 defaults, now DB-editable from the admin dashboard.
-- ----------------------------------------------------------------------
insert into settings (key, value) values
  ('discount_threshold', '5'),
  ('discount_rate',      '0.10'),
  ('gst_rate',           '0.18'),
  ('line_qty_max',       '10'),
  ('total_qty_max',      '10'),
  ('topping_qty_min',    '0'),
  ('topping_qty_max',    '5')
on conflict (key) do nothing;

-- ----------------------------------------------------------------------
-- menu_items — same items/prices as data/Types_of_Base.txt,
-- Types_of_Pizza.txt, Types_of_Toppings.txt (Stage 2's shipped menu).
-- ----------------------------------------------------------------------

-- bases (data/Types_of_Base.txt)
insert into menu_items (category, name, price) values
  ('base', 'Thin Crust',   149.00),
  ('base', 'Thick Crust',  179.00),
  ('base', 'Cheese Burst', 229.00),
  ('base', 'Whole Wheat',  159.00),
  ('base', 'Multigrain',   169.00);

-- pizzas (data/Types_of_Pizza.txt)
insert into menu_items (category, name, price) values
  ('pizza', 'Margherita',         299.00),
  ('pizza', 'Chicago Deep Dish',  349.00),
  ('pizza', 'Greek Mediterranean',329.00),
  ('pizza', 'California Veggie',  339.00),
  ('pizza', 'Farm House',         319.00),
  ('pizza', 'Pepperoni Classic',  369.00),
  ('pizza', 'BBQ Chicken',        379.00),
  ('pizza', 'Paneer Tikka',       349.00);

-- toppings (data/Types_of_Toppings.txt)
insert into menu_items (category, name, price) values
  ('topping', 'Black Olives',       49.00),
  ('topping', 'Extra Cheese',       69.00),
  ('topping', 'Button Mushrooms',   49.00),
  ('topping', 'Green Peppers',      39.00),
  ('topping', 'Jalapenos',          39.00),
  ('topping', 'Sun-Dried Tomatoes', 59.00),
  ('topping', 'Caramelised Onions', 49.00),
  ('topping', 'Sweet Corn',         39.00),
  ('topping', 'Roasted Garlic',     49.00),
  ('topping', 'Peri-Peri Drizzle',  59.00);

-- ----------------------------------------------------------------------
-- admins — empty on purpose. Add the owner's Supabase Auth email here
-- (or via the Supabase dashboard's table editor) once that account
-- exists — there is no default admin, by design.
-- Example: insert into admins (email) values ('rajan@slicematic.in');
-- ----------------------------------------------------------------------
