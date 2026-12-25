---
title: How to set up GPG for Git
date: 2019-04-10
summary: Sign your commits and get the Verified badge
description: "Sign Git commits with GPG step by step: generate a key, tell Git and GitLab about it, and fix “gpg failed to sign the data”."
related: [base64-from-the-command-line, node-modules-in-the-browser]
updated: 2026-12-25
---
Signing your commits lets others verify who wrote them. This is how it works.

## Check if you have GPG

Run `gpg --version`. If you don’t have it, [download it here](https://gnupg.org/download/).

## Check for existing keys

```
gpg --list-keys
```

## Generate a key

```
$ gpg --full-generate-key
gpg (GnuPG) 2.2.13; Copyright (C) 2019 Free Software Foundation, Inc.
This is free software: you are free to change and redistribute it.
There is NO WARRANTY, to the extent permitted by law.

Please select what kind of key you want:
   (1) RSA and RSA (default)
   (2) DSA and Elgamal
   (3) DSA (sign only)
   (4) RSA (sign only)
Your selection? 
RSA keys may be between 1024 and 4096 bits long.
What keysize do you want? (2048) 4096
Requested keysize is 4096 bits       
Please specify how long the key should be valid.
         0 = key does not expire
      <n>  = key expires in n days
      <n>w = key expires in n weeks
      <n>m = key expires in n months
      <n>y = key expires in n years
Key is valid for? (0) 1y
Key expires at Sat Apr 11 11:45:54 2020 CEST
Is this correct? (y/N) y
                        
GnuPG needs to construct a user ID to identify your key.

Real name: Your Name
Email address: you@example.com
Comment: Example GPG KeyPair     
You selected this USER-ID:  
    "Your Name (Example GPG KeyPair) <you@example.com>"

Change (N)ame, (C)omment, (E)mail or (O)kay/(Q)uit? O
We need to generate a lot of random bytes. It is a good idea to perform
some other action (type on the keyboard, move the mouse, utilize the
disks) during the prime generation; this gives the random number
generator a better chance to gain enough entropy.
We need to generate a lot of random bytes. It is a good idea to perform
some other action (type on the keyboard, move the mouse, utilize the
disks) during the prime generation; this gives the random number
generator a better chance to gain enough entropy.
gpg: key 33740549F3B9BF87 marked as ultimately trusted
gpg: revocation certificate stored as '/Users/you/.gnupg/openpgp-revocs.d/B217D2D7586E394A2C53E75133740549F3B9BF87.rev'
public and secret key created and signed.

pub   rsa4096 2019-04-12 [SC] [expires: 2020-04-11]
      B217D2D7586E394A2C53E75133740549F3B9BF87
uid                      Your Name (Example GPG KeyPair) <you@example.com>
sub   rsa4096 2019-04-12 [E] [expires: 2020-04-11]
```

## Tell Git about your key

Run `gpg --list-secret-keys --keyid-format LONG`. The output will look like this (don’t worry, this is an example key):

```
sec   rsa4096/33740549F3B9BF87 2019-04-12 [SC] [expires: 2020-04-11]
      B217D2D7586E394A2C53E75133740549F3B9BF87
uid                 [ultimate] Your Name (Example GPG KeyPair) <you@example.com>
ssb   rsa4096/275AA5F060C81BA6 2019-04-12 [E] [expires: 2020-04-11]
```

Here `33740549F3B9BF87` is your signing key ID.

You may want to use different keys for different repos, so there are two ways to tell Git which one to sign with. For all your local repos:

```
git config --global user.signingkey 33740549F3B9BF87
```

For the current repo only:

```
git config user.signingkey 33740549F3B9BF87
```

## Sign your commits

Use the `-S` flag:

```
git commit -S -m "your commit message"
```

If you don’t want to add the flag to every commit, turn on automatic signing for the current repo:

```
git config commit.gpgsign true
```

or for all of them:

```
git config --global commit.gpgsign true
```

## Tell GitLab about your public key

Export your public key and paste it into [your GitLab GPG keys](https://gitlab.com/profile/gpg_keys):

```
gpg --armor --export 33740549F3B9BF87
```

Now you are good to go.

## Troubleshooting

After all the steps above you may still see this:

```
error: gpg failed to sign the data
fatal: failed to write commit object
```

GPG needs to know about your [tty](https://en.wikipedia.org/wiki/Tty_(unix)). Add this line to your `.bash_profile`, or create the file in your home folder if it doesn’t exist:

```
export GPG_TTY=$(tty)
```

You might also have a different GPG version on your machine. In this case, tell Git which binary to use, replacing the path with your own:

```
git config --global gpg.program /usr/local/MacGPG2/bin/gpg2
```

If it still fails, Julian Simioni’s [Troubleshooting GPG git commit signing](https://juliansimioni.com/blog/troubleshooting-gpg-git-commit-signing/) covers more causes, such as a signing key in the wrong format.

If everything goes well, you will see a “Verified” badge next to your commits.
