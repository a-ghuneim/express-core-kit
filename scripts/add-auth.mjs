import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, open, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const bundle = join(root, "optional", "auth");
const bootstrap = "tsx src/database/bootstrap-admin.ts";
const dependencies = {
  argon2: "^0.45.2",
  "cookie-parser": "^1.4.7",
  jsonwebtoken: "^9.0.3",
};
const devDependencies = {
  "@types/cookie-parser": "^1.4.10",
  "@types/jsonwebtoken": "^9.0.10",
};

async function main() {
  const npm = process.env.npm_execpath;
  if (!npm) {
    throw new Error("Run npm run auth:setup from the project root.");
  }

  const packageFile = join(root, "package.json");
  const packageText = await readFile(packageFile, "utf8");
  const manifest = JSON.parse(packageText);
  const filesDirectory = join(bundle, "files");
  const entries = await readdir(filesDirectory, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile()).map((entry) => {
    const source = join(entry.parentPath, entry.name);
    return { source, target: join(root, relative(filesDirectory, source)) };
  });

  if (manifest.scripts["bootstrap:admin"] === bootstrap) {
    const installed = Object.keys(dependencies).every((name) => manifest.dependencies[name]);
    if (!installed || files.some(({ target }) => !existsSync(target))) {
      throw new Error("Authentication setup is incomplete. Restore the missing files or dependencies before retrying.");
    }
    console.log("Authentication is already installed.");
    return;
  }
  if (manifest.scripts["bootstrap:admin"]) {
    throw new Error("Authentication setup would overwrite the existing bootstrap:admin script.");
  }

  const extensionFile = join(root, "src", "routes", "api-extension.ts");
  const extension = await readFile(extensionFile, "utf8");
  const emptyExtension = 'import { Router } from "express";\n\nexport default Router();';
  if (extension.replace(/\r\n/g, "\n").trim() !== emptyExtension) {
    throw new Error("The API extension was customized. Authentication setup did not change any files.");
  }

  const conflict = files.find(({ target }) => existsSync(target));
  if (conflict) {
    throw new Error("Authentication setup would overwrite " + relative(root, conflict.target));
  }

  const exampleFile = join(root, ".env.example");
  const example = await readFile(exampleFile, "utf8");
  const authExample = await readFile(join(bundle, "auth.env.example"), "utf8");
  const existingKeys = new Set(Array.from(example.matchAll(/^\s*([A-Z_][A-Z_0-9]*)\s*=/gm), (match) => match[1]));
  const newSettings = authExample.trim().split(/\r?\n/).filter((line) => !existingKeys.has(line.split("=")[0]));
  const authExtension = await readFile(join(bundle, "api-extension.ts"), "utf8");

  const lockFile = join(root, "package-lock.json");
  const lock = await readFile(lockFile, "utf8");

  manifest.scripts["bootstrap:admin"] = bootstrap;
  manifest.dependencies = { ...dependencies, ...manifest.dependencies };
  manifest.devDependencies = { ...devDependencies, ...manifest.devDependencies };
  manifest.allowScripts ??= {};
  manifest.allowScripts["argon2@0.45.2"] ??= true;

  const created = [];
  try {
    for (const { source, target } of files) {
      const contents = await readFile(source);
      await mkdir(dirname(target), { recursive: true });
      const file = await open(target, "wx");
      created.push(target);
      try {
        await file.writeFile(contents);
      } finally {
        await file.close();
      }
    }
    await writeFile(extensionFile, authExtension);
    if (newSettings.length) {
      await writeFile(exampleFile, example.trimEnd() + "\n\n" + newSettings.join("\n") + "\n");
    }
    await writeFile(packageFile, JSON.stringify(manifest, null, 2) + "\n");

    const install = spawnSync(process.execPath, [npm, "install"], { cwd: root, stdio: "inherit" });
    if (install.status !== 0) {
      throw new Error("Dependency installation failed.");
    }
  } catch (error) {
    await Promise.all([
      ...created.map((path) => rm(path)),
      writeFile(extensionFile, extension),
      writeFile(exampleFile, example),
      writeFile(packageFile, packageText),
      writeFile(lockFile, lock),
    ]);
    throw new Error(error.message + " Project files were restored. If npm changed node_modules, run npm ci before retrying.");
  }

  console.log("Authentication installed. Follow optional/auth/README.md to configure it.");
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Authentication setup failed.");
  process.exitCode = 1;
}
