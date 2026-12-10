-- Keep request-photo uploads private and allow Android HEIF/HEIC camera formats.
update storage.buckets
set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif'],
    file_size_limit = 5242880,
    public = false
where id = 'service-request-photos';
