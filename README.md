# Mi biblioteca

A personal reading library where every book opens into its own illustrated, animated world. The interface and the texts are in Spanish.

**[Open the app](https://mi-biblioteca-beta-taupe.vercel.app)**

![A book opened: The Count of Monte Cristo](docs/book.jpg)

![The shelf](docs/shelf.jpg)

## What it does

- **30 illustrated books.** Each one is a set of painted layers moved by a small WebGL engine: depth, light, weather and characters that react to the pointer or the finger.
- **Made for rereading.** What it is about, the spoiler (covered until you ask for it), what the author was really getting at, and your own opinion.
- **Ratings with half stars**, kept apart from the readers' average.
- **A year in books**: pages, longest read, favourites, and an image to share.
- **Phone first.** Its own layout, swipe between scenes, panels that close by dragging.
- **Private by design.** No accounts and no server: what you write stays in your browser, with export and import.

## How it is built

Plain HTML, CSS and JavaScript, with no runtime dependencies.

| Folder | What is inside |
|---|---|
| `app/src` | Library, shelf, reader, diary, yearly recap |
| `app/compila.mjs` | Build script: joins everything into one page plus one file per book |
| `mundos` | The WebGL engine and the 30 book worlds, loaded on demand |

```
node app/compila.mjs
```

Then open `app/salida/mi-biblioteca.html`. It also works by double click, without a server.

## Credits

Built with Claude Code. The illustrations were generated with Google's Gemini image models and then cut out, composed and animated in the engine. Readers' ratings come from the source shown next to each one. Fonts are under the SIL Open Font License.

This is a non-commercial personal project. Book covers, titles and characters belong to their authors and publishers.
