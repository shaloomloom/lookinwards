// Safari may return PNG when asked for WebP. Accept its actual output format.
export function encodeBubble(source, createCanvas = () => document.createElement('canvas')) {
  for (const size of [192, 160, 128, 96, 64, 48, 32]) {
    const canvas = createCanvas();
    canvas.width = canvas.height = size;
    canvas.getContext('2d').drawImage(source, 0, 0, size, size);
    for (const quality of [0.85, 0.65, 0.4]) {
      const data = canvas.toDataURL('image/webp', quality);
      if (/^data:image\/(webp|png);base64,/.test(data) && data.length <= 22000) return data;
      if (data.startsWith('data:image/png;')) break; // PNG ignores quality; resize instead.
    }
  }
  throw Error('Your browser could not save this image. Please try opening the photo again.');
}
