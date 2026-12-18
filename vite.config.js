import { viteSingleFile } from "vite-plugin-singlefile";
export default {
  base: "./",
  plugins: [viteSingleFile()],
  build: { copyPublicDir: false },
};
