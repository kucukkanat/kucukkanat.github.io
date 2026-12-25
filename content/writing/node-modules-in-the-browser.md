---
title: "JavaScript bundler mysteries: can we do that in the browser?"
date: 2019-04-11
summary: Why does a Node core module work in a web page?
description: "Why Node.js core modules like crypto work in the browser: how Browserify, Parcel and webpack swap in polyfills when they bundle."
related: [base64-from-the-command-line, sign-git-commits-with-gpg]
updated: 2026-12-25
---
**Update:** webpack 5 removed the automatic Node.js polyfills. [Read more here](https://blog.logrocket.com/new-features-in-webpack-5-2559755adf5e/).

I was working on some experimental crypto stuff today when I literally became the guy in the famous meme: my code works, I have no idea why.

The idea is to create a simple digital signature using [secp256k1](https://en.bitcoin.it/wiki/Secp256k1) and the [Elliptic Curve Digital Signature Algorithm](https://en.bitcoin.it/wiki/Elliptic_Curve_Digital_Signature_Algorithm).

I was trying a simple gist that will:

- create a key pair
- take a message
- hash it
- sign the hash with the private key
- verify the signature with the public key

```js
const crypto = require("crypto")

const EC = require('elliptic').ec;
const hash = data => crypto.createHash('sha256').update(data).digest("hex")
// Create and initialize EC context
// (better do it once and reuse it)
const ec = new EC('secp256k1');

// Generate keys
const keys = ec.genKeyPair();
const publicKey = keys.getPublic("hex")
const privateKey = keys.getPrivate("hex")

console.log(privateKey,publicKey)

const sign = (data, privateKey) => ec.keyFromPrivate(privateKey).sign(hash(data)).toDER()
const verify = (data, signature, publicKey) => ec.keyFromPublic(publicKey, "hex").verify(hash(data), signature)

const data = "Hello"
const signature = sign(data, privateKey)

console.log(signature.join("."),verify(data,signature, publicKey))
```

Now I try to run my code with `node index.js`. IT WORKS!

Afterwards, I wanted to be able to sign in the browser as well. Since `crypto` is a core Node module, I wasn’t expecting it to work there at first.

My first attempt was to use [Parcel](https://parceljs.org/):

- Create an `index.html`
- Call `<script src="./index.js">` in `index.html`
- Run `parcel index.html`
- *Voilà!* It works in the browser!

But then I was like, “Why does it work?”

I wanted to know where the `crypto` module was required from, so I added a new line to the top of my code:

```js
const crypto = require("crypto")
console.log(require.resolve('crypto'))
const EC = require('elliptic').ec;
```

When I run `node index.js`, that `console.log` prints only the string `crypto`. But in the browser console there was something uncanny!

![Browser console showing a path that ends in crypto-browserify/index.js](/crypto-in-the-browser.png)

Did you see that `../../.config/yarn/global/node_modules/crypto-browserify/index.js` too?

I packed my backpack, kissed me darling mother and went on an adventure of stalking code and sniffing GitHub repos. I thought it was going to be a needle in a haystack, but I came across some resources that revealed the mystery.

It turns out [Browserify](https://github.com/browserify/browserify/blob/ae01d90900b21719e9fef7bedfc4db55ea22b71a/lib/builtins.js) has a `builtins.js` that maps some of the Node core modules to their browser equivalents and requires them at build time.

I found out that [Parcel](https://github.com/parcel-bundler/parcel/blob/master/packages/core/parcel-bundler/src/builtins/index.js#L1) and [webpack](https://github.com/webpack/webpack/blob/573d2da1d946b59ef6990cea0edf31958d13c0d6/lib/node/NodeSourcePlugin.js) use a library called `node-libs-browser` to do the same.

I couldn’t find any explanation of this *feature* in their documentation. It bugs me to find out there is some magic happening behind the curtains, but sometimes it is nice to have this kind of thing out of the box. It not only saved me time, it also added fun to this evening!

Peace!
