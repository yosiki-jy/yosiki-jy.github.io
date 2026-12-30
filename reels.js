// Artist credits stay independent of the exported clips.
function media(id) {
  const { fps, duration, revision } = clipInfo[id]
  const version = revision ? '?v=' + revision : ''
  const path = 'media/' + id
  return { file: path + '.mp4' + version, poster: path + '.webp' + version, fps, duration }
}
const reels = [
  {
    name: 'Movie + Cinematic Reel', ...media('cinematic'),
    title: [['MOVIE +', 69, 78.2609, 245], ['CINEMATIC', 133.5, 78.2609, 318], ['REEL', 198, 78.2609, 157]],
    discipline: ['CG SUPERVISOR', 'LIGHTING LEAD', 'LIGHTING ARTIST'],
    software: ['MAYA', 'NUKE', 'UNREAL ENGINE'],
    renderer: ['ARNOLD']
  },
  {
    name: 'Commercial Reel', ...media('commercial'),
    title: [['COMMERCIAL', 90, 101.45, 318], ['REEL', 197, 128.98, 239]],
    discipline: ['CG GENERALIST', 'LIGHTING ARTIST'],
    software: ['MAYA', 'NUKE', 'SUBSTANCE PAINTER', 'MARI'],
    renderer: ['ARNOLD']
  },
  {
    name: 'AI FILM', ...media('film'),
    title: [['AI', 96, 113.04, 106], ['FILM', 198, 124.64, 304]],
    discipline: ['DIRECTING', 'COMPOSITING'],
    software: ['HIGGSFIELD', 'AFTER EFFECTS'],
    model: ['CLAUDE', 'GPT', 'SEEDANCE', 'SEEDREAM', 'SOUL'],
    etc: '2026 MAEKYUNG AI ADVERTISING CONTEST AWARD'
  },
  {
    name: 'AI R&D', ...media('research'),
    title: [['AI', 96, 113.04, 106], ['R&D', 198, 124.64, 304]],
    discipline: ['GENERATIVE ART', 'WORKFLOW', 'PIPELINE'],
    software: ['HIGGSFIELD', 'BLENDER', 'HOUDINI', 'UNREAL ENGINE'],
    model: ['CLAUDE', 'GPT']
  }
]
