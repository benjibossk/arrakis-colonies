// Quests of the book completed by a system which did not know about them (tools/build_quests.py, custom tasks).
const QUEST_MARKS = { arbiter: '5273B29611D9F421', veteran: '311242F027D3FAA2',
  cistern: '3C01D935816984D5', suk: '1EC73924AEC5A3DE', kulon: '3F29E7281F428402' }

function duneQuestMark(server, p, key) {
  server.runCommandSilent(`ftbquests change_progress ${p.username} complete ${QUEST_MARKS[key]}`)
}
