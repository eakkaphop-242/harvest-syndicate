import Phaser from "phaser";

export class LoginScene extends Phaser.Scene {
  private sky!: Phaser.GameObjects.Rectangle;
  private ground!: Phaser.GameObjects.Rectangle;
  private sun!: Phaser.GameObjects.Arc;
  private clouds!: Phaser.GameObjects.Graphics;
  private hills!: Phaser.GameObjects.Graphics;
  private fields!: Phaser.GameObjects.Graphics;
  private grass!: Phaser.GameObjects.Graphics;
  private paths!: Phaser.GameObjects.Graphics;
  private buildings: Array<{ image: Phaser.GameObjects.Image; x: number; y: number; scale: number }> = [];
  private trees: Array<{ image: Phaser.GameObjects.Image; x: number; y: number; scale: number }> = [];
  private bushes: Array<{ image: Phaser.GameObjects.Image; x: number; y: number; scale: number }> = [];
  private pines: Array<{ image: Phaser.GameObjects.Image; x: number; y: number; scale: number }> = [];

  constructor() {
    super("LoginScene");
  }

  preload() {
    this.load.spritesheet("login-house", "/game/sprites/buildings/player-house.png", { frameWidth: 160, frameHeight: 160 });
    this.load.spritesheet("login-seed-shop", "/game/sprites/buildings/seed-shop.png", { frameWidth: 160, frameHeight: 160 });
    this.load.spritesheet("login-town-hall", "/game/sprites/buildings/town-hall.png", { frameWidth: 320, frameHeight: 320 });
    this.load.spritesheet("login-stall", "/game/sprites/buildings/food-stall.png", { frameWidth: 96, frameHeight: 96 });
    this.load.spritesheet("login-tree", "/game/sprites/nature/tree-broadleaf.png", { frameWidth: 96, frameHeight: 128 });
    this.load.spritesheet("login-bush", "/game/sprites/nature/bush-large.png", { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("login-pine", "/game/sprites/nature/tree-pine.png", { frameWidth: 64, frameHeight: 128 });
  }

  create() {
    this.sky = this.add.rectangle(0, 0, 1, 1, 0xb8e4df).setOrigin(0).setDepth(0);
    this.clouds = this.add.graphics().setDepth(1);
    this.hills = this.add.graphics().setDepth(2);
    this.fields = this.add.graphics().setDepth(3.1);
    this.grass = this.add.graphics().setDepth(3.5);
    this.paths = this.add.graphics().setDepth(4);
    this.sun = this.add.circle(0, 0, 42, 0xffd878).setDepth(2);
    this.ground = this.add.rectangle(0, 0, 1, 1, 0x84b75d).setOrigin(0).setDepth(1.5);
    this.buildings = [
      { image: this.add.image(0, 0, "login-stall", 0).setOrigin(0.5, 1).setDepth(5), x: 0.08, y: 0.9, scale: 1.45 },
      { image: this.add.image(0, 0, "login-house", 0).setOrigin(0.5, 1).setDepth(5), x: 0.27, y: 0.91, scale: 1.15 },
      { image: this.add.image(0, 0, "login-seed-shop", 0).setOrigin(0.5, 1).setDepth(5), x: 0.48, y: 0.9, scale: 1.15 },
      { image: this.add.image(0, 0, "login-town-hall", 0).setOrigin(0.5, 1).setDepth(5), x: 0.67, y: 0.92, scale: 0.48 },
    ];
    this.trees = [
      { image: this.add.image(0, 0, "login-tree", 0).setOrigin(0.5, 1).setDepth(6), x: 0.02, y: 0.91, scale: 1.15 },
      { image: this.add.image(0, 0, "login-tree", 2).setOrigin(0.5, 1).setDepth(4), x: 0.37, y: 0.87, scale: 1.05 },
      { image: this.add.image(0, 0, "login-tree", 0).setOrigin(0.5, 1).setDepth(4), x: 0.58, y: 0.91, scale: 1.2 },
      { image: this.add.image(0, 0, "login-tree", 2).setOrigin(0.5, 1).setDepth(4), x: 0.78, y: 0.85, scale: 0.95 },
    ];
    this.bushes = [
      { image: this.add.image(0, 0, "login-bush", 0).setOrigin(0.5, 1).setDepth(6), x: 0.18, y: 0.92, scale: 1.05 },
      { image: this.add.image(0, 0, "login-bush", 2).setOrigin(0.5, 1).setDepth(6), x: 0.42, y: 0.92, scale: 0.9 },
      { image: this.add.image(0, 0, "login-bush", 0).setOrigin(0.5, 1).setDepth(4), x: 0.71, y: 0.91, scale: 1.1 },
    ];
    this.pines = [
      { image: this.add.image(0, 0, "login-pine", 0).setOrigin(0.5, 1).setDepth(3.6), x: 0.04, y: 0.78, scale: 0.78 },
      { image: this.add.image(0, 0, "login-pine", 0).setOrigin(0.5, 1).setDepth(3.6), x: 0.9, y: 0.78, scale: 0.82 },
      { image: this.add.image(0, 0, "login-pine", 0).setOrigin(0.5, 1).setDepth(3.6), x: 0.52, y: 0.73, scale: 0.6 },
      { image: this.add.image(0, 0, "login-pine", 0).setOrigin(0.5, 1).setDepth(3.6), x: 0.31, y: 0.77, scale: 0.7 },
    ];
    const onResize = (size: Phaser.Structs.Size) => {
      if (!this.scene.isActive("LoginScene")) return;
      this.layout(size.width, size.height);
    };
    this.scale.on("resize", onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off("resize", onResize));
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.scale.off("resize", onResize));
    this.layout(this.scale.width, this.scale.height);
  }

  private layout(width: number, height: number) {
    this.sky.setSize(width, height);
    this.sun.setPosition(width * 0.84, height * 0.17);
    const pixel = Math.max(2, Math.round(Math.min(width / 320, height / 200)));
    const block = (graphics: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number, alpha = 1) => {
      graphics.fillStyle(color, alpha);
      graphics.fillRect(
        Math.round((x * width) / pixel) * pixel,
        Math.round((y * height) / pixel) * pixel,
        Math.max(pixel, Math.round((w * width) / pixel) * pixel),
        Math.max(pixel, Math.round((h * height) / pixel) * pixel),
      );
    };
    const polygon = (graphics: Phaser.GameObjects.Graphics, points: Array<[number, number]>, color: number) => {
      graphics.fillStyle(color);
      graphics.beginPath();
      points.forEach(([x, y], index) => {
        const px = Math.round((x * width) / pixel) * pixel;
        const py = Math.round((y * height) / pixel) * pixel;
        if (index === 0) graphics.moveTo(px, py);
        else graphics.lineTo(px, py);
      });
      graphics.closePath();
      graphics.fillPath();
    };

    this.clouds.clear();
    const skyTop = 0xbde2d3;
    const skyBottom = 0xf7eccd;
    for (let band = 0; band < 36; band += 1) {
      const t = band / 35;
      const red = Math.round(((skyTop >> 16) & 0xff) * (1 - t) + ((skyBottom >> 16) & 0xff) * t);
      const green = Math.round(((skyTop >> 8) & 0xff) * (1 - t) + ((skyBottom >> 8) & 0xff) * t);
      const blue = Math.round((skyTop & 0xff) * (1 - t) + (skyBottom & 0xff) * t);
      this.clouds.fillStyle((red << 16) | (green << 8) | blue);
      this.clouds.fillRect(0, (height * 0.58 * band) / 36, width, (height * 0.58) / 36 + 2);
    }
    this.clouds.fillStyle(0xffe6a3, 0.22);
    this.clouds.fillTriangle(width * 0.84, height * 0.2, width * 0.55, height * 0.66, width, height * 0.65);

    const cloud = (x: number, y: number, size: number) => {
      block(this.clouds, x + size * 0.12, y + size * 0.22, size * 0.72, size * 0.12, 0xe9d9b3, 0.9);
      block(this.clouds, x, y + size * 0.16, size * 0.28, size * 0.13, 0xfff8df, 0.96);
      block(this.clouds, x + size * 0.16, y, size * 0.32, size * 0.26, 0xfff8df, 0.96);
      block(this.clouds, x + size * 0.4, y + size * 0.07, size * 0.3, size * 0.2, 0xfff8df, 0.96);
      block(this.clouds, x + size * 0.62, y + size * 0.15, size * 0.28, size * 0.13, 0xfff8df, 0.96);
      block(this.clouds, x + size * 0.24, y + size * 0.2, size * 0.45, size * 0.045, 0xffffff, 0.55);
    };
    cloud(0.04, 0.25, 0.16);
    cloud(0.31, 0.11, 0.1);
    cloud(0.49, 0.23, 0.13);
    cloud(0.72, 0.32, 0.19);
    cloud(0.88, 0.2, 0.14);

    this.hills.clear();
    polygon(this.hills, [[0, 0.58], [0, 0.49], [0.1, 0.45], [0.18, 0.47], [0.28, 0.35], [0.38, 0.45], [0.49, 0.4], [0.61, 0.48], [0.74, 0.38], [0.84, 0.45], [0.93, 0.39], [1, 0.45], [1, 0.65]], 0x8db7a1);
    polygon(this.hills, [[0, 0.59], [0.08, 0.52], [0.19, 0.56], [0.3, 0.43], [0.43, 0.54], [0.56, 0.46], [0.71, 0.55], [0.84, 0.44], [1, 0.54], [1, 0.68]], 0x709a72);
    polygon(this.hills, [[0, 0.64], [0.11, 0.57], [0.23, 0.61], [0.36, 0.52], [0.48, 0.61], [0.63, 0.53], [0.76, 0.62], [0.9, 0.53], [1, 0.59], [1, 0.72]], 0x608257);
    polygon(this.hills, [[0, 0.68], [0.12, 0.63], [0.25, 0.67], [0.39, 0.59], [0.54, 0.67], [0.69, 0.59], [0.82, 0.68], [1, 0.61], [1, 0.73]], 0x86b45e);
    this.ground.setPosition(0, height * 0.56).setSize(width, height * 0.44).setFillStyle(0x83b85b);
    this.fields.clear();
    this.grass.clear();
    this.paths.clear();
    polygon(this.fields, [[0.08, 0.69], [0.29, 0.61], [0.45, 0.7], [0.28, 0.77]], 0x8a603c);
    polygon(this.fields, [[0.1, 0.69], [0.29, 0.625], [0.42, 0.7], [0.28, 0.746]], 0x614d32);
    for (let row = 0; row < 6; row += 1) {
      const startX = 0.12 + row * 0.025;
      const startY = 0.688 - row * 0.009;
      for (let crop = 0; crop < 9; crop += 1) {
        const x = startX + crop * 0.027;
        const y = startY + crop * 0.006;
        block(this.fields, x, y, 0.009, 0.014, crop % 3 === 0 ? 0xd7b75d : 0x5d9348);
        block(this.fields, x - 0.004, y + 0.004, 0.006, 0.005, 0x88b851);
      }
    }
    polygon(this.fields, [[0.7, 0.65], [0.91, 0.62], [1, 0.68], [1, 0.76], [0.75, 0.74]], 0x806044);
    polygon(this.fields, [[0.72, 0.66], [0.91, 0.635], [1, 0.69], [1, 0.735], [0.76, 0.72]], 0x634d34);
    for (let row = 0; row < 4; row += 1) {
      for (let crop = 0; crop < 8; crop += 1) {
        const x = 0.75 + crop * 0.032 + row * 0.008;
        const y = 0.67 + row * 0.014 + crop * 0.003;
        block(this.fields, x, y, 0.012, 0.012, crop % 3 === 0 ? 0xe2a348 : 0x67a048);
        block(this.fields, x + 0.003, y - 0.005, 0.006, 0.006, 0x91c75b);
      }
    }

    polygon(this.fields, [[0.513, 0.65], [0.515, 0.59], [0.52, 0.58], [0.54, 0.58], [0.544, 0.59], [0.546, 0.65]], 0x795b3b);
    polygon(this.fields, [[0.52, 0.64], [0.522, 0.595], [0.526, 0.588], [0.535, 0.588], [0.539, 0.595], [0.541, 0.64]], 0xe9d5a1);
    block(this.fields, 0.512, 0.645, 0.036, 0.01, 0x64472f);
    block(this.fields, 0.528, 0.615, 0.008, 0.03, 0x754d31);
    block(this.fields, 0.525, 0.6, 0.004, 0.006, 0x577d73);
    block(this.fields, 0.534, 0.6, 0.004, 0.006, 0x577d73);
    polygon(this.fields, [[0.523, 0.58], [0.528, 0.57], [0.536, 0.57], [0.541, 0.58]], 0x825c37);
    block(this.fields, 0.529, 0.535, 0.004, 0.052, 0x65462f);
    block(this.fields, 0.506, 0.557, 0.05, 0.004, 0x65462f);
    block(this.fields, 0.509, 0.543, 0.011, 0.004, 0xf0dfb1);
    block(this.fields, 0.509, 0.543, 0.004, 0.017, 0xf0dfb1);
    block(this.fields, 0.545, 0.543, 0.011, 0.004, 0xf0dfb1);
    block(this.fields, 0.552, 0.543, 0.004, 0.017, 0xf0dfb1);
    block(this.fields, 0.509, 0.571, 0.011, 0.004, 0xf0dfb1);
    block(this.fields, 0.509, 0.56, 0.004, 0.015, 0xf0dfb1);
    block(this.fields, 0.545, 0.571, 0.011, 0.004, 0xf0dfb1);
    block(this.fields, 0.552, 0.56, 0.004, 0.015, 0xf0dfb1);
    block(this.fields, 0.526, 0.552, 0.011, 0.011, 0xa97745);

    const flowerColors = [0xffe7a1, 0xf6f1dc, 0xd99772, 0xb6d5e0];
    for (let i = 0; i < 900; i += 1) {
      const x = ((i * 73 + (i % 11) * 37) % 997) / 997;
      const y = 0.7 + (((i * 127 + (i % 17) * 53) % 997) / 997) * 0.29;
      const size = i % 5 === 0 ? 0.005 : 0.003;
      const grassColor = [0x669747, 0x739f4b, 0x8db85b, 0xa2c766][i % 4];
      block(this.grass, x, y, size * 2.5, size, grassColor, 0.92);
      if (i % 5 === 0) {
        const color = flowerColors[i % flowerColors.length];
        block(this.grass, x + size, y - size * 1.5, size, size, color);
        block(this.grass, x, y - size * 0.5, size, size, color);
        block(this.grass, x + size * 2, y - size * 0.5, size, size, color);
      }
    }
    for (let i = 0; i < 110; i += 1) {
      const x = ((i * 89 + 29) % 997) / 997;
      const y = 0.74 + ((i * 47) % 25) / 100;
      block(this.grass, x, y, 0.004, 0.012, 0x578545);
      block(this.grass, x + 0.004, y - 0.006, 0.004, 0.01, 0x72a54d);
      block(this.grass, x - 0.004, y + 0.003, 0.004, 0.009, 0x9bc35f);
    }
    for (let i = 0; i < 22; i += 1) {
      const x = ((i * 97 + 13) % 991) / 991;
      const y = 0.84 + ((i * 31) % 14) / 100;
      block(this.grass, x, y, 0.02, 0.016, 0x417747);
      block(this.grass, x + 0.004, y - 0.007, 0.016, 0.013, 0x57904b);
      block(this.grass, x + 0.009, y - 0.012, 0.008, 0.009, 0x76a750);
      block(this.grass, x + 0.014, y + 0.004, 0.005, 0.004, 0xa8c867);
    }
    for (const [start, end, y] of [[0.02, 0.22, 0.79], [0.74, 0.98, 0.79], [0.38, 0.53, 0.77]] as Array<[number, number, number]>) {
      block(this.paths, start, y, end - start, 0.007, 0x755238);
      block(this.paths, start, y + 0.007, end - start, 0.009, 0xb58a4d);
      for (let x = start; x <= end; x += 0.045) {
        block(this.paths, x, y - 0.025, 0.006, 0.04, 0x755238);
        block(this.paths, x - 0.004, y - 0.029, 0.014, 0.007, 0xa47a48);
      }
    }
    const pathSteps: Array<[number, number]> = [
      [0.38, 1.02], [0.41, 0.97], [0.44, 0.92], [0.45, 0.87], [0.49, 0.82], [0.54, 0.78],
      [0.59, 0.74], [0.62, 0.7], [0.6, 0.66], [0.58, 0.63],
    ];
    for (let step = 0; step < pathSteps.length - 1; step += 1) {
      const [x1, y1] = pathSteps[step];
      const [x2, y2] = pathSteps[step + 1];
      for (let part = 0; part <= 5; part += 1) {
        const t = part / 5;
        const x = x1 + (x2 - x1) * t;
        const y = y1 + (y2 - y1) * t;
        block(this.paths, x - 0.017, y, 0.034, 0.016, 0xb78d50);
        block(this.paths, x - 0.01, y + 0.004, 0.02, 0.004, 0xd3ad6d);
      }
    }
    for (let i = 0; i < 24; i += 1) {
      const x = 0.04 + i * 0.039;
      block(this.paths, x, 0.71 + (i % 3) * 0.009, 0.006, 0.027, 0x785438);
      block(this.paths, x - 0.005, 0.707 + (i % 3) * 0.009, 0.016, 0.008, 0xa77b49);
    }

    const scale = Math.max(0.34, Math.min(width / 1440, height / 900) * 1.25);
    for (const building of this.buildings) {
      building.image.setPosition(width * building.x, height * building.y).setScale(scale * building.scale);
    }
    for (const tree of this.trees) {
      tree.image.setPosition(width * tree.x, height * tree.y).setScale(scale * tree.scale);
    }
    for (const bush of this.bushes) {
      bush.image.setPosition(width * bush.x, height * bush.y).setScale(scale * bush.scale);
    }
    for (const pine of this.pines) {
      pine.image.setPosition(width * pine.x, height * pine.y).setScale(scale * pine.scale);
    }
  }
}
