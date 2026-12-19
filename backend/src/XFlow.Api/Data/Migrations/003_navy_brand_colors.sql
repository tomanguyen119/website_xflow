-- Brand refresh (navy #0B1F4B primary, blue #2563EB, cyan #06B6D4): update accent colours of seeded items
-- that still carry the previous palette. Colours an editor changed to something else are left alone.
UPDATE ContentItems SET Color = '#0B1F4B' WHERE Color = '#0B3D91';
UPDATE ContentItems SET Color = '#06B6D4' WHERE Color = '#00C2FF';
UPDATE ContentItems SET Color = '#0891B2' WHERE Color = '#00A3D9';
