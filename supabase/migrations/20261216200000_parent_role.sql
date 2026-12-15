-- Group messaging app, task B.2. Design: .kiro/specs/messaging-app/design.md section 2.2.
-- The parent role, in a file of its own: a new enum value can't be used in the transaction that adds it.
alter type public.user_role add value if not exists 'parent';
