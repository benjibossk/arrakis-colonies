// /bug answers with the place where bugs are reported: the bug form on GitHub, or Discord.
// It writes no report itself and sends nothing; it only says where the play log of the session is. Anything typed after /bug is accepted and ignored.
const BUG_REPORT_URL = 'https://github.com/benjibossk/arrakis-colonies/issues/new?template=bug.yml'
const BUG_DISCORD = 'https://discord.gg/n4HpGjGFJe'

function bugWhere(source) {
  source.sendSystemMessage(TR('bug.public').color('yellow'))
  source.sendSystemMessage(TR('bug.link').color('aqua').underlined(true).clickOpenUrl(BUG_REPORT_URL).hover(TR('bug.hover')))
  // dune_playlog.js: only when a log is really written
  if (typeof playLogOn == 'function' && playLogOn()) source.sendSystemMessage(TR('bug.log').color('gray'))
  source.sendSystemMessage(TR('bug.discord').color('gray').clickOpenUrl(BUG_DISCORD).hover(TR('bug.hover')))
  return 1
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  e.register(C.literal('bug')
    .executes(c => bugWhere(c.source))
    .then(C.argument('text', A.GREEDY_STRING.create(e)).executes(c => bugWhere(c.source))))
})
