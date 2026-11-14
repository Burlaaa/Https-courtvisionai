/**
 * Apre il browser solo quando il server locale risponde davvero.
 * Usato da avvia.bat / avvia.sh: al primo avvio la compilazione puo' durare
 * minuti, quindi un ritardo fisso mostrerebbe la pagina di errore.
 */
const http = require("node:http");
const { exec } = require("node:child_process");

const url = process.env.SITE_URL || "http://127.0.0.1:3000";
const deadline = Date.now() + 5 * 60_000;

const open = () => {
  const command =
    process.platform === "win32"
      ? `cmd /c start "" "${url}"`
      : process.platform === "darwin"
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  exec(command, () => process.exit(0));
};

const check = () => {
  const request = http.get(url, (response) => {
    response.resume();
    open();
  });
  request.setTimeout(2000, () => request.destroy());
  request.on("error", () => {
    if (Date.now() > deadline) {
      console.error(`Il sito non risponde su ${url}. Guarda la finestra nera per l'errore.`);
      process.exit(1);
    }
    setTimeout(check, 1000);
  });
};

check();
