export async function resize(file: File) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw Error('Choose a JPEG, PNG or WebP image under 8 MB.');
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 240;
  const side = Math.min(bitmap.width, bitmap.height);
  canvas
    .getContext('2d')!
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      240,
      240,
    );
  bitmap.close();
  return canvas.toDataURL('image/webp', 0.88);
}
