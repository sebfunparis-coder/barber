-- T09 (audit technique 2026-07-27) : ces fonctions `security definer` n'avaient
-- aucun `revoke` explicite — elles ne sont censées être appelées que par les
-- triggers de la migration 0017, jamais directement via l'API REST. On
-- durcit explicitement plutôt que de compter sur la config par défaut du
-- projet Supabase (qui revoke déjà `execute` de `public` par défaut, mais ça
-- n'était jamais vérifié ni posé en dur dans les migrations elles-mêmes).

revoke execute on function public.envoyer_notification_push(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.notifier_nouvelle_reservation() from public, anon, authenticated;
revoke execute on function public.notifier_changement_statut_reservation() from public, anon, authenticated;
