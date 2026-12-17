import {createHash} from "node:crypto";
import {build} from "esbuild";
import {cp, copyFile, mkdir, readFile, readdir, writeFile} from "node:fs/promises";
await mkdir("dist", {recursive: true});
await build({entryPoints: ["app.mjs", "rpc.mjs"], bundle: true, splitting: true, chunkNames: "studio-client-[hash]", minify: true,
  outdir: "dist", format: "esm", outExtension: {".js": ".mjs"}, loader: {".proto": "text"}});
const version = async file => createHash("sha256").update(await readFile(file)).digest("hex").slice(0, 12);
const html = (await readFile("index.html", "utf8")).replace('src="app.mjs"', `src="app.mjs?v=${await version("dist/app.mjs")}"`)
  .replace('href="style.css"', `href="style.css?v=${await version("style.css")}"`);
await writeFile("dist/index.html", html);
await copyFile("style.css", "dist/style.css");
await cp("icons", "dist/icons", {recursive: true});
await mkdir("dist/fonts", {recursive: true});
await copyFile("node_modules/@fontsource/michroma/files/michroma-latin-400-normal.woff2", "dist/fonts/michroma.woff2");

const deps = ["@zmkfirmware/zmk-studio-ts-client", "protobufjs", "long", "web-serial-polyfill", "@fontsource/michroma",
  ...(await readdir("node_modules/@protobufjs")).map(name => "@protobufjs/" + name)];
const licenses = [await readFile("../LICENSE.studio-template", "utf8")];
for (const dep of deps) {
  licenses.push(dep + "\n" + await readFile("node_modules/" + dep + "/LICENSE", "utf8"));
}
await writeFile("dist/LICENSES.txt", licenses.join("\n\n"));
