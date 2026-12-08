import type { PresentationInput, ScheduleInput, SongInput } from '../../../shared/models';
import { createSection } from '../../../shared/song';
import { createSlide } from '../../../shared/slides';

/**
 * Sample content created on first launch.
 *
 * All lyrics and text below were written for WorshipCastBGC (original, not copied
 * from any published song) so the application can ship without licensing risk.
 * Every record is flagged `isSample` so the UI can mark it as removable demo data.
 */

export const SAMPLE_CONTENT_NOTE =
  'Sample content included with WorshipCastBGC. Edit or delete it freely.';

export const sampleSongs: SongInput[] = [
  {
    title: 'Morning Mercy',
    author: 'WorshipCastBGC sample',
    copyright: 'Original sample content — free to use',
    category: 'Worship',
    songKey: 'G',
    tempo: '72',
    notes: SAMPLE_CONTENT_NOTE,
    sections: [
      createSection(
        'verse',
        'Verse 1',
        'The morning breaks and mercy finds me,\nA steady hand to guide my way.\nYou call my name before the sunrise,\nAnd fill this ordinary day.',
      ),
      createSection(
        'chorus',
        'Chorus',
        'Great is Your mercy, new every morning,\nFaithful and true through all my days.\nI lift my voice in grateful worship,\nTo You alone, to You my praise.',
      ),
      createSection(
        'verse',
        'Verse 2',
        'When shadows press and questions linger,\nYour promise holds my weary heart.\nYou are the lamp beside my pathway,\nThe light that never will depart.',
      ),
      createSection('bridge', 'Bridge', 'Every morning, every hour,\nEvery season, every day.'),
    ],
  },
  {
    title: 'You Are Worthy',
    author: 'WorshipCastBGC sample',
    copyright: 'Original sample content — free to use',
    category: 'Praise',
    songKey: 'D',
    tempo: '84',
    notes: SAMPLE_CONTENT_NOTE,
    sections: [
      createSection(
        'verse',
        'Verse 1',
        'We gather here with open hands,\nTo bring the praise that You deserve.\nNo earthly crown, no gold or silver,\nOnly a heart that longs to serve.',
      ),
      createSection(
        'chorus',
        'Chorus',
        'You are worthy, You are worthy,\nSon of God, the Lamb who reigns.\nAll the glory, all the honour,\nYours forever, Yours always.',
      ),
      createSection(
        'bridge',
        'Bridge',
        'Worthy of every song we sing,\nWorthy of everything we bring.',
      ),
    ],
  },
  {
    title: 'Send Us Out',
    author: 'WorshipCastBGC sample',
    copyright: 'Original sample content — free to use',
    category: 'Worship',
    songKey: 'C',
    tempo: '78',
    notes: SAMPLE_CONTENT_NOTE,
    sections: [
      createSection(
        'verse',
        'Verse 1',
        'As we gather in this place,\nFill us with Your grace and truth.\nLet the words we sing this morning\nShape the way we live for You.',
      ),
      createSection(
        'chorus',
        'Chorus',
        'Send us out with hearts on fire,\nHands that serve and voices strong.\nSend us out to love our neighbours,\nCarrying Your hope along.',
      ),
      createSection(
        'verse',
        'Verse 2',
        'Give us courage for the calling,\nGentle words and willing feet.\nLet our worship leave this building\nTo the corners of the street.',
      ),
    ],
  },
];

export const samplePresentation: PresentationInput = {
  title: 'Sample: Welcome & Announcements',
  description: SAMPLE_CONTENT_NOTE,
  slides: [
    createSlide('title', {
      title: 'Welcome',
      text: 'Welcome to Worship\nat BGC',
      reference: '',
      style: { fontSize: 90, fontWeight: 700, align: 'center' },
    }),
    createSlide('text', {
      title: 'Welcome',
      text: 'We are glad you are here.\nPlease silence your phone\nand join us as we worship.',
      style: { fontSize: 54 },
    }),
    createSlide('text', {
      title: 'Announcements',
      text: 'Midweek prayer — Wednesday 7:00 PM\nYouth gathering — Friday 6:30 PM\nVolunteers meeting after service',
      style: { align: 'left', fontSize: 46 },
    }),
  ],
};

/**
 * A sample order of service. Song and presentation references are filled in with the
 * real ids created during seeding.
 */
export function buildSampleSchedule(options: {
  songIds: number[];
  presentationId: number | null;
  serviceDate: string;
}): ScheduleInput {
  const [firstSong, secondSong] = options.songIds;
  return {
    title: 'Sample Sunday Worship',
    serviceDate: options.serviceDate,
    items: [
      {
        id: 'sample-item-1',
        type: 'announcement',
        refId: null,
        title: 'Welcome',
        detail: 'Welcome everyone and share the notices',
        note: 'Greeter team on standby',
      },
      ...(firstSong
        ? [
            {
              id: 'sample-item-2',
              type: 'song' as const,
              refId: firstSong,
              title: 'Opening worship',
              detail: '',
              note: '',
            },
          ]
        : []),
      {
        id: 'sample-item-3',
        type: 'bible',
        refId: null,
        title: 'Scripture reading',
        detail: 'John 3:16',
        note: '',
      },
      ...(secondSong
        ? [
            {
              id: 'sample-item-4',
              type: 'song' as const,
              refId: secondSong,
              title: 'Response song',
              detail: '',
              note: '',
            },
          ]
        : []),
      ...(options.presentationId
        ? [
            {
              id: 'sample-item-5',
              type: 'presentation' as const,
              refId: options.presentationId,
              title: 'Announcements loop',
              detail: '',
              note: '',
            },
          ]
        : []),
    ],
  };
}

/** Next Sunday, used as the date of the sample service. */
export function nextSundayIso(from = new Date()): string {
  const date = new Date(from.getTime());
  const day = date.getDay();
  const daysUntilSunday = (7 - day) % 7 || 7;
  date.setDate(date.getDate() + daysUntilSunday);
  return date.toISOString().slice(0, 10);
}
