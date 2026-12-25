---
title: Base64 from the command line, and beyond
date: 2023-04-13
summary: Encode and decode files and strings in a shell, JavaScript and Python
description: "Encode and decode Base64 files and strings in the macOS and Linux terminal, JavaScript, Node.js, Bun, Deno and Python."
related: [node-modules-in-the-browser, sign-git-commits-with-gpg]
updated: 2026-12-25
---
Base64 turns binary data into plain ASCII text. This is particularly useful for sending data over media that are designed to deal with text. Here is how to encode and decode files and strings on different platforms.

## In the terminal

Encode and decode a string, on macOS or Linux:

```bash
echo -n "Your string here" | base64
echo -n "WW91ciBzdHJpbmcgaGVyZQ==" | base64 -d
```

Encode and decode a file, on macOS or Linux:

```bash
base64 < photo.png > photo.b64
base64 -d < photo.b64 > photo.png
```

Linux wraps long output at 76 characters. Add `-w 0` to keep it on one line.

## In JavaScript

In the browser and in Deno, use `btoa` and `atob`. They only accept Latin-1 characters, so encode other text to bytes first.

```js
const encoded = btoa("Your string here");
const decoded = atob(encoded);
```

In Node.js and Bun, use `Buffer`:

```js
const encoded = Buffer.from("Your string here").toString("base64");
const decoded = Buffer.from(encoded, "base64").toString("utf-8");
```

## In Python

```python
import base64

encoded = base64.b64encode(b"Your string here").decode("utf-8")
decoded = base64.b64decode(encoded).decode("utf-8")

with open("photo.png", "rb") as file:
    encoded_file = base64.b64encode(file.read()).decode("utf-8")

with open("copy.png", "wb") as file:
    file.write(base64.b64decode(encoded_file))
```
