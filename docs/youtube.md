# YouTube

## How the video plays

The round is YouTube's own embedded player, on `youtube-nocookie.com`, stretched over the whole screen. It starts muted, because browsers let a muted video play without a click, and the sound comes on a moment later if the player wants it. It waits for the sound that opens the round: the chime of the match in the first, the countdown in the others. If the browser refuses the sound, which happens after a reload and on most iPhones, the video goes on muted, the sound button says so, and the next tap or key anywhere asks again. A drag, Escape or a key like Shift does not count, because browsers give no sound for them. It has to be asked inside that tap: Safari refuses it a moment later. A refusal pauses the video, so after three of them in a round only the sound button asks. Each round starts over, with a new try at the sound and three more taps. A refusal is never saved as the player's choice.

The sound button mutes with one press, and shows a slider for the volume when a mouse is over it or the keyboard reaches it. A finger has no way to be over it, so its first tap opens the slider, and turns on a sound that was off; a second tap mutes, and a tap anywhere else closes the slider. The volume and the mute are kept in the browser with the name and the emoji, for every match after. A slider brought down to nothing mutes, and the button then brings the sound back at 20, or it would come back at the last number the slider went through, which nobody hears. iPhone and iPad do not let a page set the volume of a video, only mute it. There the slider sets the game's own sounds and mutes the video at zero, and a line under it says that the side buttons set the volume of the video. A switch in the same place turns off the game's own sounds alone.

On a tall screen the video fills the height and its sides fall outside, so dragging looks around.

The host decides whether players may go back and ahead 5 seconds and change the speed. With both off the match is hardcore: the video just plays. A skip never leaves the part of the video that was chosen for the round, and every round starts at the normal speed. There is no pause, because a paused player shows the title. The buttons are gone from a hardcore match, but nothing stops someone who drives the player from the browser's tools.

## How YouTube could give the answer away

Almost every video has the city in its title, so the title is the answer.

| Where it would show                                                                 | What the game does                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The title bar, for the first seconds, after a skip and whenever the video is paused | A cover stays over the video until it has played for 3 seconds, and comes back whenever it stops. The bar also falls outside the screen, because the player hangs 60 px above it. That alone hides it after a skip, when a cover would hide the street too: the bar was measured at 52 px on a computer and on the players YouTube gives to iPhone and Android |
| The player's controls, menus and suggested videos                                   | No controls, no keyboard, no full screen, and nothing on the player can be clicked. A video never reaches its end: it goes back to where the round started                                                                                                                                                                                                     |
| The `title` of the iframe, which screen readers read                                | Replaced with a neutral text                                                                                                                                                                                                                                                                                                                                   |
| Our own server                                                                      | It sends only the video's id and where to start and stop. The place, the title and the channel are sent with the reveal, and a test checks every byte sent before it                                                                                                                                                                                           |

## What still leaks

**The video's id is in the page,** because YouTube needs it. Someone who opens the browser's tools can look the video up, and the embedded player also receives the title in its own data. No game that embeds YouTube can hide this. It takes deliberate cheating, not a glance.

**Some videos carry marks of their own,** such as a channel's watermark or a street's name written on the picture. The frames where rounds start were looked at by eye and the worst were left out, but not every second of 845 long videos was watched.

**Shop signs, plates and languages are the game,** not a leak.

## When automation runs the browser

YouTube does not start most tour videos in a browser launched by Playwright, with or without a window. It plays in an ordinary Chrome, which `infra/scripts/screenshots.ts` opens and then connects to.
