const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function readImage(file) {
  if (!allowed.includes(file.type)) return Promise.reject(new Error('Choose a JPEG, PNG, WebP, or GIF image.'));
  if (file.size > 5 * 1024 * 1024) return Promise.reject(new Error('Image must be 5 MB or smaller.'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.onload = () => resolve({ name: file.name, mimeType: file.type, data: reader.result });
    reader.readAsDataURL(file);
  });
}
