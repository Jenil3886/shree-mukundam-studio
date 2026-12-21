export async function printNamedDocument(filename: string) {
  await document.fonts.ready;
  await Promise.all(
    Array.from(document.querySelectorAll<HTMLImageElement>('.document-paper img'),
      (image) => image.decode()),
  );
  const previousTitle = document.title;
  document.title = filename.replace(/\.pdf$/i, '');
  const restore = () => { document.title = previousTitle; };
  window.addEventListener('afterprint', restore, { once: true });
  try {
    window.print();
  } catch (error) {
    window.removeEventListener('afterprint', restore);
    restore();
    throw error;
  }
}
