import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 1つのHTMLファイルにまとめ、どこに置いても遊べるようにする
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
});
