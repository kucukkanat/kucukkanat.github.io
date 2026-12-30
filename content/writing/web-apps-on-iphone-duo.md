---
title: Making a web app fit the iPhone Duo
date: 2026-12-30
summary: Four screens in one phone, a strip under the clock and a height iOS gets wrong
description: "How to make a web app or PWA fit the iPhone Duo: real viewport sizes, the 84 px strip under the clock, the missing 82 px of height, the zooming text field, and code you can copy."
related: [fast-is-not-enough, node-modules-in-the-browser]
---
WebKit says your website [already works on the iPhone Duo](https://webkit.org/blog/18486/webkit-features-for-safari-27-1/), and it is right. Nothing breaks. But “works” and “feels made for it” are not the same thing, so I gave [Anywhence Social](https://social.anywhence.com), a web app I make, a layout for each way to hold the phone.

Most of the work was not the layout. It was finding out what the phone really tells a web app once it is on the Home Screen. This is what I learned, as of iOS 27.

## It is four screens

| How you hold it | Screen, in points | What I show |
|---|---|---|
| Closed, upright | 466 × 678 | One list, menu at the right edge |
| Closed, sideways | 678 × 466 | One post at a time, picture beside the words |
| Open, upright | 669 × 951 | List above the fold, open post below |
| Open, sideways | 951 × 669 | List on the left page, open post on the right |

These are screen sizes. In a Safari tab you get less, because of the toolbars. WebKit lists those viewports in the post above.

If you build one thing, build the last row. A list and a detail view, split in the middle like a book, is where the phone stops feeling like a big phone.

## You can not ask about the fold yet

Safari 27.1 has the Device Posture and Viewport Segments APIs, but both sit behind feature flags. Your visitors do not have them. WebKit also advises against sniffing the user agent, so what is left is the size:

```css
@media (orientation: landscape) and (min-width: 850px) and (max-width: 1300px) {
  /* open, sideways */
}
@media (orientation: portrait) and (min-width: 600px) and (max-width: 1000px) {
  /* open, upright */
}
```

Many tablets match these too. In Anywhence Social the whole thing is behind a switch, under Settings, Theme, Experimental, so nobody else’s layout changes.

You can already prepare for the day the flags go away. Browsers skip what they do not know:

```css
.app { --fold: 50%; }

@media (horizontal-viewport-segments: 2) {
  .app { --fold: env(viewport-segment-right 0 0, 50%); }
}
```

## Leave slack around the numbers

My first version matched the published sizes with a little room. On the real phone, open and sideways, it did nothing.

The viewport there was about 1118 px wide, not 951. That fits a page zoom of 85%: the smaller you set website text, the more CSS pixels a page gets. Exact breakpoints fail on exactly the phones of people who changed a setting. Use wide ranges, and let the orientation do most of the work.

## The strip under the clock

iOS puts the clock and the battery at the side, in a strip 84 points wide. In a Safari tab the page can not go there. I assumed the same for installed apps, and told myself that buttons in the strip were impossible.

Then I looked at a screenshot of my own app and counted pixels. The page was already as wide as the screen. The empty strip was my own padding.

You need `viewport-fit=cover`:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

Then `env(safe-area-inset-right)` tells you how wide the strip is, and you can put something in it:

```css
body {
  position: fixed;
  inset: 0 env(safe-area-inset-right, 0px) 0 env(safe-area-inset-left, 0px);
}
.menu {
  position: fixed;
  inset: 0 0 0 auto;
  width: env(safe-area-inset-right, 0px);
}
```

My whole menu lives there now, and the posts get the full width.

![The iPhone Duo closed and open sideways. The strip is 84 points wide, and the middle of the clock is 48 points from the edge.](/iphone-duo-strip.svg)

Some things to know before you try:

- **Do not count on it.** On my phone it works closed and open. [Others found](https://github.com/coder/xum/blob/main/src/browser/utils/iosCoverColumn.ts) that iOS 27.2 hides the strip on the closed screen and reports an inset of 0. Read the inset, and keep a layout for when it is 0.
- **It can be on the left.** Turn the phone the other way and the strip can change sides. Handle both insets.
- **Do not center your icons in the strip.** The clock is not in the middle of it. Its center is about 48 points from the edge of the screen, not 42. I centered mine, and it looked wrong right away.
- **Stay below the clock.** What iOS draws ends about 148 points from the top when closed, and 95 when open sideways.
- **The clock does not zoom with your page.** At 85% those 48 points are 56 px. I measured all of this in screenshots, so check it on your own phone.

## The missing 82 pixels

Sometimes an installed app ends too early, with an empty band at the bottom that no element can reach. On the Duo it is 82 px. Others see it [after rotating the phone, or after going to another app and back](https://bugs.webkit.org/show_bug.cgi?id=313800). `innerHeight`, `100%` and `100dvh` all believe the wrong number.

`100lvh` still knows the right one. The team behind [Xum](https://github.com/coder/xum/pull/8203) found that iOS grows the app back as far as the document reaches, so they give the document something tall and invisible:

```css
@media (display-mode: standalone) {
  html { height: 100vh; }
  html::after {
    content: "";
    position: absolute;
    top: 0;
    width: 1px;
    height: 100lvh;
    visibility: hidden;
    pointer-events: none;
  }
}
```

I use the same trick. Switch it off while the keyboard is open, or iOS gets room to scroll your app away. It is a workaround for a bug, and I have not proven that it survives every app switch.

## The text field that breaks everything

I tapped a reply field, and the app was gone. The page had zoomed in, the field was off the screen, and there was only empty space above the keyboard. Pinching did not bring it back. Turning the phone did.

Two things had gone wrong, one on top of the other.

**The zoom.** iOS zooms in on a text field when its letters are smaller than 16 px. Mine were 17, so I thought I was safe. But iOS looks at the size on the screen. At a page zoom of 85%, 17 px is 14.5, and iOS zoomed in by 16 ÷ 14.5, about 1.1 times.

Tell iOS not to zoom, but only iOS. It still lets people pinch in a Safari tab, while Android would take that away:

```js
if ('standalone' in navigator) {
  const meta = document.querySelector('meta[name="viewport"]');
  meta.content += ', maximum-scale=1';
}
```

In the installed app this turns off pinching too, so make sure that text and pictures can be read without it.

Then take away the reason as well, and let the fields grow when the page is zoomed out:

```js
const { width, height } = screen;
const points = innerWidth > innerHeight ? Math.max(width, height) : Math.min(width, height);
const shrunk = Math.min(1.25, Math.max(1, innerWidth / points));
document.documentElement.style.setProperty('--shrunk', shrunk);
```

```css
input, textarea {
  font-size: max(16px * var(--shrunk, 1), 1em);
}
```

Measure this while no field has focus, because the keyboard changes `innerHeight`.

**The empty space.** iOS pushes the page up to show the field. My app also left room for the keyboard at the bottom. Each is fine alone. Together they push the field out at the top. So look at `visualViewport.offsetTop`: if iOS has moved the page and does not let go, leave only the room that is still missing.

```js
const vv = window.visualViewport;
const room = Math.max(0, app.offsetHeight - vv.height - vv.offsetTop);
```

This has nothing to do with the fold. Anyone who makes website text smaller can run into it, on any iPhone.

## Three smaller traps

**The keyboard can turn the phone.** Open and upright, the keyboard takes so much height that the page can become wider than it is tall. `orientation: landscape` then matches, and your layout flips while someone is typing. I keep the last layout for as long as a text field has focus and the width is the same.

**The bottom half is not the top of the screen.** Open and upright, my lower pane used the same header as everywhere else, so it also left room for a clock that was not there. Set your safe area variable to 0 in anything that does not touch the top.

**The clock may not be white.** I had a dark bar behind the status bar, from the days when the clock of an installed app was always white. On the Duo it was dark on my light background, and the bar was only a black stripe.

## Testing without the phone

Xcode 27.1 has a simulator for the Duo. For quick checks, Chrome can fake the insets over the DevTools protocol, so the strip can be in your automated tests:

```js
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setSafeAreaInsetsOverride', {
  insets: { top: 0, right: 84, bottom: 20, left: 0 },
});
await page.setViewportSize({ width: 951, height: 669 });
```

This catches layout mistakes. It does not catch iOS bugs. The page zoom, the off-center clock, the missing height and the runaway text field all came from screenshots and a recording of a real phone.

## In short

- Tell the pose from size and orientation, with wide ranges.
- Set `viewport-fit=cover` and read all four insets, every time.
- Use the strip when you get it. Do not need it.
- Do not trust `100dvh` in an installed app.
- Test your text fields with website text at 85%.
- Take a screenshot on the real thing and measure it.
