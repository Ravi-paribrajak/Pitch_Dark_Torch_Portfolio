# My portfolio is pitch dark. Your cursor is a torch.

Open `index.html` in Chrome or Safari. You don't need a build step or a server.
Bricolage Grotesque and JetBrains Mono are bundled in `fonts/`. Only the scribble font comes from Google Fonts, and offline the Mac's Marker Felt is used instead.

## What's on the wall
- **Hero:** "Ravi *Paribrajak.*" and the spiral flip pad ("I build …"), both from Portfolio-3. In the dark, the pad only turns a page while the torch is on it. With the lights on, it turns by itself.
- **Workbench monitor (Portfolio-3):** off in the dark, but the torch glints on the glass and the monitor turns slightly toward the light. When the room lights come on, it powers on to your photo and then flips through the 8 builds. ◂ ▸ change the channel.
- **On the wall:** the 8 Shorts pinned up as cards. They use the real frames, view counts and Short links from Tiny_Workers_Portfolio. Hover a card, or point the torch at it, and its preview plays.
- **Code:** "Want the code? *It's free.*" with the pill buttons from Portfolio-2.

## Filming controls
| Key | Does |
|---|---|
| first click | switches the torch on (and starts the audio) |
| shake the mouse | new batteries: the torch comes back brighter |
| R | reset to dark (torch off, battery full, cat back in its first corner) |
| H | hide / show the real cursor |
| B | battery drain on / off (off = always full) |
| L | lights on instantly (press again for lights off) |
| F | fullscreen |
| M | mute (also the speaker button in the nav, which only shows up in the torchlight) |
| ? | show / hide this list on screen |

Add `?clean` to the URL to hide the "click to switch on the torch" hint, so the first frame is pure black.

## Where things are
- **Light switch:** right-hand wall, level with the project cards.
- **Cat eyes:** bottom-left floor first. After the cat runs off, they come back on the shelf at the top right, then on the floor at the bottom right. With the lights on, the cat sits on the Pawtrol card.
- **Note:** scribbled on the wall to the right of the flip pad.

## Tweak
- **`data.js`:** the projects (titles, Short links, view counts, media), the words on the pad, and `codeUrl` for "Get the code". It's empty for now, so the button opens your YouTube channel.
- **Media:** `assets/media/<project>/poster.webp` and `preview.mp4`, copied from Tiny_Workers_Portfolio. `assets/ravi.webp` is the cutout from Portfolio-3.

The knobs at the top of `main.js` (`CONFIG`):
- `padEveryMs` / `channelEveryMs`: how often the pad turns a page and the monitor changes channel when the lights are on
- `drainSeconds`: how fast the battery dies (16 s)
- `beam`: the beam size
- `lag`: how much the beam trails the cursor
- `eyesDelayMs`: how soon the eyes appear
- `catReturnMs`: how long before the cat hides again

From the console: `torch.lightsOn()`, `torch.reset()`, `torch.shake()`, `torch.state.battery = 0.2`.

## Phone
Drag your finger to move the torch, and hold near the top or bottom edge to scroll. After your first tap the phone asks for motion access. Allow it and you can aim by tilting (portrait), and shaking the phone swaps the batteries.
# Pitch_Dark_Torch_Portfolio
