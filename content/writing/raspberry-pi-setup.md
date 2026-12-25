---
title: How I set up my Raspberry Pi
date: 2019-03-02
summary: What to buy, what to expect and the first boot
description: "How to set up a Raspberry Pi 3 from scratch: what to buy, how to flash Raspbian to an SD card with Etcher, and the first boot."
related: [sign-git-commits-with-gpg, base64-from-the-command-line]
updated: 2026-12-25
---
For a while I wanted a Raspberry Pi, and I finally got one, with a [PiTFT](https://learn.adafruit.com/adafruit-pitft-28-inch-resistive-touchscreen-display-raspberry-pi/resistive-touchscreen-manual-install-calibrate) and a [Waveshare e-Paper](https://www.waveshare.com/wiki/2.7inch_e-Paper_HAT) screen.

There are a few things to know before you start. With a Pi you can:

- Create a media server for your home ([an example](https://www.electromaker.io/tutorial/blog/how-to-make-a-raspberry-pi-media-server))
- Create a portable development environment, if you are comfortable with the command line, ssh, vim, nano, git and so on
- Use it as a cheap education station for teaching programming. It comes with common programming languages built in

But you can not use it for:

- Gaming, unless you are going for some retro gaming
- Heavy browsing. Chromium on Raspbian is a bit slow in my experience
- Tasks that need a lot of CPU or GPU, such as machine learning or image processing

A Pi is also a great way to get comfortable with Linux.

## What do you need?

A Pi doesn’t come with built-in storage, so you will need an SD card of at least 8 GB to use as your hard drive.

**Note:** if you plan to use a card of 64 GB or more with NOOBS, see [this page](https://www.raspberrypi.org/documentation/installation/sdxc_formatting.md) first.

There are two ways to set up your Pi: using [NOOBS](https://www.raspberrypi.org/documentation/installation/noobs.md), or directly creating a card with Raspbian or another bootable image. I will not cover NOOBS in this post.

In short, you need:

- A [Raspberry Pi](https://www.kiwi-electronics.nl/raspberry-pi-3-model-b-plus?search=raspberry%20pi&description=true) (€39.95 when I bought mine)
- A [micro USB cable](https://www.kiwi-electronics.nl/USB-A-naar-Micro-B-kabel-USB20-5-meter?lang=en)
- A monitor for easier installation, and an [HDMI cable](https://www.kiwi-electronics.nl/hdmi20-high-speed-kabel-2m?search=hdmi&description=true)
- A **wired** keyboard and a **wired** mouse. My wireless mouse lagged, so I had to switch to a wired one
- A micro SD card of at least 8 GB

## Step 1: install Raspbian on your SD card

Download the image from the [Raspberry Pi downloads page](https://www.raspberrypi.org/downloads/), and download [Etcher](https://etcher.io/).

- Connect an SD card reader with the SD card inside.
- Open Etcher and select the Raspberry Pi `.img` or `.zip` file you want to write to the card.
- Select the SD card you want to write it to.
- Review your selections and click “Flash!”.

## Step 2: start your Raspberry Pi

Plug in your keyboard, mouse and monitor, and insert your SD card.

**Note:** plug in the HDMI cable *before* you power the Pi. It recognizes HDMI while booting. If you plug it in afterwards, you will see nothing on the monitor.

Power up your Pi by plugging in the micro USB cable. You should see it boot on your screen.

Voilà! Now you can set up the rest of your preferences, and your Pi is good to go!
