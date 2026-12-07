function invalid() {
  throw Object.assign(Error('Choose a valid inventory photo and try again.'), {status:422});
}

function jpeg(value, limit) {
  if (typeof value !== 'string' || value.length > Math.ceil(limit/3)*4 || !value.startsWith('/9j/')) invalid();
  const bytes = Buffer.from(value, 'base64');
  if (bytes.length > limit || bytes.toString('base64') !== value || bytes.readUInt16BE(bytes.length-2) !== 0xffd9) invalid();
  return bytes;
}

export async function saveItemPhoto(client, previous, next, photo) {
  const versions = new Map(previous.items.map(item => [item.id, item.photoVersion]));
  const changed = next.items.filter(item => item.photoVersion !== versions.get(item.id));
  if (!photo && !changed.length) return;
  if (!photo || changed.length !== 1 || changed[0].id !== photo.item ||
      changed[0].photoVersion !== photo.version || !/^[a-f0-9-]{36}$/.test(photo.version)) invalid();
  await client.query(
    'INSERT INTO crm_item_photos(item,version,image,thumbnail) VALUES ($1,$2,$3,$4) ON CONFLICT(item) DO UPDATE SET version=EXCLUDED.version,image=EXCLUDED.image,thumbnail=EXCLUDED.thumbnail',
    [photo.item, photo.version, jpeg(photo.image, 256000), jpeg(photo.thumbnail, 16000)]
  );
}
