class Sprite {
  constructor(w, h, pixels) {
    this.w = w;
    this.h = h;
    this.pixels = pixels; // 0-3
  }

  render(palette, scale = 1) {
    const c = document.createElement("canvas");
    c.width = this.w * scale;
    c.height = this.h * scale;

    const ctx = c.getContext("2d");

    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        let i = this.pixels[y * this.w + x];
        if (i > 0) {
          ctx.fillStyle = palette[i-1];
          ctx.fillRect(x * scale, y * scale, scale, scale);
        }
      }

    return c;
  }
}
