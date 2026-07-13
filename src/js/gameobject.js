class GameObject {
  constructor(x, y, sprite, palette) {
    this.canvas = sprite.render(palette, 10);

    this.w = this.canvas.width;
    this.h = this.canvas.height;

    this.x = x;
    this.y = y;
  }

  draw(ctx) {
    ctx.drawImage(this.canvas, this.x, this.y);
  }

  update(dt) {}
}
