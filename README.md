# Overrun

Your team's ten-minute talk took 11:24. Overrun works out who cuts what, so nobody has to argue about it.

1. **Rehearse.** One person taps when the speaker changes.
2. **Split the cut.** Everyone opens the same link and sees how many seconds to cut, and why.
3. **Find the sentences.** With a script, you tap the ones to leave out and watch the seconds add up at your own pace.
4. **Go live.** If someone runs late on the day, the time that remains is split again while they are still talking.

A phone on the table can follow the script and change speakers by itself, so nobody has to tap.

There are no accounts. Whoever has the link can see and change the talk.

## How the cut is split

The rules are plain arithmetic in [`lib/allocate.ts`](lib/allocate.ts) and [`lib/live.ts`](lib/live.ts):

- Speakers who ran past their own plan give that time back first.
- Whatever is still left is shared in proportion to how long each person spoke.
- Parts marked "Don't cut this part" are never cut.
- Nobody loses more than a set share of their time, 30% unless the team changes it.
- If the talk still can't fit, the app says by how much instead of hiding it.
- Live, a speaker's time is settled the moment they start. Only people still waiting are re-split.

## How a phone follows the talk

[`lib/follow.ts`](lib/follow.ts) keeps a score for every word of the script and moves the best path along as words are
heard. It never needs to understand the talk, only to know where in it we are, so it copes with a recogniser that gets
many words wrong. The microphone version uses the speech recognition built into the browser.

The sample team needs no microphone. Its ten-minute talk was spoken by synthetic voices, with ad-libs and dropped
sentences, and heard by a small offline recogniser. [`lib/recording.json`](lib/recording.json) is what that recogniser
wrote down, mistakes included: at most 69% of the words were right. We took out six phrases it had misheard as
something rude or violent. The app follows it with the same code it uses live.

## Does re-splitting help?

`npm run evidence` runs 10,000 made-up talks in which somebody runs over before the last speaker. With a timer alone, the
last speaker loses a median of 43% of their part. When everyone follows the numbers on their phones, it is 22%. The
chance of running over comes from a [study of 160 conference talks](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6137940/),
where 54 went past the limit. How far people run over is our guess, and no real team has been measured yet.

## Built with

Next.js on AWS Amplify, with Amplify's managed Postgres through `@aws-amplifygen3/db-js`. Phones stay in step by
polling, and every start and speaker change is timed by the database clock. Two people tapping at once move the talk on
only once.

## Run it

You need Node 24, Docker and the AWS CLI v2.

```sh
npm install
aws amplifygen3 local run
```

To use any other Postgres, apply the files in `migrations/`, then:

```sh
DEV_DATABASE_URL=postgres://user@localhost:5432/overrun npm run dev
```

## Test it

```sh
npm test             # the splitting rules, scripts and following
npm run evidence     # the simulation above
npm run test:e2e     # several phones in one talk, against http://localhost:3000
```

## License

[MIT](LICENSE)
