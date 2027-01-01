# Design, animation and licences

## The idea

Security as a transit network. Topics are lines, lessons are stops, and your progress is a journey. Page headers look like station signs: a navy band, a coloured square with an icon, and a strip in the line's colour.

- **Navy** for signs, **yellow** only for the main action and the current page, **line colours** for everything that belongs to a topic.
- **Overpass**, a typeface based on road signs, for text. **Overpass Mono** for commands.
- Red, green and grey in diagrams always come with a badge or a dashed outline, so colour is never the only signal.

Colours are variables at the top of `src/styles.scss`, once for light and once for dark.

## What moves, and why

| Where | What happens |
| --- | --- |
| Home, hero map | Lines draw themselves and trains run. Point at a stop to see its lines; select it to start that topic |
| Home, each line | The train waits at your next unfinished stop and travels to the one you point at |
| Lesson diagram | Builds up on arrival. Select a part to trace its connections |
| Lesson steps | The line fills in as you advance |
| Questions | A nudge for a right answer, a shake for a wrong one |
| Labs | Cipher wheel, flipping bits, guessing-time meter |
| Incidents | Entries rise into view as you scroll |

Readers who ask their system for reduced motion get the same content without movement. The hero map and the diagrams have pause buttons.

## Waiting and problems

Every call to the server covers the page with a loader: a train on a loop around the site's mark. Meanwhile clicks, keys and page changes are held back. There is no Cancel button, so every call has a time limit instead.

| When | What the reader sees |
| --- | --- |
| Under 0.15 seconds | Nothing, so quick answers do not flicker |
| After that | What is happening, such as "Signing you in" |
| 4 seconds | "This is taking longer than usual" |
| 10 seconds | "Your connection seems slow" |
| Connection fails | "Trying again, attempt 2 of 3", for calls that are safe to repeat |
| 15 seconds without an answer | That attempt ends. No new attempt starts after 30 seconds |
| It still fails | A dialog that explains it, with **Try again** or **OK** |

Progress is saved in the background. That covers the page only if it takes longer than 0.15 seconds, so it never swallows typing. If saving keeps failing, the dialog appears once and not after every step.

Dialogs say what happened, then what to do. Technical words stay out, apart from a small error number for support. A request that may have gone through, such as creating a class, is never repeated by itself, and the dialog says to check first.

All texts are in `src/app/core/problems.ts`.

## Adding to it

- **An icon**: import it from `lucide` in `src/app/core/icons.ts`, give it a short name, then use `<app-icon name="..." />` or the name in a lesson.
- **A scroll reveal**: add `appReveal` to the element.
- **Other animation**: call Motion's `animate` inside `MotionService.run()`.

## Licences

| Part | Licence | Source |
| --- | --- | --- |
| Motion | MIT | https://motion.dev |
| Lucide icons | ISC | https://lucide.dev |
| Overpass fonts | SIL Open Font License 1.1 | https://overpassfont.org |
| Angular, Angular Material, Bootstrap | MIT | https://angular.dev, https://getbootstrap.com |

All of these allow commercial use; keep their notices. The site serves them at `/licenses.txt` and `/font-license.txt`. The hero map, train, cipher wheel, diagrams and site icon were made for this project.
