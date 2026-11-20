/** @format */

// x, y is the world (island) position of the sprite's centre. The sprite is drawn at a fixed size.
class GameObject {
	constructor(x, y, sprite, palette) {
		this.canvas = sprite.render(palette, 10);

		this.w = this.canvas.width;
		this.h = this.canvas.height;

		this.x = x;
		this.y = y;
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y);
		ctx.drawImage(this.canvas, Math.round(sx - this.w / 2), Math.round(sy - this.h / 2));
	}

	update(dt) {}
}
