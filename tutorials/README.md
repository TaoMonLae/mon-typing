# Publish a tutorial

Edit [content.js](content.js). Each block inside the list is one tutorial. The first block opens by default. You can use English or Mon text.

1. Copy a block, including its final comma, and paste it before the closing `];`.
2. Give it a unique `id` using lowercase English letters, numbers and hyphens. Keep that ID when renaming the tutorial so shared links keep working.
3. Change the title and write one step per quoted line. Square brackets such as `[Space]` show a key. Use curly quotes inside a step or escape a straight double quote as `\"`.
4. For a video, put the MP4 and optional WebP poster and WebVTT captions in [media](../media). Use paths from the site root, such as `media/my-lesson.mp4`. Use a new filename when replacing a video. Omit the three video fields for a written guide, or omit `steps` for a video alone. For Mon captions add `language: "mnw", captionLabel: "ဘာသာမန်",`.
5. Set `action` to the button text and `link` to a page on this site. Omit both for a tutorial without a button.

A written tutorial can be as short as this example.

```js
  {
    id: "timed-test",
    title: "Take a timed test",
    steps: [
      "Open Timed test and choose how long to practise.",
      "Choose where the text comes from. The timer starts on your first key.",
      "Keep typing until the clock runs out to see your result.",
    ],
    action: "Open Timed test",
    link: "practice.html#test",
  },
```

Open [tutorials.html](../tutorials.html) to preview. Run `node --test tests/tutorials.test.cjs` from the project root to check the file. Commit the content and any media together, then publish through GitHub as usual. For content and media changes alone you can skip the offline rebuild. The page checks for updated guides online and keeps the last copy for offline reading. Videos need a connection.

Share a tutorial by appending its ID to the address, for example `https://montypingtutor.com/tutorials.html#timed-test` after you publish the example.
