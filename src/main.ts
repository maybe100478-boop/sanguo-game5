import Phaser from "phaser";
import "./style.css";
import { SCREEN } from "./data/screen";
import { GridWarScene } from "./scenes/GridWarScene";
import { MapScene } from "./scenes/MapScene";
import { SelectScene } from "./scenes/SelectScene";
import { TitleScene } from "./scenes/TitleScene";
import { WarScene } from "./scenes/WarScene";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: SCREEN.background,
  width: SCREEN.width,
  height: SCREEN.height,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [TitleScene, SelectScene, MapScene, WarScene, GridWarScene]
});
if (new URLSearchParams(location.search).has("debug")) Object.assign(window, { game });
