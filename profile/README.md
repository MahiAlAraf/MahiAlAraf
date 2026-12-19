# How the profile cards work

## Change your photo
Replace the file `profile/avatar.png` with a new picture (keep the name `avatar`; `.png`, `.webp`, `.jpg` and `.jpeg` all work).
The cards redraw by themselves within a minute or two.

* **Best:** a PNG or WebP with a transparent background (only you, no scenery). The program finds your outline and centres on your head automatically. No crop numbers needed.
* **A normal photo with a background also works.** It is cropped to a square from the middle and an oval is cut out around the face.
* Keep only one `avatar.*` file in this folder. If there are several, the order is png, webp, jpg, jpeg.
* `zoom` in `config.json` (under `photo`) controls how tight the head is framed: smaller number = closer.

## Change the text
Edit `config.json`: name, role, location, the git log lines, the tools list, project wording and your links.
