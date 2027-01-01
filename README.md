# Out Loud

A calm place to make a vision board. Keep it private, or say it out loud.

**[Make yours at out-loud-dream-boards.lovable.app](https://out-loud-dream-boards.lovable.app)**. You can start without an account.

![The main page of Out Loud, with a gallery of vision boards](docs/images/main-page.jpg)

## Why

Goals are easy to write down and easy to forget. Over the holidays in 2026, I made Out Loud, and app that helps you picture the life you want, visualize your goals on a digital vision board, and come back to them anytime. You can share your vision board too if you like. 

## How it works

Start with an empty board and make it yours, like a paper collage. Add photos, words and shapes, and move, crop, tilt and layer them however you like. It works on a laptop and on a phone.

If you get stuck, open "Need a spark?" for questions across life's dimensions, from values to career and relationships.

To add more detail to your vision, you can write on the back of every photo you add on your board. Those notes stay private unless you choose to show them.

You can make new boards anytime and version control your boards, too, allowing you to keep track of shifting goals. 

You can build a vision board without an account, but you need one to save it. Sign up securely with Google or your email, no password needed. Your email address is kept private and not shown to other users.

## Who can see a board

Only you, until you decide otherwise. You can send a link, put the board in the public Gallery, or save it as a picture. Shared boards don't show your name unless you add it.

These rules live in the database, not just on the screen.

## Under the hood

Made by [Andra](https://github.com/AndradaP) with [Claude Code](https://claude.com/claude-code) and [Lovable](https://lovable.dev). It's a React and TypeScript app on TanStack Start, with Supabase for accounts, boards and photos, and Pixabay for photo search.

Curious how it was designed? Read the [product spec](SPEC.md), see the [first design pictures](docs/design), or look at [how the backend keeps boards private](docs/backend.md).

<details>
<summary>Run it yourself</summary>

You need [Bun](https://bun.sh) and your own [Supabase](https://supabase.com) project.

```sh
git clone https://github.com/AndradaP/out-loud.git
cd out-loud
cp .env.example .env   # then fill in your own keys
bun install
bun run dev
```

Open http://localhost:8080. The database setup is in `drizzle/migrations`; it also needs a private storage bucket called `board-photos`. Google sign-in goes through Lovable, so use the email link on your own setup. `bun run test` runs the tests.

</details>
