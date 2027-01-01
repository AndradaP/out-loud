# Out Loud: product spec

What Out Loud does, how it should feel, and the decisions behind it.

## 1. What it is

A simple place to make a vision board, keep it private or share it publicly, and get inspired by other people's boards. It launches for the holidays and New Year's, but nothing in the product should be tied to a specific year.

**Who it's for:** ambitious friends, mainly women, who want to picture what they want and say it out loud.

**Principles**

- Simple to navigate and simple to make something with.
- Encourage people to dream big.
- Nothing is mandatory. Questions are inspiration, never a form to complete. Leave people room to come up with what is true to them.
- Sharing is encouraged and always the person's choice.

### Look and feel

This matters as much as the features. The app should feel comfortable, inspiring, dreamy and beautiful, and making a board should be a real pleasure.

- Calm and uncluttered: generous space, few controls on screen, one obvious next step.
- Soft and warm: off-white base, gentle colors, rounded shapes, light shadows. The interface stays quiet so people's boards stand out.
- Smooth: photos settle softly into place, panels glide, nothing jumps. Respect the device's reduced-motion setting.
- Forgiving: undo and redo, autosave, no harsh error messages.
- Few words. The design should lead people from dreaming to making to looking back, without explaining it. Give them a clean space to think for themselves.
- Friendly, plain wording. No jargon and no pressure.
- Text must stay easy to read. Dreamy never means faint.

When a feature and this feeling conflict, simplify the feature.

### Design references

Pictures of the intended look, kept in `docs/design`. If a picture and this file disagree, this file wins. The boards, names and photos in them are examples only and must not be added to the app.

- `Out_Loud_my_boards.png`: My boards
- `Out_Loud_style_preview.png`: the editor, with tips open
- `Out_Loud_finished_view.png`: the clean view after tapping Done
- `Out_Loud_note_on_back.png`: a photo turned over to show its note

### Style guide

The mood is early morning light: soft, warm, a little dreamy. People's photos bring the color; the interface stays calm around them.

**Colors.** Define these once as named theme colors and use only them.

| Name | Hex | Use |
| --- | --- | --- |
| Paper | #FBF9F6 | App background and default board color |
| White | #FFFFFF | Panels and cards |
| Ink | #33263F | Main text |
| Soft ink | #6F6379 | Secondary text |
| Plum | #6B4A86 | Main buttons, links, selected items |
| Lilac | #EAE2F3 | Hover, selected backgrounds, quiet buttons |
| Blush | #F6DDD9 | Small warm accents |
| Line | #E8E1EA | Borders and dividers |
| Alert | #A63A4A | Delete and errors only |

**Board background dots:** Paper #FBF9F6, Blush #F6DDD9, Butter #F8EBC4, Sage #DCE5D5, Sky #D9E6F0, Lilac #EAE2F3, Clay #D9A58F, Midnight #2B2540.

**Gradient:** one very soft Blush to Lilac to Sky wash, only behind the Gallery's opening line. Nowhere else.

**App fonts:** Fraunces for the name and page titles, Figtree for everything else. Body text 16px or larger, except the line under "Dream it out loud.", which is 14px on phones so that it fits on one line.

**Board fonts:** Lora (classic serif), Figtree (clean), Caveat (handwritten), Anton (big bold headline). All must support accented letters, including Romanian.

**Shapes and depth:** 16px corners on panels and cards, fully rounded buttons, thin borders, one light shadow. The board itself has crisp, nearly square corners, like a real poster.

**App icon:** an O with a speech bubble's tail. In browser tabs it is plum on lilac, because Safari adds a white edge to dark icons. On phone home screens it is off-white on plum.

**Icons:** one simple line set (Lucide). Every icon has a label or a tooltip.

**Motion:** 150 to 250ms, gentle easing. A new photo fades in and settles. No bouncing, confetti or sparkles.

**Avoid:** heavy gradients, glass effects, glitter, emoji in the interface, stock illustrations, all-pink styling, dark mode in v1.

## 2. Main user journeys

**New visitor:** lands on the Gallery, sees boards, taps the button to make one, builds without signing in, signs in when they tap Save.

**Visitor from a shared link:** lands directly on that person's board, not the Gallery. Sees a clear "Make your own" button.

**Returning user:** signed in, lands on My boards.

## 3. Navigation

- Top bar on every page, including inside a board, with two tabs: **Gallery** and **My boards**.
- Profile circle on the right: log in, log out, settings.
- Inside a board, a back arrow returns to My boards.

## 4. Gallery

- Until public boards exist, the Gallery is hidden and My boards is the first page.
- Default landing page for new visitors. Anyone can browse without an account.
- One short line at the top: "Dream it out loud." Under it, "Make your vision board. Share it or keep it private." and a prominent "Make your board" button.
- Above the boards, a small heading: "See what others are dreaming about". It isn't there while there are no boards.
- Grid of thumbnails of all boards currently set to public. Show the board name, and the maker's name only if they added one (see section 9).
- Tapping a thumbnail opens that board.
- Starts with a few example boards, so it is never empty.
- Every public board has a **Report** button, except for its owner. Nobody sees **Report** or **Take down** on their own board, the admin included; they use the sharing controls. A reported board of the admin's is handled under Reports like any other. No account is needed. A reported board leaves the Gallery right away for the person who reported it, in that browser. For everyone else it stays until the admin decides.
- Reports go to a page only the admin can open. The admin can take any board down, put it back, or keep it up, which clears the reports. Putting a board back clears its reports too, and it is in the Gallery again at once. Their account menu shows how many boards are waiting for a decision.
- Taking a board down never deletes it. Its owner can still open, edit and delete it for themselves. My boards and Share tell them it was reported and taken down, with the admin's reason if there is one, and never who reported it.
- The owner can ask for it back in the Gallery, with an optional message. The admin sees this under Reports and puts it back or keeps it down. Editing alone never puts it back.
- For someone who keeps posting things that aren't okay, the admin can turn off their sharing. Nobody else can then see any of their boards, including new ones and copies, until the admin turns it back on. They can still make boards for themselves.

## 5. My boards

- A grid of image thumbnails with names, like a shelf.
- The first tile is always "+ New board".
- Empty state: only that tile, with a line such as "Start your first board."
- People can have multiple boards. Each has its own name and its own privacy setting.
- Opening a saved board shows it large and clean, with no editing tools and no prompts, so people can simply look at it. An **Edit** button opens the editor. Shared links use the same clean view, with "Make your own" instead of Edit.
- Boards can be renamed and deleted, here and while a board is open: its name is shown, and tapping it opens the same menu. Ask for confirmation before deleting.

### Versions: seeing a board evolve

- A board's menu has **Start a new version**. It keeps the board as it is today, saved with its number and the date, and carries on as the next version.
- Versions are numbered: a board starts as v1, and each new version adds one ("Board 1 v4"). Numbers are never reused, even after a version is deleted.
- This is separate from "+ New board", which starts fresh.
- My boards shows one tile per board, always the newest version, with its number after the name, such as "Board 1 v4". A board that has only ever had one version shows no number.
- Opening a board with versions shows a simple row of thumbnails with numbers and dates, oldest to newest. Tapping one shows it in the clean view.
- Earlier versions are view only and can be deleted. **Use as a new board** copies one into a separate board.
- Only the owner sees earlier versions. The Gallery and shared links always show the newest one. Say this when someone starts a new version of a public or shared board.
- Ordinary edits autosave to the current version. A new version is only made when the person asks for one.

## 6. The board editor

### Saving

- Signed in: every change saves automatically, with a small, quiet "Saved" note. No save button needed.
- Not signed in: keep the draft on the device as they work, and show a **Save** button that asks them to sign in. After that, autosave takes over.
- **Done** means "I'm finished editing for now". It makes sure everything is saved, tucks away the side panel and all tools, and shows the board in the clean view. **Edit** then takes the place of Done, and tapping it brings the tools back.
- When someone isn't signed in, **Save** sits where Done would be.
- If the connection drops, keep the changes on the device, say so calmly, and save when it returns.
- If one photo can't be opened, show a calm placeholder in its place and still save everything else.

### Canvas

- One fixed portrait shape for everyone, on every device: 4:5 ratio, exported at 1080 x 1350.
- The board looks identical on phone and laptop. It only scales.
- No photo slots. People place things freely, like a collage.
- Background: off-white by default, with a simple row of 6 to 8 color dots to change it. Writing placed straight on the board stays readable: dark text turns white on a dark board, and white text turns dark on a light one.
- Every new board starts with one editable text box in the middle that says "Vision board". No year and no placeholder picture.

### Selecting and deleting

- Tap any photo or text to select it. Its controls appear only then. With a finger, a tap just beside something small counts too, and a tap on the empty part of a text's box reaches what can be seen there. Tapping something, letting it go and tapping it again always just selects it, however quickly.
- Anything on the board can be deleted, including the starting "Vision board" text: a trash button on every device, plus the Delete key on a computer.
- **Center lines:** while something is moved and its middle nears the middle of the board, a thin line appears, up and down or across, and it settles there lightly. It is just as easy to move past, and to put something right beside the line. The lines go away on release and are never part of the board or a saved picture.
- **Several at once:** tap **Select** at the top, then tap everything that belongs together. If one thing is already selected, it counts as the first. On a computer, clicking with Shift held, drawing a box from an empty spot, or Cmd or Ctrl with A works too. Drag any of them to move them all. Pull a corner of the box around them, or pinch, to resize them together, writing included. The Delete button removes them all, and one undo brings them back.
- Resizing: pull a corner. A text also has a handle in the middle of each side that makes it narrower or wider, hidden while the text is too small for the handles to stay apart.
- **Small things on a phone:** the frame around a small text, photo or shape is larger than the thing itself, so a finger fits inside. Dragging anywhere in the frame moves it, even where it lies over something else. Only the corners resize it, and the round handle, a little way off, tilts it.
- Deleting an element needs no confirmation, because undo brings it back.

### Photos

- Search for photos inside the editor and pick from a few results.
- **Upload from your device**, given equal prominence with search. On a phone, open the photo library or camera. On a computer, choose files or drag them onto the board. Allow several at once.
- **Paste a picture** copied elsewhere: with the usual keys on a computer, or with a **Paste** button next to Upload on a phone. Where a phone doesn't let the button do it, a box appears to press and hold and paste into. It is treated like an uploaded photo.
- Accept JPG, PNG, WebP and iPhone HEIC photos. Show upload progress, and a friendly message if a file can't be used.
- Remove hidden location data from uploaded photos, since boards can be public.
- A picked photo drops into the middle of the board. Then move, resize, layer or delete it.

### Cropping photos

For arranging a photo, not retouching it.

- **Crop:** select a photo and tap **Crop** in its controls, or double-tap the photo. Drag the edges, then tap away to finish.
- **Crop to a shape:** a photo can be a plain rectangle, or have rounded corners, or be a circle, heart or arch.
- The full photo is always kept, so a crop or shape can be changed or removed later.
- Photos with a see-through background keep it, with no white box behind them.
- No filters, brightness or retouching. Removing backgrounds is a later idea, if people ask for it.

### Rotating and flipping

- **Rotate:** photos, text and shapes. Drag the round handle next to the selected item to tilt it freely, or twist it with two fingers. It settles lightly at every quarter turn, with a thin line through its middle that shows it is straight, and is just as easy to turn past. **Rotate** in its controls gives it a quarter turn, or takes a tilted item to the next straight position.
- **Flip:** mirrors a photo left to right. Only photos flip.
- Both work together with cropping, photo shapes and notes, and show everywhere the board does, including saved pictures. The photo itself is never changed.
- The back of a rotated photo is always upright, so it can be read.
- Rotated text is upright while it is being written, so it can be read.

### Notes on the back of photos

Like writing on the back of a printed photo. Always optional.

- **Writing:** select a photo in the editor and tap **Write on the back** in its controls. The photo turns over to show a paper-colored back with space to type. Tapping outside turns it face up again. Notes autosave.
- **Reading:** in the clean view, a photo with a note has a small folded corner. Tap the photo and it turns over; tap again to turn it back. Photos without a note do nothing.
- The back keeps the photo's shape. If the photo is small, it grows to a readable size while turned over. If the note is longer than the space, a down arrow expands it.
- Plain text only, in one font. Up to 500 characters.
- **Private by default:** only the owner sees a note, even on a public or shared board. Each note has a **Show to others** switch, off by default. Keep private notes out of anything sent to other viewers, not just hidden on screen.
- Copying someone's board never copies its notes. Saved pictures and link previews show the front of every photo.
- No double-tap or hidden gestures. With reduced motion on, fade instead of flipping.

### Text

- "Add text" button, always available, for anything the person wants to write.
- Tapping a selected text opens it with the cursor where the tap was, so words can be added in the middle. A new text, or the starting one, is selected whole, to be written over. While writing, a tap on or close to the words only moves the cursor; tapping further away finishes.
- Four fonts: a classic serif, a clean sans, a handwritten one, and a big bold headline one.
- Controls for size, color and an Instagram-style highlight behind the text. **Size** is a slider.
- **Align** puts the lines to the left, in the middle or to the right. Tapping it goes to the next one. New text is in the middle.

### Shapes

- An **Add shape** button with six simple shapes: circle, rectangle, pill, heart, star and speech bubble.
- Pick a fill color from the board colors. Move, resize, layer and delete it like anything else.
- Pulling a corner stretches a shape freely. On a computer, holding Shift keeps its proportions. Photos and text always keep theirs.
- Writing inside is optional: double-tap the shape to type, using the same fonts, colors and alignment as text. Text wraps and stays inside the shape. Its **Size** slider goes as big as the shape has room for. Making the shape bigger leaves a chosen size as it is; making it smaller shrinks the text only when it no longer fits.
- No outlines, shadows, custom drawing or extra shapes in v1.

### Side panel

- Opens on the left. Contains photo search, Upload, Text and Shape buttons, and below them the categories with their questions (section 7).
- The questions section has a title and a subtitle, so it is clear they are optional help:

> **Need a spark?**
> Tap a theme for a few questions.

- **Start here** comes first and is open by default. The ten categories follow as a simple list, closed by default.
- Each heading is one large button with an arrow that points right when closed and down when open. Tap to expand, tap again to collapse. Several can be open at once.
- No scores, no progress, and no hint that every category needs filling.
- Questions are for reading and thinking. They are not dragged onto the board. The person adds a text box and writes their own answer.
- **Laptop:** open by default, with an arrow to tuck it away.
- **Phone:** closed by default. A small button at the bottom slides it up; swipe down to close.

### Laptop and phone

- Laptop is the main place to build. Phone must also work well.
- Phone: drag with one finger, pinch to resize.
- Viewing a shared board must look great on a phone.

## 7. Categories and questions

**Writing rule:** second person, present tense, as if it is already real. Exceptions are the Start here questions, the first Family and friends questions, and the two imagining questions in Growth.

**Start here**
1. How do you want to feel?
2. What makes your life feel meaningful?
3. What do you want more of?
4. What do you want to let go of?

**Career**
1. What does success look like?
2. What does your ideal Tuesday look like?
3. What are you known for?

**Money**
1. What does wealth look like?
2. How is your money growing?
3. What do you love spending on?

**Health**
1. What does your healthiest self look like?
2. How do you feel in your skin?
3. What does well-rested feel like?

**Love**
1. What makes you feel seen and loved?
2. When do you feel most supported?
3. What does loving yourself look like?

**Family and friends**
1. How do you want to show up for your people?
2. Who do you want to see more of?
3. What traditions do you want to start or keep?

**Travel**
1. Where do you wake up?
2. What are you tasting, seeing or hearing for the first time?
3. Who's with you?

**Home**
1. Where do you live?
2. How does it feel when you walk in the door?
3. Who's around your table?

**Growth**
1. What values do you live by?
2. What does making an impact mean to you?
3. What would you try if nobody was watching?
4. What would you do if money were no object?

**Creativity**
1. What lights you up?
2. What are you creating or building?
3. Where does your work get seen or heard?

**Fun**
1. How do you spend a free Saturday?
2. What makes you laugh the hardest?
3. What are you saying yes to?

Keep categories and questions in one content file so they can be edited without touching the interface.

### Tips

- A small lightbulb button in a corner of the editor, on new and existing boards. Closed by default.
- Tapping it opens one small card with the three tips below. An X, or tapping the lightbulb again, closes it.
- It never opens by itself. Tips appear nowhere else: not on loading screens, in the Gallery or on finished boards.

> **Dream:** Picture your life in the future, on any timeframe you like. Think big.
>
> **Make:** Drop in photos and thoughts freely. Then edit, refine and make it yours.
>
> **Review:** Spend a minute a day with your board. Think about what you can do to get closer to your goals.

Keep tips in the same content file as the questions. Do not make scientific or medical claims in them.

## 8. Accounts

- No account needed to browse, open a shared link, or start building.
- Ask people to sign in only when they tap Save, share, make a board public, or copy someone's board. Their unsaved board must survive signing in.
- Two options: Google, and an email link. No passwords.
- After sending a link, say "Check your email", with **Resend email** (once a minute) and a quieter **Use a different email**.
- The email link works best in the browser where the board was started, so say that when sending it. If it opens somewhere else, the unsaved board stays safe in the first browser, and the app explains where to find it.
- Inside other apps, such as LinkedIn or X, Google refuses its login. Someone signed out who starts a board there sees a small note once: "Edit boards in your browser to save them." with **Copy link to Out Loud**. After copying, the note says "Copied! Now paste it into your browser." until it is closed. It can be closed, and nothing shows on the main page.

## 9. Privacy and sharing

Privacy and sharing are separate controls.

At the top of Share, before any choice, say: "Only share pictures you're allowed to use."

**Privacy toggle: who finds it in the Gallery**

Show this line above the toggle, before the person chooses:

> Public boards appear in the Gallery, where anyone can see them. Private boards don't.

- **Private** (default): not in the Gallery. Only you can see it, unless you share its link.
- **Public:** appears in the Gallery for anyone to see.
- The Gallery and link previews show a picture of the board. That picture follows every change on its own, a few seconds after the person pauses, whichever way they leave the board. Anything missed, such as after closing the tab straight away, is caught up the next time they open the app. These pictures aim for 80 KB or less each, in every browser, so the main page opens fast.

**Share: sending it to people yourself**

Show each option with its explanation next to it:

- **Copy link:** "Anyone with this link can open your board." View only. On a private board, add: "It still won't appear in the Gallery."
- **Save as picture:** "Download an image to post or keep." The picture does not give anyone access to the board. Only the board's owner gets this option. Visitors can still pass on the board's link, and copy it if it's public. It must be possible to save it to the phone's photos on any iPhone or Android phone: iPhones use the share menu, Android phones download it, and where neither works, such as inside some other apps, people are told to open the page in Safari or Chrome. Saving never replaces the page with the picture. The window keeps to the picture, its buttons and at most one short line.

A private board's link does not work for others until its owner presses "Copy link". After that, show "Link sharing is on" with a "Turn off link" option.

**Names: anonymous unless the person adds one**

- Public and shared boards show no name by default.
- When someone makes a board public or shares its link, show one optional box: "Optional: Add your name". They can type anything they like, such as "Eva G.", or leave it empty. It can be changed or removed later.
- Never fill the name in from Google, and never show an email address.
- Each board still belongs to an account behind the scenes, so its owner can edit or delete it and the admin can act on reports.

**Link previews:** a shared link shows an image of the board on LinkedIn, X and similar sites.

**Copy a board:** any public board has a "Copy this board" button. The copy goes to the person's own My boards, private by default, with a small "Inspired by [name]" credit, or "Inspired by a board in the Gallery" if the maker added no name. The original is never changed.

## 10. Technical notes

- Built and hosted with Lovable, using its built-in backend (Lovable Cloud).
- Enforce privacy in the database with row-level security. Hiding things in the interface is not enough.
- Photo search uses a free stock photo API. Default: Pixabay (Pexels has paused new keys). Follow the provider's current credit and usage rules.
- People's browsers ask Pixabay directly, because it often turns the app's server away. The browser gets the photo key from the app when someone searches, so the key isn't secret. It only searches free photos. The server is the fallback. Every other key stays on the server, never in browser code.
- Cache repeat searches, and show a friendly message if the search limit is reached.
- Copy a chosen photo from search to file storage, the same as an uploaded one. The provider doesn't allow permanent links to its photos. Limit upload size. For now the limit is 25 MB per photo, and large photos are scaled down to 2000px on their longest side.
- Photos uploaded to a private board must be private too, not reachable by a public file address.
- Exported pictures must include all photos and fonts.
- Product tracking counts steps such as starting and finishing a board, without emails or board contents.

## 11. Not in v1

- AI image generation
- Removing photo backgrounds, filters, brightness and retouching
- A variety of templates
- Making only parts of a board private
- Draggable word lists
- Comments, likes or following
- Landscape or custom board sizes
- A Wheel of Life visual, scores, averages, weekly check-ins or pattern tracking
- Reminders, streaks or notifications
- An automated agent review loop (add after launch)
