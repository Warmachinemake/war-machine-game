# WAR MACHINE — Browser FPS

A small browser-based first-person shooter prototype built with HTML, CSS, JavaScript and Three.js.

## Run locally
1. Extract the ZIP file.
2. Open the folder in Visual Studio Code.
3. For best results, install the **Live Server** extension.
4. Right-click `index.html` and choose **Open with Live Server**.
5. You can also try opening `index.html` directly in a browser, but module loading may vary.

An internet connection is required because Three.js and the fonts load from CDNs.

## Controls
- WASD / arrow keys: move
- Mouse: aim
- Left click: fire
- R: reload
- ESC: pause

## Publish free with GitHub Pages
1. Create or sign in to a GitHub account at https://github.com/.
2. Create a new public repository named `war-machine-game`.
3. Extract this ZIP on your computer.
4. Open the repository and choose **Add file → Upload files**.
5. Upload `index.html`, `style.css`, `game.js`, and `README.md` (upload the files themselves, not the ZIP).
6. Commit the changes.
7. Open **Settings → Pages**.
8. Under **Build and deployment**, choose **Deploy from a branch**.
9. Choose branch `main` and folder `/ (root)`, then save.
10. Wait a few minutes. Your site should appear at:
   `https://YOUR-GITHUB-USERNAME.github.io/war-machine-game/`

## Notes
- This is a single-player prototype with bots, not online multiplayer.
- The game uses Three.js from jsDelivr CDN, so an internet connection is needed.
- GitHub Pages hosts static files. Real multiplayer, accounts, and global leaderboards need a separate backend/server.
- Don't upload passwords, private keys, or personal information to a public repository.
