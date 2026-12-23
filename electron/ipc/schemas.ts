import { z } from 'zod';

/**
 * Every IPC argument is validated with these schemas before it reaches a service.
 *
 * The renderer is treated as untrusted input: a bug there (or an injected script)
 * must not be able to send malformed data into SQLite or the filesystem.
 */

export const idSchema = z.number().int().positive();
export const optionalIdSchema = z.number().int().positive().nullable().optional();
export const shortText = (max = 200) => z.string().max(max);
export const settingsColor = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Colors must be hex values such as #ffffff');

/* Songs ------------------------------------------------------------------ */

const sectionTypeSchema = z.enum(['intro', 'verse', 'chorus', 'bridge', 'outro', 'custom']);

const songSectionSchema = z.object({
  id: z.string().min(1).max(120),
  type: sectionTypeSchema,
  label: z.string().max(120),
  text: z.string().max(20_000),
});

export const songCreateSchema = z.object({
  title: z.string().min(1).max(200),
  author: z.string().max(200).optional(),
  copyright: z.string().max(200).optional(),
  ccliNumber: z.string().max(20).nullable().optional(),
  category: z.string().max(60).optional(),
  notes: z.string().max(20_000).optional(),
  songKey: z.string().max(20).optional(),
  tempo: z.string().max(20).optional(),
  sections: z.array(songSectionSchema).max(60).optional(),
  defaultBackground: z.string().max(300).nullable().optional(),
  themeId: optionalIdSchema,
});

export const songUpdateSchema = songCreateSchema.partial();

/** Update payloads carry the record id together with the changed fields. */
export const songUpdatePayloadSchema = songUpdateSchema.extend({ id: idSchema });

export const songQuerySchema = z
  .object({
    search: z.string().max(200).optional(),
    category: z.string().max(60).optional(),
    themeId: optionalIdSchema,
    limit: z.number().int().min(1).max(500).optional(),
    offset: z.number().int().min(0).max(100_000).optional(),
  })
  .optional();

/* Bible ------------------------------------------------------------------ */

export const bibleBookQuerySchema = z
  .object({ translation: z.string().max(20).optional() })
  .optional();

export const bibleChapterQuerySchema = z.object({
  book: z.string().min(1).max(60),
  translation: z.string().max(20).optional(),
});

export const bibleVerseQuerySchema = z.object({
  book: z.string().min(1).max(60),
  chapter: z.number().int().min(1).max(200),
  translation: z.string().max(20).optional(),
});

export const biblePassageSchema = z.object({
  book: z.string().min(1).max(60),
  chapter: z.number().int().min(1).max(200),
  startVerse: z.number().int().min(1).max(200),
  endVerse: z.number().int().min(1).max(200),
  translation: z.string().max(20).optional(),
});

export const bibleSearchSchema = z.object({
  text: z.string().max(200),
  translation: z.string().max(20).optional(),
  book: z.string().max(60).optional(),
  testament: z.enum(['OT', 'NT']).optional(),
  limit: z.number().int().min(1).max(200).optional(),
  offset: z.number().int().min(0).max(100_000).optional(),
});

export const bibleTranslationSchema = z.object({ translation: z.string().min(1).max(20) });

/* Presentations ---------------------------------------------------------- */

const slideStyleSchema = z.object({
  fontFamily: z.string().max(80).optional(),
  fontSize: z.number().min(12).max(240).optional(),
  fontWeight: z.number().int().min(100).max(900).optional(),
  color: settingsColor.optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  verticalAlign: z.enum(['top', 'middle', 'bottom']).optional(),
  outlineWidth: z.number().min(0).max(20).optional(),
  outlineColor: settingsColor.optional(),
  shadow: z.boolean().optional(),
  uppercase: z.boolean().optional(),
  lineHeight: z.number().min(0.9).max(3).optional(),
  backgroundColor: settingsColor.optional(),
  backgroundImage: z.string().max(300).nullable().optional(),
  backgroundVideo: z.string().max(300).nullable().optional(),
  transition: z.enum(['none', 'fade', 'slide', 'zoom']).optional(),
  transitionDuration: z.number().min(0).max(3000).optional(),
});

const slideSchema = z.object({
  id: z.string().min(1).max(120),
  kind: z.enum(['lyrics', 'bible', 'text', 'title', 'image', 'video']),
  title: z.string().max(200),
  text: z.string().max(20_000),
  reference: z.string().max(200),
  imagePath: z.string().max(300).nullable(),
  videoPath: z.string().max(300).nullable(),
  style: slideStyleSchema.default({}),
  notes: z.string().max(4000),
});

export const presentationCreateSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  slides: z.array(slideSchema).max(500).optional(),
});

export const presentationUpdateSchema = presentationCreateSchema.partial();
export const presentationUpdatePayloadSchema = presentationUpdateSchema.extend({ id: idSchema });

/* Schedules -------------------------------------------------------------- */

const scheduleItemSchema = z.object({
  id: z.string().min(1).max(120),
  type: z.enum(['song', 'bible', 'presentation', 'media', 'announcement']),
  refId: z.number().int().positive().nullable(),
  title: z.string().max(200),
  detail: z.string().max(500),
  note: z.string().max(1000),
});

export const scheduleCreateSchema = z.object({
  title: z.string().min(1).max(200),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD'),
  items: z.array(scheduleItemSchema).max(200).optional(),
});

export const scheduleUpdateSchema = scheduleCreateSchema.partial();
export const scheduleUpdatePayloadSchema = scheduleUpdateSchema.extend({ id: idSchema });

export const scheduleItemResolveSchema = scheduleItemSchema;
export const liveScheduleItemSchema = z.object({ item: scheduleItemSchema, scheduleId: idSchema });

/* Media ------------------------------------------------------------------ */

export const mediaQuerySchema = z
  .object({
    search: z.string().max(200).optional(),
    type: z.enum(['image', 'video']).optional(),
    category: z.string().max(60).optional(),
  })
  .optional();

export const mediaUpdateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  category: z.string().max(60).optional(),
});
export const mediaUpdatePayloadSchema = mediaUpdateSchema.extend({ id: idSchema });

/* Themes ----------------------------------------------------------------- */

const themeSettingsSchema = z
  .object({
    fontFamily: z.string().max(80),
    fontSize: z.number().min(12).max(240),
    fontWeight: z.number().int().min(100).max(900),
    color: settingsColor,
    backgroundColor: settingsColor,
    align: z.enum(['left', 'center', 'right']),
    verticalAlign: z.enum(['top', 'middle', 'bottom']),
    outlineWidth: z.number().min(0).max(20),
    outlineColor: settingsColor,
    shadow: z.boolean(),
    shadowColor: settingsColor,
    shadowBlur: z.number().min(0).max(60),
    uppercase: z.boolean(),
    lineHeight: z.number().min(0.9).max(3),
    maxLinesPerSlide: z.number().int().min(1).max(10),
    backgroundImage: z.string().max(300).nullable(),
    backgroundVideo: z.string().max(300).nullable(),
    transition: z.enum(['none', 'fade', 'slide', 'zoom']),
    transitionDuration: z.number().min(0).max(3000),
    padding: z.number().min(0).max(30),
  })
  .partial();

export const themeCreateSchema = z.object({
  name: z.string().min(1).max(80),
  settings: themeSettingsSchema,
});

export const themeUpdateSchema = themeCreateSchema.partial();
export const themeUpdatePayloadSchema = themeUpdateSchema.extend({ id: idSchema });

/* Settings & network ----------------------------------------------------- */

export const settingsPatchSchema = z
  .object({
    defaultThemeId: z.number().int().positive().nullable(),
    defaultBibleTranslation: z.string().max(20),
    projectorDisplayId: z.number().int().nullable(),
    stageDisplayId: z.number().int().nullable(),
    networkEnabled: z.boolean(),
    networkPort: z.number().int().min(1024).max(65535),
    remotePin: z.string().regex(/^\d{4,8}$/),
    requirePin: z.boolean(),
    operatorNotes: z.string().max(2000),
    showReferences: z.boolean(),
    logoPath: z.string().max(300).nullable(),
    slideBackground: z.object({
      kind: z.enum(['theme', 'color', 'scene', 'image', 'video']),
      value: z.string().max(300),
      dim: z.number().int().min(0).max(80),
    }),
    autoSave: z.boolean(),
  })
  .partial();

export const pinSchema = z.object({ pin: z.string().regex(/^\d{4,8}$/) });
export const portSchema = z.object({ port: z.number().int().min(1024).max(65535) });
export const toggleSchema = z.object({ enabled: z.boolean() });
export const requirePinSchema = z.object({ requirePin: z.boolean() });

/* Live ------------------------------------------------------------------- */

export const stageMessageSchema = z.object({ message: z.string().max(300) });
export const stageNotesSchema = z.object({ notes: z.string().max(2000) });
export const slideIndexSchema = z.object({ index: z.number().int().min(0).max(10_000) });
export const displayIdSchema = z.object({ displayId: z.number().int().nullable() });

/* Misc ------------------------------------------------------------------- */

export const backupPathSchema = z.object({ backupPath: z.string().min(1).max(2000) });
export const externalLinkSchema = z.object({ url: z.string().url().max(2000) });
export const rendererErrorSchema = z.object({
  message: z.string().max(4000),
  stack: z.string().max(8000).optional(),
});
export const openFolderSchema = z.object({ target: z.enum(['data', 'media', 'logs']) });
