# 0006: Statistics and a public leaderboard

- Status: accepted
- Date: 2026-12-30

## Context

The maker of the game wants to know how it is played, and players want to compare their results. The game is a static site without a server, children play it, and until now it promised that no data leaves the computer.

## Options

1. **An analytics service such as Google Analytics, and a hosted leaderboard.** Quick to add. Two more companies get data about children, and the leaderboard needs an account and a secret.
2. **A server of our own.** Full control. It has to be run, paid for and protected, for a game that needs nothing else.
3. **[Crypto Manager](https://github.com/ManuelB/crypto-manager).** Data goes to public Nostr relays: statistics encrypted for the maker of the game, leaderboard entries readable for everyone.

## Decision

Option 3.

- Both parts are off until a grown-up agrees. The SDK is not even loaded before that.
- Since 31 December 2026, the statistics are the condition for playing on the website. The question comes first and closes the game until somebody agrees; turning the statistics off closes it again. Whoever does not want them can run the game themselves.
- Since 31 December 2026, results get onto the leaderboard by themselves. Before that, players had to enter a pseudonym first, and hardly anybody did. The browser makes a [key pair](https://github.com/ManuelB/crypto-manager/blob/main/docs/adr/0011-player-keys.md) for the player, which signs statistics and leaderboard entries. Without a pseudonym, players are called "Player" and five characters from the hash of the public key.
- Statistics do not contain the pseudonym. The maker of the game can still connect the two by the key, others cannot.
- Whoever does not want to be on the leaderboard can leave it and keep playing.
- Statistics cover the steps from setup to result, so that it shows where players give up. The full list is in the README. Whenever it grows, the question on the start screen changes with it and is asked again.
- The start screen says that the leaderboard is public and that nobody should use their real name. Entries can be removed.
- It only works on manuelb.github.io. Otherwise, copies of this repository would send data to the maker of this one.
- The built SDK is part of this repository (`src/vendor/crypto-manager`), so nobody else can change what runs in the game. The Content Security Policy only allows its seven relays, and a test compares the two. Four are in use at a time; the others step in when one refuses, for example because of too many requests.

## Consequences

- The relays see the IP address of everyone who takes part, and that is now everyone who plays on the website.
- Consent that is the condition for playing may not count as freely given under the GDPR (Art. 7(4)), all the more as children play. The maker of the game has accepted this risk. Going back to an optional question only takes the gate in `src/online.ts` and `index.html`.
- Results come from the browsers of the players and can be forged. The game hides impossible results, and the maker can hide entries with unsuitable names.
- Relays promise nothing. If all of them fail, the leaderboard is empty, but the game is not affected.
- Deleting is a request. Relays usually obey it, but a copy may remain somewhere.
