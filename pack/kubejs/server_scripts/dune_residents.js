// The people who live in a place (dune_oldschools.js, dune_chk.js) are soldiers without an army: left alone they stroll
// away and fight the patrols of the land, and nobody replaces the dead. So they get a side and a post, which keeps them
// at home, and nothing can hurt them nor take them for a target (LivingEntity.canBeSeenAsEnemy).
const RES_NBT = 'PersistenceRequired:1b,Invulnerable:1b,DuneSide:"ours",DuneGroup:"home",DuneOrder:"hold",DunePost:[I;0,0,0]'

// where: "execute at ... as @e[..." up to the tag of the marker; tags: written as in a command
// bare: a soldier is made with the blade of his troop in hand, which a gardener or a clerk does not carry
function resWake(s, where, type, tags, name, bare) {
  s.runCommandSilent(`${where}] at @s run summon dune_creatures:${type} ~ ~ ~ {Tags:["res_new",${tags}],${RES_NBT},${bare ? 'HandItems:[{},{}],' : ''}CustomName:'${name}'}`)
  // the post is the spot where they woke: a command cannot write it in the summon
  ;['0', '1', '2'].forEach(i => s.runCommandSilent(`execute as @e[type=dune_creatures:${type},tag=res_new] store result entity @s DunePost[${i}] int 1 run data get entity @s Pos[${i}]`))
  s.runCommandSilent(`tag @e[type=dune_creatures:${type},tag=res_new] remove res_new`)
  s.runCommandSilent(`${where}] at @s run kill @s`)
}
