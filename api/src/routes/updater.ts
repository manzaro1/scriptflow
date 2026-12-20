import { Hono } from 'hono';

const updater = new Hono();

updater.get('/', async (c) => {
  const version = c.req.query("version") || "1.0.0";
  const platform = c.req.query("platform") || "darwin-x86_64";

  const updaterResponse = {
    version: "1.0.0",
    notes: "Initial release of ScriptFlow desktop app",
    pub_date: new Date().toISOString(),
    platforms: {
      "linux-x86_64": {
        signature: "",
        url: "https://github.com/manzaro1/scriptflow/releases/download/v1.0.0/ScriptFlow_1.0.0_amd64.deb"
      },
      "darwin-x86_64": {
        signature: "",
        url: "https://github.com/manzaro1/scriptflow/releases/download/v1.0.0/ScriptFlow_1.0.0_x64.dmg"
      },
      "windows-x86_64": {
        signature: "",
        url: "https://github.com/manzaro1/scriptflow/releases/download/v1.0.0/ScriptFlow_1.0.0_x64_en-US.msi"
      }
    }
  };

  return c.json(updaterResponse);
});

export default updater;