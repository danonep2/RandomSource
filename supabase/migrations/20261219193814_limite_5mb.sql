-- Limite de 5 MB por arquivo, igual a MAX_IMAGE_BYTES em src/lib/rules.ts.
update storage.buckets set file_size_limit = 5242880 where id = 'images';
