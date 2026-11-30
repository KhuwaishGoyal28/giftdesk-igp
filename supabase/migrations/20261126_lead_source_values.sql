-- Adds the "Direct" and "Social media" lead sources offered on the Add Lead form.
alter type public.lead_source add value if not exists 'direct';
alter type public.lead_source add value if not exists 'social_media';
