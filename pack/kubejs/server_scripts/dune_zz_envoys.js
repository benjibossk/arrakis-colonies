// priority: -5
// Five more people of our own (drawn by tools/envoys_dune.py) on calm steps of era 3 missions. Only data: dune_late_faces.js
// makes them stand at the place, say their three lines and leave. Loaded after the stories: it adds `face` to their steps.
// Never on a step that is a fight, a chase, a tail or ends on arrival. A step that is gone is skipped, the mission plays on.
const ENV_FACES = {
  'fremen_rifleman@ringer': { e3_preacher: ['sheets', 'widows'], e3_qanats: ['gates'] },
  'corrino_trooper@copyist': { e3_faradn: ['shelves', 'soldiers', 'witness'] },
  'corrino_trooper@drummer': { m3_tyekanik: ['ranks'] },
  'fremen_rifleman@cistern': { e3_jacurutu: ['gift', 'blades'], n3_shuloch: ['price'] },
  'atreides_trooper@usher': { e3_preacher: ['rail', 'alms'] }
}

Object.keys(ENV_FACES).forEach(face => {
  Object.keys(ENV_FACES[face]).forEach(op => {
    if (!OPS[op]) return
    Object.keys(OPS[op].ways).forEach(way => {
      OPS[op].ways[way].forEach(step => {
        if (ENV_FACES[face][op].indexOf(step.id) >= 0) step.face = face
      })
    })
  })
})
