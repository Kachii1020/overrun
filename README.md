# Overrun

Your team's ten-minute talk took 11:24. Overrun works out who cuts what, so nobody has to argue about it.

1. **Rehearse.** One person taps when the speaker changes.
2. **Split the cut.** Everyone opens the same link and sees how many seconds to cut, and why.
3. **Go live.** If someone runs late on the day, the time that remains is split again while they are still talking.

There are no accounts. Whoever has the link can see and change the talk.

## How the cut is split

The rules are plain arithmetic in [`lib/allocate.ts`](lib/allocate.ts) and [`lib/live.ts`](lib/live.ts):

- Speakers who ran past their own plan give that time back first.
- Whatever is still left is shared in proportion to how long each person spoke.
- Parts marked "Don't cut this part" are never cut.
- Nobody loses more than a set share of their time, 30% unless the team changes it.
- If the talk still can't fit, the app says by how much instead of hiding it.
- Live, a speaker's time is settled the moment they start. Only people still waiting are re-split.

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
npm test             # the splitting rules
npm run test:e2e     # several phones in one talk, against http://localhost:3000
```

## License

[MIT](LICENSE)
