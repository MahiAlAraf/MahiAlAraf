# How the profile cards work

## Change your photo
Replace the file `profile/avatar.png` with a new picture (keep the name `avatar`; `.png`, `.webp`, `.jpg` and `.jpeg` all work).
The cards redraw by themselves within a minute or two.

* **Best:** a PNG or WebP with a transparent background (only you, no scenery). The program finds your outline and centres on your head automatically. No crop numbers needed.
* **A normal photo with a background also works.** It is cropped to a square from the middle and an oval is cut out around the face.
* Keep only one `avatar.*` file in this folder. If there are several, the order is png, webp, jpg, jpeg.
* `zoom` in `config.json` (under `photo`) controls how tight the head is framed: smaller number = closer.

## Change the colours
Open `colors.json`. Change one line, `"accent"`, to any colour you like (six digits after `#`, for example `#2F6FEB` for blue or `#16A34A` for green).
Every card follows: the squares, the card backgrounds, the borders and the text, in both dark and light mode.

Each of the other values says `"auto"`, which means "work it out from the accent". To control one yourself, replace its `"auto"` with a colour, for example `"card": "#101820"` under `"dark"`.
The fields are `card` (background), `border`, `text` and `textMuted` (small grey text).

## Logo mode
`config.json` has `"photo": { "mode": "logo" }`. In this mode the picture is treated as a logo: its transparent outline becomes the shape, drawn in solid squares, and heavy black strokes inside it show as darker squares. Use a transparent PNG.
To go back to a face photo, change `"mode": "logo"` to `"mode": "photo"` (or delete that line) and replace `avatar.png` with your photo.

## Change the text
Edit `config.json`: name, role, location, the git log lines, the tools list, project wording and your links.
